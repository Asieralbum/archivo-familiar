import assert from "node:assert/strict";
import test from "node:test";
import {
  fraseDeMarca,
  fraccion,
  lineaDeNombres,
  nombrePersona,
  rotuloDeMarca,
  type Opinion,
} from "./marcas";

function opinion(parcial: Partial<Opinion> & Pick<Opinion, "estado" | "nombre">): Opinion {
  return {
    id: parcial.id ?? parcial.nombre,
    estado: parcial.estado,
    personaId: parcial.personaId ?? parcial.nombre,
    nombre: parcial.nombre,
    provisional: parcial.provisional ?? false,
    autor: parcial.autor ?? "Ana",
    autorId: parcial.autorId ?? "ana",
  };
}

test("el nombre familiar manda, y si no hay, el civil", () => {
  assert.equal(nombrePersona({ nombre: "Rosario", apellidos: "Larrea", nombre_familiar: "la tía Rosario" }), "la tía Rosario");
  assert.equal(nombrePersona({ nombre: "Rosario", apellidos: "Larrea", nombre_familiar: null }), "Rosario Larrea");
  assert.equal(nombrePersona({ nombre: "  ", apellidos: null, nombre_familiar: null }), "Sin nombre");
});

test("un punto fuera de la foto no vale, y el de dentro se redondea", () => {
  assert.equal(fraccion(-0.01), null);
  assert.equal(fraccion(1.2), null);
  assert.equal(fraccion(0.1234567), 0.123457);
  assert.equal(fraccion(0), 0);
  assert.equal(fraccion(1), 1);
});

test("el rótulo dice la duda sin fingir certeza", () => {
  assert.equal(rotuloDeMarca([opinion({ estado: "aceptada", nombre: "Rosario" })]), "Rosario");
  assert.equal(rotuloDeMarca([opinion({ estado: "provisional", nombre: "Rosario" })]), "Rosario?");
  assert.equal(
    rotuloDeMarca([
      opinion({ estado: "aceptada", nombre: "Rosario", personaId: "a" }),
      opinion({ estado: "provisional", nombre: "Pilar", personaId: "b", autor: "Luis" }),
    ]),
    "Rosario?",
  );
  assert.equal(lineaDeNombres(["Rosario", "Sin nombre", "Luis?"]), "Rosario · Luis?");
});

test("la frase nombra a quien lo dijo", () => {
  assert.equal(
    fraseDeMarca([opinion({ estado: "aceptada", nombre: "Rosario", autor: "Ana" })]),
    "Rosario, según Ana.",
  );
  assert.match(fraseDeMarca([opinion({ estado: "provisional", nombre: "Luis", autor: "Ana" })]), /En duda/);
  const frase = fraseDeMarca([
    opinion({ estado: "aceptada", nombre: "Rosario", autor: "Ana", personaId: "a" }),
    opinion({ estado: "provisional", nombre: "Pilar", autor: "Luis", personaId: "b" }),
  ]);
  assert.match(frase, /Rosario, según Ana/);
  assert.match(frase, /Luis cree que es Pilar/);
});
