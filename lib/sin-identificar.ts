import type { SupabaseClient } from "@supabase/supabase-js";
import { faltaTablaDeMarcas } from "@/lib/cargar-marcas";
import { nombrePersona } from "@/lib/marcas";

const PAGINA = 1000;
const LOTE = 100;
const TOPE = 50;

export type MarcaContada = {
  fotoId: string;
  personaId: string;
  clase: string;
  estado: string;
  nombre: string;
};

export type CuentaFoto = {
  cantidad: number;
  primera: string | null;
};

// Personas distintas con una identificación aceptada o provisional,
// en la foto entera o en un punto. Una identificación descartada no cuenta.
// La foto entera con una persona cuenta como 1.
export function contarPersonas(marcas: readonly MarcaContada[]): Map<string, CuentaFoto> {
  const porFoto = new Map<string, Map<string, string>>();
  for (const marca of marcas) {
    if (marca.clase !== "foto" && marca.clase !== "punto") continue;
    if (marca.estado !== "aceptada" && marca.estado !== "provisional") continue;
    const grupo = porFoto.get(marca.fotoId) ?? new Map<string, string>();
    if (!grupo.has(marca.personaId)) grupo.set(marca.personaId, marca.nombre.trim());
    porFoto.set(marca.fotoId, grupo);
  }

  const cuentas = new Map<string, CuentaFoto>();
  for (const [fotoId, grupo] of porFoto) {
    const nombres = [...grupo.values()].filter((nombre) => nombre.length > 0);
    nombres.sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
    cuentas.set(fotoId, { cantidad: grupo.size, primera: nombres[0] ?? null });
  }
  return cuentas;
}

// Sin número, falta si no hay ninguna persona. Con número, falta hasta llegar a él.
export function faltaPorNombrar(cuantaGente: number | null, personas: number): boolean {
  if (cuantaGente === null) return personas === 0;
  return personas < cuantaGente;
}

type ErrorConsulta = { message?: string; code?: string } | null;

export async function cuentasDeIdentificacion(cliente: SupabaseClient): Promise<{
  porFoto: Map<string, CuentaFoto>;
  faltaTabla: boolean;
  error: boolean;
}> {
  const opiniones: Array<{ recuadro_id: string; persona_id: string; estado: string }> = [];
  for (let pagina = 0; pagina < TOPE; pagina += 1) {
    const desde = pagina * PAGINA;
    const { data, error } = await cliente
      .from("identificaciones")
      .select("recuadro_id, persona_id, estado")
      .in("estado", ["aceptada", "provisional"])
      .range(desde, desde + PAGINA - 1);
    if (error) return fallo(error);
    opiniones.push(...((data ?? []) as unknown as typeof opiniones));
    if ((data ?? []).length < PAGINA) break;
  }
  if (opiniones.length === 0) return { porFoto: new Map(), faltaTabla: false, error: false };

  const recuadros = new Map<string, { fotoId: string; clase: string }>();
  const idsRecuadro = [...new Set(opiniones.map((fila) => fila.recuadro_id))];
  for (let inicio = 0; inicio < idsRecuadro.length; inicio += LOTE) {
    const lote = idsRecuadro.slice(inicio, inicio + LOTE);
    const { data, error } = await cliente.from("recuadros").select("id, foto_id, clase").in("id", lote);
    if (error) return fallo(error);
    for (const fila of (data ?? []) as unknown as Array<{ id: string; foto_id: string; clase: string }>) {
      recuadros.set(fila.id, { fotoId: fila.foto_id, clase: fila.clase });
    }
  }

  const idsPersona = [...new Set(opiniones.map((fila) => fila.persona_id))];
  const nombres = new Map<string, string>();
  for (let inicio = 0; inicio < idsPersona.length; inicio += LOTE) {
    const lote = idsPersona.slice(inicio, inicio + LOTE);
    const { data, error } = await cliente
      .from("personas")
      .select("id, nombre, apellidos, nombre_familiar")
      .in("id", lote);
    if (error) return fallo(error);
    for (const fila of (data ?? []) as unknown as Array<{
      id: string;
      nombre: string | null;
      apellidos: string | null;
      nombre_familiar: string | null;
    }>) {
      nombres.set(fila.id, nombrePersona(fila));
    }
  }

  const marcas: MarcaContada[] = [];
  for (const opinion of opiniones) {
    const recuadro = recuadros.get(opinion.recuadro_id);
    if (!recuadro) continue;
    marcas.push({
      fotoId: recuadro.fotoId,
      personaId: opinion.persona_id,
      clase: recuadro.clase,
      estado: opinion.estado,
      nombre: nombres.get(opinion.persona_id) ?? "Sin nombre",
    });
  }
  return { porFoto: contarPersonas(marcas), faltaTabla: false, error: false };
}

function fallo(error: ErrorConsulta): {
  porFoto: Map<string, CuentaFoto>;
  faltaTabla: boolean;
  error: boolean;
} {
  const faltaTabla = faltaTablaDeMarcas(error);
  return { porFoto: new Map(), faltaTabla, error: !faltaTabla };
}
