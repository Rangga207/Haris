import {
  MAX_FILE_SIZE_BYTES,
  detectImageFormatFromBytes,
  validateImageBuffer,
  parseOptionalPhotoUpload,
  uploadToSupabaseBucket,
} from "@/lib/storage";

jest.mock("@/lib/env", () => ({
  env: {
    SUPABASE_URL: "https://mockproj.supabase.co",
    NEXT_PUBLIC_SUPABASE_URL: "https://mockproj.supabase.co",
    SUPABASE_SECRET_KEY: "sb_secret_mock_key",
    SUPABASE_STORAGE_BUCKET: "campusfix-attachments",
    CLOUDINARY_CLOUD_NAME: "",
    CLOUDINARY_API_KEY: "",
    CLOUDINARY_API_SECRET: "",
  },
}));

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PDF_HEADER = Buffer.from("%PDF-1.4\n1 0 obj\n", "utf8");

describe("US-03 Photo Attachment Validation & Supabase Storage", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("detects valid PNG and JPEG magic bytes", () => {
    expect(detectImageFormatFromBytes(PNG_HEADER)).toBe("png");
    expect(detectImageFormatFromBytes(JPG_HEADER)).toBe("jpg");
    expect(detectImageFormatFromBytes(PDF_HEADER)).toBeNull();
    expect(detectImageFormatFromBytes(Buffer.from([0x00, 0x01]))).toBeNull();
  });

  it("accepts valid JPG and PNG payloads within 5 MB", () => {
    expect(validateImageBuffer(PNG_HEADER, "image/png")).toBe("png");
    expect(validateImageBuffer(JPG_HEADER, "image/jpeg")).toBe("jpg");
    expect(validateImageBuffer(JPG_HEADER, "image/jpg")).toBe("jpg");
  });

  it("rejects empty files and oversized files (> 5 MB)", () => {
    expect(() => validateImageBuffer(Buffer.alloc(0), "image/png", 0)).toThrow(
      "Uploaded file is empty."
    );

    expect(() =>
      validateImageBuffer(PNG_HEADER, "image/png", MAX_FILE_SIZE_BYTES + 1)
    ).toThrow("5 MB");
  });

  it("rejects disallowed MIME types (e.g., application/pdf)", () => {
    expect(() => validateImageBuffer(PDF_HEADER, "application/pdf")).toThrow(
      "Only JPG and PNG images are allowed"
    );
  });

  it("rejects spoofed MIME types when binary magic bytes do not match JPG/PNG", () => {
    expect(() => validateImageBuffer(PDF_HEADER, "image/jpeg")).toThrow(
      "File signature does not match"
    );
  });

  it("handles optional photo FormData entries safely", async () => {
    await expect(parseOptionalPhotoUpload(null)).resolves.toBeNull();
    await expect(parseOptionalPhotoUpload("")).resolves.toBeNull();
    await expect(parseOptionalPhotoUpload("not-a-file")).rejects.toThrow(
      "Expected a JPG or PNG file"
    );
  });

  it("uploads directly to Supabase Storage bucket and returns public URL", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ Key: "campusfix-attachments/tickets/before/img.png" }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadToSupabaseBucket({
      buffer: PNG_HEADER,
      ext: "png",
      mimeType: "image/png",
      size: PNG_HEADER.length,
      folder: "tickets/before",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toMatch(
      /^https:\/\/mockproj\.supabase\.co\/storage\/v1\/object\/campusfix-attachments\/tickets\/before\/.+\.png$/
    );
    expect(calledInit.method).toBe("POST");
    expect(calledInit.headers["Content-Type"]).toBe("image/png");
    expect(result.url).toMatch(
      /^https:\/\/mockproj\.supabase\.co\/storage\/v1\/object\/public\/campusfix-attachments\/tickets\/before\/.+\.png$/
    );
    expect(result.size).toBe(PNG_HEADER.length);
  });

  it("auto-provisions Supabase public bucket on 404 Bucket not found and retries upload", async () => {
    const fetchMock = jest
      .fn()
      // 1st upload attempt returns 404 Bucket not found
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        text: async () => '{"statusCode":"404","error":"Bucket not found"}',
      })
      // 2nd call creates public bucket
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '{"name":"campusfix-attachments"}',
      })
      // 3rd call retries upload cleanly
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '{"Key":"ok"}',
      });

    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadToSupabaseBucket({
      buffer: JPG_HEADER,
      ext: "jpg",
      mimeType: "image/jpeg",
      size: JPG_HEADER.length,
      folder: "tickets/after",
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("https://mockproj.supabase.co/storage/v1/bucket");
    expect(result.url).toContain("/storage/v1/object/public/campusfix-attachments/tickets/after/");
  });
});
