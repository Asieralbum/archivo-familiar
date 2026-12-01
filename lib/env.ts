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

export function urlDeSupabase(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
}

export function claveAnonima(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
}
