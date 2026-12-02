import Link from "next/link";

export type FotoTarjeta = {
  id: string;
  url: string | null;
  titulo: string;
  fecha: string | null;
  lugar: string | null;
  ancho: number;
  alto: number;
  quien?: string | null;
  aviso?: string | null;
};

export function CuadriculaFotos({ fotos }: { fotos: FotoTarjeta[] }) {
  return (
    <ul className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3">
      {fotos.map((foto) => {
        const detalle = [foto.fecha, foto.lugar].filter(Boolean).join(" · ");
        return (
          <li key={foto.id}>
            <Link href={`/fotos/${foto.id}`} className="group block rounded-sm">
              <div className="overflow-hidden rounded-sm border border-line bg-paper-deep">
                {foto.url ? (
                  // El enlace temporal caduca. next/image copiaría el original a otra caché.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={foto.url}
                    alt={foto.titulo}
                    width={foto.ancho}
                    height={foto.alto}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="h-auto w-full object-contain"
                  />
                ) : (
                  <div className="flex min-h-48 items-center justify-center px-4 text-center text-ink-soft">
                    No se ha podido preparar la imagen. Recarga la página.
                  </div>
                )}
              </div>
              <h2 className="mt-3 font-serif text-2xl leading-tight group-hover:text-clay">{foto.titulo}</h2>
              {detalle ? <p className="mt-1 text-ink-soft">{detalle}</p> : null}
              {foto.quien ? <p className="mt-1">{foto.quien}</p> : null}
              {foto.aviso ? <p className="mt-1 text-sm font-semibold text-gold">{foto.aviso}</p> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
