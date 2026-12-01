import { createBrowserClient } from "@supabase/ssr";
import { claveAnonima, supabaseConfigurado, urlDeSupabase } from "@/lib/env";

export function crearClienteNavegador() {
  if (!supabaseConfigurado()) {
    throw new Error("Supabase no está configurado");
  }
  return createBrowserClient(urlDeSupabase(), claveAnonima());
}
