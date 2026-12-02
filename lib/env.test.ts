import assert from "node:assert/strict";
import test from "node:test";
import { urlSinRutaDeApi } from "./env";

test("la URL del proyecto se queda igual", () => {
  assert.equal(urlSinRutaDeApi("https://ejemplo.supabase.co"), "https://ejemplo.supabase.co");
  assert.equal(urlSinRutaDeApi("https://ejemplo.supabase.co/"), "https://ejemplo.supabase.co");
});

test("la API URL del panel pierde /rest/v1", () => {
  assert.equal(
    urlSinRutaDeApi("https://ejemplo.supabase.co/rest/v1/"),
    "https://ejemplo.supabase.co",
  );
  assert.equal(
    urlSinRutaDeApi("https://ejemplo.supabase.co/rest/v1"),
    "https://ejemplo.supabase.co",
  );
});
