"use client";

import { useActionState } from "react";
import { crearPersona } from "@/app/acciones/identificar";
import { boton, campo, etiqueta } from "@/componentes/estilos";

export function FormularioPersona() {
  const [estado, accion, pendiente] = useActionState(crearPersona, null);

  return (
    <form action={accion} className="space-y-4 rounded-sm border border-line bg-card p-5">
      <h2 className="font-serif text-3xl">Añadir una persona</h2>
      <p className="leading-relaxed text-ink-soft">
        Con el nombre basta. Queda provisional hasta que la familia la conozca mejor. No es una
        cuenta para entrar.
      </p>
      <label className={etiqueta}>
        Nombre
        <input name="nombre" required maxLength={80} className={campo} />
      </label>
      {estado?.error ? (
        <p role="alert" className="text-clay">
          {estado.error}
        </p>
      ) : null}
      <button className={boton} type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar el nombre"}
      </button>
    </form>
  );
}
