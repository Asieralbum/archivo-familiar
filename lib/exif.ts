import { fechaDesdeTextoExif, type FechaParcial } from "@/lib/fechas";

export type Orientacion = 0 | 90 | 180 | 270;

export type MetadatosFoto = {
  orientacion: Orientacion;
  fecha: FechaParcial | null;
};

const VACIO: MetadatosFoto = { orientacion: 0, fecha: null };

type Orden = "little" | "big";

function cabe(vista: DataView, offset: number, bytes: number, fin: number): boolean {
  return offset >= 0 && bytes >= 0 && offset + bytes <= fin && offset + bytes <= vista.byteLength;
}

function u16(vista: DataView, offset: number, orden: Orden): number {
  return vista.getUint16(offset, orden === "little");
}

function u32(vista: DataView, offset: number, orden: Orden): number {
  return vista.getUint32(offset, orden === "little");
}

function orientacionDesdeExif(valor: number): Orientacion {
  if (valor === 3 || valor === 4) return 180;
  if (valor === 5 || valor === 6) return 90;
  if (valor === 7 || valor === 8) return 270;
  return 0;
}

function leerAscii(
  vista: DataView,
  tiff: number,
  entrada: number,
  cuenta: number,
  orden: Orden,
  fin: number,
): string | null {
  const inicio = cuenta <= 4 ? entrada + 8 : tiff + u32(vista, entrada + 8, orden);
  if (!cabe(vista, inicio, cuenta, fin)) return null;
  let texto = "";
  for (let i = 0; i < cuenta; i += 1) {
    const codigo = vista.getUint8(inicio + i);
    if (codigo === 0) break;
    if (codigo < 32 || codigo > 126) return null;
    texto += String.fromCharCode(codigo);
  }
  return texto;
}

function leerIfd(
  vista: DataView,
  tiff: number,
  ifd: number,
  orden: Orden,
  fin: number,
): { orientacion?: number; exif?: number; fechas: Partial<Record<number, string>> } | null {
  if (!cabe(vista, ifd, 2, fin) || ifd < tiff) return null;
  const entradas = u16(vista, ifd, orden);
  if (entradas > 80) return null;
  const fechas: Partial<Record<number, string>> = {};
  let orientacion: number | undefined;
  let exif: number | undefined;
  for (let i = 0; i < entradas; i += 1) {
    const entrada = ifd + 2 + i * 12;
    if (!cabe(vista, entrada, 12, fin)) return null;
    const etiqueta = u16(vista, entrada, orden);
    const tipo = u16(vista, entrada + 2, orden);
    const cuenta = u32(vista, entrada + 4, orden);
    if (etiqueta === 0x0112 && tipo === 3 && cuenta === 1) {
      orientacion = u16(vista, entrada + 8, orden);
    } else if (etiqueta === 0x8769 && tipo === 4 && cuenta === 1) {
      exif = u32(vista, entrada + 8, orden);
    } else if (
      (etiqueta === 0x0132 || etiqueta === 0x9003 || etiqueta === 0x9004) &&
      tipo === 2 &&
      cuenta >= 10 &&
      cuenta <= 32
    ) {
      const texto = leerAscii(vista, tiff, entrada, cuenta, orden, fin);
      if (texto) fechas[etiqueta] = texto;
    }
  }
  return { orientacion, exif, fechas };
}

function inicioTiff(vista: DataView, desde: number, fin: number): number | null {
  const firma = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  const limite = Math.min(fin - firma.length, desde + 16);
  for (let i = desde; i <= limite; i += 1) {
    let coincide = true;
    for (let j = 0; j < firma.length; j += 1) {
      if (vista.getUint8(i + j) !== firma[j]) {
        coincide = false;
        break;
      }
    }
    if (coincide) return i + firma.length;
  }
  return null;
}

function leerApp1(vista: DataView, inicio: number, fin: number): MetadatosFoto | null {
  const tiff = inicioTiff(vista, inicio, fin);
  if (tiff === null || !cabe(vista, tiff, 8, fin)) return null;
  const marca = vista.getUint16(tiff);
  const orden: Orden | null = marca === 0x4949 ? "little" : marca === 0x4d4d ? "big" : null;
  if (!orden || u16(vista, tiff + 2, orden) !== 42) return null;
  const ifd0 = tiff + u32(vista, tiff + 4, orden);
  const primero = leerIfd(vista, tiff, ifd0, orden, fin);
  if (!primero) return null;
  const fechas = { ...primero.fechas };
  if (primero.exif !== undefined) {
    const segundo = leerIfd(vista, tiff, tiff + primero.exif, orden, fin);
    if (segundo) Object.assign(fechas, segundo.fechas);
  }
  const texto = fechas[0x9003] ?? fechas[0x9004] ?? fechas[0x0132] ?? null;
  return {
    orientacion: orientacionDesdeExif(primero.orientacion ?? 1),
    fecha: texto ? fechaDesdeTextoExif(texto) : null,
  };
}

/**
 * Lee orientación y fecha de un JPEG sin escribir en el búfer.
 * PNG y WEBP, o un JPEG sin EXIF, devuelven null.
 */
export function leerExifJpeg(buffer: ArrayBuffer): MetadatosFoto | null {
  try {
    const vista = new DataView(buffer);
    if (vista.byteLength < 4 || vista.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    let marcadores = 0;
    while (offset + 4 < vista.byteLength && marcadores < 40) {
      marcadores += 1;
      if (vista.getUint8(offset) !== 0xff) return null;
      const marcador = vista.getUint8(offset + 1);
      if (marcador === 0xd9 || marcador === 0xda) break;
      if (marcador === 0x00 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd8)) {
        offset += 2;
        continue;
      }
      const longitud = vista.getUint16(offset + 2);
      if (longitud < 2 || offset + 2 + longitud > vista.byteLength) return null;
      if (marcador === 0xe1) {
        const leido = leerApp1(vista, offset + 4, offset + 2 + longitud);
        if (leido) return leido;
      }
      offset += 2 + longitud;
    }
    return null;
  } catch {
    return null;
  }
}

export function metadatosOVacios(buffer: ArrayBuffer): MetadatosFoto {
  return leerExifJpeg(buffer) ?? VACIO;
}
