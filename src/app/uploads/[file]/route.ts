import { readFile } from "node:fs/promises";
import path from "node:path";
import { MIME_BY_EXT, resolveUploadPath } from "@/lib/uploads";

/** Serve uploaded images (logo, photos, payment QR codes) from the persistent volume. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const p = resolveUploadPath(file);
  if (!p) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(p);
    const ext = path.extname(p).slice(1);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
