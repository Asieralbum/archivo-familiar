export async function huellaSha256(buffer: ArrayBuffer): Promise<string> {
  const resumen = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(resumen))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function huellaValida(valor: string): boolean {
  return /^[0-9a-f]{64}$/.test(valor);
}
