function urlHttp(valor: string | undefined): boolean {
  if (!valor) return false;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function supabaseConfigurado(): boolean {
  return (
    urlHttp(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim())
  );
}

export function claveDeServicioConfigurada(): boolean {
  return supabaseConfigurado() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

// El panel de Supabase llama «API URL» a https://<proyecto>.supabase.co/rest/v1/.
// El cliente de Auth pide /auth/v1 en esa misma raíz. Si se deja /rest/v1,
// el acceso acaba en una ruta que no existe.
export function urlSinRutaDeApi(valor: string): string {
  const sinBarra = valor.trim().replace(/\/+$/, "");
  return sinBarra.replace(/\/rest\/v1$/i, "");
}

export function urlDeSupabase(): string {
  return urlSinRutaDeApi(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
}

export function claveAnonima(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
}
