"use server";

import { redirect } from "next/navigation";
import { falloDeEnlace, mensajeDeAuth, type EstadoEntrar } from "@/lib/auth-mensajes";
import { supabaseConfigurado } from "@/lib/env";
import { origenDeLaPeticion } from "@/lib/origen";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { leerCorreo } from "@/lib/validar";

export async function entrarConContrasena(
  _estado: EstadoEntrar,
  formulario: FormData,
): Promise<EstadoEntrar> {
  if (!supabaseConfigurado()) {
    return { error: "Falta conectar Supabase. La pantalla de inicio lo explica." };
  }
  const correo = leerCorreo(String(formulario.get("correo") ?? ""));
  const contrasena = String(formulario.get("contrasena") ?? "");
  if (!correo || !contrasena) {
    return { error: "Escribe el correo y la contraseña." };
  }

  try {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.signInWithPassword({
      email: correo,
      password: contrasena,
    });
    if (error) return { error: mensajeDeAuth(error.message) };
  } catch {
    return { error: "No se ha podido hablar con el acceso." };
  }

  redirect("/");
}

export async function pedirEnlace(
  _estado: EstadoEntrar,
  formulario: FormData,
): Promise<EstadoEntrar> {
  if (!supabaseConfigurado()) {
    return { error: "Falta conectar Supabase. La pantalla de inicio lo explica." };
  }
  const correo = leerCorreo(String(formulario.get("correo") ?? ""));
  if (!correo) return { error: "Ese correo no parece válido." };

  const aviso =
    "Si ese correo está invitado, llegará un enlace en unos minutos. Si no llega, no hay cuenta con ese correo.";

  try {
    const supabase = await crearClienteServidor();
    const origen = await origenDeLaPeticion();
    const { error } = await supabase.auth.signInWithOtp({
      email: correo,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${origen}/auth/callback`,
      },
    });
    if (error) {
      const clase = falloDeEnlace(error.message);
      if (clase === "enviado") return { aviso };
      if (clase === "espera") {
        return { error: "Demasiados intentos. Espera un momento y vuelve a pedirlo." };
      }
      return { error: "No se ha podido enviar el enlace." };
    }
  } catch {
    return { error: "No se ha podido hablar con el acceso." };
  }

  return { aviso };
}

export async function salir() {
  if (supabaseConfigurado()) {
    try {
      const supabase = await crearClienteServidor();
      await supabase.auth.signOut();
    } catch {
      // Se vuelve a la puerta aunque el cierre remoto falle.
    }
  }
  redirect("/entrar");
}
