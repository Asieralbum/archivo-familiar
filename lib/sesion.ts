import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseConfigurado } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Papel = "administrador" | "miembro";

export type Miembro = {
  id: string;
  nombre_visible: string;
  papel: Papel;
};

export type SesionLista = {
  estado: "lista";
  usuarioId: string;
  miembro: Miembro;
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>;
};

export type ResultadoSesion =
  | { estado: "sin_configurar" }
  | { estado: "sin_conexion" }
  | { estado: "sin_sesion" }
  | { estado: "sin_alta" }
  | SesionLista;

function esFalloDeRed(mensaje: string): boolean {
  const texto = mensaje.toLowerCase();
  return (
    texto.includes("fetch") ||
    texto.includes("network") ||
    texto.includes("api key") ||
    texto.includes("enotfound") ||
    texto.includes("failed")
  );
}

export const leerSesion = cache(async (): Promise<ResultadoSesion> => {
  if (!supabaseConfigurado()) return { estado: "sin_configurar" };

  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.auth.getUser();
    if (error && esFalloDeRed(error.message)) return { estado: "sin_conexion" };
    if (!data.user) return { estado: "sin_sesion" };

    const { data: miembro, error: errorMiembro } = await supabase
      .from("miembros")
      .select("id, nombre_visible, papel")
      .eq("id", data.user.id)
      .maybeSingle();

    if (errorMiembro && esFalloDeRed(errorMiembro.message)) return { estado: "sin_conexion" };
    if (!miembro || (miembro.papel !== "administrador" && miembro.papel !== "miembro")) {
      return { estado: "sin_alta" };
    }

    return {
      estado: "lista",
      usuarioId: data.user.id,
      miembro: {
        id: miembro.id,
        nombre_visible: miembro.nombre_visible,
        papel: miembro.papel,
      },
      supabase,
    };
  } catch {
    return { estado: "sin_conexion" };
  }
});

export function esSesionLista(sesion: ResultadoSesion): sesion is SesionLista {
  if (sesion.estado === "sin_sesion") redirect("/entrar");
  return sesion.estado === "lista";
}
