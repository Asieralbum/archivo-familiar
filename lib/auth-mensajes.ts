export type EstadoEntrar = { error?: string; aviso?: string } | null;

export function mensajeDeAuth(mensaje: string): string {
  const texto = mensaje.toLowerCase();
  if (texto.includes("invalid login") || texto.includes("invalid credentials")) {
    return "Correo o contraseña incorrectos.";
  }
  if (texto.includes("email not confirmed") || texto.includes("not confirmed")) {
    return "Todavía no has confirmado la invitación. Revisa el correo.";
  }
  if (texto.includes("banned")) return "Esta cuenta está cerrada.";
  if (texto.includes("rate") || texto.includes("too many")) {
    return "Demasiados intentos. Espera un momento y pruébalo otra vez.";
  }
  if (texto.includes("invalid path")) {
    return "La dirección de Supabase no es la del proyecto. Tiene que acabar en .supabase.co, sin /rest/v1.";
  }
  return "No se ha podido entrar. Revisa el correo y vuelve a intentarlo.";
}

export function falloDeEnlace(mensaje: string): "enviado" | "espera" | "fallo" {
  const texto = mensaje.toLowerCase();
  if (texto.includes("rate") || texto.includes("too many")) return "espera";
  if (
    texto.includes("not found") ||
    texto.includes("signups not allowed") ||
    texto.includes("user not found") ||
    texto.includes("otp_disabled")
  ) {
    return "enviado";
  }
  return "fallo";
}
