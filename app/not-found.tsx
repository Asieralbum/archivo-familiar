import Link from "next/link";

export default function NoEncontrada() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24">
      <h1 className="font-serif text-4xl">Esta página no está en el archivo</h1>
      <p className="mt-4 text-lg text-ink-soft">El enlace no corresponde a ninguna sección.</p>
      <Link href="/" className="mt-6 inline-block font-semibold text-clay">
        Ir al inicio
      </Link>
    </main>
  );
}
