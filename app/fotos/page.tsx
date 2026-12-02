import Link from "next/link";
import { CuadriculaFotos, type FotoTarjeta } from "@/componentes/cuadricula-fotos";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { boton, botonSecundario, campo, etiqueta } from "@/componentes/estilos";
import { clienteDelArchivo } from "@/lib/archivo";
import { rotulosDeFotos } from "@/lib/cargar-marcas";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { ANIO_MAXIMO, ANIO_MINIMO, textoDeFecha } from "@/lib/fechas";
import { FOTOS_POR_PAGINA, SELECCION_FOTO, tituloDeFoto, type FotoFila } from "@/lib/fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Fotos" };

function uno(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? "";
}

function leerPagina(valor: string): number {
  if (!/^\d{1,4}$/.test(valor)) return 1;
  const numero = Number(valor);
  return numero >= 1 ? numero : 1;
}

function leerAnio(valor: string): number | null {
  if (!/^\d{4}$/.test(valor)) return null;
  const anio = Number(valor);
  if (anio < ANIO_MINIMO || anio > ANIO_MAXIMO) return null;
  return anio;
}

function enlaceDePagina(pagina: number, anio: number | null) {
  const params = new URLSearchParams();
  if (anio) params.set("anio", String(anio));
  if (pagina > 1) params.set("pagina", String(pagina));
  const consulta = params.toString();
  return consulta ? `/fotos?${consulta}` : "/fotos";
}

export default async function FotosPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string | string[]; pagina?: string | string[]; aviso?: string | string[] }>;
}) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const params = await searchParams;
  const anio = leerAnio(uno(params.anio));
  const pagina = leerPagina(uno(params.pagina));
  const aviso = uno(params.aviso);

  const archivo = clienteDelArchivo(sesion);
  const { data: aniosFilas } = await archivo
    .from("fotos")
    .select("anio_toma")
    .not("anio_toma", "is", null);

  const anios = [
    ...new Set(
      (aniosFilas ?? [])
        .map((fila) => fila.anio_toma)
        .filter((valor): valor is number => typeof valor === "number"),
    ),
  ].sort((a, b) => a - b);

  let consulta = archivo
    .from("fotos")
    .select(SELECCION_FOTO, { count: "exact" })
    .order("anio_toma", { ascending: true, nullsFirst: false })
    .order("mes_toma", { ascending: true, nullsFirst: false })
    .order("dia_toma", { ascending: true, nullsFirst: false })
    .order("creado_en", { ascending: true });

  if (anio) consulta = consulta.eq("anio_toma", anio);

  const desde = (pagina - 1) * FOTOS_POR_PAGINA;
  const { data, count, error } = await consulta.range(desde, desde + FOTOS_POR_PAGINA - 1);
  const total = count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / FOTOS_POR_PAGINA));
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-5xl">Fotos</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-soft">
            De la más antigua a la más nueva. Las que no tienen fecha van al final.
          </p>
        </div>
        <Link href="/fotos/subir" className={boton}>
          Subir fotos
        </Link>
      </div>

      {aviso === "armario" ? (
        <p role="status" className="mt-6 rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          La foto ya no está en el álbum. El archivo original no se ha podido retirar del armario.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-6 text-clay">
          No se han podido leer las fotos. Si el proyecto es nuevo, ejecuta el SQL de la fase 1.
        </p>
      ) : null}

      {anios.length > 0 ? (
        <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
          <label className={etiqueta}>
            Año
            <select name="anio" defaultValue={anio ? String(anio) : ""} className={campo}>
              <option value="">Todos</option>
              {anios.map((valor) => (
                <option key={valor} value={valor}>
                  {valor}
                </option>
              ))}
            </select>
          </label>
          <button className={botonSecundario} type="submit">
            Ver
          </button>
        </form>
      ) : null}

      <p className="mt-8 text-ink-soft">
        {total === 1 ? "1 foto" : `${total.toLocaleString("es-ES")} fotos`}
      </p>

      <div className="mt-6">
        {tarjetas.length === 0 ? (
          <EstadoVacio
            titulo={anio ? `No hay fotos de ${anio}` : "El álbum está vacío"}
            texto={
              anio
                ? "Prueba con otro año, o deja el filtro en blanco para verlas todas."
                : "Sube la primera. Se aceptan JPEG, PNG y WEBP, y el archivo se guarda sin modificarlo."
            }
            href={anio ? "/fotos" : "/fotos/subir"}
            accion={anio ? "Ver todos los años" : "Subir fotos"}
          />
        ) : (
          <CuadriculaFotos fotos={tarjetas} />
        )}
      </div>

      {paginas > 1 ? (
        <nav className="mt-10 flex flex-wrap items-center gap-4" aria-label="Páginas">
          {pagina > 1 ? (
            <Link href={enlaceDePagina(pagina - 1, anio)} className={botonSecundario}>
              Anterior
            </Link>
          ) : null}
          <span className="text-ink-soft">
            Página {Math.min(pagina, paginas)} de {paginas}
          </span>
          {pagina < paginas ? (
            <Link href={enlaceDePagina(pagina + 1, anio)} className={botonSecundario}>
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}
