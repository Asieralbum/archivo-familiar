import assert from "node:assert/strict";
import test from "node:test";
import {
  ANCHO_TARJETA,
  dibujarArbol,
  padresDibujados,
  RIEL,
  segmentosDeArbol,
  SEPARACION_PAREJA,
  type FiliacionArbol,
  type PersonaArbol,
  type TarjetaArbol,
  type UnionArbol,
} from "./arbol";
import type { FechaParcial } from "./fechas";

function persona(id: string, nombre = id, nacimiento?: FechaParcial | null): PersonaArbol {
  return { id, nombre, provisional: false, nacimiento: nacimiento ?? null };
}

function padre(progenitorId: string, hijoId: string, tipo: FiliacionArbol["tipo"] = "registrada"): FiliacionArbol {
  return { progenitorId, hijoId, tipo };
}

function union(personaAId: string, personaBId: string): UnionArbol {
  return { personaAId, personaBId };
}

function tarjeta(dibujo: { tarjetas: TarjetaArbol[] }, id: string): TarjetaArbol {
  const encontrada = dibujo.tarjetas.find((item) => item.id === id);
  assert.ok(encontrada, id);
  return encontrada;
}

function juntas(a: TarjetaArbol, b: TarjetaArbol) {
  const izquierda = a.x <= b.x ? a : b;
  const derecha = a.x <= b.x ? b : a;
  assert.equal(izquierda.y, derecha.y);
  assert.equal(derecha.x, izquierda.x + ANCHO_TARJETA + SEPARACION_PAREJA);
}

test("un tercer progenitor no entra en el dibujo", () => {
  const padres = padresDibujados("hijo", [
    padre("cria", "hijo", "de_crianza"),
    padre("madre", "hijo", "registrada"),
    padre("padre", "hijo", "registrada"),
  ]);
  assert.deepEqual(padres, ["madre", "padre"]);
});

test("la pareja va junta, los hijos debajo, y un hermano no se guarda", () => {
  const dibujo = dibujarArbol(
    [persona("madre", "Amaia"), persona("padre", "Luis"), persona("rosario", "Rosario"), persona("nerea", "Nerea"), persona("pedro", "Pedro")],
    [padre("madre", "rosario"), padre("padre", "rosario"), padre("madre", "nerea"), padre("padre", "nerea")],
    [union("madre", "padre"), union("rosario", "pedro")],
    "rosario",
  );
  const amaia = tarjeta(dibujo, "madre");
  const luis = tarjeta(dibujo, "padre");
  const rosario = tarjeta(dibujo, "rosario");
  const nerea = tarjeta(dibujo, "nerea");
  const pedro = tarjeta(dibujo, "pedro");
  juntas(amaia, luis);
  juntas(rosario, pedro);
  assert.ok(amaia.y < rosario.y);
  assert.equal(nerea.y, rosario.y);
  assert.equal(pedro.y, rosario.y);
  assert.equal(rosario.foco, true);
  assert.equal(nerea.foco, false);
  const deRosario = dibujo.trazos.find(
    (trazo) => trazo.tipo === "filiacion" && trazo.hijos.includes("rosario"),
  );
  assert.ok(deRosario && deRosario.tipo === "filiacion");
  assert.deepEqual(deRosario.padres.slice().sort(), ["madre", "padre"]);
});

test("un hijo de un solo progenitor se une a ese, y el medio hermano al otro lado", () => {
  const dibujo = dibujarArbol(
    [persona("madre"), persona("padre"), persona("completa"), persona("media")],
    [padre("madre", "completa"), padre("padre", "completa"), padre("madre", "media")],
    [union("madre", "padre")],
    "completa",
  );
  const deCompleta = dibujo.trazos.find((trazo) => trazo.tipo === "filiacion" && trazo.hijos.includes("completa"));
  const deMedia = dibujo.trazos.find((trazo) => trazo.tipo === "filiacion" && trazo.hijos.includes("media"));
  assert.ok(deCompleta && deCompleta.tipo === "filiacion");
  assert.ok(deMedia && deMedia.tipo === "filiacion");
  assert.deepEqual(deCompleta.padres.slice().sort(), ["madre", "padre"]);
  assert.deepEqual(deMedia.padres, ["madre"]);
  assert.equal(tarjeta(dibujo, "media").y, tarjeta(dibujo, "completa").y);

  const segmentos = segmentosDeArbol(dibujo);
  const madre = tarjeta(dibujo, "madre");
  const padreTarjeta = tarjeta(dibujo, "padre");
  const toca = (x: number, y: number) =>
    segmentos.some(
      (segmento) =>
        segmento.tipo === "filiacion" &&
        ((segmento.x1 === x && segmento.y1 === y) || (segmento.x2 === x && segmento.y2 === y)),
    );
  assert.equal(toca(madre.x + madre.ancho / 2, madre.y + madre.alto), true);
  assert.equal(toca(padreTarjeta.x + padreTarjeta.ancho / 2, padreTarjeta.y + padreTarjeta.alto), true);
  const soloMadre = segmentos.filter(
    (segmento) =>
      segmento.tipo === "filiacion" &&
      (segmento.x1 === madre.x + madre.ancho / 2 || segmento.x2 === madre.x + madre.ancho / 2),
  );
  assert.ok(soloMadre.length >= 1);
});

test("la madre del cónyuge no entra en esta rama", () => {
  const dibujo = dibujarArbol(
    [persona("rosario"), persona("pedro"), persona("suegra")],
    [padre("suegra", "pedro")],
    [union("rosario", "pedro")],
    "rosario",
  );
  assert.equal(dibujo.tarjetas.some((item) => item.id === "suegra"), false);
  assert.equal(tarjeta(dibujo, "pedro").y, tarjeta(dibujo, "rosario").y);
  assert.equal(dibujo.conVinculo.some((item) => item.id === "suegra"), true);
});

test("quien no tiene vínculo queda sin enlazar, y un progenitor de más se lee en la ficha", () => {
  const dibujo = dibujarArbol(
    [persona("suelta", "Suelta"), persona("hijo"), persona("madre"), persona("padre"), persona("cria")],
    [padre("madre", "hijo"), padre("padre", "hijo"), padre("cria", "hijo", "de_crianza")],
    [],
    "hijo",
  );
  assert.deepEqual(
    dibujo.sinEnlazar.map((item) => item.id),
    ["suelta"],
  );
  assert.equal(dibujo.tarjetas.some((item) => item.id === "cria"), false);
  assert.equal(dibujo.tarjetas.some((item) => item.id === "madre"), true);
  assert.equal(dibujo.hayProgenitorFuera, true);
  assert.equal(dibujo.conVinculo.some((item) => item.id === "cria"), true);

  const desdeCria = dibujarArbol(
    [persona("hijo"), persona("madre"), persona("padre"), persona("cria")],
    [padre("madre", "hijo"), padre("padre", "hijo"), padre("cria", "hijo", "de_crianza")],
    [],
    "cria",
  );
  assert.equal(desdeCria.tarjetas.length, 0);
  assert.equal(desdeCria.soloEnFicha, true);
});

test("los padres no se cruzan según el punto de vista, y cada pareja queda al lado", () => {
  const personas = [
    persona("abertano", "Abertano"),
    persona("juana", "Juana"),
    persona("tomas", "Tomás Sebal"),
    persona("azentzi", "Azentzi Iribar Galarraga"),
    persona("juan", "Juan Antonio Mendizábal Urquia"),
    persona("jose", "José Miguel Iñarra Iribar"),
    persona("maria", "María Juana Mendizábal Iribar"),
    persona("hijoaz", "Hijo con José"),
    persona("nieta", "Nieta"),
    persona("madreA", "Madre de Azentzi"),
    persona("padreA", "Padre de Azentzi"),
    persona("madreJ", "Madre de Juan Antonio"),
    persona("padreJ", "Padre de Juan Antonio"),
  ];
  const filiaciones = [
    padre("abertano", "tomas"),
    padre("juana", "tomas"),
    padre("azentzi", "maria"),
    padre("juan", "maria"),
    padre("azentzi", "hijoaz"),
    padre("jose", "hijoaz"),
    padre("tomas", "nieta"),
    padre("maria", "nieta"),
    padre("madreA", "azentzi"),
    padre("padreA", "azentzi"),
    padre("madreJ", "juan"),
    padre("padreJ", "juan"),
  ];
  const uniones = [union("abertano", "juana"), union("azentzi", "juan"), union("azentzi", "jose"), union("tomas", "maria")];

  const padresDe = (dibujo: ReturnType<typeof dibujarArbol>, hijo: string) => {
    const trazo = dibujo.trazos.find((item) => item.tipo === "filiacion" && item.hijos.includes(hijo));
    assert.ok(trazo && trazo.tipo === "filiacion");
    return trazo.padres.slice().sort();
  };
  const centro = (dibujo: ReturnType<typeof dibujarArbol>, id: string) => {
    const encontrada = tarjeta(dibujo, id);
    return encontrada.x + encontrada.ancho / 2;
  };

  for (const foco of ["maria", "nieta", "azentzi", "hijoaz"]) {
    const dibujo = dibujarArbol(personas, filiaciones, uniones, foco);
    juntas(tarjeta(dibujo, "azentzi"), tarjeta(dibujo, "juan"));
    juntas(tarjeta(dibujo, "azentzi"), tarjeta(dibujo, "jose"));
    const juan = centro(dibujo, "juan");
    const azentzi = centro(dibujo, "azentzi");
    const jose = centro(dibujo, "jose");
    const entre = (medio: number, a: number, b: number) => medio > Math.min(a, b) && medio < Math.max(a, b);
    assert.equal(entre(jose, azentzi, juan), false);
    assert.deepEqual(padresDe(dibujo, "maria"), ["azentzi", "juan"]);
    assert.deepEqual(padresDe(dibujo, "hijoaz"), ["azentzi", "jose"]);
  }

  const desdeLaNieta = dibujarArbol(personas, filiaciones, uniones, "nieta");
  const tomas = centro(desdeLaNieta, "tomas");
  const maria = centro(desdeLaNieta, "maria");
  const abertano = centro(desdeLaNieta, "abertano");
  const azentzi = centro(desdeLaNieta, "azentzi");
  assert.ok(Math.abs(tomas - abertano) < Math.abs(maria - abertano));
  assert.ok(Math.abs(maria - azentzi) < Math.abs(tomas - azentzi));
  assert.deepEqual(padresDe(desdeLaNieta, "tomas"), ["abertano", "juana"]);
  assert.deepEqual(padresDe(desdeLaNieta, "maria"), ["azentzi", "juan"]);
});

test("los hijos de cada pareja no comparten la barra", () => {
  const personas = [
    persona("az", "Azentzi"),
    persona("juan", "Juan Antonio Mendizábal"),
    persona("jose", "José Miguel Iñarra"),
    persona("fauM", "Faustino Mendizábal"),
    persona("agus", "José Agustín"),
    persona("maria", "María Juana"),
    persona("rosa", "Rosario Mendizábal"),
    persona("fauI", "Faustino Iñarra"),
    persona("jesusa", "Jesusa"),
    persona("sabina", "Sabina"),
  ];
  const deJuan = ["fauM", "agus", "maria", "rosa"];
  const deJose = ["fauI", "jesusa", "sabina"];
  const filiaciones = [
    ...deJuan.flatMap((hijo) => [padre("az", hijo), padre("juan", hijo)]),
    ...deJose.flatMap((hijo) => [padre("az", hijo), padre("jose", hijo)]),
  ];
  const dibujo = dibujarArbol(personas, filiaciones, [union("az", "juan"), union("az", "jose")], "az");
  const centro = (id: string) => {
    const encontrada = tarjeta(dibujo, id);
    return encontrada.x + encontrada.ancho / 2;
  };
  const deJuanX = deJuan.map(centro);
  const deJoseX = deJose.map(centro);
  const yDeLosHijos =
    Math.min(...dibujo.tarjetas.filter((item) => deJuan.includes(item.id) || deJose.includes(item.id)).map((item) => item.y)) - RIEL;
  const horizontales = segmentosDeArbol(dibujo).filter(
    (segmento) => segmento.tipo === "filiacion" && segmento.y1 === segmento.y2 && Math.abs(segmento.y1 - yDeLosHijos) < 1,
  );
  const cubre = (segmento: (typeof horizontales)[number], x: number) => {
    const a = Math.min(segmento.x1, segmento.x2);
    const b = Math.max(segmento.x1, segmento.x2);
    return x >= a - 0.5 && x <= b + 0.5;
  };
  for (const segmento of horizontales) {
    const tocaJuan = deJuanX.some((x) => cubre(segmento, x));
    const tocaJose = deJoseX.some((x) => cubre(segmento, x));
    assert.equal(tocaJuan && tocaJose, false);
  }
  const barraDe = (xs: number[]) =>
    horizontales.some((segmento) => xs.every((x) => cubre(segmento, x)));
  assert.equal(barraDe(deJuanX), true);
  assert.equal(barraDe(deJoseX), true);
});

test("los hermanos y los hijos van de mayor a menor, y sin fecha al final", () => {
  const fecha = (anio: number, mes: number | null = null, dia: number | null = null): FechaParcial => ({
    anio,
    mes,
    dia,
  });
  const personas = [
    persona("madre", "Madre"),
    persona("padre", "Padre"),
    persona("zora", "Zora", fecha(1930)),
    persona("aaron", "Aaron"),
    persona("carlos", "Carlos", fecha(1950, 6, 1)),
    persona("elena", "Elena", fecha(1920, 5, 1)),
    persona("ines", "Inés", fecha(1920, 1, 2)),
    persona("diaz", "Díaz"),
  ];
  const hijos = ["zora", "aaron", "carlos", "elena", "ines", "diaz"];
  const dibujo = dibujarArbol(
    personas,
    hijos.flatMap((hijo) => [padre("madre", hijo), padre("padre", hijo)]),
    [union("madre", "padre")],
    "zora",
  );
  const x = (id: string) => tarjeta(dibujo, id).x;
  assert.ok(x("ines") < x("elena"));
  assert.ok(x("elena") < x("zora"));
  assert.ok(x("zora") < x("carlos"));
  assert.ok(x("carlos") < x("aaron"));
  assert.ok(x("aaron") < x("diaz"));
});

test("los abuelos quedan por encima y un tío en la fila de los padres", () => {
  const dibujo = dibujarArbol(
    [persona("abuela"), persona("abuelo"), persona("madre"), persona("tio"), persona("prima"), persona("hija")],
    [
      padre("abuela", "madre"),
      padre("abuelo", "madre"),
      padre("abuela", "tio"),
      padre("abuelo", "tio"),
      padre("madre", "hija"),
      padre("tio", "prima"),
    ],
    [union("abuela", "abuelo")],
    "hija",
  );
  const abuela = tarjeta(dibujo, "abuela");
  const madre = tarjeta(dibujo, "madre");
  const tio = tarjeta(dibujo, "tio");
  const hija = tarjeta(dibujo, "hija");
  const prima = tarjeta(dibujo, "prima");
  juntas(abuela, tarjeta(dibujo, "abuelo"));
  assert.ok(abuela.y < madre.y);
  assert.equal(tio.y, madre.y);
  assert.equal(prima.y, hija.y);
  assert.ok(madre.y < hija.y);
});
