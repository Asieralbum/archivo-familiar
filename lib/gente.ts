export const GENTE_MINIMA = 1;
export const GENTE_MAXIMA = 99;

export function leerCuantaGente(
  valor: unknown,
): { ok: true; valor: number | null } | { ok: false; error: string } {
  if (typeof valor !== "string") return { ok: true, valor: null };
  const limpio = valor.trim();
  if (!limpio) return { ok: true, valor: null };
  if (!/^\d{1,2}$/.test(limpio)) {
    return { ok: false, error: "Cuánta gente sale se escribe con un número, o se deja en blanco." };
  }
  const numero = Number(limpio);
  if (numero < GENTE_MINIMA || numero > GENTE_MAXIMA) {
    return {
      ok: false,
      error: "Cuánta gente sale tiene que estar entre 1 y 99, o quedarse en blanco.",
    };
  }
  return { ok: true, valor: numero };
}

export function faltaColumnaDeGente(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const texto = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return (
    texto.includes("cuanta_gente") &&
    (texto.includes("pgrst204") ||
      texto.includes("42703") ||
      texto.includes("does not exist") ||
      texto.includes("schema cache") ||
      texto.includes("could not find"))
  );
}

export function numeroGuardado(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isInteger(valor)) {
    return valor >= GENTE_MINIMA && valor <= GENTE_MAXIMA ? valor : null;
  }
  if (typeof valor === "string" && /^\d{1,2}$/.test(valor)) {
    const numero = Number(valor);
    return numero >= GENTE_MINIMA && numero <= GENTE_MAXIMA ? numero : null;
  }
  return null;
}
