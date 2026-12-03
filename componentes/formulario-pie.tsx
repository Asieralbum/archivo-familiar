"use client";

import { useActionState, useState } from "react";
import { editarPie } from "@/app/acciones/fotos";
import { CamposFecha } from "@/componentes/campos-fecha";
import { boton, campo, etiqueta } from "@/componentes/estilos";

export function FormularioPie({
  foto,
}: {
  foto: {
    id: string;
    titulo: string | null;
    descripcion: string | null;
    lugar: string | null;
    anio_toma: number | null;
    mes_toma: number | null;
    dia_toma: number | null;
    cuanta_gente: number | null;
  };
}) {
  const [estado, accion, pendiente] = useActionState(editarPie, null);
  const [anio, setAnio] = useState(foto.anio_toma ? String(foto.anio_toma) : "");
  const [mes, setMes] = useState(foto.mes_toma ? String(foto.mes_toma) : "");
  const [dia, setDia] = useState(foto.dia_toma ? String(foto.dia_toma) : "");
  const [titulo, setTitulo] = useState(foto.titulo ?? "");
  const [lugar, setLugar] = useState(foto.lugar ?? "");
  const [gente, setGente] = useState(foto.cuanta_gente ? String(foto.cuanta_gente) : "");
  const [descripcion, setDescripcion] = useState(foto.descripcion ?? "");

  return (
    <form action={accion} className="space-y-5">
      <input type="hidden" name="id" value={foto.id} />
      <h2 className="font-serif text-3xl">El pie de foto</h2>
      {estado?.error ? (
        <p role="alert" className="text-clay">
          {estado.error}
        </p>
      ) : null}
      <label className={etiqueta}>
        Título
        <input name="titulo" value={titulo} onChange={(evento) => setTitulo(evento.target.value)} className={campo} />
      </label>
      <label className={etiqueta}>
        Descripción
        <textarea
          name="descripcion"
          value={descripcion}
          onChange={(evento) => setDescripcion(evento.target.value)}
          rows={5}
          className={`${campo} min-h-32 py-3`}
        />
      </label>
      <label className={etiqueta}>
        Lugar
        <input name="lugar" value={lugar} onChange={(evento) => setLugar(evento.target.value)} className={campo} />
      </label>
      <label className={etiqueta}>
        Cuánta gente sale
        <span className="mt-1 block font-normal text-ink-soft">
          Si lo dejas en blanco, con un nombre basta. Si escribes un número, falta alguien hasta
          llegar a él. No se enseña en el álbum.
        </span>
        <input
          name="cuanta_gente"
          inputMode="numeric"
          value={gente}
          onChange={(evento) => setGente(evento.target.value)}
          className={campo}
        />
      </label>
      <CamposFecha
        idPrefijo={`pie-${foto.id}`}
        anio={anio}
        mes={mes}
        dia={dia}
        conNombres
        onChange={(campoFecha, valor) => {
          if (campoFecha === "anio") setAnio(valor);
          if (campoFecha === "mes") setMes(valor);
          if (campoFecha === "dia") setDia(valor);
        }}
      />
      <button className={boton} type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar el pie"}
      </button>
    </form>
  );
}
