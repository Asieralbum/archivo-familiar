import Link from "next/link";
import { segmentosDeArbol, type ArbolDibujado } from "@/lib/arbol";

export function DibujoArbol({ dibujo }: { dibujo: ArbolDibujado }) {
  if (dibujo.tarjetas.length === 0 || !dibujo.foco) return null;
  const segmentos = segmentosDeArbol(dibujo);

  return (
    <div className="overflow-x-auto pb-2">
      <svg
        width={dibujo.ancho}
        height={dibujo.alto}
        viewBox={`0 0 ${dibujo.ancho} ${dibujo.alto}`}
        role="img"
        aria-labelledby="titulo-arbol"
      >
        <title id="titulo-arbol">Árbol de {dibujo.foco.nombre}</title>
        {segmentos.map((segmento, indice) => (
          <line
            key={`${segmento.tipo}-${indice}`}
            x1={segmento.x1}
            y1={segmento.y1}
            x2={segmento.x2}
            y2={segmento.y2}
            stroke={segmento.tipo === "union" ? "#8a6a32" : "#8d3d2c"}
            strokeWidth={segmento.tipo === "union" ? 2 : 1.5}
            strokeLinecap="round"
          />
        ))}
        {dibujo.tarjetas.map((tarjeta) => (
          <foreignObject key={tarjeta.id} x={tarjeta.x} y={tarjeta.y} width={tarjeta.ancho} height={tarjeta.alto}>
            <a
              href={`/personas/${tarjeta.id}`}
              hrefLang="es"
              style={{
                boxSizing: "border-box",
                display: "flex",
                height: "100%",
                overflow: "hidden",
                flexDirection: "column",
                justifyContent: "center",
                gap: "2px",
                padding: "8px 10px",
                borderRadius: "10px",
                border: tarjeta.foco ? "2px solid #8d3d2c" : "1px solid #ddcfbb",
                background: "#fffdf8",
                color: "#241e18",
                textDecoration: "none",
                fontFamily: "Georgia, Palatino, serif",
              }}
            >
              <span
                title={tarjeta.nombre}
                style={{
                  fontSize: "17px",
                  lineHeight: 1.2,
                  overflow: "hidden",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                }}
              >
                {tarjeta.nombre}
              </span>
              {tarjeta.provisional ? (
                <span style={{ fontFamily: "Segoe UI, sans-serif", fontSize: "12px", fontWeight: 700, color: "#8a6a32" }}>
                  provisional
                </span>
              ) : null}
            </a>
          </foreignObject>
        ))}
      </svg>
    </div>
  );
}

export function ListaSinEnlazar({ dibujo }: { dibujo: ArbolDibujado }) {
  if (dibujo.sinEnlazar.length === 0) return null;
  return (
    <section className="mt-12 max-w-2xl">
      <h2 className="font-serif text-3xl">Sin enlazar todavía</h2>
      <p className="mt-2 leading-relaxed text-ink-soft">
        Estas fichas todavía no tienen padre, hijo ni pareja.
      </p>
      <ul className="mt-4 divide-y divide-line">
        {dibujo.sinEnlazar.map((persona) => (
          <li key={persona.id}>
            <Link href={`/personas/${persona.id}`} className="flex min-h-14 items-center justify-between gap-4 py-3">
              <span className="font-serif text-2xl">{persona.nombre}</span>
              {persona.provisional ? <span className="text-sm font-semibold text-gold">provisional</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
