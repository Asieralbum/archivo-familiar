import type { Metadata } from "next";
import Link from "next/link";
import { FormularioPie } from "@/componentes/formulario-pie";
import { QuitarFoto } from "@/componentes/quitar-foto";
import { clienteDelArchivo } from "@/lib/archivo";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { formatearDiaDeArchivo, textoDeFecha } from "@/lib/fechas";
import {
  etiquetaTipo,
  formatearTamano,
  nombreRelacion,
  pieTocado,
  SELECCION_FOTO,
  tituloDeFoto,
  type FotoFila,
} from "@/lib/fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { esUuid } from "@/lib/validar";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ guardado?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const sesion = await leerSesion();
  if (!esSesionLista(sesion) || !esUuid(id)) return { title: "Foto" };
  const { data } = await clienteDelArchivo(sesion)
    .from("fotos")
    .select("titulo, nombre_archivo")
    .eq("id", id)
    .maybeSingle();
  if (!data) return { title: "Foto" };
  return { title: tituloDeFoto(data) };
}

export default async function FotoPage({ params, searchParams }: Props) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const { id } = await params;
  const consulta = await searchParams;
  const guardado = (Array.isArray(consulta.guardado) ? consulta.guardado[0] : consulta.guardado) === "1";

  if (!esUuid(id)) {
    return (
      <main>
        <h1 className="font-serif text-4xl">No encontramos esa foto</h1>
        <p className="mt-4 text-ink-soft">Puede que se haya quitado del archivo.</p>
        <Link href="/fotos" className="mt-6 inline-block font-semibold text-clay">
          Volver a las fotos
        </Link>
      </main>
    );
  }

  const { data } = await clienteDelArchivo(sesion).from("fotos").select(SELECCION_FOTO).eq("id", id).maybeSingle();
  const foto = (data ?? null) as unknown as FotoFila | null;
  if (!foto) {
    return (
      <main>
        <h1 className="font-serif text-4xl">No encontramos esa foto</h1>
        <p className="mt-4 text-ink-soft">Puede que se haya quitado del archivo.</p>
        <Link href="/fotos" className="mt-6 inline-block font-semibold text-clay">
          Volver a las fotos
        </Link>
      </main>
    );
  }

  const [conUrl] = await conEnlaceTemporal(sesion.supabase, [foto]);
  const titulo = tituloDeFoto(foto);
  const fecha = textoDeFecha({ anio: foto.anio_toma, mes: foto.mes_toma, dia: foto.dia_toma });
  const subidor = nombreRelacion(foto.subidor);
  const editor = nombreRelacion(foto.actualizador);
  const diaSubida = formatearDiaDeArchivo(foto.creado_en);
  const diaPie = formatearDiaDeArchivo(foto.actualizado_en);
  const propia = foto.subida_por === sesion.usuarioId;
  const puedeQuitar = propia || sesion.miembro.papel === "administrador";
  const fraseSubida = propia
    ? `La subiste tú${diaSubida ? `, el ${diaSubida}` : ""}.`
    : `La subió ${subidor}${diaSubida ? `, el ${diaSubida}` : ""}.`;

  return (
    <main>
      <Link href="/fotos" className="text-ink-soft hover:text-ink">
        Volver a las fotos
      </Link>
      {guardado ? (
        <p role="status" className="mt-4 rounded-xl bg-paper-deep px-4 py-3">
          Pie guardado.
        </p>
      ) : null}
      <figure className="mt-6 overflow-hidden rounded-sm border border-line bg-paper-deep">
        {conUrl?.url ? (
          // Enlace temporal de diez minutos. El original no pasa por un optimizador.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={conUrl.url}
            alt={titulo}
            width={foto.ancho_px}
            height={foto.alto_px}
            referrerPolicy="no-referrer"
            decoding="async"
            className="mx-auto h-auto max-h-[80vh] w-full object-contain"
          />
        ) : (
          <div className="flex min-h-64 items-center justify-center px-6 text-center text-ink-soft">
            No se ha podido preparar la imagen. Recarga la página.
          </div>
        )}
      </figure>

      <div className="mt-8 max-w-2xl">
        <h1 className="font-serif text-5xl leading-tight">{titulo}</h1>
        <p className="mt-3 text-lg text-ink-soft">{fecha ?? "No hay fecha anotada."}</p>
        {foto.lugar ? <p className="mt-1 text-lg">{foto.lugar}</p> : null}
        {foto.descripcion ? (
          <p className="mt-6 whitespace-pre-wrap text-lg leading-relaxed">{foto.descripcion}</p>
        ) : null}
        <p className="mt-6 text-ink-soft">{fraseSubida}</p>
        {pieTocado(foto.creado_en, foto.actualizado_en) ? (
          <p className="text-ink-soft">
            El pie lo actualizó {editor}
            {diaPie ? `, el ${diaPie}` : ""}.
          </p>
        ) : null}
        <p className="mt-2 text-sm text-ink-soft">
          {etiquetaTipo(foto.tipo)} · {foto.ancho_px.toLocaleString("es-ES")} ×{" "}
          {foto.alto_px.toLocaleString("es-ES")} · {formatearTamano(foto.tamano_bytes)}
          {foto.orientacion ? ` · giro de cámara ${foto.orientacion}°` : ""}
        </p>
      </div>

      <div className="mt-12 max-w-2xl border-t border-line pt-8">
        <FormularioPie foto={foto} />
      </div>

      {puedeQuitar ? (
        <div className="mt-10 max-w-2xl border-t border-line pt-8">
          <QuitarFoto id={foto.id} titulo={titulo} />
        </div>
      ) : null}
    </main>
  );
}
