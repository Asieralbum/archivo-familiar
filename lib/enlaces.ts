import type { SupabaseClient } from "@supabase/supabase-js";
import { claveDeServicioConfigurada } from "@/lib/env";
import { CADUCIDAD_ENLACE_SEGUNDOS, CUBO_FOTOS } from "@/lib/fotos";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export async function conEnlaceTemporal<T extends { ruta_original: string }>(
  supabase: SupabaseClient,
  fotos: T[],
): Promise<(T & { url: string | null })[]> {
  const firmante = claveDeServicioConfigurada() ? crearClienteAdmin() : supabase;
  return Promise.all(
    fotos.map(async (foto) => {
      const { data, error } = await firmante.storage
        .from(CUBO_FOTOS)
        .createSignedUrl(foto.ruta_original, CADUCIDAD_ENLACE_SEGUNDOS);
      return { ...foto, url: error || !data ? null : data.signedUrl };
    }),
  );
}
