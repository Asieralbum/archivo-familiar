import Link from "next/link";
import { boton } from "@/componentes/estilos";

export function EstadoVacio({
  titulo,
  texto,
  href,
  accion,
}: {
  titulo: string;
  texto: string;
  href?: string;
  accion?: string;
}) {
  return (
    <div className="rounded-sm border border-dashed border-line bg-card px-6 py-14 text-center">
      <h2 className="font-serif text-3xl">{titulo}</h2>
      <p className="mx-auto mt-3 max-w-md text-lg leading-relaxed text-ink-soft">{texto}</p>
      {href && accion ? (
        <Link href={href} className={`${boton} mt-6`}>
          {accion}
        </Link>
      ) : null}
    </div>
  );
}
