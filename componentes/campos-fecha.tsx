"use client";

import { capitalizar, MESES } from "@/lib/fechas";
import { campo, etiqueta } from "@/componentes/estilos";

export function CamposFecha({
  idPrefijo,
  anio,
  mes,
  dia,
  onChange,
  conNombres = false,
  leyenda = "Fecha de la escena",
  prefijo = "",
}: {
  idPrefijo: string;
  anio: string;
  mes: string;
  dia: string;
  onChange: (campo: "anio" | "mes" | "dia", valor: string) => void;
  conNombres?: boolean;
  leyenda?: string;
  prefijo?: string;
}) {
  return (
    <fieldset>
      <legend className={etiqueta}>{leyenda}</legend>
      <p className="mt-1 text-sm text-ink-soft">El año, el mes o el día pueden quedarse en blanco.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[8rem_1fr_6rem]">
        <label className={etiqueta}>
          Año
          <input
            id={`${idPrefijo}-anio`}
            name={conNombres ? `${prefijo}anio` : undefined}
            inputMode="numeric"
            placeholder="1962"
            value={anio}
            onChange={(evento) => onChange("anio", evento.target.value)}
            className={campo}
          />
        </label>
        <label className={etiqueta}>
          Mes
          <select
            id={`${idPrefijo}-mes`}
            name={conNombres ? `${prefijo}mes` : undefined}
            value={mes}
            onChange={(evento) => onChange("mes", evento.target.value)}
            className={campo}
          >
            <option value="">Se desconoce</option>
            {MESES.map((nombre, indice) => (
              <option key={nombre} value={String(indice + 1)}>
                {capitalizar(nombre)}
              </option>
            ))}
          </select>
        </label>
        <label className={etiqueta}>
          Día
          <input
            id={`${idPrefijo}-dia`}
            name={conNombres ? `${prefijo}dia` : undefined}
            inputMode="numeric"
            placeholder="12"
            value={dia}
            onChange={(evento) => onChange("dia", evento.target.value)}
            className={campo}
          />
        </label>
      </div>
    </fieldset>
  );
}
