import { ImageResponse } from "next/og";

export const alt = "CheckMyBlock — Check any NYC block before you sign";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #020617 0%, #0f172a 60%, #1e293b 100%)",
          color: "#f8fafc",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#fbbf24",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#020617",
              fontSize: 40,
              fontWeight: 800,
            }}
          >
            C
          </div>
          <div style={{ fontSize: 44, fontWeight: 700 }}>CheckMyBlock</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 48, fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
          <span>Check any NYC block</span>
          <span style={{ color: "#fbbf24" }}>before you sign.</span>
        </div>
        <div style={{ marginTop: 32, fontSize: 32, color: "#94a3b8" }}>
          Permits - 311 noise - violations - liquor licenses
        </div>
      </div>
    ),
    size
  );
}
