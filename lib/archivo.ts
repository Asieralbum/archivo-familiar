import type { SupabaseClient } from "@supabase/supabase-js";
import { claveDeServicioConfigurada } from "@/lib/env";
import type { SesionLista } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export function clienteDelArchivo(sesion: SesionLista): SupabaseClient {
  if (claveDeServicioConfigurada()) return crearClienteAdmin();
  return sesion.supabase;
}
