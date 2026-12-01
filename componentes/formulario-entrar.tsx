"use client";

import { useActionState } from "react";
import { entrarConContrasena, pedirEnlace } from "@/app/acciones/sesion";
import { boton, botonSecundario, campo, etiqueta } from "@/componentes/estilos";

export function FormularioEntrar({ avisoInicial }: { avisoInicial: string | null }) {
  const [entrada, accionEntrar, entrando] = useActionState(entrarConContrasena, null);
  const [enlace, accionEnlace, enviando] = useActionState(pedirEnlace, null);

  return (
    <div className="mt-8 space-y-8">
      {avisoInicial ? (
        <p role="status" className="rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          {avisoInicial}
        </p>
      ) : null}

      <form action={accionEntrar} className="space-y-4">
        <label className={etiqueta}>
          Correo
          <input
            name="correo"
            type="email"
            autoComplete="username"
            required
            className={campo}
          />
        </label>
        <label className={etiqueta}>
          Contraseña
          <input
            name="contrasena"
            type="password"
            autoComplete="current-password"
            required
            className={campo}
          />
        </label>
        {entrada?.error ? (
          <p role="alert" className="text-clay">
            {entrada.error}
          </p>
        ) : null}
        <button className={boton} type="submit" disabled={entrando}>
          {entrando ? "Entrando…" : "Entrar"}
        </button>
      </form>

      <form action={accionEnlace} className="space-y-4 border-t border-line pt-8">
        <p className="leading-relaxed text-ink-soft">
          Si no recuerdas la contraseña, pide un enlace de un solo uso. Si el correo no tiene
          invitación, no llegará nada.
        </p>
        <label className={etiqueta}>
          Correo
          <input name="correo" type="email" autoComplete="email" required className={campo} />
        </label>
        {enlace?.error ? (
          <p role="alert" className="text-clay">
            {enlace.error}
          </p>
        ) : null}
        {enlace?.aviso ? (
          <p role="status" className="leading-relaxed">
            {enlace.aviso}
          </p>
        ) : null}
        <button className={botonSecundario} type="submit" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviarme un enlace"}
        </button>
      </form>
    </div>
  );
}
