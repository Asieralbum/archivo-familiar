import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { claveAnonima, supabaseConfigurado, urlDeSupabase } from "@/lib/env";

export async function crearClienteServidor() {
  if (!supabaseConfigurado()) {
    throw new Error("Supabase no está configurado");
  }
  const almacen = await cookies();
  return createServerClient(urlDeSupabase(), claveAnonima(), {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(cookiesNuevas) {
        try {
          cookiesNuevas.forEach(({ name, value, options }) => {
            almacen.set(name, value, options);
          });
        } catch {
          // En un Server Component el middleware ya refresca la sesión.
        }
      },
    },
  });
}
