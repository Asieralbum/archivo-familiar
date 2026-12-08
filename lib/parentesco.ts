import { ANIO_MAXIMO, ANIO_MINIMO } from "@/lib/fechas";

export type TipoFiliacion = "registrada" | "adoptiva" | "de_crianza";
export type TipoUnion = "matrimonio" | "pareja" | "otro";

export type EnlacePadre = {
  progenitorId: string;
  hijoId: string;
};

export const AVISO_TABLA_PARENTESCO =
  "Falta preparar el parentesco en Supabase. Hay que ejecutar una vez el SQL de padres y parejas.";

const TIPOS_FILIACION = new Set<TipoFiliacion>(["registrada", "adoptiva", "de_crianza"]);
const TIPOS_UNION = new Set<TipoUnion>(["matrimonio", "pareja", "otro"]);

export function esTipoFiliacion(valor: string): valor is TipoFiliacion {
  return TIPOS_FILIACION.has(valor as TipoFiliacion);
}

export function esTipoUnion(valor: string): valor is TipoUnion {
  return TIPOS_UNION.has(valor as TipoUnion);
}

export function detalleDeFiliacion(tipo: TipoFiliacion): string | null {
  if (tipo === "adoptiva") return "Adoptivo";
  if (tipo === "de_crianza") return "De crianza";
  return null;
}

export function textoDeUnion(tipo: TipoUnion): string {
  if (tipo === "matrimonio") return "Matrimonio";
  if (tipo === "otro") return "Otro vínculo";
  return "Pareja";
}

/** Un año vacío es null. Un año fuera de 1800–2100 no vale. */
export function anioDeTexto(texto: string): number | null | "invalido" {
  const limpio = texto.trim();
  if (!limpio) return null;
  if (!/^\d{4}$/.test(limpio)) return "invalido";
  const anio = Number(limpio);
  if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) return "invalido";
  return anio;
}

export function textoDeAnios(inicio: number | null, fin: number | null): string | null {
  if (inicio !== null && fin !== null) return `${inicio}–${fin}`;
  if (inicio !== null) return `desde ${inicio}`;
  if (fin !== null) return `hasta ${fin}`;
  return null;
}

/**
 * Añadir este progenitor cerraría un círculo si el progenitor ya está
 * por debajo del hijo, o si son la misma ficha.
 * Se recorre de progenitor a hijo. Los hermanos no entran aquí.
 */
export function cierraCiclo(enlaces: EnlacePadre[], progenitorId: string, hijoId: string): boolean {
  if (progenitorId === hijoId) return true;
  const hijosDe = new Map<string, string[]>();
  for (const enlace of enlaces) {
    const lista = hijosDe.get(enlace.progenitorId) ?? [];
    lista.push(enlace.hijoId);
    hijosDe.set(enlace.progenitorId, lista);
  }
  const vistos = new Set<string>();
  const pila = [hijoId];
  while (pila.length > 0) {
    const actual = pila.pop() as string;
    if (actual === progenitorId) return true;
    if (vistos.has(actual)) continue;
    vistos.add(actual);
    for (const hijo of hijosDe.get(actual) ?? []) pila.push(hijo);
  }
  return false;
}

export type HermanoCalculado = {
  id: string;
  compartidos: string[];
};

/** Hermanos: otra ficha que comparte al menos un progenitor. No se guardan. */
export function hermanosDe(personaId: string, enlaces: EnlacePadre[]): HermanoCalculado[] {
  const padresDe = new Map<string, Set<string>>();
  for (const enlace of enlaces) {
    const padres = padresDe.get(enlace.hijoId) ?? new Set<string>();
    padres.add(enlace.progenitorId);
    padresDe.set(enlace.hijoId, padres);
  }
  const misPadres = padresDe.get(personaId);
  if (!misPadres || misPadres.size === 0) return [];

  const resultado: HermanoCalculado[] = [];
  for (const [hijo, padres] of padresDe) {
    if (hijo === personaId) continue;
    const compartidos = [...misPadres].filter((padre) => padres.has(padre)).sort();
    if (compartidos.length === 0) continue;
    resultado.push({ id: hijo, compartidos });
  }
  resultado.sort((a, b) => a.id.localeCompare(b.id));
  return resultado;
}

export function esMedioHermano(compartidos: number): boolean {
  return compartidos === 1;
}

/** La pareja con la que esta ficha tuvo a ese hijo: el otro progenitor, si es una de sus parejas. */
export function parejasDelHijo(
  hijoId: string,
  personaId: string,
  enlaces: readonly EnlacePadre[],
  parejas: readonly string[],
): string[] {
  const otros = new Set(
    enlaces
      .filter((enlace) => enlace.hijoId === hijoId && enlace.progenitorId !== personaId)
      .map((enlace) => enlace.progenitorId),
  );
  return parejas.filter((id) => id !== personaId && otros.has(id));
}

function listaDeNombres(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]}`;
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export function fraseDeHermano(medio: boolean, progenitores: string[]): string {
  const quienes = listaDeNombres(progenitores.filter((nombre) => nombre.trim().length > 0));
  if (medio) return quienes ? `Medio hermano. Solo comparten a ${quienes}.` : "Medio hermano.";
  return quienes ? `Hermano. Comparten a ${quienes}.` : "Hermano.";
}

export function faltaTablaDeParentesco(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const texto = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return (
    texto.includes("pgrst205") ||
    texto.includes("42p01") ||
    texto.includes("schema cache") ||
    texto.includes("does not exist") ||
    texto.includes("could not find")
  );
}
