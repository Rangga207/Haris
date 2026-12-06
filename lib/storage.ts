import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { env } from "./env";

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/jpg"];

export interface UploadResult {
  url: string;
  publicId?: string;
  size: number;
}

/**
 * Inspects file header magic bytes to confirm actual PNG or JPEG binary content.
 * Returns "png", "jpg", or null if the binary signature does not match.
 */
export function detectImageFormatFromBytes(buffer: Buffer): "png" | "jpg" | null {
  if (buffer.length < 8) return null;

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  if (isPng) return "png";

  // JPEG signature: FF D8 FF
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (isJpg) return "jpg";

  return null;
}

/**
 * Validates size, MIME type, and actual magic-byte image signature.
 * Throws a clear error message if validation fails.
 */
export function validateImageBuffer(
  buffer: Buffer,
  mimeType: string,
  size: number = buffer.length
): "png" | "jpg" {
  if (size <= 0 || buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }

  if (size > MAX_FILE_SIZE_BYTES || buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error("File exceeds maximum allowed size of 5 MB.");
  }

  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw new Error("Invalid file format. Only JPG and PNG images are allowed.");
  }

  const detectedFormat = detectImageFormatFromBytes(buffer);
  if (!detectedFormat) {
    throw new Error(
      "Invalid image content. File signature does not match a valid JPG or PNG image."
    );
  }

  return detectedFormat;
}

export async function saveUploadedFile(file: File): Promise<UploadResult> {
  if (file.size <= 0) {
    throw new Error("Uploaded file is empty.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File exceeds maximum allowed size of 5 MB.");
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error("Invalid file format. Only JPG and PNG images are allowed.");
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const ext = validateImageBuffer(buffer, file.type, file.size);

  // Check if Cloudinary credentials are fully provided
  if (
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
  ) {
    try {
      const cloudinary = await import("cloudinary");
      cloudinary.v2.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
      });

      return await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.v2.uploader.upload_stream(
          { folder: "campusfix" },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Cloudinary upload failed"));
            } else {
              resolve({
                url: result.secure_url,
                publicId: result.public_id,
                size: result.bytes,
              });
            }
          }
        );
        uploadStream.end(buffer);
      });
    } catch (cloudErr) {
      console.warn("Cloudinary upload failed, falling back to local disk storage:", cloudErr);
    }
  }

  // Local filesystem fallback in /public/uploads
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });

  const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  const filePath = path.join(uploadDir, uniqueName);

  await fs.writeFile(filePath, buffer);

  return {
    url: `/uploads/${uniqueName}`,
    size: file.size,
  };
}

/**
 * Safely parses and stores an optional multipart `photo` entry from FormData.
 * Returns null if no file was attached, or throws a validation error on invalid/empty files.
 */
export async function parseOptionalPhotoUpload(
  entry: FormDataEntryValue | null
): Promise<UploadResult | null> {
  if (!entry) return null;

  if (typeof entry === "string") {
    if (entry.trim().length === 0) return null;
    throw new Error("Invalid photo upload field. Expected a JPG or PNG file.");
  }

  // Browser empty file inputs have size === 0 and name === ""
  if (entry.size === 0 && !entry.name) {
    return null;
  }

  return saveUploadedFile(entry);
}
