import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getAllSettings } from "@/lib/settings";

export const alt = "DoubleK Laundry Shop";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

async function logoDataUrl(): Promise<string | null> {
  try {
    const buf = await readFile(path.join(process.cwd(), "public", "images", "logo.png"));
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Default social sharing image (Facebook / Messenger link previews). */
export default async function OpenGraphImage() {
  const [{ business, homepage }, logo] = await Promise.all([getAllSettings(), logoDataUrl()]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 56,
          padding: 64,
          background: "linear-gradient(135deg, #E0F2FE 0%, #FFFFFF 50%, #BAE6FD 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {logo && (
          <img src={logo} width={420} height={420} alt="" style={{ borderRadius: 9999, background: "white" }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 24 }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, color: "#0C4A6E", lineHeight: 1.05 }}>{homepage.heroTitle}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#0369A1" }}>{business.tagline}</div>
          <div style={{ display: "flex", fontSize: 26, color: "#0C4A6E" }}>
            {business.street}, {business.barangay}, {business.municipality}, {business.province}
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", background: "#0C4A6E", color: "white", padding: "12px 28px", borderRadius: 999, fontSize: 28 }}>
              Book a pickup online
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
