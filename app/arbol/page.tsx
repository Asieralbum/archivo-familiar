import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Árbol" };

export default async function ArbolPage() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  return (
    <main className="max-w-2xl">
      <h1 className="font-serif text-5xl">Árbol</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        El árbol se dibujará cuando existan las fichas y los parentescos. Todavía no hay nada que
        trazar.
      </p>
    </main>
  );
}
