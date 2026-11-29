"use client"; // Replaces the root layout when the layout itself fails.

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#1a0f2e",
          color: "#f5f0ff",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          margin: 0,
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 22 }}>Kitchen Table hit a snag</h1>
          <p style={{ color: "#b49aef" }}>
            Try again in a moment. If it keeps happening, the status page at
            /api/health says what&apos;s down.
          </p>
          <button
            onClick={() => retry()}
            style={{
              background: "#8a5fe6",
              color: "#f5f0ff",
              border: 0,
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 14,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
