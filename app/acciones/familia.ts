"use server";

import { revalidatePath } from "next/cache";
import { claveDeServicioConfigurada } from "@/lib/env";
import { origenDeLaPeticion } from "@/lib/origen";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { esUuid, leerCorreo, leerNombreVisible } from "@/lib/validar";

type EstadoFamilia = { error?: string; aviso?: string } | null;

export async function invitar(
  _estado: EstadoFamilia,
  formulario: FormData,
): Promise<EstadoFamilia> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };
  if (sesion.miembro.papel !== "administrador") {
    return { error: "Solo quien administra puede invitar." };
  }
  if (!claveDeServicioConfigurada()) {
    return {
      error: "Falta la clave de administración en el servidor. Sin ella no se pueden enviar invitaciones.",
    };
  }

  const correo = leerCorreo(String(formulario.get("correo") ?? ""));
  const nombre = leerNombreVisible(String(formulario.get("nombre") ?? ""));
  if (!correo) return { error: "Ese correo no parece válido." };
  if (!nombre) return { error: "Escribe cómo la verá la familia, con 80 caracteres como máximo." };

  try {
    const admin = crearClienteAdmin();
    const origen = await origenDeLaPeticion();
    const { error } = await admin.auth.admin.inviteUserByEmail(correo, {
      data: { nombre_visible: nombre },
      redirectTo: `${origen}/auth/callback`,
    });
    if (error) {
      const texto = error.message.toLowerCase();
      if (texto.includes("already")) {
        return { error: "Esa persona ya tiene cuenta. Puede entrar con su correo." };
      }
      if (texto.includes("rate") || texto.includes("too many")) {
        return { error: "Se han pedido demasiados correos. Espera un momento." };
      }
      return { error: "No se ha podido enviar la invitación." };
    }
  } catch {
    return { error: "No se ha podido enviar la invitación." };
  }

  revalidatePath("/familia");
  return { aviso: `Le hemos enviado una invitación a ${correo}.` };
}

export async function retirarMiembro(
  _estado: EstadoFamilia,
  formulario: FormData,
): Promise<EstadoFamilia> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };
  if (sesion.miembro.papel !== "administrador") {
    return { error: "Solo quien administra puede cerrar una cuenta." };
  }
  if (!claveDeServicioConfigurada()) {
    return { error: "Falta la clave de administración en el servidor." };
  }

  const id = String(formulario.get("id") ?? "");
  if (!esUuid(id)) return { error: "No encontramos esa cuenta." };
  if (id === sesion.usuarioId) {
    return { error: "No puedes cerrar tu propia cuenta desde aquí." };
  }

  const { data: objetivo } = await sesion.supabase
    .from("miembros")
    .select("id, papel, nombre_visible")
    .eq("id", id)
    .maybeSingle();
  if (!objetivo) return { error: "Esa cuenta no está en el archivo." };

  if (objetivo.papel === "administrador") {
    const { count } = await sesion.supabase
      .from("miembros")
      .select("id", { count: "exact", head: true })
      .eq("papel", "administrador");
    if ((count ?? 0) <= 1) {
      return { error: "Tiene que quedar al menos una persona que administre el archivo." };
    }
  }

  try {
    const admin = crearClienteAdmin();
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
    if (error) return { error: "No se ha podido cerrar la cuenta." };
  } catch {
    return { error: "No se ha podido cerrar la cuenta." };
  }

  revalidatePath("/familia");
  return {
    aviso: `La cuenta de ${objetivo.nombre_visible} está cerrada. Su nombre sigue en las fotos que subió.`,
  };
}
