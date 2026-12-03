"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { salir } from "@/app/acciones/sesion";

const ENLACES = [
  { href: "/fotos", etiqueta: "Fotos" },
  { href: "/personas", etiqueta: "Personas" },
  { href: "/arbol", etiqueta: "Árbol" },
  { href: "/familia", etiqueta: "Familia" },
  { href: "/guia", etiqueta: "Guía" },
];

function activo(ruta: string, href: string) {
  return ruta === href || ruta.startsWith(`${href}/`);
}

export function Marco({
  nombre,
  children,
}: {
  nombre: string;
  children: React.ReactNode;
}) {
  const ruta = usePathname();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
          <Link href="/" className="font-serif text-2xl italic text-ink">
            Archivo familiar
          </Link>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Secciones">
            {ENLACES.map((enlace) => {
              const esActual = activo(ruta, enlace.href);
              return (
                <Link
                  key={enlace.href}
                  href={enlace.href}
                  aria-current={esActual ? "page" : undefined}
                  className={`inline-flex min-h-12 items-center px-3 text-base ${
                    esActual ? "font-semibold text-clay underline decoration-clay/40 underline-offset-8" : "text-ink"
                  }`}
                >
                  {enlace.etiqueta}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span className="px-3 text-ink-soft">{nombre}</span>
            <form action={salir}>
              <button
                type="submit"
                className="inline-flex min-h-12 items-center px-3 font-semibold text-ink-soft hover:text-ink"
              >
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">{children}</div>
      <footer className="border-t border-line px-5 py-6 text-center text-sm text-ink-soft">
        Las fotos originales se guardan tal cual.
      </footer>
    </div>
  );
}
