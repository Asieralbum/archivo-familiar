import type { SupabaseClient } from "@supabase/supabase-js";
import { dibujarArbol, type ArbolDibujado, type FiliacionArbol, type PersonaArbol, type UnionArbol } from "@/lib/arbol";
import { nombrePersona } from "@/lib/marcas";
import { esTipoFiliacion, esTipoUnion, faltaTablaDeParentesco, AVISO_TABLA_PARENTESCO } from "@/lib/parentesco";

export type ArbolCargado = {
  faltaTabla: boolean;
  error: string | null;
  aviso: string | null;
  dibujo: ArbolDibujado | null;
};

function personaDe(fila: {
  id: string;
  nombre: string | null;
  apellidos: string | null;
  nombre_familiar: string | null;
  provisional: boolean;
}): PersonaArbol {
  return { id: fila.id, nombre: nombrePersona(fila), provisional: fila.provisional };
}

export async function cargarArbol(cliente: SupabaseClient, focoId: string | null): Promise<ArbolCargado> {
  const filiaciones = await cliente.from("filiaciones").select("progenitor_id, hijo_id, tipo");
  if (filiaciones.error) {
    const falta = faltaTablaDeParentesco(filiaciones.error);
    return {
      faltaTabla: falta,
      error: falta ? null : "No se ha podido leer el árbol.",
      aviso: falta ? AVISO_TABLA_PARENTESCO : null,
      dibujo: null,
    };
  }
  const uniones = await cliente.from("uniones").select("persona_a_id, persona_b_id, tipo");
  if (uniones.error) {
    const falta = faltaTablaDeParentesco(uniones.error);
    return {
      faltaTabla: falta,
      error: falta ? null : "No se ha podido leer el árbol.",
      aviso: falta ? AVISO_TABLA_PARENTESCO : null,
      dibujo: null,
    };
  }
  const personas = await cliente
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, provisional, fusionada_en_id")
    .is("fusionada_en_id", null);
  if (personas.error) {
    return { faltaTabla: false, error: "No se ha podido leer el árbol.", aviso: null, dibujo: null };
  }

  const fichas = (personas.data ?? []).map(personaDe);
  const conocidas = new Set(fichas.map((persona) => persona.id));
  const filas: FiliacionArbol[] = [];
  for (const fila of filiaciones.data ?? []) {
    if (!esTipoFiliacion(fila.tipo)) continue;
    if (!conocidas.has(fila.progenitor_id) || !conocidas.has(fila.hijo_id)) continue;
    filas.push({ progenitorId: fila.progenitor_id, hijoId: fila.hijo_id, tipo: fila.tipo });
  }
  const parejas: UnionArbol[] = [];
  for (const fila of uniones.data ?? []) {
    if (!esTipoUnion(fila.tipo)) continue;
    if (!conocidas.has(fila.persona_a_id) || !conocidas.has(fila.persona_b_id)) continue;
    parejas.push({ personaAId: fila.persona_a_id, personaBId: fila.persona_b_id });
  }

  return {
    faltaTabla: false,
    error: null,
    aviso: null,
    dibujo: dibujarArbol(fichas, filas, parejas, focoId),
  };
}
