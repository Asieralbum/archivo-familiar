import Link from "next/link";
import { CuadriculaFotos, type FotoTarjeta } from "@/componentes/cuadricula-fotos";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { boton } from "@/componentes/estilos";
import { clienteDelArchivo } from "@/lib/archivo";
import { rotulosDeFotos } from "@/lib/cargar-marcas";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { textoDeFecha } from "@/lib/fechas";
import { RECIENTES, SELECCION_FOTO, tituloDeFoto, type FotoFila } from "@/lib/fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Inicio" };

export default async function Inicio() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const { data, error } = await clienteDelArchivo(sesion)
    .from("fotos")
    .select(SELECCION_FOTO)
    .order("creado_en", { ascending: false })
    .limit(RECIENTES);

  if (error) {
    return (
      <main>
        <h1 className="font-serif text-5xl leading-tight">Hola, {sesion.miembro.nombre_visible}.</h1>
        <p role="alert" className="mt-4 max-w-2xl text-lg leading-relaxed">
          No se han podido leer las fotos. Si el proyecto de Supabase es nuevo, ejecuta el SQL de
          la fase 1 que indica el README.
        </p>
      </main>
    );
  }

  const fotos = (data ?? []) as unknown as FotoFila[];
  const conUrl = await conEnlaceTemporal(sesion.supabase, fotos);
  const rotulos = await rotulosDeFotos(
    clienteDelArchivo(sesion),
    fotos.map((foto) => foto.id),
  );
  const tarjetas: FotoTarjeta[] = conUrl.map((foto) => ({
    id: foto.id,
    url: foto.url,
    titulo: tituloDeFoto(foto),
    fecha: textoDeFecha({ anio: foto.anio_toma, mes: foto.mes_toma, dia: foto.dia_toma }),
    lugar: foto.lugar,
    ancho: foto.ancho_px,
    alto: foto.alto_px,
    quien: rotulos.get(foto.id) ?? null,
  }));

  return (
    <main>
      <p className="text-sm font-semibold tracking-wide text-gold">Álbum privado</p>
      <h1 className="mt-2 font-serif text-5xl leading-tight">Hola, {sesion.miembro.nombre_visible}.</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">
        Este es el archivo de la familia. Solo lo ve quien ha sido invitado.
      </p>
      <Link href="/fotos/subir" className={`${boton} mt-8`}>
        Subir fotos
      </Link>

      <section className="mt-14">
        <h2 className="font-serif text-3xl">Las últimas que han llegado</h2>
        <div className="mt-6">
          {tarjetas.length === 0 ? (
            <EstadoVacio
              titulo="Todavía no hay fotos"
              texto="Cuando subas la primera, aparecerá aquí. El archivo original se guarda tal cual, sin recortes ni retoques."
              href="/fotos/subir"
              accion="Subir la primera"
            />
          ) : (
            <CuadriculaFotos fotos={tarjetas} />
          )}
        </div>
      </section>
    </main>
  );
}
