"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clienteDelArchivo } from "@/lib/archivo";
import { claveDeServicioConfigurada } from "@/lib/env";
import { CUBO_FOTOS } from "@/lib/fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { faltaColumnaDeGente, leerCuantaGente } from "@/lib/gente";
import { esUuid, leerFechaDeFormulario, leerTextoOpcional } from "@/lib/validar";

type EstadoFoto = { error: string } | null;

export async function editarPie(
  _estado: EstadoFoto,
  formulario: FormData,
): Promise<EstadoFoto> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };

  const id = String(formulario.get("id") ?? "");
  if (!esUuid(id)) return { error: "No encontramos esa foto." };

  const titulo = leerTextoOpcional(formulario.get("titulo"), 200, "El título");
  const lugar = leerTextoOpcional(formulario.get("lugar"), 200, "El lugar");
  const descripcion = leerTextoOpcional(formulario.get("descripcion"), 4000, "La descripción", true);
  const fecha = leerFechaDeFormulario(
    String(formulario.get("anio") ?? ""),
    String(formulario.get("mes") ?? ""),
    String(formulario.get("dia") ?? ""),
  );
  const gente = leerCuantaGente(formulario.get("cuanta_gente"));
  if (!titulo.ok) return { error: titulo.error };
  if (!lugar.ok) return { error: lugar.error };
  if (!descripcion.ok) return { error: descripcion.error };
  if (!fecha.ok) return { error: fecha.error };
  if (!gente.ok) return { error: gente.error };

  const cambios: Record<string, unknown> = {
    titulo: titulo.valor,
    lugar: lugar.valor,
    descripcion: descripcion.valor,
    anio_toma: fecha.fecha.anio,
    mes_toma: fecha.fecha.mes,
    dia_toma: fecha.fecha.dia,
    actualizada_por: sesion.usuarioId,
    actualizado_en: new Date().toISOString(),
  };
  if (gente.valor !== null) cambios.cuanta_gente = gente.valor;

  const { error } = await clienteDelArchivo(sesion).from("fotos").update(cambios).eq("id", id);

  if (error && faltaColumnaDeGente(error)) {
    const { error: errorSinGente } = await clienteDelArchivo(sesion)
      .from("fotos")
      .update({
        titulo: titulo.valor,
        lugar: lugar.valor,
        descripcion: descripcion.valor,
        anio_toma: fecha.fecha.anio,
        mes_toma: fecha.fecha.mes,
        dia_toma: fecha.fecha.dia,
        actualizada_por: sesion.usuarioId,
        actualizado_en: new Date().toISOString(),
      })
      .eq("id", id);
    if (errorSinGente) return { error: "No se ha podido guardar el pie." };
    if (gente.valor !== null) {
      return {
        error: "El resto del pie se ha guardado. Cuánta gente todavía no se puede anotar.",
      };
    }
  } else if (error) {
    return { error: "No se ha podido guardar el pie." };
  } else if (gente.valor === null) {
    const { error: errorBorrado } = await clienteDelArchivo(sesion)
      .from("fotos")
      .update({ cuanta_gente: null })
      .eq("id", id);
    if (errorBorrado && !faltaColumnaDeGente(errorBorrado)) {
      return { error: "No se ha podido guardar el pie." };
    }
  }

  revalidatePath(`/fotos/${id}`);
  revalidatePath("/fotos");
  revalidatePath("/");
  redirect(`/fotos/${id}?guardado=1`);
}

export async function quitarFoto(
  _estado: EstadoFoto,
  formulario: FormData,
): Promise<EstadoFoto> {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return { error: "No se ha podido comprobar la sesión." };

  const id = String(formulario.get("id") ?? "");
  if (!esUuid(id)) return { error: "No encontramos esa foto." };

  const { data } = await clienteDelArchivo(sesion)
    .from("fotos")
    .select("id, ruta_original, subida_por")
    .eq("id", id)
    .maybeSingle();

  if (!data) return { error: "Esa foto ya no está en el archivo." };

  const puede =
    data.subida_por === sesion.usuarioId || sesion.miembro.papel === "administrador";
  if (!puede) {
    return { error: "Solo quien la subió, o quien administra, puede quitarla." };
  }

  const { error } = await clienteDelArchivo(sesion).from("fotos").delete().eq("id", id);
  if (error) return { error: "No se ha podido quitar la foto." };

  const armario = claveDeServicioConfigurada() ? crearClienteAdmin() : sesion.supabase;
  const { error: errorArchivo } = await armario.storage
    .from(CUBO_FOTOS)
    .remove([data.ruta_original]);

  revalidatePath("/fotos");
  revalidatePath("/");
  redirect(errorArchivo ? "/fotos?aviso=armario" : "/fotos");
}
