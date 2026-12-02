export type ClaseMarca = "foto" | "punto";
export type EstadoMarca = "activo" | "descartado";
export type EstadoOpinion = "provisional" | "aceptada" | "descartada";

export type Opinion = {
  id: string;
  estado: EstadoOpinion;
  personaId: string;
  nombre: string;
  provisional: boolean;
  autor: string;
  autorId: string;
};

export type Marca = {
  id: string;
  clase: ClaseMarca;
  x: number;
  y: number;
  estado: EstadoMarca;
  opiniones: Opinion[];
  repetida: boolean;
};

export type PersonaResumen = {
  id: string;
  nombre: string;
  provisional: boolean;
};

export function nombrePersona(fila: {
  nombre: string | null;
  apellidos: string | null;
  nombre_familiar: string | null;
}): string {
  const familiar = fila.nombre_familiar?.trim();
  if (familiar) return familiar;
  const civil = [fila.nombre, fila.apellidos]
    .map((parte) => parte?.trim())
    .filter((parte): parte is string => Boolean(parte))
    .join(" ");
  return civil || "Sin nombre";
}

export function opinionesVivas(opiniones: Opinion[]): Opinion[] {
  return opiniones.filter((opinion) => opinion.estado !== "descartada");
}

export function rotuloDeMarca(opiniones: Opinion[]): string {
  const vivas = opinionesVivas(opiniones);
  const aceptada = vivas.find((opinion) => opinion.estado === "aceptada");
  const personas = new Set(vivas.map((opinion) => opinion.personaId));
  if (aceptada && personas.size === 1) return aceptada.nombre;
  if (aceptada) return `${aceptada.nombre}?`;
  if (vivas.length === 1) return `${vivas[0].nombre}?`;
  if (vivas.length > 1) return "Sin acuerdo";
  return "Sin nombre";
}

export function fraseDeMarca(opiniones: Opinion[]): string {
  const vivas = opinionesVivas(opiniones);
  if (vivas.length === 0) return "Esta marca todavía no tiene nombre.";
  const aceptada = vivas.find((opinion) => opinion.estado === "aceptada");
  const resto = vivas.filter((opinion) => opinion !== aceptada);
  if (aceptada && resto.length === 0) {
    return `${aceptada.nombre}, según ${aceptada.autor}.`;
  }
  if (!aceptada) {
    const voces = vivas.map((opinion) => `${opinion.nombre}, según ${opinion.autor}`).join(". ");
    return `${voces}. En duda.`;
  }
  const otras = resto.map((opinion) => `${opinion.autor} cree que es ${opinion.nombre}`).join(". ");
  return `${aceptada.nombre}, según ${aceptada.autor}. ${otras}.`;
}

export function lineaDeNombres(rotulos: string[]): string | null {
  const utiles = rotulos.filter((rotulo) => rotulo !== "Sin nombre");
  if (utiles.length === 0) return null;
  return utiles.join(" · ");
}

export function fraccion(valor: number): number | null {
  if (!Number.isFinite(valor)) return null;
  const redondeada = Math.round(valor * 1_000_000) / 1_000_000;
  if (redondeada < 0 || redondeada > 1) return null;
  return redondeada;
}
