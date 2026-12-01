import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { claveAnonima, supabaseConfigurado, urlDeSupabase } from "@/lib/env";

function copiarCookies(desde: NextResponse, hacia: NextResponse) {
  desde.headers.getSetCookie().forEach((cookie) => {
    hacia.headers.append("Set-Cookie", cookie);
  });
}

export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  if (!supabaseConfigurado()) return respuesta;

  try {
    const supabase = createServerClient(urlDeSupabase(), claveAnonima(), {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesNuevas) {
          cookiesNuevas.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          respuesta = NextResponse.next({ request });
          cookiesNuevas.forEach(({ name, value, options }) => {
            respuesta.cookies.set(name, value, options);
          });
        },
      },
    });

    const { data, error } = await supabase.auth.getUser();
    if (error && esFalloDeRed(error.message)) return respuesta;

    const ruta = request.nextUrl.pathname;
    const publica = ruta === "/entrar" || ruta.startsWith("/auth/");
    const usuario = data.user;

    if (!usuario && !publica) {
      const url = request.nextUrl.clone();
      url.pathname = "/entrar";
      const redireccion = NextResponse.redirect(url);
      copiarCookies(respuesta, redireccion);
      return redireccion;
    }

    if (usuario && ruta === "/entrar") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      const redireccion = NextResponse.redirect(url);
      copiarCookies(respuesta, redireccion);
      return redireccion;
    }
  } catch {
    return respuesta;
  }

  return respuesta;
}

function esFalloDeRed(mensaje: string): boolean {
  const texto = mensaje.toLowerCase();
  return (
    texto.includes("fetch") ||
    texto.includes("network") ||
    texto.includes("api key") ||
    texto.includes("enotfound")
  );
}
