import type { FechaParcial } from "@/lib/fechas";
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
  nacimiento?: FechaParcial | null;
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

function tieneNacimiento(fecha: FechaParcial | null | undefined): fecha is FechaParcial {
  return Boolean(fecha && (fecha.anio !== null || fecha.mes !== null || fecha.dia !== null));
}

/** De mayor a menor. Sin fecha, al final. A igual fecha, o sin ella, por el nombre. */
function compararNacimiento(
  fechas: Map<string, FechaParcial | null>,
  nombres: Map<string, string>,
  a: string,
  b: string,
): number {
  const fa = fechas.get(a) ?? null;
  const fb = fechas.get(b) ?? null;
  const ta = tieneNacimiento(fa);
  const tb = tieneNacimiento(fb);
  if (ta !== tb) return ta ? -1 : 1;
  if (ta && tb) {
    const partes: (keyof FechaParcial)[] = ["anio", "mes", "dia"];
    for (const parte of partes) {
      const va = fa[parte];
      const vb = fb[parte];
      if (va !== null && vb !== null && va !== vb) return va - vb;
    }
  }
  return compararNombres(nombres, a, b);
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
 * Los hermanos no se guardan: salen al lado porque cuelgan de los mismos padres,
 * de mayor a menor. Quien no tiene fecha de nacimiento va al final, y entre ellos por el nombre.
 * Quien tiene varias parejas queda en el centro, una a cada lado. Cada hijo se coloca
 * bajo los padres con los que consta, no bajo las otras parejas.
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
  const fechas = new Map(personas.map((persona) => [persona.id, persona.nacimiento ?? null]));
  const comparar = (a: string, b: string) => compararNombres(nombres, a, b);
  const porEdad = (a: string, b: string) => compararNacimiento(fechas, nombres, a, b);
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

  const niveles = [...porGeneracion.keys()].sort((a, b) => a - b);
  const hogares: Hogar[] = [];
  const hogarDe = new Map<string, Hogar>();
  for (const nivel of niveles) {
    const ids = (porGeneracion.get(nivel) ?? []).slice().sort(comparar);
    const resto = new Set(ids);
    for (const id of ids) {
      if (!resto.has(id)) continue;
      const personasHogar: string[] = [];
      const pila = [id];
      resto.delete(id);
      while (pila.length > 0) {
        const actual = pila.pop() as string;
        personasHogar.push(actual);
        for (const otro of [...resto]) {
          if (!conectados(actual, otro)) continue;
          resto.delete(otro);
          pila.push(otro);
        }
      }
      personasHogar.sort(comparar);
      const hogar: Hogar = {
        clave: personasHogar.join("~"),
        personas: personasHogar,
        generacion: nivel,
        ancho: anchoDe(personasHogar.length),
        x: MARGEN,
        y: MARGEN + niveles.indexOf(nivel) * (ALTO_TARJETA + SEPARACION_NIVEL),
      };
      hogares.push(hogar);
      for (const persona of personasHogar) hogarDe.set(persona, hogar);
    }
  }

  const padresPersona = (hogar: Hogar): string[] => {
    const ids = new Set<string>();
    for (const persona of hogar.personas) {
      for (const padre of padresDe.get(persona) ?? []) {
        const delPadre = hogarDe.get(padre);
        if (delPadre && delPadre.generacion < hogar.generacion) ids.add(padre);
      }
    }
    return [...ids].sort();
  };

  const centroPersona = (id: string): number | null => {
    const hogar = hogarDe.get(id);
    if (!hogar) return null;
    const indice = hogar.personas.indexOf(id);
    if (indice < 0) return null;
    return hogar.x + indice * (ANCHO_TARJETA + SEPARACION_PAREJA) + ANCHO_TARJETA / 2;
  };
  const anclaDe = (id: string, nivel: number): number | null => {
    const centros = (padresDe.get(id) ?? [])
      .filter((padre) => (hogarDe.get(padre)?.generacion ?? nivel) < nivel)
      .map((padre) => centroPersona(padre))
      .filter((centro): centro is number => centro !== null);
    if (centros.length === 0) return null;
    return centros.reduce((suma, centro) => suma + centro, 0) / centros.length;
  };
  const centrosDePadres = (miembros: Hogar[]): number[] => {
    const ids = new Set<string>();
    for (const hogar of miembros) {
      for (const persona of hogar.personas) {
        for (const padre of padresDe.get(persona) ?? []) {
          const delPadre = hogarDe.get(padre);
          if (delPadre && delPadre.generacion < hogar.generacion) ids.add(padre);
        }
      }
    }
    return [...ids].map((id) => centroPersona(id)).filter((centro): centro is number => centro !== null);
  };

  const quienCuenta = (hogar: Hogar, todos: Hogar[]): string => {
    const candidatos = hogar.personas.filter((id) => sangre.has(id));
    const lista = candidatos.length > 0 ? candidatos : hogar.personas;
    if (lista.length === 1) return lista[0];
    const otros = new Set(todos.filter((item) => item !== hogar).flatMap((item) => item.personas));
    const compartido = lista.find((id) => {
      const padres = new Set(padresDe.get(id) ?? []);
      if (padres.size === 0) return false;
      for (const otro of otros) {
        if ((padresDe.get(otro) ?? []).some((padre) => padres.has(padre))) return true;
      }
      return false;
    });
    return compartido ?? lista[0];
  };
  const compararHogar = (a: Hogar, b: Hogar, todos: Hogar[]) => porEdad(quienCuenta(a, todos), quienCuenta(b, todos));
  niveles.forEach((nivel, indice) => {
    const deNivel = hogares.filter((hogar) => hogar.generacion === nivel);
    for (const hogar of deNivel) {
      hogar.personas = ordenarHogar(hogar.personas, conectados, (id) => anclaDe(id, nivel), comparar);
    }
    if (indice === 0) {
      let x = MARGEN;
      for (const hogar of deNivel.slice().sort((a, b) => compararHogar(a, b, deNivel))) {
        hogar.x = x;
        x += hogar.ancho + SEPARACION_HOGAR;
      }
      return;
    }

    type Grupo = { clave: string; miembros: Hogar[]; izquierda: number };
    const grupos = new Map<string, Hogar[]>();
    for (const hogar of deNivel) {
      const padres = padresPersona(hogar);
      const clave = padres.join("|") || `suelto:${hogar.clave}`;
      const lista = grupos.get(clave) ?? [];
      lista.push(hogar);
      grupos.set(clave, lista);
    }
    const listaGrupos: Grupo[] = [];
    for (const [clave, miembros] of grupos) {
      miembros.sort((a, b) => compararHogar(a, b, miembros));
      const ancho = miembros.reduce((suma, hogar) => suma + hogar.ancho, 0) + SEPARACION_HOGAR * Math.max(0, miembros.length - 1);
      const centros = centrosDePadres(miembros);
      const centro = centros.length
        ? centros.reduce((suma, punto) => suma + punto, 0) / centros.length
        : MARGEN + ancho / 2;
      listaGrupos.push({ clave, miembros, izquierda: centro - ancho / 2 });
    }
    listaGrupos.sort((a, b) => a.izquierda - b.izquierda || a.clave.localeCompare(b.clave));
    let limite = MARGEN;
    for (const grupo of listaGrupos) {
      let x = Math.max(Math.round(grupo.izquierda), limite);
      for (const hogar of grupo.miembros) {
        hogar.x = x;
        x += hogar.ancho + SEPARACION_HOGAR;
      }
      limite = x;
    }
  });

  const tarjetas: TarjetaArbol[] = [];
  for (const hogar of hogares) {
    hogar.personas.forEach((id, indice) => {
      const persona = porId.get(id);
      if (!persona) return;
      tarjetas.push({
        id,
        nombre: persona.nombre,
        provisional: persona.provisional,
        foco: id === foco.id,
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
        const par = [hogar.personas[i], hogar.personas[j]].sort().join("|");
        if (!esPareja.has(par)) continue;
        if (j !== i + 1) continue;
        trazos.push({ tipo: "union", desde: hogar.personas[i], hasta: hogar.personas[j] });
      }
    }
  }

  const hijosPorPadres = new Map<string, string[]>();
  for (const id of enDibujo) {
    const padres = (padresDe.get(id) ?? []).filter((padre) => enDibujo.has(padre)).sort();
    if (padres.length === 0) continue;
    const clave = padres.join("|");
    const lista = hijosPorPadres.get(clave) ?? [];
    lista.push(id);
    hijosPorPadres.set(clave, lista);
  }
  for (const [clave, hijos] of hijosPorPadres) {
    trazos.push({ tipo: "filiacion", padres: clave.split("|"), hijos: hijos.sort(porEdad) });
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
