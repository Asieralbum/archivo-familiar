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
import { faltaColumnaDeGente, numeroGuardado } from "@/lib/gente";
import {
  leFaltaElDato,
  leerOrden,
  ordenarFotos,
  textoDelOrden,
  type FilaOrden,
  type OrdenFotos,
} from "@/lib/ordenar-fotos";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { cuentasDeIdentificacion, faltaPorNombrar } from "@/lib/sin-identificar";

export const metadata = { title: "Fotos" };

const ORDENES: Array<{ id: OrdenFotos; etiqueta: string }> = [
  { id: "fecha", etiqueta: "Por fecha" },
  { id: "persona", etiqueta: "Por persona" },
  { id: "lugar", etiqueta: "Por lugar" },
];

type FilaMinima = {
  id: string;
  anio_toma: number | null;
  mes_toma: number | null;
  dia_toma: number | null;
  lugar: string | null;
  creado_en: string;
  cuanta_gente?: unknown;
};

type FilaAlbum = FilaOrden & {
  gente: number | null;
  personas: number;
};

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

function enlaceDePagina(pagina: number, anio: number | null, faltan: boolean, orden: OrdenFotos) {
  const params = new URLSearchParams();
  if (anio) params.set("anio", String(anio));
  if (faltan) params.set("faltan", "1");
  if (orden !== "fecha") params.set("orden", orden);
  if (pagina > 1) params.set("pagina", String(pagina));
  const consulta = params.toString();
  return consulta ? `/fotos?${consulta}` : "/fotos";
}

function fraseFaltan(faltan: number, anio: number | null): string {
  const cuantas = faltan === 1 ? "Falta 1 foto" : `Faltan ${faltan.toLocaleString("es-ES")} fotos`;
  return `${cuantas}${anio ? ` de ${anio}` : ""} por nombrar`;
}

async function leerFilas(
  archivo: SupabaseClient,
  anio: number | null,
  conGente: boolean,
): Promise<{ filas: FilaMinima[]; error: { message?: string; code?: string } | null }> {
  const columnas = conGente
    ? "id, anio_toma, mes_toma, dia_toma, lugar, creado_en, cuanta_gente"
    : "id, anio_toma, mes_toma, dia_toma, lugar, creado_en";
  const filas: FilaMinima[] = [];
  for (let pagina = 0; pagina < 50; pagina += 1) {
    const desde = pagina * 1000;
    let consulta = archivo.from("fotos").select(columnas);
    if (anio) consulta = consulta.eq("anio_toma", anio);
    const { data, error } = await consulta.range(desde, desde + 999);
    if (error) return { filas: [], error };
    const lote = (data ?? []) as unknown as FilaMinima[];
    filas.push(...lote);
    if (lote.length < 1000) break;
  }
  return { filas, error: null };
}

export default async function FotosPage({
  searchParams,
}: {
  searchParams: Promise<{
    anio?: string | string[];
    pagina?: string | string[];
    aviso?: string | string[];
    faltan?: string | string[];
    orden?: string | string[];
  }>;
}) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const params = await searchParams;
  const anio = leerAnio(uno(params.anio));
  const paginaPedida = leerPagina(uno(params.pagina));
  const aviso = uno(params.aviso);
  const orden = leerOrden(uno(params.orden));
  const textoOrden = textoDelOrden(orden);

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

  const conGente = await leerFilas(archivo, anio, true);
  const album = conGente.error && faltaColumnaDeGente(conGente.error)
    ? await leerFilas(archivo, anio, false)
    : conGente;
  const cuentas = await cuentasDeIdentificacion(archivo);
  const puedeContar = !cuentas.faltaTabla && !cuentas.error;

  const preparadas: FilaAlbum[] = album.filas.map((fila) => {
    const cuenta = cuentas.porFoto.get(fila.id);
    const personas = cuenta?.cantidad ?? 0;
    return {
      id: fila.id,
      anio: fila.anio_toma,
      mes: fila.mes_toma,
      dia: fila.dia_toma,
      creado: fila.creado_en,
      lugar: fila.lugar,
      persona: personas > 0 ? (cuenta?.primera ?? "Sin nombre") : null,
      gente: numeroGuardado(fila.cuanta_gente),
      personas,
    };
  });
  const ordenadas = album.error ? [] : ordenarFotos(preparadas, orden);
  const incompletas = ordenadas.filter((fila) => faltaPorNombrar(fila.gente, fila.personas));
  const faltan = puedeContar && !album.error ? incompletas.length : null;
  const viendoFaltan = uno(params.faltan) === "1" && faltan !== null;
  const lista = viendoFaltan ? incompletas : ordenadas;

  let fotos: FotoFila[] = [];
  let error: { message?: string } | null = album.error;
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / FOTOS_POR_PAGINA));
  const pagina = Math.min(paginaPedida, paginas);
  const paginaFilas = lista.slice((pagina - 1) * FOTOS_POR_PAGINA, pagina * FOTOS_POR_PAGINA);

  if (!album.error && paginaFilas.length > 0) {
    const respuesta = await archivo.from("fotos").select(SELECCION_FOTO).in("id", paginaFilas.map((fila) => fila.id));
    error = respuesta.error;
    const porId = new Map(((respuesta.data ?? []) as unknown as FotoFila[]).map((foto) => [foto.id, foto]));
    fotos = paginaFilas.flatMap((fila) => {
      const foto = porId.get(fila.id);
      return foto ? [foto] : [];
    });
  }

  const conUrl = await conEnlaceTemporal(sesion.supabase, fotos);
  const rotulos = await rotulosDeFotos(
    archivo,
    fotos.map((foto) => foto.id),
  );
  const porFila = new Map(paginaFilas.map((fila) => [fila.id, fila]));
  const tarjetas = conUrl.flatMap((foto) => {
    const fila = porFila.get(foto.id);
    if (!fila) return [];
    const tarjeta: FotoTarjeta & { alFinal: boolean } = {
      id: foto.id,
      url: foto.url,
      titulo: tituloDeFoto(foto),
      fecha: textoDeFecha({ anio: foto.anio_toma, mes: foto.mes_toma, dia: foto.dia_toma }),
      lugar: foto.lugar,
      ancho: foto.ancho_px,
      alto: foto.alto_px,
      quien: rotulos.get(foto.id) ?? null,
      aviso: fila.gente !== null && faltaPorNombrar(fila.gente, fila.personas) ? "Falta alguien" : null,
      alFinal: leFaltaElDato(orden, fila),
    };
    return [tarjeta];
  });
  const corte = tarjetas.findIndex((tarjeta) => tarjeta.alFinal);
  const cabeza = corte === -1 ? tarjetas : tarjetas.slice(0, corte);
  const cola = corte === -1 ? [] : tarjetas.slice(corte);
  const volver = enlaceDePagina(1, anio, false, orden);
  const soloEsas = enlaceDePagina(1, anio, true, orden);

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-5xl">Fotos</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-soft">{textoOrden.frase}</p>
        </div>
        <Link href="/fotos/subir" className={boton}>
          Subir fotos
        </Link>
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Orden">
        {ORDENES.map((opcion) => (
          <Link
            key={opcion.id}
            href={enlaceDePagina(1, anio, viendoFaltan, opcion.id)}
            aria-current={orden === opcion.id ? "true" : undefined}
            className={orden === opcion.id ? boton : botonSecundario}
          >
            {opcion.etiqueta}
          </Link>
        ))}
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
      {cuentas.error ? (
        <p role="alert" className="mt-6 text-clay">
          No se ha podido ver cuáles faltan por nombrar.
        </p>
      ) : null}

      {faltan !== null && album.filas.length > 0 && !(viendoFaltan && faltan === 0) ? (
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
                  ? "Estás viendo solo esas. Si ya hay un nombre y falta alguien, la foto sigue aquí."
                  : "No tienen ningún nombre, o ya hay un nombre y falta alguien."}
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
          {orden !== "fecha" ? <input type="hidden" name="orden" value={orden} /> : null}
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
                ? "Ya no falta nadie por nombrar."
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
          <>
            {cabeza.length > 0 ? <CuadriculaFotos fotos={cabeza} /> : null}
            {cola.length > 0 ? (
              <>
                <h2 className={`${cabeza.length > 0 ? "mt-14" : ""} font-serif text-3xl`}>{textoOrden.grupo}</h2>
                <div className="mt-6">
                  <CuadriculaFotos fotos={cola} />
                </div>
              </>
            ) : null}
          </>
        )}
      </div>

      {paginas > 1 ? (
        <nav className="mt-10 flex flex-wrap items-center gap-4" aria-label="Páginas">
          {pagina > 1 ? (
            <Link href={enlaceDePagina(pagina - 1, anio, viendoFaltan, orden)} className={botonSecundario}>
              Anterior
            </Link>
          ) : null}
          <span className="text-ink-soft">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas ? (
            <Link href={enlaceDePagina(pagina + 1, anio, viendoFaltan, orden)} className={botonSecundario}>
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}
