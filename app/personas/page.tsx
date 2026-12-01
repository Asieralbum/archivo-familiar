import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Personas" };

export default async function PersonasPage() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  return (
    <main className="max-w-2xl">
      <h1 className="font-serif text-5xl">Personas</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Las fichas de las personas llegarán más adelante. Aquí se podrá leer quién es cada quien,
        con su biografía y sus fotos. De momento el archivo guarda las fotos.
      </p>
    </main>
  );
}
