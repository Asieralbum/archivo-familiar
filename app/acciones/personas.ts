"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clienteDelArchivo } from "@/lib/archivo";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { esUuid, leerFechaDeFormulario } from "@/lib/validar";

type Estado = { error: string } | null;

function faltaElBorrado(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const texto = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return (
    texto.includes("pgrst202") ||
    (texto.includes("borrar_persona") &&
      (texto.includes("does not exist") ||
        texto.includes("could not find") ||
        texto.includes("schema cache")))
  );
}

function mensajeDeBase(error: { message?: string; code?: string } | null): string {
  if (faltaElBorrado(error)) {
    return "Falta preparar el borrado en Supabase. Hay que ejecutar una vez el SQL de borrar una persona.";
  }
  const texto = error?.message ?? "";
  if (texto.startsWith("No ") || texto.startsWith("No puedes")) return texto;
  return "No se ha podido borrar la ficha.";
}

export async function guardarNacimiento(_estado: Estado, formulario: FormData): Promise<Estado> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };

  const id = String(formulario.get("id") ?? "");
  if (!esUuid(id)) return { error: "No encontramos a esa persona." };

  const fecha = leerFechaDeFormulario(
    String(formulario.get("anio") ?? ""),
    String(formulario.get("mes") ?? ""),
    String(formulario.get("dia") ?? ""),
  );
  if (!fecha.ok) return { error: fecha.error };

  const { error } = await clienteDelArchivo(sesion)
    .from("personas")
    .update({
      anio_nacimiento: fecha.fecha.anio,
      mes_nacimiento: fecha.fecha.mes,
      dia_nacimiento: fecha.fecha.dia,
      actualizada_por: sesion.usuarioId,
    })
    .eq("id", id);
  if (error) return { error: "No se ha podido guardar la fecha." };

  revalidatePath(`/personas/${id}`);
  revalidatePath("/personas");
  revalidatePath("/arbol");
  redirect(`/personas/${id}?fecha=1`);
}

export async function borrarPersona(_estado: Estado, formulario: FormData): Promise<Estado> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };
  if (String(formulario.get("segunda") ?? "") !== "si") {
    return { error: "Hay que confirmarlo dos veces." };
  }

  const id = String(formulario.get("id") ?? "");
  if (!esUuid(id)) return { error: "No encontramos a esa persona." };

  const cliente = clienteDelArchivo(sesion);
  const opiniones = await cliente.from("identificaciones").select("recuadro_id").eq("persona_id", id);
  const recuadroIds = [...new Set((opiniones.data ?? []).map((fila) => fila.recuadro_id))];
  const recuadros = recuadroIds.length
    ? await cliente.from("recuadros").select("foto_id").in("id", recuadroIds)
    : { data: [] };
  const fotoIds = [...new Set((recuadros.data ?? []).map((fila) => fila.foto_id))];

  const { error } = await cliente.rpc("borrar_persona", {
    p_persona: id,
    p_quien: sesion.usuarioId,
  });
  if (error) return { error: mensajeDeBase(error) };

  revalidatePath(`/personas/${id}`);
  revalidatePath("/personas");
  revalidatePath("/arbol");
  revalidatePath("/fotos");
  revalidatePath("/");
  for (const fotoId of fotoIds) revalidatePath(`/fotos/${fotoId}`);
  redirect("/personas");
}
