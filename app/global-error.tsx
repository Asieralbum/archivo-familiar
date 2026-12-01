"use client";

export default function ErrorGlobal({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: "#f3eee4",
          color: "#241e18",
          fontFamily: "Georgia, Palatino, serif",
        }}
      >
        <main style={{ maxWidth: "36rem", margin: "0 auto", padding: "6rem 1.5rem" }}>
          <h1 style={{ fontSize: "2.5rem", fontWeight: 500 }}>Algo no ha salido bien</h1>
          <p style={{ fontSize: "1.125rem", lineHeight: 1.6 }}>
            No se ha podido abrir el archivo. Recarga la página.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              minHeight: "3rem",
              border: 0,
              borderRadius: "999px",
              background: "#8d3d2c",
              color: "white",
              padding: "0 1.25rem",
              fontSize: "1rem",
            }}
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
