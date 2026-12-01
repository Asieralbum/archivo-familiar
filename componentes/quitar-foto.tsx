"use client";

import { useActionState, useState } from "react";
import { quitarFoto } from "@/app/acciones/fotos";
import { boton, botonSecundario } from "@/componentes/estilos";

export function QuitarFoto({ id, titulo }: { id: string; titulo: string }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, pendiente] = useActionState(quitarFoto, null);

  if (!abierto) {
    return (
      <button type="button" className={botonSecundario} onClick={() => setAbierto(true)}>
        Quitar esta foto
      </button>
    );
  }

  return (
    <form action={accion} className="rounded-xl border border-line bg-paper px-4 py-4">
      <input type="hidden" name="id" value={id} />
      <p className="leading-relaxed">
        «{titulo}» se quitará del álbum. El archivo original también se borrará del armario. No se
        puede deshacer.
      </p>
      {estado?.error ? (
        <p role="alert" className="mt-3 text-clay">
          {estado.error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button className={boton} type="submit" disabled={pendiente}>
          {pendiente ? "Quitando…" : "Sí, quitarla del archivo"}
        </button>
        <button type="button" className={botonSecundario} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
