export type OrdenFotos = "fecha" | "persona" | "lugar";

export type FilaOrden = {
  id: string;
  anio: number | null;
  mes: number | null;
  dia: number | null;
  creado: string;
  lugar: string | null;
  persona: string | null;
};

export function leerOrden(valor: string): OrdenFotos {
  if (valor === "persona" || valor === "lugar") return valor;
  return "fecha";
}

export function textoDelOrden(orden: OrdenFotos): { frase: string; grupo: string } {
  if (orden === "persona") {
    return { frase: "Las que no tienen persona van al final.", grupo: "Sin persona" };
  }
  if (orden === "lugar") {
    return { frase: "Las que no tienen lugar van al final.", grupo: "Sin lugar" };
  }
  return { frase: "Las que no tienen fecha van al final.", grupo: "Sin fecha" };
}

export function leFaltaElDato(orden: OrdenFotos, fila: FilaOrden): boolean {
  if (orden === "persona") return !fila.persona?.trim();
  if (orden === "lugar") return !fila.lugar?.trim();
  return fila.anio === null;
}

function compararFecha(a: FilaOrden, b: FilaOrden): number {
  const campos = ["anio", "mes", "dia"] as const;
  for (const campo of campos) {
    const va = a[campo];
    const vb = b[campo];
    if (va === null && vb === null) continue;
    if (va === null) return 1;
    if (vb === null) return -1;
    if (va !== vb) return va - vb;
  }
  if (a.creado !== b.creado) return a.creado < b.creado ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function ordenarFotos<T extends FilaOrden>(filas: readonly T[], orden: OrdenFotos): T[] {
  return [...filas].sort((a, b) => {
    const faltaA = leFaltaElDato(orden, a);
    const faltaB = leFaltaElDato(orden, b);
    if (faltaA !== faltaB) return faltaA ? 1 : -1;
    if (!faltaA && orden === "lugar") {
      const comparado = a.lugar!.localeCompare(b.lugar!, "es", { sensitivity: "base" });
      if (comparado !== 0) return comparado;
    }
    if (!faltaA && orden === "persona") {
      const comparado = a.persona!.localeCompare(b.persona!, "es", { sensitivity: "base" });
      if (comparado !== 0) return comparado;
    }
    return compararFecha(a, b);
  });
}
