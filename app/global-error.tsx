"use client";

/**
 * Last-resort boundary when the root layout itself fails. It must render its own
 * <html>/<body> and can't rely on app CSS or fonts, so styles are inline.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-GB">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#F7F8F5",
          color: "#111827",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <svg viewBox="0 0 32 32" width="44" height="44" aria-hidden="true">
            <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4">
              <path d="M24.04 9.25A10.5 10.5 0 1 0 24.04 22.75" stroke="#123D30" />
              <path d="M5.5 16H10.5L13 10L16.5 22L19 16H25.5" stroke="#16A34A" />
              <circle cx="27.5" cy="16" r="2.6" fill="#16A34A" stroke="none" />
            </g>
          </svg>
          <h1 style={{ fontSize: 24, letterSpacing: "-0.02em", margin: "20px 0 8px" }}>CyclePulse couldn’t load</h1>
          <p style={{ color: "#4F574E", lineHeight: 1.6, margin: 0 }}>Something went wrong while starting the app.</p>
          {error.digest && <p style={{ color: "#646C63", fontSize: 13, fontFamily: "ui-monospace, monospace" }}>Reference {error.digest}</p>}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 24,
              height: 44,
              padding: "0 18px",
              borderRadius: 12,
              border: 0,
              background: "#123D30",
              color: "#F7F8F5",
              fontWeight: 600,
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
