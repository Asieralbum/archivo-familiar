"use server";

import { CUBO_FOTOS, rutaDeEsteMiembro } from "@/lib/fotos";
import { claveDeServicioConfigurada } from "@/lib/env";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const SIN_PERMISO = "No se ha conseguido permiso para guardar el original.";

export async function pedirPermisoDeOriginal(
  ruta: string,
): Promise<{ token: string } | { error: string }> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  if (!rutaDeEsteMiembro(ruta, sesion.usuarioId) || !claveDeServicioConfigurada()) {
    return { error: SIN_PERMISO };
  }

  const { data, error } = await crearClienteAdmin()
    .storage.from(CUBO_FOTOS)
    .createSignedUploadUrl(ruta);
  if (error || !data?.token) return { error: SIN_PERMISO };
  return { token: data.token };
}

export async function retirarOriginalSinFicha(ruta: string): Promise<void> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return;
  if (!rutaDeEsteMiembro(ruta, sesion.usuarioId) || !claveDeServicioConfigurada()) return;

  const { data } = await sesion.supabase
    .from("fotos")
    .select("id")
    .eq("ruta_original", ruta)
    .maybeSingle();
  if (data) return;

  await crearClienteAdmin().storage.from(CUBO_FOTOS).remove([ruta]);
}
