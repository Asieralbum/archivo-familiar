"use client";

import { useActionState, useState } from "react";
import { retirarMiembro } from "@/app/acciones/familia";
import { boton, botonSecundario } from "@/componentes/estilos";

export function CerrarCuenta({ id, nombre }: { id: string; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, pendiente] = useActionState(retirarMiembro, null);

  if (!abierto) {
    return (
      <button type="button" className={botonSecundario} onClick={() => setAbierto(true)}>
        Cerrar cuenta
      </button>
    );
  }

  return (
    <form action={accion} className="mt-3 rounded-xl border border-line bg-paper px-4 py-4">
      <input type="hidden" name="id" value={id} />
      <p className="leading-relaxed">
        ¿Cerrar la cuenta de {nombre}? Sus fotos y su nombre siguen en el archivo. Ya no podrá
        entrar.
      </p>
      {estado?.error ? (
        <p role="alert" className="mt-3 text-clay">
          {estado.error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button className={boton} type="submit" disabled={pendiente}>
          {pendiente ? "Cerrando…" : "Sí, cerrar la cuenta"}
        </button>
        <button type="button" className={botonSecundario} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
