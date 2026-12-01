import assert from "node:assert/strict";
import test from "node:test";
import { leerExifJpeg } from "./exif";
import { fechaParcialValida, formatearFecha } from "./fechas";
import { huellaSha256 } from "./huella";

function jpegConExif(orientacion: number, fecha: string): ArrayBuffer {
  const texto = new TextEncoder().encode(fecha);
  const stringAt = 38;
  const tiff = new Uint8Array(stringAt + texto.byteLength);
  const vista = new DataView(tiff.buffer);
  vista.setUint8(0, 0x49);
  vista.setUint8(1, 0x49);
  vista.setUint16(2, 42, true);
  vista.setUint32(4, 8, true);
  vista.setUint16(8, 2, true);
  vista.setUint16(10, 0x0112, true);
  vista.setUint16(12, 3, true);
  vista.setUint32(14, 1, true);
  vista.setUint16(18, orientacion, true);
  vista.setUint16(22, 0x0132, true);
  vista.setUint16(24, 2, true);
  vista.setUint32(26, texto.byteLength, true);
  vista.setUint32(30, stringAt, true);
  vista.setUint32(34, 0, true);
  tiff.set(texto, stringAt);

  const carga = new Uint8Array(6 + tiff.byteLength);
  carga.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0);
  carga.set(tiff, 6);
  const longitud = carga.byteLength + 2;
  const jpeg = new Uint8Array(2 + 2 + 2 + carga.byteLength + 2);
  jpeg[0] = 0xff;
  jpeg[1] = 0xd8;
  jpeg[2] = 0xff;
  jpeg[3] = 0xe1;
  jpeg[4] = (longitud >> 8) & 0xff;
  jpeg[5] = longitud & 0xff;
  jpeg.set(carga, 6);
  jpeg[jpeg.length - 2] = 0xff;
  jpeg[jpeg.length - 1] = 0xd9;
  return jpeg.buffer;
}

test("la huella es el SHA-256 del contenido", async () => {
  const buffer = new TextEncoder().encode("abc").buffer;
  assert.equal(
    await huellaSha256(buffer),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("el EXIF se lee y el búfer no se reescribe", () => {
  const buffer = jpegConExif(6, "1962:03:12 10:00:00\0");
  const antes = new Uint8Array(buffer).slice();
  const meta = leerExifJpeg(buffer);
  assert.deepEqual(new Uint8Array(buffer), antes);
  assert.equal(meta?.orientacion, 90);
  assert.deepEqual(meta?.fecha, { anio: 1962, mes: 3, dia: 12 });
  assert.equal(leerExifJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer), null);
  assert.equal(leerExifJpeg(new ArrayBuffer(0)), null);
});

test("la fecha incompleta admite huecos y rechaza días imposibles", () => {
  assert.equal(fechaParcialValida({ anio: 1962, mes: 3, dia: 12 }), true);
  assert.equal(fechaParcialValida({ anio: 1962, mes: null, dia: null }), true);
  assert.equal(fechaParcialValida({ anio: null, mes: 2, dia: 29 }), true);
  assert.equal(fechaParcialValida({ anio: 1900, mes: 2, dia: 29 }), false);
  assert.equal(fechaParcialValida({ anio: 2000, mes: 2, dia: 29 }), true);
  assert.equal(fechaParcialValida({ anio: null, mes: 4, dia: 31 }), false);
  assert.equal(fechaParcialValida({ anio: 1799, mes: null, dia: null }), false);
  assert.equal(formatearFecha({ anio: 1962, mes: 3, dia: 12 }), "12 de marzo de 1962");
  assert.equal(formatearFecha({ anio: 1962, mes: 3, dia: null }), "marzo de 1962");
  assert.equal(formatearFecha({ anio: null, mes: null, dia: null }), "Fecha desconocida");
});
