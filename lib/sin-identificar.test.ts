import assert from "node:assert/strict";
import test from "node:test";
import { contarPersonas, faltaPorNombrar, type MarcaContada } from "./sin-identificar";

const marca = (
  fotoId: string,
  personaId: string,
  clase: string,
  estado: string,
  nombre = personaId,
): MarcaContada => ({ fotoId, personaId, clase, estado, nombre });

test("sin ninguna identificación viva, la foto falta por nombrar", () => {
  const cuentas = contarPersonas([
    marca("antigua", "ana", "foto", "descartada"),
    marca("suelta", "luis", "punto", "descartada"),
  ]);
  assert.equal(cuentas.has("antigua"), false);
  assert.equal(faltaPorNombrar(null, 0), true);
});

test("la foto entera con una persona cuenta como 1, y un punto de otra suma", () => {
  const cuentas = contarPersonas([
    marca("entera", "ana", "foto", "aceptada", "Ana"),
    marca("entera", "ana", "punto", "provisional", "Ana"),
    marca("dos", "ana", "foto", "aceptada", "Ana"),
    marca("dos", "luis", "punto", "provisional", "Luis"),
    marca("nada", "ana", "foto", "descartada", "Ana"),
  ]);
  assert.equal(cuentas.get("entera")?.cantidad, 1);
  assert.equal(cuentas.get("dos")?.cantidad, 2);
  assert.equal(cuentas.has("nada"), false);
  assert.equal(faltaPorNombrar(null, 1), false);
  assert.equal(faltaPorNombrar(1, 1), false);
  assert.equal(faltaPorNombrar(2, 1), true);
  assert.equal(faltaPorNombrar(3, 0), true);
});

test("para ordenar se usa el primer nombre", () => {
  const cuentas = contarPersonas([
    marca("grupo", "luis", "punto", "aceptada", "Luis"),
    marca("grupo", "ana", "punto", "provisional", "Ana"),
  ]);
  assert.equal(cuentas.get("grupo")?.primera, "Ana");
});
