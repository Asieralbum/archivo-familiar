import type { SupabaseClient } from "@supabase/supabase-js";
import {
  lineaDeNombres,
  nombrePersona,
  opinionesVivas,
  rotuloDeMarca,
  type ClaseMarca,
  type EstadoMarca,
  type EstadoOpinion,
  type Marca,
  type Opinion,
  type PersonaResumen,
} from "@/lib/marcas";

type ErrorTabla = { message?: string; code?: string } | null;

export function faltaTablaDeMarcas(error: ErrorTabla): boolean {
  if (!error) return false;
  const texto = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return (
    texto.includes("pgrst205") ||
    texto.includes("42p01") ||
    texto.includes("schema cache") ||
    texto.includes("does not exist") ||
    texto.includes("could not find")
  );
}

function numero(valor: unknown): number {
  const n = typeof valor === "number" ? valor : Number(valor);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

type FilaPersona = {
  id: string;
  nombre: string | null;
  apellidos: string | null;
  nombre_familiar: string | null;
  provisional: boolean;
  fusionada_en_id: string | null;
};

type FilaIdentificacion = {
  id: string;
  recuadro_id: string;
  estado: EstadoOpinion;
  persona_id: string;
  propuesta_por: string;
};

function marcarRepetidas(marcas: Marca[]): Marca[] {
  const cuentas = new Map<string, number>();
  for (const marca of marcas) {
    if (marca.estado !== "activo") continue;
    for (const opinion of opinionesVivas(marca.opiniones)) {
      cuentas.set(opinion.personaId, (cuentas.get(opinion.personaId) ?? 0) + 1);
    }
  }
  return marcas.map((marca) => ({
    ...marca,
    repetida:
      marca.estado === "activo" &&
      opinionesVivas(marca.opiniones).some((opinion) => (cuentas.get(opinion.personaId) ?? 0) > 1),
  }));
}

export async function cargarIdentificacion(
  cliente: SupabaseClient,
  fotoId: string,
): Promise<{ marcas: Marca[]; personas: PersonaResumen[]; faltaTabla: boolean }> {
  const recuadros = await cliente
    .from("recuadros")
    .select("id, clase, x, y, estado")
    .eq("foto_id", fotoId);
  if (recuadros.error) {
    return { marcas: [], personas: [], faltaTabla: faltaTablaDeMarcas(recuadros.error) };
  }

  const filas = recuadros.data ?? [];
  const ids = filas.map((fila) => fila.id);
  const opiniones = ids.length
    ? await cliente
        .from("identificaciones")
        .select("id, recuadro_id, estado, persona_id, propuesta_por")
        .in("recuadro_id", ids)
    : { data: [], error: null };
  if (opiniones.error) {
    return { marcas: [], personas: [], faltaTabla: faltaTablaDeMarcas(opiniones.error) };
  }

  const lista = (opiniones.data ?? []) as FilaIdentificacion[];
  const personaIds = [...new Set(lista.map((fila) => fila.persona_id))];
  const autorIds = [...new Set(lista.map((fila) => fila.propuesta_por))];
  const [personasMarca, autores, catalogo] = await Promise.all([
    personaIds.length
      ? cliente
          .from("personas")
          .select("id, nombre, apellidos, nombre_familiar, provisional, fusionada_en_id")
          .in("id", personaIds)
      : Promise.resolve({ data: [], error: null }),
    autorIds.length
      ? cliente.from("miembros").select("id, nombre_visible").in("id", autorIds)
      : Promise.resolve({ data: [], error: null }),
    cliente
      .from("personas")
      .select("id, nombre, apellidos, nombre_familiar, provisional, fusionada_en_id")
      .is("fusionada_en_id", null)
      .order("nombre", { ascending: true }),
  ]);

  if (personasMarca.error || autores.error || catalogo.error) {
    const fallo = personasMarca.error ?? autores.error ?? catalogo.error;
    return { marcas: [], personas: [], faltaTabla: faltaTablaDeMarcas(fallo) };
  }

  const porPersona = new Map(
    ((personasMarca.data ?? []) as FilaPersona[]).map((fila) => [fila.id, fila]),
  );
  const porAutor = new Map(
    ((autores.data ?? []) as { id: string; nombre_visible: string }[]).map((fila) => [
      fila.id,
      fila.nombre_visible,
    ]),
  );
  const porRecuadro = new Map<string, Opinion[]>();
  for (const fila of lista) {
    const persona = porPersona.get(fila.persona_id);
    const opinion: Opinion = {
      id: fila.id,
      estado: fila.estado,
      personaId: fila.persona_id,
      nombre: persona ? nombrePersona(persona) : "Sin nombre",
      provisional: persona?.provisional ?? true,
      autor: porAutor.get(fila.propuesta_por) ?? "Alguien de la familia",
      autorId: fila.propuesta_por,
    };
    const grupo = porRecuadro.get(fila.recuadro_id) ?? [];
    grupo.push(opinion);
    porRecuadro.set(fila.recuadro_id, grupo);
  }

  const marcas = marcarRepetidas(
    filas.map((fila) => ({
      id: fila.id,
      clase: fila.clase as ClaseMarca,
      x: numero(fila.x),
      y: numero(fila.y),
      estado: fila.estado as EstadoMarca,
      opiniones: porRecuadro.get(fila.id) ?? [],
      repetida: false,
    })),
  );

  const personas = ((catalogo.data ?? []) as FilaPersona[])
    .map((fila) => ({
      id: fila.id,
      nombre: nombrePersona(fila),
      provisional: fila.provisional,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return { marcas, personas, faltaTabla: false };
}

export async function rotulosDeFotos(
  cliente: SupabaseClient,
  fotoIds: string[],
): Promise<Map<string, string>> {
  const rotulos = new Map<string, string>();
  if (fotoIds.length === 0) return rotulos;
  const recuadros = await cliente
    .from("recuadros")
    .select("id, foto_id")
    .in("foto_id", fotoIds)
    .eq("estado", "activo");
  if (recuadros.error || !recuadros.data?.length) return rotulos;

  const ids = recuadros.data.map((fila) => fila.id);
  const opiniones = await cliente
    .from("identificaciones")
    .select("recuadro_id, estado, persona_id")
    .in("recuadro_id", ids)
    .neq("estado", "descartada");
  if (opiniones.error) return rotulos;

  const personaIds = [...new Set((opiniones.data ?? []).map((fila) => fila.persona_id))];
  const personas = personaIds.length
    ? await cliente
        .from("personas")
        .select("id, nombre, apellidos, nombre_familiar")
        .in("id", personaIds)
    : { data: [], error: null };
  if (personas.error) return rotulos;

  const nombres = new Map(
    ((personas.data ?? []) as FilaPersona[]).map((fila) => [fila.id, nombrePersona(fila)]),
  );
  const porRecuadro = new Map<string, Opinion[]>();
  for (const fila of opiniones.data ?? []) {
    const opinion: Opinion = {
      id: fila.recuadro_id,
      estado: fila.estado as EstadoOpinion,
      personaId: fila.persona_id,
      nombre: nombres.get(fila.persona_id) ?? "Sin nombre",
      provisional: false,
      autor: "",
      autorId: "",
    };
    const grupo = porRecuadro.get(fila.recuadro_id) ?? [];
    grupo.push(opinion);
    porRecuadro.set(fila.recuadro_id, grupo);
  }

  const porFoto = new Map<string, string[]>();
  for (const recuadro of recuadros.data) {
    const grupo = porFoto.get(recuadro.foto_id) ?? [];
    grupo.push(rotuloDeMarca(porRecuadro.get(recuadro.id) ?? []));
    porFoto.set(recuadro.foto_id, grupo);
  }
  for (const [fotoId, lista] of porFoto) {
    const linea = lineaDeNombres(lista);
    if (linea) rotulos.set(fotoId, linea);
  }
  return rotulos;
}
