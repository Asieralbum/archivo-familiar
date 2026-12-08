import type { TipoFiliacion } from "@/lib/parentesco";

export const ANCHO_TARJETA = 204;
export const ALTO_TARJETA = 76;
export const SEPARACION_PAREJA = 14;
const SEPARACION_HOGAR = 40;
const SEPARACION_NIVEL = 96;
const MARGEN = 24;
export const RIEL = 18;

const PRIORIDAD: Record<TipoFiliacion, number> = {
  registrada: 0,
  adoptiva: 1,
  de_crianza: 2,
};

export type PersonaArbol = {
  id: string;
  nombre: string;
  provisional: boolean;
};

export type FiliacionArbol = {
  progenitorId: string;
  hijoId: string;
  tipo: TipoFiliacion;
};

export type UnionArbol = {
  personaAId: string;
  personaBId: string;
};

export type TarjetaArbol = {
  id: string;
  personaId: string;
  nombre: string;
  provisional: boolean;
  foco: boolean;
  x: number;
  y: number;
  ancho: number;
  alto: number;
};

export type TrazoArbol =
  | { tipo: "union"; desde: string; hasta: string }
  | { tipo: "filiacion"; padres: string[]; hijos: string[] };

export type ArbolDibujado = {
  foco: PersonaArbol | null;
  ancho: number;
  alto: number;
  tarjetas: TarjetaArbol[];
  trazos: TrazoArbol[];
  sinEnlazar: PersonaArbol[];
  conVinculo: PersonaArbol[];
  soloEnFicha: boolean;
  hayProgenitorFuera: boolean;
};

export type SegmentoArbol = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tipo: "union" | "filiacion";
};

type Hogar = {
  clave: string;
  personas: string[];
  generacion: number;
  ancho: number;
  x: number;
  y: number;
};

/** Como mucho dos progenitores. Primero la filiación registrada, luego la adoptiva, y al final la de crianza. */
export function padresDibujados(personaId: string, filiaciones: FiliacionArbol[]): string[] {
  const ordenados = filiaciones
    .filter((fila) => fila.hijoId === personaId && fila.progenitorId !== personaId)
    .slice()
    .sort(
      (a, b) =>
        PRIORIDAD[a.tipo] - PRIORIDAD[b.tipo] || a.progenitorId.localeCompare(b.progenitorId),
    );
  const vistos = new Set<string>();
  const padres: string[] = [];
  for (const fila of ordenados) {
    if (vistos.has(fila.progenitorId)) continue;
    vistos.add(fila.progenitorId);
    padres.push(fila.progenitorId);
    if (padres.length === 2) break;
  }
  return padres;
}

function compararNombres(nombres: Map<string, string>, a: string, b: string): number {
  const porNombre = (nombres.get(a) ?? "").localeCompare(nombres.get(b) ?? "", "es");
  if (porNombre !== 0) return porNombre;
  return a.localeCompare(b);
}

function anchoDe(cantidad: number): number {
  if (cantidad <= 0) return ANCHO_TARJETA;
  return cantidad * ANCHO_TARJETA + (cantidad - 1) * SEPARACION_PAREJA;
}

/**
 * Una pareja queda junta. Quien tiene varias queda en el centro, una a cada lado,
 * y no por orden alfabético: el lado lo deciden los padres, si ya están colocados.
 * Así un cónyuge no se sienta bajo los padres del otro, ni un segundo esposo
 * se mete entre los dos de un matrimonio.
 */
function ordenarHogar(
  ids: readonly string[],
  conectados: (a: string, b: string) => boolean,
  ancla: (id: string) => number | null,
  comparar: (a: string, b: string) => number,
): string[] {
  const lista = [...ids];
  if (lista.length <= 1) return lista;
  const grado = new Map(lista.map((id) => [id, 0]));
  for (let i = 0; i < lista.length; i += 1) {
    for (let j = i + 1; j < lista.length; j += 1) {
      if (!conectados(lista[i], lista[j])) continue;
      grado.set(lista[i], (grado.get(lista[i]) ?? 0) + 1);
      grado.set(lista[j], (grado.get(lista[j]) ?? 0) + 1);
    }
  }
  const porAncla = (a: string, b: string) => {
    const aa = ancla(a);
    const bb = ancla(b);
    if (aa === null && bb === null) return comparar(a, b);
    if (aa === null) return 1;
    if (bb === null) return -1;
    return aa - bb || comparar(a, b);
  };
  if (lista.length === 2) return lista.sort(porAncla);

  let hub = lista[0];
  for (const id of lista) {
    const g = grado.get(id) ?? 0;
    const gh = grado.get(hub) ?? 0;
    if (g > gh || (g === gh && comparar(id, hub) < 0)) hub = id;
  }
  const esEstrella = (grado.get(hub) ?? 0) === lista.length - 1 && (grado.get(hub) ?? 0) >= 2;
  if (!esEstrella) return lista.sort(porAncla);

  const resto = lista.filter((id) => id !== hub).sort(porAncla);
  const izquierda: string[] = [];
  const derecha: string[] = [];
  resto.forEach((id, indice) => {
    if (indice % 2 === 0) izquierda.push(id);
    else derecha.push(id);
  });
  return [...izquierda.reverse(), hub, ...derecha];
}

function vacio(): ArbolDibujado {
  return {
    foco: null,
    ancho: 0,
    alto: 0,
    tarjetas: [],
    trazos: [],
    sinEnlazar: [],
    conVinculo: [],
    soloEnFicha: false,
    hayProgenitorFuera: false,
  };
}

/**
 * Dibujo por generaciones a partir de filiaciones y uniones.
 * Los hermanos no se guardan: salen al lado porque cuelgan de los mismos padres.
 * Quien tiene varias parejas sale una vez con cada una. Cada hijo se coloca
 * bajo esa pareja, no en una barra común con las otras.
 * Un tercer progenitor, o uno de crianza cuando ya hay dos, se queda en la ficha.
 */
export function dibujarArbol(
  personas: PersonaArbol[],
  filiaciones: FiliacionArbol[],
  uniones: UnionArbol[],
  focoId: string | null,
): ArbolDibujado {
  const porId = new Map(personas.map((persona) => [persona.id, persona]));
  const nombres = new Map(personas.map((persona) => [persona.id, persona.nombre]));
  const comparar = (a: string, b: string) => compararNombres(nombres, a, b);
  const conocidas = new Set(porId.keys());

  const filas = filiaciones.filter(
    (fila) =>
      fila.progenitorId !== fila.hijoId && conocidas.has(fila.progenitorId) && conocidas.has(fila.hijoId),
  );
  const parejas = uniones.filter(
    (union) =>
      union.personaAId !== union.personaBId &&
      conocidas.has(union.personaAId) &&
      conocidas.has(union.personaBId),
  );

  const padresDe = new Map<string, string[]>();
  for (const persona of personas) {
    padresDe.set(
      persona.id,
      padresDibujados(persona.id, filas).filter((id) => conocidas.has(id)),
    );
  }
  const hijosDe = new Map<string, string[]>();
  for (const [hijo, padres] of padresDe) {
    for (const padre of padres) {
      const lista = hijosDe.get(padre) ?? [];
      lista.push(hijo);
      hijosDe.set(padre, lista);
    }
  }
  const parejasDe = new Map<string, string[]>();
  for (const union of parejas) {
    const deA = parejasDe.get(union.personaAId) ?? [];
    deA.push(union.personaBId);
    parejasDe.set(union.personaAId, deA);
    const deB = parejasDe.get(union.personaBId) ?? [];
    deB.push(union.personaAId);
    parejasDe.set(union.personaBId, deB);
  }

  const tieneVinculo = (id: string) => (padresDe.get(id)?.length ?? 0) > 0 || (hijosDe.get(id)?.length ?? 0) > 0 || (parejasDe.get(id)?.length ?? 0) > 0 || filas.some((fila) => fila.progenitorId === id || fila.hijoId === id);
  const conVinculo = personas.filter((persona) => tieneVinculo(persona.id)).sort((a, b) => comparar(a.id, b.id));
  const sinEnlazar = personas.filter((persona) => !tieneVinculo(persona.id)).sort((a, b) => comparar(a.id, b.id));

  const foco =
    (focoId && porId.get(focoId)) ||
    conVinculo[0] ||
    null;
  if (!foco) {
    return { ...vacio(), sinEnlazar, conVinculo };
  }

  const sangre = new Set<string>([foco.id]);
  const suben = [foco.id];
  while (suben.length > 0) {
    const actual = suben.pop() as string;
    for (const padre of padresDe.get(actual) ?? []) {
      if (sangre.has(padre)) continue;
      sangre.add(padre);
      suben.push(padre);
    }
  }
  let crecio = true;
  while (crecio) {
    crecio = false;
    for (const id of [...sangre]) {
      for (const hijo of hijosDe.get(id) ?? []) {
        if (sangre.has(hijo)) continue;
        sangre.add(hijo);
        crecio = true;
      }
    }
  }

  const enDibujo = new Set(sangre);
  for (const id of sangre) {
    for (const pareja of parejasDe.get(id) ?? []) enDibujo.add(pareja);
  }

  const generacion = new Map<string, number>();
  generacion.set(foco.id, 0);
  const cola = [foco.id];
  const vistos = new Set<string>([foco.id]);
  while (cola.length > 0) {
    const actual = cola.shift() as string;
    const nivel = generacion.get(actual) ?? 0;
    const pasos = [
      ...(padresDe.get(actual) ?? []).filter((id) => enDibujo.has(id)).map((id) => ({ id, nivel: nivel - 1 })),
      ...(hijosDe.get(actual) ?? []).filter((id) => enDibujo.has(id)).map((id) => ({ id, nivel: nivel + 1 })),
      ...(parejasDe.get(actual) ?? []).filter((id) => enDibujo.has(id)).map((id) => ({ id, nivel })),
    ].sort((a, b) => a.nivel - b.nivel || comparar(a.id, b.id));
    for (const paso of pasos) {
      if (!generacion.has(paso.id)) generacion.set(paso.id, paso.nivel);
      if (!vistos.has(paso.id)) {
        vistos.add(paso.id);
        cola.push(paso.id);
      }
    }
  }

  const hayProgenitorFuera = filas.some((fila) => {
    if (!enDibujo.has(fila.hijoId)) return false;
    return !(padresDe.get(fila.hijoId) ?? []).includes(fila.progenitorId);
  });

  if (enDibujo.size < 2) {
    const soloEnFicha = tieneVinculo(foco.id);
    return {
      foco,
      ancho: 0,
      alto: 0,
      tarjetas: [],
      trazos: [],
      sinEnlazar,
      conVinculo,
      soloEnFicha,
      hayProgenitorFuera,
    };
  }

  const porGeneracion = new Map<number, string[]>();
  for (const id of enDibujo) {
    const nivel = generacion.get(id);
    if (nivel === undefined) continue;
    const lista = porGeneracion.get(nivel) ?? [];
    lista.push(id);
    porGeneracion.set(nivel, lista);
  }

  const coPadres = new Set<string>();
  for (const id of enDibujo) {
    const padres = (padresDe.get(id) ?? []).filter((padre) => enDibujo.has(padre) && generacion.get(padre) === (generacion.get(id) ?? 0) - 1);
    for (let i = 0; i < padres.length; i += 1) {
      for (let j = i + 1; j < padres.length; j += 1) {
        const par = [padres[i], padres[j]].sort().join("|");
        coPadres.add(par);
      }
    }
  }
  const esPareja = new Set(parejas.map((union) => [union.personaAId, union.personaBId].sort().join("|")));
  const conectados = (a: string, b: string) => {
    const par = [a, b].sort().join("|");
    return esPareja.has(par) || coPadres.has(par);
  };
  const personaDeClave = (clave: string) => {
    const corte = clave.indexOf("@");
    return corte === -1 ? clave : clave.slice(0, corte);
  };
  const compararClave = (a: string, b: string) => comparar(personaDeClave(a), personaDeClave(b)) || a.localeCompare(b);

  const niveles = [...porGeneracion.keys()].sort((a, b) => a - b);
  const hogares: Hogar[] = [];
  const hogarDe = new Map<string, Hogar>();
  const cartasPorPersona = new Map<string, string[]>();
  for (const nivel of niveles) {
    const ids = (porGeneracion.get(nivel) ?? []).slice().sort(comparar);
    const enNivel = new Set(ids);
    const paresVistos = new Set<string>();
    const pares: [string, string][] = [];
    const anadirPar = (a: string, b: string) => {
      if (!enNivel.has(a) || !enNivel.has(b) || a === b) return;
      const clave = [a, b].sort().join("|");
      if (paresVistos.has(clave)) return;
      paresVistos.add(clave);
      pares.push([a, b]);
    };
    for (const id of ids) {
      for (const otro of parejasDe.get(id) ?? []) anadirPar(id, otro);
    }
    for (const par of coPadres) {
      const [a, b] = par.split("|");
      if (generacion.get(a) === nivel && generacion.get(b) === nivel) anadirPar(a, b);
    }
    const veces = new Map<string, number>();
    for (const [a, b] of pares) {
      veces.set(a, (veces.get(a) ?? 0) + 1);
      veces.set(b, (veces.get(b) ?? 0) + 1);
    }
    const claveDe = (persona: string, otro: string) => ((veces.get(persona) ?? 0) > 1 ? `${persona}@${otro}` : persona);
    const usado = new Set<string>();
    const crear = (claves: string[]) => {
      const hogar: Hogar = {
        clave: claves.slice().sort().join("~"),
        personas: claves,
        generacion: nivel,
        ancho: anchoDe(claves.length),
        x: MARGEN,
        y: MARGEN + niveles.indexOf(nivel) * (ALTO_TARJETA + SEPARACION_NIVEL),
      };
      hogares.push(hogar);
      for (const clave of claves) {
        hogarDe.set(clave, hogar);
        const persona = personaDeClave(clave);
        usado.add(persona);
        const lista = cartasPorPersona.get(persona) ?? [];
        lista.push(clave);
        cartasPorPersona.set(persona, lista);
      }
    };
    for (const [a, b] of pares) crear([claveDe(a, b), claveDe(b, a)]);
    for (const id of ids) {
      if (usado.has(id)) continue;
      crear([id]);
    }
  }

  const cartaDe = (persona: string, juntoA?: string): string | null => {
    const claves = cartasPorPersona.get(persona) ?? [];
    if (claves.length === 0) return null;
    if (juntoA && claves.includes(`${persona}@${juntoA}`)) return `${persona}@${juntoA}`;
    return claves[0];
  };

  const padresCarta = (hogar: Hogar): string[] => {
    const ids = new Set<string>();
    for (const clave of hogar.personas) {
      const persona = personaDeClave(clave);
      const padres = (padresDe.get(persona) ?? []).filter((padre) => enDibujo.has(padre));
      for (const padre of padres) {
        const companero = padres.find((otro) => otro !== padre);
        const carta = cartaDe(padre, companero);
        const delPadre = carta ? hogarDe.get(carta) : undefined;
        if (carta && delPadre && delPadre.generacion < hogar.generacion) ids.add(carta);
      }
    }
    return [...ids].sort();
  };

  const centroCarta = (clave: string): number | null => {
    const hogar = hogarDe.get(clave);
    if (!hogar) return null;
    const indice = hogar.personas.indexOf(clave);
    if (indice < 0) return null;
    return hogar.x + indice * (ANCHO_TARJETA + SEPARACION_PAREJA) + ANCHO_TARJETA / 2;
  };
  const anclaDe = (clave: string, nivel: number): number | null => {
    const centros: number[] = [];
    for (const padre of padresDe.get(personaDeClave(clave)) ?? []) {
      for (const carta of cartasPorPersona.get(padre) ?? []) {
        const delPadre = hogarDe.get(carta);
        if (!delPadre || delPadre.generacion >= nivel) continue;
        const centro = centroCarta(carta);
        if (centro !== null) centros.push(centro);
      }
    }
    if (centros.length === 0) return null;
    return centros.reduce((suma, centro) => suma + centro, 0) / centros.length;
  };
  const centrosDePadres = (miembros: Hogar[]): number[] => {
    const ids = new Set<string>();
    for (const hogar of miembros) {
      for (const carta of padresCarta(hogar)) ids.add(carta);
    }
    return [...ids].map((id) => centroCarta(id)).filter((centro): centro is number => centro !== null);
  };

  const gruposHijos = (hogar: Hogar): Hogar[][] => {
    const cartas = new Set(hogar.personas);
    const grupos = new Map<string, Hogar[]>();
    for (const otro of hogares) {
      if (otro.generacion !== hogar.generacion + 1) continue;
      const padres = padresCarta(otro);
      if (padres.length === 0 || !padres.every((carta) => cartas.has(carta))) continue;
      const clave = padres.join("|");
      const lista = grupos.get(clave) ?? [];
      lista.push(otro);
      grupos.set(clave, lista);
    }
    return [...grupos.values()];
  };
  const separacionEntre = (a: Hogar, b: Hogar): number => SEPARACION_HOGAR + desborde(a) + desborde(b);
  const anchoColocado = (miembros: Hogar[]): number => {
    let total = 0;
    for (let i = 0; i < miembros.length; i += 1) {
      total += miembros[i].ancho;
      if (i < miembros.length - 1) total += separacionEntre(miembros[i], miembros[i + 1]);
    }
    return total;
  };
  function desborde(hogar: Hogar): number {
    const grupos = gruposHijos(hogar);
    if (grupos.length === 0) return 0;
    let necesario = 0;
    for (let i = 0; i < grupos.length; i += 1) {
      necesario += anchoColocado(grupos[i]);
      if (i < grupos.length - 1) necesario += SEPARACION_HOGAR;
    }
    return Math.max(0, (necesario - hogar.ancho) / 2);
  }
  const colocar = (lista: Hogar[], inicio: number) => {
    let x = inicio;
    for (let i = 0; i < lista.length; i += 1) {
      lista[i].x = x;
      const siguiente = lista[i + 1];
      x += lista[i].ancho + (siguiente ? separacionEntre(lista[i], siguiente) : 0);
    }
    return x;
  };

  const compararHogar = (a: Hogar, b: Hogar) => compararClave(a.personas[0], b.personas[0]);
  niveles.forEach((nivel, indice) => {
    const deNivel = hogares.filter((hogar) => hogar.generacion === nivel);
    for (const hogar of deNivel) {
      hogar.personas = ordenarHogar(hogar.personas, (a, b) => conectados(personaDeClave(a), personaDeClave(b)), (id) => anclaDe(id, nivel), compararClave);
    }
    if (indice === 0) {
      colocar(deNivel.slice().sort(compararHogar), MARGEN);
      return;
    }

    type Grupo = { clave: string; miembros: Hogar[]; izquierda: number };
    const grupos = new Map<string, Hogar[]>();
    for (const hogar of deNivel) {
      const padres = padresCarta(hogar);
      const clave = padres.join("|") || `suelto:${hogar.clave}`;
      const lista = grupos.get(clave) ?? [];
      lista.push(hogar);
      grupos.set(clave, lista);
    }
    const listaGrupos: Grupo[] = [];
    for (const [clave, miembros] of grupos) {
      miembros.sort(compararHogar);
      const ancho = anchoColocado(miembros);
      const centros = centrosDePadres(miembros);
      const centro = centros.length
        ? centros.reduce((suma, punto) => suma + punto, 0) / centros.length
        : MARGEN + ancho / 2;
      listaGrupos.push({ clave, miembros, izquierda: centro - ancho / 2 });
    }
    listaGrupos.sort((a, b) => a.izquierda - b.izquierda || a.clave.localeCompare(b.clave));
    let limite = MARGEN;
    for (let indiceGrupo = 0; indiceGrupo < listaGrupos.length; indiceGrupo += 1) {
      const grupo = listaGrupos[indiceGrupo];
      const inicio = Math.max(Math.round(grupo.izquierda), limite);
      const fin = colocar(grupo.miembros, inicio);
      const siguiente = listaGrupos[indiceGrupo + 1]?.miembros[0];
      const ultimo = grupo.miembros[grupo.miembros.length - 1];
      limite = fin + (siguiente && ultimo ? separacionEntre(ultimo, siguiente) : 0);
    }
  });

  const tarjetas: TarjetaArbol[] = [];
  for (const hogar of hogares) {
    hogar.personas.forEach((clave, indice) => {
      const persona = porId.get(personaDeClave(clave));
      if (!persona) return;
      tarjetas.push({
        id: clave,
        personaId: persona.id,
        nombre: persona.nombre,
        provisional: persona.provisional,
        foco: persona.id === foco.id,
        x: hogar.x + indice * (ANCHO_TARJETA + SEPARACION_PAREJA),
        y: hogar.y,
        ancho: ANCHO_TARJETA,
        alto: ALTO_TARJETA,
      });
    });
  }

  const trazos: TrazoArbol[] = [];
  for (const hogar of hogares) {
    for (let i = 0; i < hogar.personas.length; i += 1) {
      for (let j = i + 1; j < hogar.personas.length; j += 1) {
        const par = [personaDeClave(hogar.personas[i]), personaDeClave(hogar.personas[j])].sort().join("|");
        if (!esPareja.has(par)) continue;
        if (j !== i + 1) continue;
        trazos.push({ tipo: "union", desde: hogar.personas[i], hasta: hogar.personas[j] });
      }
    }
  }

  const hijosPorPadres = new Map<string, string[]>();
  for (const id of enDibujo) {
    const padres = (padresDe.get(id) ?? []).filter((padre) => enDibujo.has(padre));
    if (padres.length === 0) continue;
    const cartas = padres
      .map((padre) => cartaDe(padre, padres.find((otro) => otro !== padre)))
      .filter((carta): carta is string => Boolean(carta))
      .sort();
    if (cartas.length === 0) continue;
    const hijo = (cartasPorPersona.get(id) ?? [id]).includes(id) ? id : (cartasPorPersona.get(id)?.[0] ?? id);
    const clave = cartas.join("|");
    const lista = hijosPorPadres.get(clave) ?? [];
    lista.push(hijo);
    hijosPorPadres.set(clave, lista);
  }
  for (const [clave, hijos] of hijosPorPadres) {
    trazos.push({ tipo: "filiacion", padres: clave.split("|"), hijos: hijos.sort(compararClave) });
  }

  const derecha = tarjetas.reduce((maximo, tarjeta) => Math.max(maximo, tarjeta.x + tarjeta.ancho), 0);
  const abajo = tarjetas.reduce((maximo, tarjeta) => Math.max(maximo, tarjeta.y + tarjeta.alto), 0);

  return {
    foco,
    ancho: derecha + MARGEN,
    alto: abajo + MARGEN,
    tarjetas,
    trazos,
    sinEnlazar,
    conVinculo,
    soloEnFicha: false,
    hayProgenitorFuera,
  };
}

export function segmentosDeArbol(arbol: Pick<ArbolDibujado, "tarjetas" | "trazos">): SegmentoArbol[] {
  const porId = new Map(arbol.tarjetas.map((tarjeta) => [tarjeta.id, tarjeta]));
  const segmentos: SegmentoArbol[] = [];
  let codos = 0;

  for (const trazo of arbol.trazos) {
    if (trazo.tipo === "union") {
      const a = porId.get(trazo.desde);
      const b = porId.get(trazo.hasta);
      if (!a || !b) continue;
      const izquierda = a.x <= b.x ? a : b;
      const derecha = a.x <= b.x ? b : a;
      const y = izquierda.y + izquierda.alto / 2;
      segmentos.push({
        x1: izquierda.x + izquierda.ancho,
        y1: y,
        x2: derecha.x,
        y2: y,
        tipo: "union",
      });
      continue;
    }

    const padres = trazo.padres.map((id) => porId.get(id)).filter((tarjeta): tarjeta is TarjetaArbol => Boolean(tarjeta));
    const hijos = trazo.hijos.map((id) => porId.get(id)).filter((tarjeta): tarjeta is TarjetaArbol => Boolean(tarjeta));
    if (padres.length === 0 || hijos.length === 0) continue;
    const yPadres = Math.max(...padres.map((tarjeta) => tarjeta.y + tarjeta.alto)) + RIEL;
    const yHijos = Math.min(...hijos.map((tarjeta) => tarjeta.y)) - RIEL;
    const centrosPadres = padres.map((tarjeta) => tarjeta.x + tarjeta.ancho / 2).sort((a, b) => a - b);
    const centrosHijos = hijos.map((tarjeta) => tarjeta.x + tarjeta.ancho / 2).sort((a, b) => a - b);
    const izquierdaHijos = centrosHijos[0];
    const derechaHijos = centrosHijos[centrosHijos.length - 1];
    for (const tarjeta of padres) {
      const centro = tarjeta.x + tarjeta.ancho / 2;
      segmentos.push({ x1: centro, y1: tarjeta.y + tarjeta.alto, x2: centro, y2: yPadres, tipo: "filiacion" });
    }
    if (centrosPadres.length > 1) {
      segmentos.push({
        x1: centrosPadres[0],
        y1: yPadres,
        x2: centrosPadres[centrosPadres.length - 1],
        y2: yPadres,
        tipo: "filiacion",
      });
    }
    if (derechaHijos !== izquierdaHijos) {
      segmentos.push({ x1: izquierdaHijos, y1: yHijos, x2: derechaHijos, y2: yHijos, tipo: "filiacion" });
    }
    for (const tarjeta of hijos) {
      const centro = tarjeta.x + tarjeta.ancho / 2;
      segmentos.push({ x1: centro, y1: yHijos, x2: centro, y2: tarjeta.y, tipo: "filiacion" });
    }
    const origen = (centrosPadres[0] + centrosPadres[centrosPadres.length - 1]) / 2;
    const cubreASusHijos = origen >= izquierdaHijos - 0.5 && origen <= derechaHijos + 0.5;
    if (cubreASusHijos) {
      segmentos.push({ x1: origen, y1: yPadres, x2: origen, y2: yHijos, tipo: "filiacion" });
      continue;
    }
    // La pareja no cae encima de sus hijos. El codo va por arriba de la barra
    // de los hijos, y no se alarga hasta la otra pareja.
    const haciaLaDerecha = origen < izquierdaHijos;
    const salida = haciaLaDerecha ? centrosPadres[centrosPadres.length - 1] : centrosPadres[0];
    const llegada = haciaLaDerecha ? izquierdaHijos : derechaHijos;
    const yCodo = Math.min(yPadres + 8 + codos * 8, yHijos - 4);
    codos += 1;
    segmentos.push({ x1: salida, y1: yPadres, x2: salida, y2: yCodo, tipo: "filiacion" });
    if (salida !== llegada) {
      segmentos.push({ x1: salida, y1: yCodo, x2: llegada, y2: yCodo, tipo: "filiacion" });
    }
    segmentos.push({ x1: llegada, y1: yCodo, x2: llegada, y2: yHijos, tipo: "filiacion" });
  }

  return segmentos;
}
