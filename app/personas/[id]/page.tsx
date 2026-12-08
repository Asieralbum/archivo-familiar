import type { Metadata } from "next";
import Link from "next/link";
import { BorrarPersona } from "@/componentes/borrar-persona";
import { CuadriculaFotos, type FotoTarjeta } from "@/componentes/cuadricula-fotos";
import { FormularioNacimiento } from "@/componentes/formulario-nacimiento";
import { Parentesco } from "@/componentes/parentesco";
import { clienteDelArchivo } from "@/lib/archivo";
import { cargarParentesco } from "@/lib/cargar-parentesco";
import { faltaTablaDeMarcas } from "@/lib/cargar-marcas";
import { conEnlaceTemporal } from "@/lib/enlaces";
import { textoDeFecha } from "@/lib/fechas";
import { SELECCION_FOTO, tituloDeFoto, type FotoFila } from "@/lib/fotos";
import { nombrePersona } from "@/lib/marcas";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { esUuid } from "@/lib/validar";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fecha?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const sesion = await leerSesion();
  if (!esSesionLista(sesion) || !esUuid(id)) return { title: "Persona" };
  const { data } = await clienteDelArchivo(sesion)
    .from("personas")
    .select("nombre, apellidos, nombre_familiar")
    .eq("id", id)
    .maybeSingle();
  if (!data) return { title: "Persona" };
  return { title: nombrePersona(data) };
}

export default async function PersonaPage({ params, searchParams }: Props) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;
  const { id } = await params;
  const fechaAvisada = (await searchParams).fecha;
  const fechaGuardada = fechaAvisada === "1" || (Array.isArray(fechaAvisada) && fechaAvisada.includes("1"));
  if (!esUuid(id)) {
    return (
      <main>
        <h1 className="font-serif text-4xl">No encontramos a esa persona</h1>
      </main>
    );
  }

  const cliente = clienteDelArchivo(sesion);
  const { data: persona, error } = await cliente
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, anio_nacimiento, mes_nacimiento, dia_nacimiento, anio_fallecimiento, mes_fallecimiento, dia_fallecimiento")
    .eq("id", id)
    .maybeSingle();

  if (faltaTablaDeMarcas(error)) {
    return (
      <main className="max-w-2xl">
        <p role="alert" className="rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          Falta preparar la identificación en Supabase. Hay que ejecutar una vez el SQL de las
          personas y las marcas.
        </p>
      </main>
    );
  }
  if (!persona) {
    return (
      <main>
        <h1 className="font-serif text-4xl">No encontramos a esa persona</h1>
        <Link href="/personas" className="mt-6 inline-block font-semibold text-clay">
          Volver a las personas
        </Link>
      </main>
    );
  }

  const opiniones = await cliente
    .from("identificaciones")
    .select("recuadro_id, estado")
    .eq("persona_id", id)
    .neq("estado", "descartada");
  const recuadroIds = [...new Set((opiniones.data ?? []).map((fila) => fila.recuadro_id))];
  const recuadros = recuadroIds.length
    ? await cliente.from("recuadros").select("id, foto_id, estado").in("id", recuadroIds)
    : { data: [] };
  const activos = new Set((recuadros.data ?? []).filter((fila) => fila.estado === "activo").map((fila) => fila.id));
  const fotoPorRecuadro = new Map((recuadros.data ?? []).map((fila) => [fila.id, fila.foto_id]));
  const enDuda = new Set<string>();
  const confirmadas = new Set<string>();
  for (const opinion of opiniones.data ?? []) {
    if (!activos.has(opinion.recuadro_id)) continue;
    const fotoId = fotoPorRecuadro.get(opinion.recuadro_id);
    if (!fotoId) continue;
    if (opinion.estado === "aceptada") confirmadas.add(fotoId);
    else enDuda.add(fotoId);
  }
  const fotoIds = [...new Set([...confirmadas, ...enDuda])];
  const fotos = fotoIds.length
    ? await cliente.from("fotos").select(SELECCION_FOTO).in("id", fotoIds)
    : { data: [] };
  const filas = (fotos.data ?? []) as unknown as FotoFila[];
  const conUrl = await conEnlaceTemporal(sesion.supabase, filas);
  const tarjetas: FotoTarjeta[] = conUrl.map((foto) => ({
    id: foto.id,
    url: foto.url,
    titulo: tituloDeFoto(foto),
    fecha: textoDeFecha({ anio: foto.anio_toma, mes: foto.mes_toma, dia: foto.dia_toma }),
    lugar: foto.lugar,
    ancho: foto.ancho_px,
    alto: foto.alto_px,
    aviso: confirmadas.has(foto.id) ? null : "En duda",
  }));
  const nombre = nombrePersona(persona);
  const parentesco = await cargarParentesco(cliente, id);

  return (
    <main>
      <Link href="/personas" className="text-ink-soft hover:text-ink">
        Volver a las personas
      </Link>
      <h1 className="mt-4 font-serif text-5xl leading-tight">{nombre}</h1>
      <p className="mt-3 text-lg text-ink-soft">
        {tarjetas.length === 1 ? "Sale en 1 foto." : `Sale en ${tarjetas.length} fotos.`}
      </p>
      <p className="mt-3">
        <Link href={`/arbol?persona=${id}`} className="font-semibold text-clay">
          Ver en el árbol
        </Link>
      </p>
      {fechaGuardada ? <p className="mt-6 text-lg">Fechas guardadas.</p> : null}
      <FormularioNacimiento
        id={id}
        anio={persona.anio_nacimiento}
        mes={persona.mes_nacimiento}
        dia={persona.dia_nacimiento}
        anioDefuncion={persona.anio_fallecimiento}
        mesDefuncion={persona.mes_fallecimiento}
        diaDefuncion={persona.dia_fallecimiento}
      />
      <div className="mt-10">
        <Parentesco personaId={id} datos={parentesco} />
      </div>
      <div className="mt-12">
        {tarjetas.length === 0 ? (
          <p className="text-ink-soft">Todavía no está marcada en ninguna foto.</p>
        ) : (
          <CuadriculaFotos fotos={tarjetas} />
        )}
      </div>
      <section className="mt-16 border-t border-line pt-8">
        <h2 className="font-serif text-3xl">Borrar la ficha</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Si esta persona se creó de prueba, se puede borrar. Pregunta dos veces.
        </p>
        <div className="mt-4">
          <BorrarPersona id={id} nombre={nombre} />
        </div>
      </section>
    </main>
  );
}
