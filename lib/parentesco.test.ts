import assert from "node:assert/strict";
import test from "node:test";
import {
  anioDeTexto,
  cierraCiclo,
  esMedioHermano,
  fraseDeHermano,
  hermanosDe,
  parejasDelHijo,
  textoDeAnios,
  type EnlacePadre,
} from "./parentesco";

const enlace = (progenitorId: string, hijoId: string): EnlacePadre => ({ progenitorId, hijoId });

test("nadie es progenitor de sí mismo, y un círculo se rechaza", () => {
  const familia = [enlace("a", "b"), enlace("b", "c")];
  assert.equal(cierraCiclo(familia, "a", "a"), true);
  assert.equal(cierraCiclo(familia, "b", "a"), true);
  assert.equal(cierraCiclo(familia, "c", "a"), true);
  assert.equal(cierraCiclo(familia, "a", "c"), false);
  assert.equal(cierraCiclo(familia, "d", "a"), false);
});

test("los hermanos salen de los padres en común y un primo no cuenta", () => {
  const familia = [
    enlace("p1", "ana"),
    enlace("p2", "ana"),
    enlace("p1", "luis"),
    enlace("p1", "c"),
    enlace("p2", "c"),
    enlace("p3", "c"),
    enlace("luis", "primo"),
    enlace("otro", "ajena"),
  ];
  assert.deepEqual(hermanosDe("huerfana", familia), []);
  const deAna = hermanosDe("ana", familia);
  assert.deepEqual(
    deAna.map((hermano) => hermano.id),
    ["c", "luis"],
  );
  const luis = deAna.find((hermano) => hermano.id === "luis");
  const carmen = deAna.find((hermano) => hermano.id === "c");
  assert.equal(esMedioHermano(luis?.compartidos.length ?? 0), true);
  assert.deepEqual(luis?.compartidos, ["p1"]);
  assert.equal(esMedioHermano(carmen?.compartidos.length ?? 0), false);
  assert.deepEqual(carmen?.compartidos, ["p1", "p2"]);
  assert.equal(
    hermanosDe("ana", familia).some((hermano) => hermano.id === "primo"),
    false,
  );
});

test("el hijo queda con la pareja con la que se tuvo, no con la otra", () => {
  const enlaces = [
    enlace("azentzi", "maria"),
    enlace("juan", "maria"),
    enlace("azentzi", "jose-hijo"),
    enlace("jose", "jose-hijo"),
  ];
  assert.deepEqual(parejasDelHijo("maria", "azentzi", enlaces, ["juan", "jose"]), ["juan"]);
  assert.deepEqual(parejasDelHijo("jose-hijo", "azentzi", enlaces, ["juan", "jose"]), ["jose"]);
  assert.deepEqual(parejasDelHijo("maria", "azentzi", enlaces, ["jose"]), []);
});

test("la frase de hermano dice a quién comparten", () => {
  assert.equal(fraseDeHermano(true, ["Rosario"]), "Medio hermano. Solo comparten a Rosario.");
  assert.equal(fraseDeHermano(false, ["Rosario", "Luis"]), "Hermano. Comparten a Rosario y Luis.");
  assert.equal(
    fraseDeHermano(false, ["Rosario", "Luis", "Amaia"]),
    "Hermano. Comparten a Rosario, Luis y Amaia.",
  );
  assert.equal(fraseDeHermano(true, []), "Medio hermano.");
});

test("los años de una unión caben entre 1800 y 2100", () => {
  assert.equal(anioDeTexto(""), null);
  assert.equal(anioDeTexto(" 1974 "), 1974);
  assert.equal(anioDeTexto("1899"), 1899);
  assert.equal(anioDeTexto("1799"), "invalido");
  assert.equal(anioDeTexto("2101"), "invalido");
  assert.equal(anioDeTexto("74"), "invalido");
  assert.equal(textoDeAnios(1974, 1990), "1974–1990");
  assert.equal(textoDeAnios(1974, null), "desde 1974");
  assert.equal(textoDeAnios(null, null), null);
});
