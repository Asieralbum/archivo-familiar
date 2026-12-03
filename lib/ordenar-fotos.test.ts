import assert from "node:assert/strict";
import test from "node:test";
import { leFaltaElDato, ordenarFotos, type FilaOrden } from "./ordenar-fotos";

const fila = (parcial: Partial<FilaOrden> & Pick<FilaOrden, "id">): FilaOrden => ({
  anio: 1990,
  mes: 1,
  dia: 1,
  creado: "2020-01-01T00:00:00.000Z",
  lugar: "Bilbao",
  persona: "Ana",
  ...parcial,
});

test("sin fecha, sin lugar o sin persona quedan al final", () => {
  const fechas = [
    fila({ id: "nueva", anio: 2001 }),
    fila({ id: "sin-fecha", anio: null, mes: null, dia: null, creado: "2010-01-01T00:00:00.000Z" }),
    fila({ id: "vieja", anio: 1980 }),
  ];
  assert.deepEqual(
    ordenarFotos(fechas, "fecha").map((item) => item.id),
    ["vieja", "nueva", "sin-fecha"],
  );

  const lugares = [
    fila({ id: "vacio", lugar: " " }),
    fila({ id: "getxo", lugar: "Getxo" }),
    fila({ id: "bilbao", lugar: "Bilbao" }),
  ];
  assert.deepEqual(
    ordenarFotos(lugares, "lugar").map((item) => item.id),
    ["bilbao", "getxo", "vacio"],
  );

  const personas = [
    fila({ id: "nadie", persona: null }),
    fila({ id: "luis", persona: "Luis" }),
    fila({ id: "ana", persona: "Ana" }),
  ];
  assert.deepEqual(
    ordenarFotos(personas, "persona").map((item) => item.id),
    ["ana", "luis", "nadie"],
  );

  assert.equal(leFaltaElDato("fecha", fechas[1]), true);
  assert.equal(leFaltaElDato("lugar", lugares[0]), true);
  assert.equal(leFaltaElDato("persona", personas[0]), true);
});
