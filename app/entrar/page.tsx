import { redirect } from "next/navigation";
import { FormularioEntrar } from "@/componentes/formulario-entrar";
import { leerSesion } from "@/lib/sesion";

export const metadata = { title: "Entrar" };

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string | string[] }>;
}) {
  const sesion = await leerSesion();
  if (sesion.estado === "lista" || sesion.estado === "sin_alta") redirect("/");
  if (sesion.estado !== "sin_sesion") return null;

  const params = await searchParams;
  const aviso = Array.isArray(params.aviso) ? params.aviso[0] : params.aviso;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-16">
      <p className="font-serif text-3xl italic text-clay">Archivo familiar</p>
      <h1 className="mt-6 font-serif text-5xl leading-tight">Entrar</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Un álbum privado, solo para quien ha sido invitado. No hay alta pública.
      </p>
      <FormularioEntrar
        avisoInicial={
          aviso === "enlace"
            ? "Ese enlace ya no sirve. Pide otro, o entra con la contraseña."
            : null
        }
      />
    </main>
  );
}
