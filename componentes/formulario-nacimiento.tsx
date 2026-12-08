"use client";

import { useActionState, useState } from "react";
import { guardarNacimiento } from "@/app/acciones/personas";
import { CamposFecha } from "@/componentes/campos-fecha";
import { boton } from "@/componentes/estilos";

export function FormularioNacimiento({
  id,
  anio,
  mes,
  dia,
  anioDefuncion,
  mesDefuncion,
  diaDefuncion,
}: {
  id: string;
  anio: number | null;
  mes: number | null;
  dia: number | null;
  anioDefuncion: number | null;
  mesDefuncion: number | null;
  diaDefuncion: number | null;
}) {
  const [estado, accion, pendiente] = useActionState(guardarNacimiento, null);
  const [anioTexto, setAnioTexto] = useState(anio ? String(anio) : "");
  const [mesTexto, setMesTexto] = useState(mes ? String(mes) : "");
  const [diaTexto, setDiaTexto] = useState(dia ? String(dia) : "");
  const [anioMuerte, setAnioMuerte] = useState(anioDefuncion ? String(anioDefuncion) : "");
  const [mesMuerte, setMesMuerte] = useState(mesDefuncion ? String(mesDefuncion) : "");
  const [diaMuerte, setDiaMuerte] = useState(diaDefuncion ? String(diaDefuncion) : "");

  return (
    <form action={accion} className="mt-8 max-w-5xl space-y-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <CamposFecha
          idPrefijo={`nacimiento-${id}`}
          anio={anioTexto}
          mes={mesTexto}
          dia={diaTexto}
          conNombres
          leyenda="Fecha de nacimiento"
          onChange={(campo, valor) => {
            if (campo === "anio") setAnioTexto(valor);
            if (campo === "mes") setMesTexto(valor);
            if (campo === "dia") setDiaTexto(valor);
          }}
        />
        <CamposFecha
          idPrefijo={`defuncion-${id}`}
          anio={anioMuerte}
          mes={mesMuerte}
          dia={diaMuerte}
          conNombres
          prefijo="defuncion_"
          leyenda="Fecha de defunción"
          onChange={(campo, valor) => {
            if (campo === "anio") setAnioMuerte(valor);
            if (campo === "mes") setMesMuerte(valor);
            if (campo === "dia") setDiaMuerte(valor);
          }}
        />
      </div>
      <p className="text-ink-soft">
        En el árbol, los hermanos y los hijos van de mayor a menor. Quien no tiene fecha de nacimiento
        va al final.
      </p>
      {estado?.error ? (
        <p role="alert" className="text-clay">
          {estado.error}
        </p>
      ) : null}
      <button className={boton} type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar las fechas"}
      </button>
    </form>
  );
}
