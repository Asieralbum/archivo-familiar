"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clienteDelArchivo } from "@/lib/archivo";
import { faltaTablaDeMarcas } from "@/lib/cargar-marcas";
import { fraccion, nombrePersona } from "@/lib/marcas";
import { esSesionLista, leerSesion, type SesionLista } from "@/lib/sesion";
import { esUuid } from "@/lib/validar";

type Resultado = { error: string } | null;

function mensajeDeBase(error: { message?: string; code?: string } | null, reserva: string): string | null {
  if (!error) return null;
  if (faltaTablaDeMarcas(error)) {
    return "Falta preparar la identificación en Supabase. Hay que ejecutar una vez el SQL de las personas y las marcas.";
  }
  const texto = error.message ?? "";
  if (
    texto.startsWith("No ") ||
    texto.startsWith("Esa ") ||
    texto.startsWith("El ") ||
    texto.startsWith("No puedes")
  ) {
    return texto;
  }
  return reserva;
}

function refrescar(fotoId?: string) {
  if (fotoId) revalidatePath(`/fotos/${fotoId}`);
  revalidatePath("/fotos");
  revalidatePath("/personas");
  revalidatePath("/");
}

async function personaElegida(
  personaId: string,
  nombre: string,
): Promise<{ id: string } | { error: string }> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  if (personaId) {
    if (!esUuid(personaId)) return { error: "No encontramos a esa persona." };
    const { data, error } = await cliente
      .from("personas")
      .select("id, fusionada_en_id")
      .eq("id", personaId)
      .maybeSingle();
    const fallo = mensajeDeBase(error, "No se ha podido usar ese nombre.");
    if (fallo) return { error: fallo };
    if (!data || data.fusionada_en_id) return { error: "No encontramos a esa persona." };
    return { id: data.id };
  }

  const limpio = nombre.replace(/\s+/g, " ").trim();
  if (limpio.length < 1 || limpio.length > 80 || limpio.includes("\u0000")) {
    return { error: "Escribe el nombre, con 80 caracteres como máximo." };
  }
  const { data, error } = await cliente
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, fusionada_en_id")
    .is("fusionada_en_id", null);
  const fallo = mensajeDeBase(error, "No se ha podido guardar el nombre.");
  if (fallo) return { error: fallo };
  const igual = (data ?? []).find((fila) => nombrePersona(fila).toLocaleLowerCase("es") === limpio.toLocaleLowerCase("es"));
  if (igual) return { id: igual.id };

  const { data: creada, error: errorAlta } = await cliente
    .from("personas")
    .insert({
      nombre: limpio,
      provisional: true,
      creada_por: sesion.usuarioId,
      actualizada_por: sesion.usuarioId,
    })
    .select("id")
    .single();
  const falloAlta = mensajeDeBase(errorAlta, "No se ha podido guardar el nombre.");
  if (falloAlta || !creada) return { error: falloAlta ?? "No se ha podido guardar el nombre." };
  return { id: creada.id };
}

async function sesionYPersona(
  personaId: string,
  nombre: string,
): Promise<{ error: string } | { sesion: SesionLista; personaId: string }> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const persona = await personaElegida(personaId, nombre);
  if ("error" in persona) return { error: persona.error };
  return { sesion, personaId: persona.id };
}

export async function nombrarFotoEntera(
  fotoId: string,
  personaId: string,
  nombre: string,
  estado: "aceptada" | "provisional",
): Promise<Resultado> {
  if (!esUuid(fotoId)) return { error: "No encontramos esa foto." };
  const preparado = await sesionYPersona(personaId, nombre);
  if (!("sesion" in preparado)) return preparado;
  const { error } = await clienteDelArchivo(preparado.sesion).rpc("marcar_en_foto", {
    p_foto: fotoId,
    p_clase: "foto",
    p_x: 0,
    p_y: 0,
    p_persona: preparado.personaId,
    p_estado: estado,
    p_quien: preparado.sesion.usuarioId,
  });
  const fallo = mensajeDeBase(error, "No se ha podido nombrar la foto.");
  if (fallo) return { error: fallo };
  refrescar(fotoId);
  return null;
}

export async function marcarPunto(
  fotoId: string,
  x: number,
  y: number,
  personaId: string,
  nombre: string,
  estado: "aceptada" | "provisional",
): Promise<Resultado> {
  if (!esUuid(fotoId)) return { error: "No encontramos esa foto." };
  const px = fraccion(x);
  const py = fraccion(y);
  if (px === null || py === null) return { error: "El punto tiene que caer dentro de la foto." };
  const preparado = await sesionYPersona(personaId, nombre);
  if (!("sesion" in preparado)) return preparado;
  const { error } = await clienteDelArchivo(preparado.sesion).rpc("marcar_en_foto", {
    p_foto: fotoId,
    p_clase: "punto",
    p_x: px,
    p_y: py,
    p_persona: preparado.personaId,
    p_estado: estado,
    p_quien: preparado.sesion.usuarioId,
  });
  const fallo = mensajeDeBase(error, "No se ha podido guardar el punto.");
  if (fallo) return { error: fallo };
  refrescar(fotoId);
  return null;
}

export async function opinarSobreMarca(
  fotoId: string,
  recuadroId: string,
  personaId: string,
  nombre: string,
  estado: "aceptada" | "provisional",
): Promise<Resultado> {
  if (!esUuid(fotoId) || !esUuid(recuadroId)) return { error: "No encontramos esa marca." };
  const preparado = await sesionYPersona(personaId, nombre);
  if (!("sesion" in preparado)) return preparado;
  const { error } = await clienteDelArchivo(preparado.sesion).rpc("anotar_opinion", {
    p_recuadro: recuadroId,
    p_persona: preparado.personaId,
    p_estado: estado,
    p_quien: preparado.sesion.usuarioId,
  });
  const fallo = mensajeDeBase(error, "No se ha podido guardar la opinión.");
  if (fallo) return { error: fallo };
  refrescar(fotoId);
  return null;
}

export async function quedarEn(fotoId: string, identificacionId: string): Promise<Resultado> {
  if (!esUuid(fotoId) || !esUuid(identificacionId)) return { error: "No encontramos esa opinión." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const { error } = await clienteDelArchivo(sesion).rpc("aceptar_identificacion", {
    p_identificacion: identificacionId,
    p_quien: sesion.usuarioId,
  });
  const fallo = mensajeDeBase(error, "No se ha podido dejar esa opinión como la buena.");
  if (fallo) return { error: fallo };
  refrescar(fotoId);
  return null;
}

export async function descartarMarca(fotoId: string, recuadroId: string): Promise<Resultado> {
  if (!esUuid(fotoId) || !esUuid(recuadroId)) return { error: "No encontramos esa marca." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const { error } = await clienteDelArchivo(sesion)
    .from("recuadros")
    .update({ estado: "descartado" })
    .eq("id", recuadroId)
    .eq("foto_id", fotoId)
    .eq("estado", "activo");
  const fallo = mensajeDeBase(error, "No se ha podido descartar la marca.");
  if (fallo) return { error: fallo };
  refrescar(fotoId);
  return null;
}

export async function crearPersona(
  _estado: Resultado,
  formulario: FormData,
): Promise<Resultado> {
  const persona = await personaElegida("", String(formulario.get("nombre") ?? ""));
  if ("error" in persona) return { error: persona.error };
  revalidatePath("/personas");
  redirect(`/personas/${persona.id}`);
}
