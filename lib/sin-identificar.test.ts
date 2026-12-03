import assert from "node:assert/strict";
import test from "node:test";
import { fotosIdentificadas, idsSinIdentificar, type VinculoNombre } from "./sin-identificar";

const vinculo = (fotoId: string, clase: string, estado: string): VinculoNombre => ({
  fotoId,
  clase,
  estado,
});

test("sin ninguna identificación viva, la foto falta por nombrar", () => {
  const identificadas = fotosIdentificadas([
    vinculo("antigua", "foto", "descartada"),
    vinculo("suelta", "punto", "descartada"),
  ]);
  assert.deepEqual(idsSinIdentificar(["antigua", "suelta", "nueva"], identificadas), [
    "antigua",
    "suelta",
    "nueva",
  ]);
});

test("una identificación aceptada o provisional, de la foto entera o de un punto, ya nombra", () => {
  const identificadas = fotosIdentificadas([
    vinculo("entera", "foto", "aceptada"),
    vinculo("duda", "punto", "provisional"),
    vinculo("nada", "foto", "descartada"),
  ]);
  assert.equal(identificadas.has("entera"), true);
  assert.equal(identificadas.has("duda"), true);
  assert.deepEqual(idsSinIdentificar(["entera", "duda", "nada"], identificadas), ["nada"]);
});
