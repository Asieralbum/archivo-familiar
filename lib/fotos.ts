import { esUuid } from "@/lib/validar";

export const CUBO_FOTOS = "fotos";
export const LIMITE_BYTES = 30 * 1024 * 1024;
export const CADUCIDAD_ENLACE_SEGUNDOS = 60 * 10;
export const FOTOS_POR_PAGINA = 48;
export const RECIENTES = 8;

export type TipoImagen = "image/jpeg" | "image/png" | "image/webp";
export type ExtensionImagen = "jpg" | "png" | "webp";

export type FotoFila = {
  id: string;
  ruta_original: string;
  nombre_archivo: string;
  tipo: string;
  tamano_bytes: number;
  ancho_px: number;
  alto_px: number;
  orientacion: number;
  anio_toma: number | null;
  mes_toma: number | null;
  dia_toma: number | null;
  lugar: string | null;
  titulo: string | null;
  descripcion: string | null;
  huella: string;
  subida_por: string;
  actualizada_por: string;
  creado_en: string;
  actualizado_en: string;
  subidor: RelacionMiembro;
  actualizador: RelacionMiembro;
};

type RelacionMiembro = { nombre_visible: string } | { nombre_visible: string }[] | null;

export const SELECCION_FOTO = [
  "id",
  "ruta_original",
  "nombre_archivo",
  "tipo",
  "tamano_bytes",
  "ancho_px",
  "alto_px",
  "orientacion",
  "anio_toma",
  "mes_toma",
  "dia_toma",
  "lugar",
  "titulo",
  "descripcion",
  "huella",
  "subida_por",
  "actualizada_por",
  "creado_en",
  "actualizado_en",
  "subidor:miembros!fotos_subida_por_fkey(nombre_visible)",
  "actualizador:miembros!fotos_actualizada_por_fkey(nombre_visible)",
].join(",");

export function extensionDeTipo(tipo: TipoImagen): ExtensionImagen {
  if (tipo === "image/png") return "png";
  if (tipo === "image/webp") return "webp";
  return "jpg";
}

export function rutaOriginal(usuarioId: string, fotoId: string, tipo: TipoImagen): string {
  return `${usuarioId}/${fotoId}.${extensionDeTipo(tipo)}`;
}

export function rutaDeEsteMiembro(ruta: string, usuarioId: string): boolean {
  const coincidencia = /^([0-9a-f-]{36})\/([0-9a-f-]{36})\.(jpg|png|webp)$/i.exec(ruta);
  if (!coincidencia) return false;
  const carpeta = coincidencia[1];
  const archivo = coincidencia[2];
  return (
    carpeta.toLowerCase() === usuarioId.toLowerCase() && esUuid(carpeta) && esUuid(archivo)
  );
}

export function nombreDeArchivo(nombre: string): string {
  const base = nombre.split(/[/\\]/).pop() ?? "foto";
  const limpio = base.replace(/[\u0000-\u001f]/g, "").trim();
  return (limpio || "foto").slice(0, 255);
}

function esHeic(archivo: File): boolean {
  const tipo = archivo.type.toLowerCase();
  const nombre = archivo.name.toLowerCase();
  return (
    tipo === "image/heic" ||
    tipo === "image/heif" ||
    nombre.endsWith(".heic") ||
    nombre.endsWith(".heif")
  );
}

export function clasificarArchivo(
  archivo: File,
): { ok: true; tipo: TipoImagen } | { ok: false; error: string } {
  if (archivo.size <= 0) {
    return { ok: false, error: "El archivo está vacío." };
  }
  if (esHeic(archivo)) {
    return {
      ok: false,
      error: "Es HEIC. Exporta una copia JPEG desde el teléfono y súbela. Aquí no se convierte.",
    };
  }
  if (archivo.size > LIMITE_BYTES) {
    return {
      ok: false,
      error: "Pesa más de 30 MB. Prueba con una copia un poco más ligera.",
    };
  }
  const tipo = archivo.type.toLowerCase();
  const nombre = archivo.name.toLowerCase();
  const tipoVacio = tipo === "" || tipo === "application/octet-stream";
  if (tipo === "image/jpeg" || tipo === "image/jpg" || tipo === "image/pjpeg") {
    return { ok: true, tipo: "image/jpeg" };
  }
  if (tipo === "image/png") return { ok: true, tipo: "image/png" };
  if (tipo === "image/webp") return { ok: true, tipo: "image/webp" };
  if (tipoVacio && (nombre.endsWith(".jpg") || nombre.endsWith(".jpeg"))) {
    return { ok: true, tipo: "image/jpeg" };
  }
  if (tipoVacio && nombre.endsWith(".png")) return { ok: true, tipo: "image/png" };
  if (tipoVacio && nombre.endsWith(".webp")) return { ok: true, tipo: "image/webp" };
  return { ok: false, error: "Solo se admiten JPEG, PNG y WEBP." };
}

export function archivoConTipo(archivo: File, tipo: TipoImagen): File {
  if (archivo.type === tipo) return archivo;
  return new File([archivo], archivo.name, { type: tipo, lastModified: archivo.lastModified });
}

export function nombreRelacion(relacion: RelacionMiembro): string {
  if (!relacion) return "Alguien de la familia";
  const fila = Array.isArray(relacion) ? relacion[0] : relacion;
  const nombre = fila?.nombre_visible?.trim();
  return nombre || "Alguien de la familia";
}

export function tituloDeFoto(foto: { titulo: string | null; nombre_archivo: string }): string {
  const titulo = foto.titulo?.trim();
  return titulo || foto.nombre_archivo;
}

export function etiquetaTipo(tipo: string): string {
  if (tipo === "image/jpeg") return "JPEG";
  if (tipo === "image/png") return "PNG";
  if (tipo === "image/webp") return "WEBP";
  return "Foto";
}

export function formatearTamano(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString("es-ES", {
    maximumFractionDigits: 1,
  })} MB`;
}

export function pieTocado(creadoEn: string, actualizadoEn: string): boolean {
  const creado = new Date(creadoEn).getTime();
  const actualizado = new Date(actualizadoEn).getTime();
  if (Number.isNaN(creado) || Number.isNaN(actualizado)) return false;
  return actualizado - creado > 1000;
}
