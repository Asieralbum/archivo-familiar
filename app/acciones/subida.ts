"use server";

import { clienteDelArchivo } from "@/lib/archivo";
import { fechaParcialValida } from "@/lib/fechas";
import { CUBO_FOTOS, rutaDeEsteMiembro, rutaOriginal, type TipoImagen } from "@/lib/fotos";
import { huellaValida } from "@/lib/huella";
import { claveDeServicioConfigurada } from "@/lib/env";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { faltaColumnaDeGente, leerCuantaGente } from "@/lib/gente";
import { esUuid } from "@/lib/validar";

const SIN_PERMISO = "No se ha conseguido permiso para guardar el original.";
const SIN_FICHA =
  "No se ha podido anotar la foto en el álbum. No se ha dejado un original a medias.";

type FichaNueva = {
  id: string;
  ruta: string;
  nombre: string;
  tipo: string;
  tamano: number;
  ancho: number;
  alto: number;
  orientacion: number;
  anio: number | null;
  mes: number | null;
  dia: number | null;
  lugar: string | null;
  titulo: string | null;
  huella: string;
  cuantaGente: number | null;
};

function esTipo(valor: string): valor is TipoImagen {
  return valor === "image/jpeg" || valor === "image/png" || valor === "image/webp";
}

function enteroONull(valor: number | null): number | null | undefined {
  if (valor === null) return null;
  if (typeof valor !== "number" || !Number.isInteger(valor)) return undefined;
  return valor;
}

function textoONull(valor: string | null, maximo: number): string | null | undefined {
  if (valor === null) return null;
  if (typeof valor !== "string") return undefined;
  const limpio = valor.replace(/\s+/g, " ").trim();
  if (!limpio) return null;
  if (limpio.length > maximo || limpio.includes("\u0000")) return undefined;
  return limpio;
}

export async function pedirPermisoDeOriginal(
  ruta: string,
): Promise<{ token: string } | { error: string }> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  if (!rutaDeEsteMiembro(ruta, sesion.usuarioId) || !claveDeServicioConfigurada()) {
    return { error: SIN_PERMISO };
  }

  const { data, error } = await crearClienteAdmin()
    .storage.from(CUBO_FOTOS)
    .createSignedUploadUrl(ruta);
  if (error || !data?.token) return { error: SIN_PERMISO };
  return { token: data.token };
}

export async function retirarOriginalSinFicha(ruta: string): Promise<void> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return;
  if (!rutaDeEsteMiembro(ruta, sesion.usuarioId) || !claveDeServicioConfigurada()) return;

  const { data } = await crearClienteAdmin()
    .from("fotos")
    .select("id")
    .eq("ruta_original", ruta)
    .maybeSingle();
  if (data) return;

  await crearClienteAdmin().storage.from(CUBO_FOTOS).remove([ruta]);
}

export async function fichaConLaMismaHuella(
  huella: string,
): Promise<{ titulo: string | null; nombre_archivo: string } | null> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion) || !huellaValida(huella)) return null;
  const { data } = await clienteDelArchivo(sesion)
    .from("fotos")
    .select("titulo, nombre_archivo")
    .eq("huella", huella)
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return { titulo: data.titulo, nombre_archivo: data.nombre_archivo };
}

export async function anotarFoto(entrada: FichaNueva): Promise<{ ok: true } | { error: string }> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "La sesión se ha cerrado. Vuelve a entrar." };
  if (!claveDeServicioConfigurada()) return { error: SIN_FICHA };
  if (!esUuid(entrada.id) || !esTipo(entrada.tipo)) return { error: SIN_FICHA };
  if (entrada.ruta !== rutaOriginal(sesion.usuarioId, entrada.id, entrada.tipo)) {
    return { error: SIN_FICHA };
  }

  const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim() : "";
  if (nombre.length < 1 || nombre.length > 255 || /[\\/\n\r\u0000]/.test(nombre)) {
    return { error: SIN_FICHA };
  }
  if (!Number.isInteger(entrada.tamano) || entrada.tamano < 1 || entrada.tamano > 31457280) {
    return { error: SIN_FICHA };
  }
  if (
    !Number.isInteger(entrada.ancho) ||
    !Number.isInteger(entrada.alto) ||
    entrada.ancho < 1 ||
    entrada.alto < 1 ||
    entrada.ancho > 30000 ||
    entrada.alto > 30000
  ) {
    return { error: SIN_FICHA };
  }
  if (![0, 90, 180, 270].includes(entrada.orientacion)) return { error: SIN_FICHA };
  if (!huellaValida(entrada.huella)) return { error: SIN_FICHA };

  const anio = enteroONull(entrada.anio);
  const mes = enteroONull(entrada.mes);
  const dia = enteroONull(entrada.dia);
  if (anio === undefined || mes === undefined || dia === undefined) return { error: SIN_FICHA };
  if (!fechaParcialValida({ anio, mes, dia })) return { error: SIN_FICHA };

  const titulo = textoONull(entrada.titulo, 200);
  const lugar = textoONull(entrada.lugar, 200);
  if (titulo === undefined || lugar === undefined) return { error: SIN_FICHA };
  const gente = leerCuantaGente(entrada.cuantaGente === null ? "" : String(entrada.cuantaGente));
  if (!gente.ok) return { error: SIN_FICHA };

  const fila: Record<string, unknown> = {
      id: entrada.id,
      ruta_original: entrada.ruta,
      ruta_vista_previa: null,
      nombre_archivo: nombre,
      tipo: entrada.tipo,
      tamano_bytes: entrada.tamano,
      ancho_px: entrada.ancho,
      alto_px: entrada.alto,
      orientacion: entrada.orientacion,
      anio_toma: anio,
      mes_toma: mes,
      dia_toma: dia,
      lugar,
      titulo,
      descripcion: null,
      huella: entrada.huella,
      subida_por: sesion.usuarioId,
      actualizada_por: sesion.usuarioId,
    };
  if (gente.valor !== null) fila.cuanta_gente = gente.valor;

  const { error } = await crearClienteAdmin().from("fotos").insert(fila);

  if (error && faltaColumnaDeGente(error)) {
    return {
      error: "Todavía no se puede anotar cuánta gente. Hay que prepararlo una vez en Supabase.",
    };
  }
  if (error) return { error: SIN_FICHA };
  return { ok: true };
}
