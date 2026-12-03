import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CuadriculaFotos, type FotoTarjeta } from "@/componentes/cuadricula-fotos";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { boton, botonSecundario, campo, etiqueta } from "@/componentes/estilos";
import { clienteDelArchivo } from "@/lib/archivo";
import { rotulosDeFotos } from "@/lib/cargar-marcas";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { ANIO_MAXIMO, ANIO_MINIMO, textoDeFecha } from "@/lib/fechas";
import { FOTOS_POR_PAGINA, SELECCION_FOTO, tituloDeFoto, type FotoFila } from "@/lib/fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { idsIdentificadas, idsSinIdentificar } from "@/lib/sin-identificar";

export const metadata = { title: "Fotos" };

const ORDEN = [
  ["anio_toma", true],
  ["mes_toma", true],
  ["dia_toma", true],
  ["creado_en", true],
] as const;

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

function enlaceDePagina(pagina: number, anio: number | null, faltan: boolean) {
  const params = new URLSearchParams();
  if (anio) params.set("anio", String(anio));
  if (faltan) params.set("faltan", "1");
  if (pagina > 1) params.set("pagina", String(pagina));
  const consulta = params.toString();
  return consulta ? `/fotos?${consulta}` : "/fotos";
}

function fraseFaltan(faltan: number, anio: number | null): string {
  const cuantas = faltan === 1 ? "Falta 1 foto" : `Faltan ${faltan.toLocaleString("es-ES")} fotos`;
  return `${cuantas}${anio ? ` de ${anio}` : ""} por nombrar`;
}

async function idsEnOrden(
  archivo: SupabaseClient,
  anio: number | null,
): Promise<{ ids: string[]; error: boolean }> {
  const ids: string[] = [];
  for (let pagina = 0; pagina < 50; pagina += 1) {
    const desde = pagina * 1000;
    let consulta = archivo.from("fotos").select("id");
    for (const [columna, ascendente] of ORDEN) {
      consulta = consulta.order(columna, { ascending: ascendente, nullsFirst: false });
    }
    if (anio) consulta = consulta.eq("anio_toma", anio);
    const { data, error } = await consulta.range(desde, desde + 999);
    if (error) return { ids: [], error: true };
    const filas = (data ?? []) as unknown as Array<{ id: string }>;
    for (const fila of filas) ids.push(fila.id);
    if (filas.length < 1000) break;
  }
  return { ids, error: false };
}

export default async function FotosPage({
  searchParams,
}: {
  searchParams: Promise<{
    anio?: string | string[];
    pagina?: string | string[];
    aviso?: string | string[];
    faltan?: string | string[];
  }>;
}) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const params = await searchParams;
  const anio = leerAnio(uno(params.anio));
  const paginaPedida = leerPagina(uno(params.pagina));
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

  const nombradas = await idsIdentificadas(archivo);
  const puedeContar = !nombradas.faltaTabla && !nombradas.error;
  const album = puedeContar ? await idsEnOrden(archivo, anio) : { ids: [], error: true };
  const sinNombre = album.error ? [] : idsSinIdentificar(album.ids, nombradas.ids);
  const faltan = puedeContar && !album.error ? sinNombre.length : null;
  const viendoFaltan = uno(params.faltan) === "1" && faltan !== null;

  let fotos: FotoFila[] = [];
  let total = 0;
  let error: { message?: string } | null = null;
  let pagina = paginaPedida;

  if (puedeContar && !album.error) {
    const lista = viendoFaltan ? sinNombre : album.ids;
    total = lista.length;
    const paginasAhora = Math.max(1, Math.ceil(total / FOTOS_POR_PAGINA));
    pagina = Math.min(paginaPedida, paginasAhora);
    const paginaIds = lista.slice((pagina - 1) * FOTOS_POR_PAGINA, pagina * FOTOS_POR_PAGINA);
    if (paginaIds.length > 0) {
      const respuesta = await archivo.from("fotos").select(SELECCION_FOTO).in("id", paginaIds);
      error = respuesta.error;
      const porId = new Map(
        ((respuesta.data ?? []) as unknown as FotoFila[]).map((foto) => [foto.id, foto]),
      );
      fotos = paginaIds.flatMap((id) => {
        const foto = porId.get(id);
        return foto ? [foto] : [];
      });
    }
  } else {
    let consulta = archivo.from("fotos").select(SELECCION_FOTO, { count: "exact" });
    for (const [columna, ascendente] of ORDEN) {
      consulta = consulta.order(columna, { ascending: ascendente, nullsFirst: false });
    }
    if (anio) consulta = consulta.eq("anio_toma", anio);
    const desde = (paginaPedida - 1) * FOTOS_POR_PAGINA;
    const respuesta = await consulta.range(desde, desde + FOTOS_POR_PAGINA - 1);
    error = respuesta.error;
    total = respuesta.count ?? 0;
    fotos = (respuesta.data ?? []) as unknown as FotoFila[];
    pagina = Math.min(paginaPedida, Math.max(1, Math.ceil(total / FOTOS_POR_PAGINA)));
  }

  const paginas = Math.max(1, Math.ceil(total / FOTOS_POR_PAGINA));
  const conUrl = await conEnlaceTemporal(sesion.supabase, fotos);
  const rotulos = await rotulosDeFotos(
    archivo,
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
  const volver = enlaceDePagina(1, anio, false);
  const soloEsas = enlaceDePagina(1, anio, true);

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
      {nombradas.error || (puedeContar && album.error) ? (
        <p role="alert" className="mt-6 text-clay">
          No se ha podido ver cuáles faltan por nombrar.
        </p>
      ) : null}

      {faltan !== null && album.ids.length > 0 && !(viendoFaltan && faltan === 0) ? (
        faltan === 0 ? (
          <p className="mt-8 text-lg">
            {anio ? `No falta ninguna de ${anio} por nombrar.` : "No falta ninguna por nombrar."}
          </p>
        ) : (
          <aside className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-sm border-2 border-clay bg-card px-5 py-5">
            <div>
              <p className="font-serif text-3xl">{fraseFaltan(faltan, anio)}</p>
              <p className="mt-2 max-w-xl text-lg leading-relaxed text-ink-soft">
                {viendoFaltan
                  ? "Estás viendo solo esas. No tienen ningún nombre, ni en la foto entera ni en un punto."
                  : "No tienen ningún nombre, ni en la foto entera ni en un punto."}
              </p>
            </div>
            <Link href={viendoFaltan ? volver : soloEsas} className={boton}>
              {viendoFaltan ? (anio ? "Ver todas las de este año" : "Ver todas las fotos") : "Ver solo esas"}
            </Link>
          </aside>
        )
      ) : null}

      {anios.length > 0 ? (
        <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
          {viendoFaltan ? <input type="hidden" name="faltan" value="1" /> : null}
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
            titulo={
              viendoFaltan
                ? anio
                  ? `No falta ninguna de ${anio}`
                  : "No falta ninguna por nombrar"
                : anio
                  ? `No hay fotos de ${anio}`
                  : "El álbum está vacío"
            }
            texto={
              viendoFaltan
                ? "Todas tienen al menos un nombre."
                : anio
                  ? "Prueba con otro año, o deja el filtro en blanco para verlas todas."
                  : "Sube la primera. Se aceptan JPEG, PNG y WEBP, y el archivo se guarda sin modificarlo."
            }
            href={viendoFaltan ? volver : anio ? "/fotos" : "/fotos/subir"}
            accion={
              viendoFaltan
                ? anio
                  ? "Ver todas las de este año"
                  : "Ver todas las fotos"
                : anio
                  ? "Ver todos los años"
                  : "Subir fotos"
            }
          />
        ) : (
          <CuadriculaFotos fotos={tarjetas} />
        )}
      </div>

      {paginas > 1 ? (
        <nav className="mt-10 flex flex-wrap items-center gap-4" aria-label="Páginas">
          {pagina > 1 ? (
            <Link href={enlaceDePagina(pagina - 1, anio, viendoFaltan)} className={botonSecundario}>
              Anterior
            </Link>
          ) : null}
          <span className="text-ink-soft">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas ? (
            <Link href={enlaceDePagina(pagina + 1, anio, viendoFaltan)} className={botonSecundario}>
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}
