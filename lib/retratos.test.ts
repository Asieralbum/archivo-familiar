import assert from "node:assert/strict";
import test from "node:test";
import { elegirRetratos, type MarcaRetrato } from "./retratos";

function marca(parcial: Partial<MarcaRetrato> & Pick<MarcaRetrato, "fotoId" | "clase">): MarcaRetrato {
  return {
    fotoId: parcial.fotoId,
    clase: parcial.clase,
    orden: parcial.orden ?? parcial.fotoId,
    opiniones: parcial.opiniones ?? [],
  };
}

test("el retrato es la foto entera de esa persona, no un punto", () => {
  const marcas = [
    marca({
      fotoId: "grupo",
      clase: "punto",
      opiniones: [{ personaId: "rosario", estado: "aceptada" }],
    }),
    marca({
      fotoId: "retrato",
      clase: "foto",
      opiniones: [{ personaId: "rosario", estado: "aceptada" }],
    }),
  ];
  assert.deepEqual(elegirRetratos(["rosario"], marcas), { rosario: "retrato" });
  assert.deepEqual(elegirRetratos(["luis"], marcas), {});
});

test("si la foto entera nombra a dos personas, no es un retrato", () => {
  const marcas = [
    marca({
      fotoId: "duda",
      clase: "foto",
      opiniones: [
        { personaId: "rosario", estado: "aceptada" },
        { personaId: "luis", estado: "provisional" },
      ],
    }),
  ];
  assert.deepEqual(elegirRetratos(["rosario", "luis"], marcas), {});
});

test("una opinión descartada no quita el retrato, y manda la foto aceptada", () => {
  const marcas = [
    marca({
      fotoId: "vieja",
      clase: "foto",
      orden: "2020",
      opiniones: [
        { personaId: "rosario", estado: "aceptada" },
        { personaId: "otra", estado: "descartada" },
      ],
    }),
    marca({
      fotoId: "reciente",
      clase: "foto",
      orden: "2024",
      opiniones: [{ personaId: "rosario", estado: "provisional" }],
    }),
  ];
  assert.deepEqual(elegirRetratos(["rosario"], marcas), { rosario: "vieja" });
});

test("sin foto entera, no hay retrato", () => {
  assert.deepEqual(
    elegirRetratos(["rosario"], [
      marca({ fotoId: "punto", clase: "punto", opiniones: [{ personaId: "rosario", estado: "aceptada" }] }),
    ]),
    {},
  );
});
