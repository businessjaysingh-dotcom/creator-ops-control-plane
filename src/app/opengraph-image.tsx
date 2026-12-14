import { ImageResponse } from "next/og";
import { headline, themeColor } from "@/components/landing/metadata";

export const alt = `Cadence Ops. ${headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{
      display: "flex", flexDirection: "column", justifyContent: "center",
      width: "100%", height: "100%", padding: 88, color: "white", background: themeColor,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 30 }}>
        <svg width="36" height="36" viewBox="0 0 32 32" fill="white">
          <path d="M24 2H9L2 9v14l7 7h15l6-6-4-4-5 5H11l-4-4V11l4-4h10l5 5 4-4zM13 9v14l11-7z" />
        </svg>
        Cadence Ops
      </div>
      <div style={{ fontSize: 64, fontWeight: 700, maxWidth: 880, lineHeight: 1.1, letterSpacing: -2, marginTop: 48 }}>
        {headline}
      </div>
    </div>,
    size,
  );
}
