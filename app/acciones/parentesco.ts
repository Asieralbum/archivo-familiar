"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clienteDelArchivo } from "@/lib/archivo";
import { nombrePersona } from "@/lib/marcas";
import {
  anioDeTexto,
  AVISO_TABLA_PARENTESCO,
  cierraCiclo,
  esTipoFiliacion,
  esTipoUnion,
  faltaTablaDeParentesco,
  type EnlacePadre,
  type TipoFiliacion,
  type TipoUnion,
} from "@/lib/parentesco";
import { ANIO_MAXIMO, ANIO_MINIMO } from "@/lib/fechas";
import { esSesionLista, leerSesion, type SesionLista } from "@/lib/sesion";
import { esUuid, leerTextoOpcional } from "@/lib/validar";

type Resultado = { error: string } | null;

function mensajeDeBase(error: { message?: string; code?: string } | null, reserva: string): string | null {
  if (!error) return null;
  if (faltaTablaDeParentesco(error)) return AVISO_TABLA_PARENTESCO;
  const texto = error.message ?? "";
  if (
    texto.startsWith("No ") ||
    texto.startsWith("Esa ") ||
    texto.startsWith("Ese ") ||
    texto.startsWith("El ") ||
    texto.startsWith("Las ") ||
    texto.startsWith("Una ") ||
    texto.startsWith("Eso ")
  ) {
    return texto;
  }
  return reserva;
}

function refrescar(personaId: string, otraId?: string) {
  revalidatePath(`/personas/${personaId}`);
  if (otraId) revalidatePath(`/personas/${otraId}`);
  revalidatePath("/personas");
  revalidatePath("/arbol");
}

async function resolverPersona(
  cliente: SupabaseClient,
  sesion: SesionLista,
  personaId: string,
  nombre: string,
): Promise<{ id: string } | { error: string }> {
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
  const igual = (data ?? []).find(
    (fila) => nombrePersona(fila).toLocaleLowerCase("es") === limpio.toLocaleLowerCase("es"),
  );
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

async function fichaAbierta(cliente: SupabaseClient, personaId: string): Promise<Resultado> {
  if (!esUuid(personaId)) return { error: "No encontramos a esa persona." };
  const { data, error } = await cliente
    .from("personas")
    .select("id, fusionada_en_id")
    .eq("id", personaId)
    .maybeSingle();
  const fallo = mensajeDeBase(error, "No se ha podido leer la ficha.");
  if (fallo) return { error: fallo };
  if (!data || data.fusionada_en_id) return { error: "No encontramos a esa persona." };
  return null;
}

async function guardarFiliacion(
  cliente: SupabaseClient,
  usuarioId: string,
  enlaces: EnlacePadre[],
  progenitorId: string,
  hijoId: string,
  tipo: TipoFiliacion,
): Promise<Resultado> {
  if (enlaces.some((enlace) => enlace.progenitorId === progenitorId && enlace.hijoId === hijoId)) return null;
  if (cierraCiclo(enlaces, progenitorId, hijoId)) {
    return { error: "Eso cerraría un círculo: alguien acabaría siendo antepasado de sí mismo." };
  }
  const { error } = await cliente.from("filiaciones").insert({
    progenitor_id: progenitorId,
    hijo_id: hijoId,
    tipo,
    creada_por: usuarioId,
  });
  if (error?.code === "23505") return null;
  const fallo = mensajeDeBase(error, "No se ha podido guardar el parentesco.");
  if (fallo) return { error: fallo };
  enlaces.push({ progenitorId, hijoId });
  return null;
}

export async function anadirFiliacion(
  personaId: string,
  otroId: string,
  nombre: string,
  sentido: "progenitor" | "hijo",
  tipo: TipoFiliacion,
  conParejaId = "",
): Promise<Resultado> {
  if (sentido !== "progenitor" && sentido !== "hijo") return { error: "Elige si es padre, madre o hijo." };
  if (!esTipoFiliacion(tipo)) return { error: "Elige el tipo de vínculo." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const abierta = await fichaAbierta(cliente, personaId);
  if (abierta) return abierta;

  const otro = await resolverPersona(cliente, sesion, otroId, nombre);
  if ("error" in otro) return otro;
  if (otro.id === personaId) return { error: "Una persona no puede ser padre o madre de sí misma." };

  const progenitorId = sentido === "progenitor" ? otro.id : personaId;
  const hijoId = sentido === "progenitor" ? personaId : otro.id;
  const { data: filas, error: errorLista } = await cliente.from("filiaciones").select("progenitor_id, hijo_id");
  const falloLista = mensajeDeBase(errorLista, "No se ha podido comprobar el parentesco.");
  if (falloLista) return { error: falloLista };
  const enlaces: EnlacePadre[] = (filas ?? []).map((fila) => ({
    progenitorId: fila.progenitor_id,
    hijoId: fila.hijo_id,
  }));
  if (enlaces.some((enlace) => enlace.progenitorId === progenitorId && enlace.hijoId === hijoId)) {
    return { error: "Ese vínculo ya está." };
  }
  const pareja = conParejaId.trim();
  if (pareja && sentido === "hijo") {
    if (!esUuid(pareja)) return { error: "Elige una de las parejas." };
    if (pareja === hijoId || pareja === personaId) return { error: "Elige una de las parejas." };
    const { data: uniones, error: errorUnion } = await cliente
      .from("uniones")
      .select("id")
      .or(
        `and(persona_a_id.eq.${personaId},persona_b_id.eq.${pareja}),and(persona_a_id.eq.${pareja},persona_b_id.eq.${personaId})`,
      );
    const falloUnion = mensajeDeBase(errorUnion, "No se ha podido comprobar la pareja.");
    if (falloUnion) return { error: falloUnion };
    if ((uniones ?? []).length === 0) return { error: "Esa persona no está anotada como pareja." };
  }

  const guardado = await guardarFiliacion(cliente, sesion.usuarioId, enlaces, progenitorId, hijoId, tipo);
  if (guardado) return guardado;
  if (pareja && sentido === "hijo") {
    const conLaPareja = await guardarFiliacion(cliente, sesion.usuarioId, enlaces, pareja, hijoId, tipo);
    if (conLaPareja) return conLaPareja;
  }
  refrescar(personaId, otro.id);
  if (pareja) refrescar(pareja);
  return null;
}

export async function anotarParejaDelHijo(
  personaId: string,
  hijoId: string,
  conParejaId: string,
): Promise<Resultado> {
  if (!esUuid(personaId) || !esUuid(hijoId) || !esUuid(conParejaId)) return { error: "Elige una de las parejas." };
  if (conParejaId === personaId || conParejaId === hijoId) return { error: "Elige una de las parejas." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const { data: filas, error: errorLista } = await cliente.from("filiaciones").select("progenitor_id, hijo_id");
  const falloLista = mensajeDeBase(errorLista, "No se ha podido comprobar el parentesco.");
  if (falloLista) return { error: falloLista };
  const enlaces: EnlacePadre[] = (filas ?? []).map((fila) => ({
    progenitorId: fila.progenitor_id,
    hijoId: fila.hijo_id,
  }));
  if (!enlaces.some((enlace) => enlace.progenitorId === personaId && enlace.hijoId === hijoId)) {
    return { error: "No encontramos a ese hijo." };
  }
  const { data: uniones, error: errorUnion } = await cliente
    .from("uniones")
    .select("id")
    .or(
      `and(persona_a_id.eq.${personaId},persona_b_id.eq.${conParejaId}),and(persona_a_id.eq.${conParejaId},persona_b_id.eq.${personaId})`,
    );
  const falloUnion = mensajeDeBase(errorUnion, "No se ha podido comprobar la pareja.");
  if (falloUnion) return { error: falloUnion };
  if ((uniones ?? []).length === 0) return { error: "Esa persona no está anotada como pareja." };
  const guardado = await guardarFiliacion(cliente, sesion.usuarioId, enlaces, conParejaId, hijoId, "registrada");
  if (guardado) return guardado;
  refrescar(personaId, hijoId);
  refrescar(conParejaId);
  return null;
}

export async function quitarFiliacion(personaId: string, filiacionId: string): Promise<Resultado> {
  if (!esUuid(personaId) || !esUuid(filiacionId)) return { error: "No encontramos ese vínculo." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const { data, error: errorLectura } = await cliente
    .from("filiaciones")
    .select("id, progenitor_id, hijo_id")
    .eq("id", filiacionId)
    .maybeSingle();
  const falloLectura = mensajeDeBase(errorLectura, "No se ha podido quitar el vínculo.");
  if (falloLectura) return { error: falloLectura };
  if (!data || (data.progenitor_id !== personaId && data.hijo_id !== personaId)) {
    return { error: "No encontramos ese vínculo." };
  }
  const { error } = await cliente.from("filiaciones").delete().eq("id", filiacionId);
  const fallo = mensajeDeBase(error, "No se ha podido quitar el vínculo.");
  if (fallo) return { error: fallo };
  refrescar(data.progenitor_id, data.hijo_id);
  return null;
}

export async function anadirUnion(
  personaId: string,
  otroId: string,
  nombre: string,
  tipo: TipoUnion,
  anioInicio: string,
  anioFin: string,
  lugar: string,
): Promise<Resultado> {
  if (!esTipoUnion(tipo)) return { error: "Elige el tipo de unión." };
  const inicio = anioDeTexto(anioInicio);
  const fin = anioDeTexto(anioFin);
  if (inicio === "invalido" || fin === "invalido") {
    return { error: `El año tiene que estar entre ${ANIO_MINIMO} y ${ANIO_MAXIMO}.` };
  }
  if (inicio !== null && fin !== null && fin < inicio) {
    return { error: "El año de fin no puede ser anterior al de inicio." };
  }
  const sitio = leerTextoOpcional(lugar, 200, "El lugar");
  if (!sitio.ok) return { error: sitio.error };

  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const abierta = await fichaAbierta(cliente, personaId);
  if (abierta) return abierta;
  const otro = await resolverPersona(cliente, sesion, otroId, nombre);
  if ("error" in otro) return otro;
  if (otro.id === personaId) return { error: "Una persona no puede ser pareja de sí misma." };

  const { data: ya, error: errorYa } = await cliente
    .from("uniones")
    .select("id")
    .or(
      `and(persona_a_id.eq.${personaId},persona_b_id.eq.${otro.id}),and(persona_a_id.eq.${otro.id},persona_b_id.eq.${personaId})`,
    );
  const falloYa = mensajeDeBase(errorYa, "No se ha podido comprobar la unión.");
  if (falloYa) return { error: falloYa };
  if ((ya ?? []).length > 0) return { error: "Esa unión ya está." };

  const { error } = await cliente.from("uniones").insert({
    persona_a_id: personaId,
    persona_b_id: otro.id,
    tipo,
    anio_inicio: inicio,
    anio_fin: fin,
    lugar: sitio.valor,
    creada_por: sesion.usuarioId,
  });
  if (error?.code === "23505") return { error: "Esa unión ya está." };
  const fallo = mensajeDeBase(error, "No se ha podido guardar la unión.");
  if (fallo) return { error: fallo };
  refrescar(personaId, otro.id);
  return null;
}

export async function cerrarUnion(personaId: string, unionId: string, anioFin: string): Promise<Resultado> {
  if (!esUuid(personaId) || !esUuid(unionId)) return { error: "No encontramos esa unión." };
  const fin = anioDeTexto(anioFin);
  if (fin === "invalido" || fin === null) {
    return { error: `Escribe el año en que se separaron, entre ${ANIO_MINIMO} y ${ANIO_MAXIMO}.` };
  }
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const { data, error: errorLectura } = await cliente
    .from("uniones")
    .select("id, persona_a_id, persona_b_id, anio_inicio")
    .eq("id", unionId)
    .maybeSingle();
  const falloLectura = mensajeDeBase(errorLectura, "No se ha podido anotar la separación.");
  if (falloLectura) return { error: falloLectura };
  if (!data || (data.persona_a_id !== personaId && data.persona_b_id !== personaId)) {
    return { error: "No encontramos esa unión." };
  }
  if (typeof data.anio_inicio === "number" && fin < data.anio_inicio) {
    return { error: "El año de fin no puede ser anterior al de inicio." };
  }
  const { error } = await cliente.from("uniones").update({ anio_fin: fin }).eq("id", unionId);
  const fallo = mensajeDeBase(error, "No se ha podido anotar la separación.");
  if (fallo) return { error: fallo };
  const otra = data.persona_a_id === personaId ? data.persona_b_id : data.persona_a_id;
  refrescar(personaId, otra);
  return null;
}

export async function quitarUnion(personaId: string, unionId: string): Promise<Resultado> {
  if (!esUuid(personaId) || !esUuid(unionId)) return { error: "No encontramos esa unión." };
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  const cliente = clienteDelArchivo(sesion);
  const { data, error: errorLectura } = await cliente
    .from("uniones")
    .select("id, persona_a_id, persona_b_id")
    .eq("id", unionId)
    .maybeSingle();
  const falloLectura = mensajeDeBase(errorLectura, "No se ha podido quitar la unión.");
  if (falloLectura) return { error: falloLectura };
  if (!data || (data.persona_a_id !== personaId && data.persona_b_id !== personaId)) {
    return { error: "No encontramos esa unión." };
  }
  const { error } = await cliente.from("uniones").delete().eq("id", unionId);
  const fallo = mensajeDeBase(error, "No se ha podido quitar la unión.");
  if (fallo) return { error: fallo };
  refrescar(data.persona_a_id, data.persona_b_id);
  return null;
}
