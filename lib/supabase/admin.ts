import { createClient } from "@supabase/supabase-js";
import { claveDeServicioConfigurada, urlDeSupabase } from "@/lib/env";

export function crearClienteAdmin() {
  if (typeof window !== "undefined") {
    throw new Error("La clave de administración no puede usarse en el navegador");
  }
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!claveDeServicioConfigurada() || !clave) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(urlDeSupabase(), clave, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
