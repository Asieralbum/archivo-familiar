import type { SupabaseClient } from "@supabase/supabase-js";
import { nombrePersona } from "@/lib/marcas";
import {
  detalleDeFiliacion,
  esMedioHermano,
  esTipoFiliacion,
  esTipoUnion,
  faltaTablaDeParentesco,
  hermanosDe,
  parejasDelHijo,
  type EnlacePadre,
  type TipoFiliacion,
  type TipoUnion,
} from "@/lib/parentesco";

export type PersonaOpcion = {
  id: string;
  nombre: string;
  provisional: boolean;
};

export type FiliacionVisible = {
  id: string;
  personaId: string;
  nombre: string;
  tipo: TipoFiliacion;
  detalle: string | null;
  conPareja: { id: string; nombre: string }[];
};

export type HermanoVisible = {
  personaId: string;
  nombre: string;
  medio: boolean;
  progenitores: string[];
};

export type UnionVisible = {
  id: string;
  personaId: string;
  nombre: string;
  tipo: TipoUnion;
  anioInicio: number | null;
  anioFin: number | null;
  lugar: string | null;
};

export type ParentescoDeFicha = {
  faltaTabla: boolean;
  error: string | null;
  padres: FiliacionVisible[];
  hijos: FiliacionVisible[];
  hermanos: HermanoVisible[];
  parejas: UnionVisible[];
  opciones: PersonaOpcion[];
};

type FilaPersona = {
  id: string;
  nombre: string | null;
  apellidos: string | null;
  nombre_familiar: string | null;
  provisional: boolean;
  fusionada_en_id: string | null;
};

function vacio(faltaTabla: boolean, error: string | null): ParentescoDeFicha {
  return {
    faltaTabla,
    error,
    padres: [],
    hijos: [],
    hermanos: [],
    parejas: [],
    opciones: [],
  };
}

function porNombre<T extends { nombre: string }>(filas: T[]): T[] {
  return [...filas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function anio(valor: unknown): number | null {
  if (typeof valor !== "number" || !Number.isInteger(valor)) return null;
  return valor;
}

export async function cargarParentesco(cliente: SupabaseClient, personaId: string): Promise<ParentescoDeFicha> {
  const filiaciones = await cliente.from("filiaciones").select("id, progenitor_id, hijo_id, tipo");
  if (filiaciones.error) {
    const falta = faltaTablaDeParentesco(filiaciones.error);
    return vacio(falta, falta ? null : "No se ha podido leer el parentesco.");
  }

  const uniones = await cliente
    .from("uniones")
    .select("id, persona_a_id, persona_b_id, tipo, anio_inicio, anio_fin, lugar")
    .or(`persona_a_id.eq.${personaId},persona_b_id.eq.${personaId}`);
  if (uniones.error) {
    const falta = faltaTablaDeParentesco(uniones.error);
    return vacio(falta, falta ? null : "No se ha podido leer el parentesco.");
  }

  const personas = await cliente
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, provisional, fusionada_en_id");
  if (personas.error) {
    return vacio(false, "No se ha podido leer el parentesco.");
  }

  const fichas = (personas.data ?? []) as FilaPersona[];
  const nombres = new Map(fichas.map((fila) => [fila.id, nombrePersona(fila)]));
  const fusionadas = new Set(fichas.filter((fila) => fila.fusionada_en_id).map((fila) => fila.id));
  const enlaces: EnlacePadre[] = [];
  const padres: FiliacionVisible[] = [];
  const hijos: FiliacionVisible[] = [];

  for (const fila of filiaciones.data ?? []) {
    if (!esTipoFiliacion(fila.tipo)) continue;
    enlaces.push({ progenitorId: fila.progenitor_id, hijoId: fila.hijo_id });
    if (fusionadas.has(fila.progenitor_id) || fusionadas.has(fila.hijo_id)) continue;
    if (fila.hijo_id === personaId && nombres.has(fila.progenitor_id)) {
      padres.push({
        id: fila.id,
        personaId: fila.progenitor_id,
        nombre: nombres.get(fila.progenitor_id) ?? "Sin nombre",
        tipo: fila.tipo,
        detalle: detalleDeFiliacion(fila.tipo),
        conPareja: [],
      });
    }
    if (fila.progenitor_id === personaId && nombres.has(fila.hijo_id)) {
      hijos.push({
        id: fila.id,
        personaId: fila.hijo_id,
        nombre: nombres.get(fila.hijo_id) ?? "Sin nombre",
        tipo: fila.tipo,
        detalle: detalleDeFiliacion(fila.tipo),
        conPareja: [],
      });
    }
  }

  const hermanos: HermanoVisible[] = [];
  for (const hermano of hermanosDe(personaId, enlaces)) {
    if (fusionadas.has(hermano.id) || !nombres.has(hermano.id)) continue;
    hermanos.push({
      personaId: hermano.id,
      nombre: nombres.get(hermano.id) ?? "Sin nombre",
      medio: esMedioHermano(hermano.compartidos.length),
      progenitores: hermano.compartidos
        .map((id) => nombres.get(id))
        .filter((nombre): nombre is string => Boolean(nombre))
        .sort((a, b) => a.localeCompare(b, "es")),
    });
  }

  const parejas: UnionVisible[] = [];
  for (const fila of uniones.data ?? []) {
    if (!esTipoUnion(fila.tipo)) continue;
    const otra = fila.persona_a_id === personaId ? fila.persona_b_id : fila.persona_a_id;
    if (otra === personaId || fusionadas.has(otra) || !nombres.has(otra)) continue;
    parejas.push({
      id: fila.id,
      personaId: otra,
      nombre: nombres.get(otra) ?? "Sin nombre",
      tipo: fila.tipo,
      anioInicio: anio(fila.anio_inicio),
      anioFin: anio(fila.anio_fin),
      lugar: typeof fila.lugar === "string" && fila.lugar.trim() ? fila.lugar.trim() : null,
    });
  }

  const idsPareja = parejas.map((pareja) => pareja.personaId);
  for (const hijo of hijos) {
    hijo.conPareja = parejasDelHijo(hijo.personaId, personaId, enlaces, idsPareja)
      .map((id) => ({ id, nombre: nombres.get(id) ?? "Sin nombre" }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  const opciones: PersonaOpcion[] = fichas
    .filter((fila) => fila.id !== personaId && !fila.fusionada_en_id)
    .map((fila) => ({
      id: fila.id,
      nombre: nombrePersona(fila),
      provisional: fila.provisional,
    }));

  return {
    faltaTabla: false,
    error: null,
    padres: porNombre(padres),
    hijos: porNombre(hijos),
    hermanos: porNombre(hermanos),
    parejas: porNombre(parejas),
    opciones: porNombre(opciones),
  };
}
