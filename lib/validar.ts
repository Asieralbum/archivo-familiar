import {
  ANIO_MAXIMO,
  ANIO_MINIMO,
  fechaParcialValida,
  type FechaParcial,
} from "@/lib/fechas";

export type TextoOpcional =
  | { ok: true; valor: string | null }
  | { ok: false; error: string };

export type FechaLeida =
  | { ok: true; fecha: FechaParcial }
  | { ok: false; error: string };

function enteroOVacio(texto: string): number | null | undefined {
  const limpio = texto.trim();
  if (!limpio) return null;
  if (!/^\d{1,4}$/.test(limpio)) return undefined;
  return Number(limpio);
}

export function leerTextoOpcional(
  valor: FormDataEntryValue | null,
  maximo: number,
  etiqueta: string,
  conservarSaltos = false,
): TextoOpcional {
  if (typeof valor !== "string") return { ok: true, valor: null };
  const normalizado = conservarSaltos ? valor.replace(/\r\n/g, "\n") : valor.replace(/[ \t\f\v]+/g, " ");
  const limpio = conservarSaltos ? normalizado.trim() : normalizado.replace(/\s+/g, " ").trim();
  if (!limpio) return { ok: true, valor: null };
  if (limpio.includes("\u0000")) {
    return { ok: false, error: `${etiqueta} tiene un carácter que no se puede guardar.` };
  }
  if (limpio.length > maximo) {
    return { ok: false, error: `${etiqueta} puede tener hasta ${maximo} caracteres.` };
  }
  return { ok: true, valor: limpio };
}

export function leerFechaDeFormulario(anio: string, mes: string, dia: string): FechaLeida {
  const anioNumero = enteroOVacio(anio);
  const mesNumero = enteroOVacio(mes);
  const diaNumero = enteroOVacio(dia);
  if (anioNumero === undefined || mesNumero === undefined || diaNumero === undefined) {
    return { ok: false, error: "La fecha solo admite números." };
  }
  const fecha: FechaParcial = {
    anio: anioNumero,
    mes: mesNumero,
    dia: diaNumero,
  };
  if (!fechaParcialValida(fecha)) {
    if (anioNumero !== null && (anioNumero < ANIO_MINIMO || anioNumero > ANIO_MAXIMO)) {
      return {
        ok: false,
        error: `El año tiene que estar entre ${ANIO_MINIMO} y ${ANIO_MAXIMO}, o quedarse en blanco.`,
      };
    }
    return {
      ok: false,
      error: "Esa fecha no existe. Puedes dejar en blanco el día o el mes si no se saben.",
    };
  }
  return { ok: true, fecha };
}

export function leerCorreo(valor: string): string | null {
  const correo = valor.trim().toLowerCase();
  if (correo.length < 3 || correo.length > 320) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return null;
  return correo;
}

export function leerNombreVisible(valor: string): string | null {
  const nombre = valor.replace(/\s+/g, " ").trim();
  if (nombre.length < 1 || nombre.length > 80) return null;
  if (/[\u0000-\u001f]/.test(nombre)) return null;
  return nombre;
}

export function esUuid(valor: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    valor,
  );
}
