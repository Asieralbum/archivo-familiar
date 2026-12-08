import type { SupabaseClient } from "@supabase/supabase-js";
import { dibujarArbol, type ArbolDibujado, type FiliacionArbol, type PersonaArbol, type UnionArbol } from "@/lib/arbol";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { nombrePersona } from "@/lib/marcas";
import { esTipoFiliacion, esTipoUnion, faltaTablaDeParentesco, AVISO_TABLA_PARENTESCO } from "@/lib/parentesco";
import { elegirRetratos, type MarcaRetrato, type OpinionRetrato } from "@/lib/retratos";

export type ArbolCargado = {
  faltaTabla: boolean;
  error: string | null;
  aviso: string | null;
  dibujo: ArbolDibujado | null;
  retratos: Record<string, string>;
};

function personaDe(fila: {
  id: string;
  nombre: string | null;
  apellidos: string | null;
  nombre_familiar: string | null;
  provisional: boolean;
  anio_nacimiento: number | null;
  mes_nacimiento: number | null;
  dia_nacimiento: number | null;
}): PersonaArbol {
  return {
    id: fila.id,
    nombre: nombrePersona(fila),
    provisional: fila.provisional,
    nacimiento: {
      anio: fila.anio_nacimiento,
      mes: fila.mes_nacimiento,
      dia: fila.dia_nacimiento,
    },
  };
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
      retratos: {},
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
      retratos: {},
    };
  }
  const personas = await cliente
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, provisional, fusionada_en_id, anio_nacimiento, mes_nacimiento, dia_nacimiento")
    .is("fusionada_en_id", null);
  if (personas.error) {
    return { faltaTabla: false, error: "No se ha podido leer el árbol.", aviso: null, dibujo: null, retratos: {} };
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

  const dibujo = dibujarArbol(fichas, filas, parejas, focoId);
  const retratos = await retratosDelArbol(
    cliente,
    dibujo.tarjetas.map((tarjeta) => tarjeta.id),
  );
  return {
    faltaTabla: false,
    error: null,
    aviso: null,
    dibujo,
    retratos,
  };
}

async function retratosDelArbol(cliente: SupabaseClient, personaIds: string[]): Promise<Record<string, string>> {
  if (personaIds.length === 0) return {};
  const recuadros = await cliente
    .from("recuadros")
    .select("id, foto_id, creado_en")
    .eq("clase", "foto")
    .eq("estado", "activo");
  if (recuadros.error || !recuadros.data?.length) return {};

  const ids = recuadros.data.map((fila) => fila.id);
  const opiniones = await cliente
    .from("identificaciones")
    .select("recuadro_id, persona_id, estado")
    .in("recuadro_id", ids)
    .neq("estado", "descartada");
  if (opiniones.error) return {};

  const porRecuadro = new Map<string, OpinionRetrato[]>();
  for (const fila of opiniones.data ?? []) {
    if (fila.estado !== "aceptada" && fila.estado !== "provisional") continue;
    const lista = porRecuadro.get(fila.recuadro_id) ?? [];
    lista.push({ personaId: fila.persona_id, estado: fila.estado });
    porRecuadro.set(fila.recuadro_id, lista);
  }

  const marcas: MarcaRetrato[] = recuadros.data.map((fila) => ({
    fotoId: fila.foto_id,
    clase: "foto",
    orden: typeof fila.creado_en === "string" ? fila.creado_en : "",
    opiniones: porRecuadro.get(fila.id) ?? [],
  }));
  const elegidos = elegirRetratos(personaIds, marcas);
  const fotoIds = [...new Set(Object.values(elegidos))];
  if (fotoIds.length === 0) return {};

  const fotos = await cliente.from("fotos").select("id, ruta_original").in("id", fotoIds);
  if (fotos.error || !fotos.data?.length) return {};
  const conUrl = await conEnlaceTemporal(cliente, fotos.data);
  const urlPorFoto = new Map(conUrl.map((foto) => [foto.id, foto.url]));
  const retratos: Record<string, string> = {};
  for (const [personaId, fotoId] of Object.entries(elegidos)) {
    const url = urlPorFoto.get(fotoId);
    if (url) retratos[personaId] = url;
  }
  return retratos;
}
