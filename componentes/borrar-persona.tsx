"use client";

import { useActionState, useState } from "react";
import { borrarPersona } from "@/app/acciones/personas";
import { boton, botonSecundario } from "@/componentes/estilos";

export function BorrarPersona({ id, nombre }: { id: string; nombre: string }) {
  const [paso, setPaso] = useState<0 | 1 | 2>(0);
  const [estado, accion, pendiente] = useActionState(borrarPersona, null);

  if (paso === 0) {
    return (
      <button type="button" className={botonSecundario} onClick={() => setPaso(1)}>
        Borrar esta ficha
      </button>
    );
  }

  if (paso === 1) {
    return (
      <div className="max-w-2xl rounded-xl border border-line bg-paper px-4 py-4">
        <p className="text-lg leading-relaxed">
          ¿Quieres borrar la ficha de {nombre}? Con ella se van sus padres, sus hijos, sus parejas
          y las marcas de su nombre en las fotos. Las fotos se quedan en el álbum.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={botonSecundario} onClick={() => setPaso(2)}>
            Sí, seguir
          </button>
          <button type="button" className={botonSecundario} onClick={() => setPaso(0)}>
            No, dejarla
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={accion} className="max-w-2xl rounded-xl border border-line bg-paper px-4 py-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="segunda" value="si" />
      <p className="text-lg leading-relaxed">
        Segunda pregunta. ¿La borramos de verdad? {nombre} desaparece del archivo y no se puede
        recuperar.
      </p>
      {estado?.error ? (
        <p role="alert" className="mt-3 text-clay">
          {estado.error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button className={boton} type="submit" disabled={pendiente}>
          {pendiente ? "Borrando…" : "Sí, borrar la ficha"}
        </button>
        <button type="button" className={botonSecundario} onClick={() => setPaso(0)} disabled={pendiente}>
          No, dejarla
        </button>
      </div>
    </form>
  );
}
