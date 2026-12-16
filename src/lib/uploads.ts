import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { randomToken } from "./tokens";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

const SIGNATURES: { ext: string; mime: string; test: (b: Buffer) => boolean }[] = [
  { ext: "png", mime: "image/png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: "jpg", mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: "webp",
    mime: "image/webp",
    test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export const MIME_BY_EXT: Record<string, string> = Object.fromEntries(SIGNATURES.map((s) => [s.ext, s.mime]));

/** Detect an allowed image type from its magic bytes (never trust the filename or MIME header). */
export function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  const hit = SIGNATURES.find((s) => s.test(buf));
  return hit ? { ext: hit.ext, mime: hit.mime } : null;
}

export class UploadError extends Error {}

/**
 * Save an uploaded image to the persistent upload directory and return its
 * public URL (/uploads/<random>.<ext>). SVG is intentionally not accepted.
 */
export async function saveImageUpload(file: File, prefix = "img"): Promise<string> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Images must be 3 MB or smaller.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(buf);
  if (!type) throw new UploadError("Only PNG, JPEG or WebP images are allowed.");
  const safePrefix = prefix.replace(/[^a-z0-9-]/gi, "").slice(0, 20) || "img";
  const name = `${safePrefix}-${randomToken(12)}.${type.ext}`;
  const dir = path.resolve(env.uploadDir);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf, { mode: 0o644 });
  return `/uploads/${name}`;
}

export const UPLOAD_NAME_PATTERN = /^[a-z0-9-]+-[A-Za-z0-9_-]+\.(png|jpg|webp)$/;

export function resolveUploadPath(name: string): string | null {
  if (!UPLOAD_NAME_PATTERN.test(name)) return null;
  return path.join(path.resolve(env.uploadDir), name);
}

/** Delete a previously uploaded file referenced by its public URL (best effort). */
export async function deleteUpload(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/")) return;
  const p = resolveUploadPath(url.slice("/uploads/".length));
  if (!p) return;
  try {
    await unlink(p);
  } catch {
    /* already gone */
  }
}

/** Read an optional image field from FormData; returns the new URL, or undefined if none uploaded. */
export async function imageFromForm(formData: FormData, field: string, prefix: string): Promise<string | undefined> {
  const file = formData.get(field);
  if (file && typeof file === "object" && "size" in file && (file as File).size > 0) {
    return saveImageUpload(file as File, prefix);
  }
  return undefined;
}
