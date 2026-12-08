"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { segmentosDeArbol, type ArbolDibujado } from "@/lib/arbol";
import { botonSecundario } from "@/componentes/estilos";

const MINIMO = 0.5;
const MAXIMO = 2.5;

function limitar(valor: number): number {
  return Math.min(MAXIMO, Math.max(MINIMO, valor));
}

export function DibujoArbol({ dibujo, retratos }: { dibujo: ArbolDibujado; retratos: Record<string, string> }) {
  const caja = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  const enElTope = escala >= MAXIMO - 0.01;
  const enElSuelo = escala <= MINIMO + 0.01;
  const enNormal = Math.abs(escala - 1) < 0.01;

  useEffect(() => {
    const nodo = caja.current;
    if (!nodo) return;
    const alGirar = (evento: WheelEvent) => {
      evento.preventDefault();
      const factor = Math.exp(-evento.deltaY * 0.0015);
      setEscala((actual) => limitar(actual * factor));
    };
    nodo.addEventListener("wheel", alGirar, { passive: false });
    return () => nodo.removeEventListener("wheel", alGirar);
  }, []);

  if (dibujo.tarjetas.length === 0 || !dibujo.foco) return null;
  const segmentos = segmentosDeArbol(dibujo);

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={botonSecundario} onClick={() => setEscala((actual) => limitar(actual * 1.25))} disabled={enElTope}>
          Acercar
        </button>
        <button type="button" className={botonSecundario} onClick={() => setEscala((actual) => limitar(actual / 1.25))} disabled={enElSuelo}>
          Alejar
        </button>
        <button type="button" className={botonSecundario} onClick={() => setEscala(1)} disabled={enNormal}>
          Tamaño normal
        </button>
      </div>
      <p className="mt-3 text-ink-soft">La rueda del ratón, encima del dibujo, acerca o aleja.</p>
      <div ref={caja} className="mt-4 overflow-x-auto pb-2">
      <svg
        width={dibujo.ancho * escala}
        height={dibujo.alto * escala}
        viewBox={`0 0 ${dibujo.ancho} ${dibujo.alto}`}
        role="img"
        aria-label={`Árbol de ${dibujo.foco.nombre}`}
      >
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
                flexDirection: "row",
                alignItems: "center",
                gap: "8px",
                padding: "8px 10px",
                borderRadius: "10px",
                border: tarjeta.foco ? "2px solid #8d3d2c" : "1px solid #ddcfbb",
                background: "#fffdf8",
                color: "#241e18",
                textDecoration: "none",
                fontFamily: "Georgia, Palatino, serif",
              }}
            >
              {retratos[tarjeta.id] ? (
                // El enlace temporal caduca. next/image copiaría el original a otra caché.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={retratos[tarjeta.id]}
                  alt=""
                  width={44}
                  height={44}
                  style={{
                    width: 44,
                    height: 44,
                    objectFit: "cover",
                    borderRadius: 8,
                    flexShrink: 0,
                    background: "#e5d9c6",
                  }}
                />
              ) : null}
              <span style={{ display: "flex", minWidth: 0, flex: 1, flexDirection: "column", gap: 2 }}>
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
              </span>
            </a>
          </foreignObject>
        ))}
      </svg>
      </div>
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
            <Link href={`/personas/${persona.id}`} className="flex min-h-14 items-center py-3">
              <span className="font-serif text-2xl">{persona.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
