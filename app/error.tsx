"use client";

export default function ErrorPagina({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-24">
      <h1 className="font-serif text-4xl">Algo no ha salido bien</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        No se ha podido mostrar esta página. Puedes intentarlo de nuevo.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex min-h-12 items-center rounded-full bg-clay px-5 font-semibold text-white"
      >
        Reintentar
      </button>
    </main>
  );
}
