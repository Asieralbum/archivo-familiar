import type { Metadata } from "next";
import Link from "next/link";
import { FormularioPie } from "@/componentes/formulario-pie";
import { IdentificarFoto } from "@/componentes/identificar-foto";
import { QuitarFoto } from "@/componentes/quitar-foto";
import { clienteDelArchivo } from "@/lib/archivo";
import { cargarIdentificacion } from "@/lib/cargar-marcas";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { formatearDiaDeArchivo, textoDeFecha } from "@/lib/fechas";
import { numeroGuardado } from "@/lib/gente";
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

  const genteFila = await clienteDelArchivo(sesion)
    .from("fotos")
    .select("cuanta_gente")
    .eq("id", foto.id)
    .maybeSingle();
  const cuantaGente = genteFila.error ? null : numeroGuardado(genteFila.data?.cuanta_gente);
  const [conUrl] = await conEnlaceTemporal(sesion.supabase, [foto]);
  const identificacion = await cargarIdentificacion(clienteDelArchivo(sesion), foto.id);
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
      <div className="mt-6">
        <IdentificarFoto
          fotoId={foto.id}
          url={conUrl?.url ?? null}
          ancho={foto.ancho_px}
          alto={foto.alto_px}
          alt={titulo}
          marcas={identificacion.marcas}
          personas={identificacion.personas}
          faltaTabla={identificacion.faltaTabla}
        >
          <div className="mt-8">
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

          <div className="mt-12 border-t border-line pt-8">
            <FormularioPie foto={{ ...foto, cuanta_gente: cuantaGente }} />
          </div>

          {puedeQuitar ? (
            <div className="mt-10 border-t border-line pt-8">
              <QuitarFoto id={foto.id} titulo={titulo} />
            </div>
          ) : null}
        </IdentificarFoto>
      </div>
    </main>
  );
}
