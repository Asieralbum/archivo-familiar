import { headers } from "next/headers";

function origenSeguro(valor: string): string | null {
  try {
    const url = new URL(valor);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export async function origenDeLaPeticion(): Promise<string> {
  const configurado = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configurado) {
    const seguro = origenSeguro(configurado);
    if (seguro) return seguro;
  }
  const cabeceras = await headers();
  const host = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host");
  const proto = cabeceras.get("x-forwarded-proto") ?? "http";
  if (!host || /[\s/]/.test(host)) return "http://localhost:3000";
  return origenSeguro(`${proto}://${host}`) ?? "http://localhost:3000";
}
