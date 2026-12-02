export type OpinionRetrato = {
  personaId: string;
  estado: "aceptada" | "provisional" | "descartada";
};

export type MarcaRetrato = {
  fotoId: string;
  clase: "foto" | "punto";
  orden: string;
  opiniones: OpinionRetrato[];
};

function esDeEsaPersona(marca: MarcaRetrato, personaId: string): boolean {
  const vivas = marca.opiniones.filter((opinion) => opinion.estado !== "descartada");
  if (vivas.length === 0) return false;
  return vivas.every((opinion) => opinion.personaId === personaId);
}

function tieneAceptada(marca: MarcaRetrato, personaId: string): boolean {
  return marca.opiniones.some((opinion) => opinion.personaId === personaId && opinion.estado === "aceptada");
}

/**
 * Una foto sirve de retrato si la foto entera está a nombre de esa persona.
 * Un punto no cuenta. Si la foto entera nombra a más de una persona, tampoco.
 * Entre varias, manda la ya aceptada; si hay más de una, la más reciente.
 */
export function elegirRetratos(personaIds: string[], marcas: MarcaRetrato[]): Record<string, string> {
  const enteras = marcas.filter((marca) => marca.clase === "foto");
  const retratos: Record<string, string> = {};
  for (const personaId of personaIds) {
    const candidatas = enteras.filter((marca) => esDeEsaPersona(marca, personaId));
    candidatas.sort((a, b) => {
      const porEstado = Number(tieneAceptada(b, personaId)) - Number(tieneAceptada(a, personaId));
      if (porEstado !== 0) return porEstado;
      return b.orden.localeCompare(a.orden);
    });
    if (candidatas[0]) retratos[personaId] = candidatas[0].fotoId;
  }
  return retratos;
}
