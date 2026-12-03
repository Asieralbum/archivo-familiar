import type { SupabaseClient } from "@supabase/supabase-js";
import { faltaTablaDeMarcas } from "@/lib/cargar-marcas";

const PAGINA = 1000;
const LOTE = 100;
const TOPE = 50;

export type VinculoNombre = {
  fotoId: string;
  clase: string;
  estado: string;
};

// Una foto está nombrada si la foto entera o un punto tiene una identificación
// aceptada o provisional. Una identificación descartada no cuenta.
export function fotosIdentificadas(vinculos: readonly VinculoNombre[]): Set<string> {
  const ids = new Set<string>();
  for (const vinculo of vinculos) {
    if (vinculo.clase !== "foto" && vinculo.clase !== "punto") continue;
    if (vinculo.estado !== "aceptada" && vinculo.estado !== "provisional") continue;
    ids.add(vinculo.fotoId);
  }
  return ids;
}

export function idsSinIdentificar(fotoIds: readonly string[], identificadas: ReadonlySet<string>): string[] {
  return fotoIds.filter((id) => !identificadas.has(id));
}

type ErrorConsulta = { message?: string; code?: string } | null;

export async function idsIdentificadas(
  cliente: SupabaseClient,
): Promise<{ ids: Set<string>; faltaTabla: boolean; error: boolean }> {
  const recuadros: string[] = [];
  for (let pagina = 0; pagina < TOPE; pagina += 1) {
    const desde = pagina * PAGINA;
    const { data, error } = await cliente
      .from("identificaciones")
      .select("recuadro_id")
      .in("estado", ["aceptada", "provisional"])
      .range(desde, desde + PAGINA - 1);
    if (error) return fallo(error);
    const filas = (data ?? []) as unknown as Array<{ recuadro_id: string }>;
    for (const fila of filas) recuadros.push(fila.recuadro_id);
    if (filas.length < PAGINA) break;
  }
  if (recuadros.length === 0) return { ids: new Set(), faltaTabla: false, error: false };

  const vinculos: VinculoNombre[] = [];
  for (let inicio = 0; inicio < recuadros.length; inicio += LOTE) {
    const lote = recuadros.slice(inicio, inicio + LOTE);
    const { data, error } = await cliente.from("recuadros").select("foto_id, clase").in("id", lote);
    if (error) return fallo(error);
    for (const fila of (data ?? []) as unknown as Array<{ foto_id: string; clase: string }>) {
      vinculos.push({ fotoId: fila.foto_id, clase: fila.clase, estado: "aceptada" });
    }
  }
  return { ids: fotosIdentificadas(vinculos), faltaTabla: false, error: false };
}

function fallo(error: ErrorConsulta): { ids: Set<string>; faltaTabla: boolean; error: boolean } {
  const faltaTabla = faltaTablaDeMarcas(error);
  return { ids: new Set(), faltaTabla, error: !faltaTabla };
}
