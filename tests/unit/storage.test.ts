import {
  MAX_FILE_SIZE_BYTES,
  detectImageFormatFromBytes,
  validateImageBuffer,
  parseOptionalPhotoUpload,
} from "@/lib/storage";

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PDF_HEADER = Buffer.from("%PDF-1.4\n1 0 obj\n", "utf8");

describe("US-03 Photo Attachment Validation & Storage", () => {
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
});
