import assert from "node:assert/strict";
import test from "node:test";
import { leerCuantaGente, numeroGuardado } from "./gente";

test("cuánta gente puede quedar en blanco, o ser un número del 1 al 99", () => {
  assert.deepEqual(leerCuantaGente(""), { ok: true, valor: null });
  assert.deepEqual(leerCuantaGente("  "), { ok: true, valor: null });
  assert.deepEqual(leerCuantaGente("1"), { ok: true, valor: 1 });
  assert.deepEqual(leerCuantaGente("12"), { ok: true, valor: 12 });
  assert.equal(leerCuantaGente("0").ok, false);
  assert.equal(leerCuantaGente("100").ok, false);
  assert.equal(leerCuantaGente("dos").ok, false);
  assert.equal(numeroGuardado(4), 4);
  assert.equal(numeroGuardado(null), null);
});
