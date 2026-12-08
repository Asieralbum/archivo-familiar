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
}: {
  id: string;
  anio: number | null;
  mes: number | null;
  dia: number | null;
}) {
  const [estado, accion, pendiente] = useActionState(guardarNacimiento, null);
  const [anioTexto, setAnioTexto] = useState(anio ? String(anio) : "");
  const [mesTexto, setMesTexto] = useState(mes ? String(mes) : "");
  const [diaTexto, setDiaTexto] = useState(dia ? String(dia) : "");

  return (
    <form action={accion} className="mt-8 max-w-2xl space-y-4">
      <input type="hidden" name="id" value={id} />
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
      <p className="text-ink-soft">
        En el árbol, los hermanos y los hijos van de mayor a menor. Quien no tiene fecha va al final.
      </p>
      {estado?.error ? (
        <p role="alert" className="text-clay">
          {estado.error}
        </p>
      ) : null}
      <button className={boton} type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar la fecha"}
      </button>
    </form>
  );
}
