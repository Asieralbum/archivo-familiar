"use client";

import { useActionState } from "react";
import { invitar } from "@/app/acciones/familia";
import { boton, campo, etiqueta } from "@/componentes/estilos";

export function FormularioInvitar() {
  const [estado, accion, pendiente] = useActionState(invitar, null);

  return (
    <form action={accion} className="space-y-4 rounded-sm border border-line bg-card p-5">
      <h2 className="font-serif text-3xl">Invitar a un pariente</h2>
      <p className="leading-relaxed text-ink-soft">
        Le llegará un correo para elegir contraseña. No hay alta pública: solo entra quien recibe
        esta invitación.
      </p>
      <label className={etiqueta}>
        Correo
        <input name="correo" type="email" autoComplete="email" required className={campo} />
      </label>
      <label className={etiqueta}>
        Nombre
        <span className="mt-1 block font-normal text-ink-soft">Cómo le verá la familia.</span>
        <input name="nombre" required className={campo} />
      </label>
      {estado?.error ? (
        <p role="alert" className="text-clay">
          {estado.error}
        </p>
      ) : null}
      {estado?.aviso ? (
        <p role="status" className="leading-relaxed">
          {estado.aviso}
        </p>
      ) : null}
      <button className={boton} type="submit" disabled={pendiente}>
        {pendiente ? "Enviando…" : "Enviar invitación"}
      </button>
    </form>
  );
}
