import type { SupabaseClient } from "@supabase/supabase-js";
import { CADUCIDAD_ENLACE_SEGUNDOS, CUBO_FOTOS } from "@/lib/fotos";

export async function conEnlaceTemporal<T extends { ruta_original: string }>(
  supabase: SupabaseClient,
  fotos: T[],
): Promise<(T & { url: string | null })[]> {
  return Promise.all(
    fotos.map(async (foto) => {
      const { data, error } = await supabase.storage
        .from(CUBO_FOTOS)
        .createSignedUrl(foto.ruta_original, CADUCIDAD_ENLACE_SEGUNDOS);
      return { ...foto, url: error || !data ? null : data.signedUrl };
    }),
  );
}
