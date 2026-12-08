import Link from "next/link";
import { DibujoArbol, ListaSinEnlazar } from "@/componentes/dibujo-arbol";
import { boton, campo, etiqueta } from "@/componentes/estilos";
import { clienteDelArchivo } from "@/lib/archivo";
import type { ArbolDibujado } from "@/lib/arbol";
import { cargarArbol } from "@/lib/cargar-arbol";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { esUuid } from "@/lib/validar";

export const metadata = { title: "Árbol" };

function uno(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? "";
}

export default async function ArbolPage({
  searchParams,
}: {
  searchParams: Promise<{ persona?: string | string[] }>;
}) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const pedido = uno((await searchParams).persona);
  const cargado = await cargarArbol(clienteDelArchivo(sesion), esUuid(pedido) ? pedido : null);

  return (
    <main>
      <h1 className="font-serif text-5xl">Árbol</h1>
      {cargado.aviso ? (
        <p role="alert" className="mt-6 max-w-2xl rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          {cargado.aviso}
        </p>
      ) : null}
      {cargado.error ? (
        <p role="alert" className="mt-6 max-w-2xl rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          {cargado.error}
        </p>
      ) : null}
      {cargado.dibujo ? <ArbolListo dibujo={cargado.dibujo} retratos={cargado.retratos} /> : null}
    </main>
  );
}

function ArbolListo({ dibujo, retratos }: { dibujo: ArbolDibujado; retratos: Record<string, string> }) {
  const foco = dibujo.foco;
  const sinFichas = dibujo.conVinculo.length === 0 && dibujo.sinEnlazar.length === 0;
  const seleccion = dibujo.conVinculo.some((persona) => persona.id === foco?.id)
    ? foco?.id
    : dibujo.conVinculo[0]?.id;

  return (
    <>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">
        Las parejas van juntas y los hijos, debajo. Si alguien tuvo más de una, queda en el centro
        y cada pareja a un lado. Cada hijo baja de la pareja con la que se tuvo. La raya llega a
        los dos padres cuando constan los dos, y a uno solo cuando consta uno. Los hermanos salen
        al lado, de mayor a menor. Quien no tiene fecha de nacimiento va al final, y entre ellos por
        el nombre. Desde quien se mire, los padres son los mismos.
        Para cambiar un parentesco, abre la ficha.
      </p>

      {sinFichas ? (
        <p className="mt-8 text-ink-soft">
          Todavía no hay fichas. Se crean en <Link href="/personas" className="font-semibold text-clay">Personas</Link>.
        </p>
      ) : null}

      {foco && dibujo.conVinculo.length > 1 ? (
        <form method="get" action="/arbol" className="mt-8 flex max-w-2xl flex-wrap items-end gap-3">
          <label className={etiqueta}>
            Ver el árbol desde
            <select name="persona" defaultValue={seleccion} className={`${campo} max-w-sm`}>
              {dibujo.conVinculo.map((persona) => (
                <option key={persona.id} value={persona.id}>
                  {persona.nombre}
                </option>
              ))}
            </select>
          </label>
          <button className={boton} type="submit">
            Ver
          </button>
        </form>
      ) : null}

      {foco && dibujo.tarjetas.length > 0 ? (
        <div className="mt-8">
          <h2 className="font-serif text-3xl">Desde {foco.nombre}</h2>
          {dibujo.ancho > 720 ? (
            <p className="mt-2 text-ink-soft">Si la familia es ancha, el dibujo se mueve de lado.</p>
          ) : null}
          <div className="mt-4">
            <DibujoArbol dibujo={dibujo} retratos={retratos} />
          </div>
          {dibujo.hayProgenitorFuera ? (
            <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">
              Si alguien tiene más de dos progenitores, el resto está en su ficha.
            </p>
          ) : null}
        </div>
      ) : null}

      {foco && dibujo.soloEnFicha ? (
        <p className="mt-8 max-w-2xl text-lg leading-relaxed">
          <Link href={`/personas/${foco.id}`} className="font-semibold text-clay">
            {foco.nombre}
          </Link>{" "}
          consta como progenitor de más. Ese vínculo está en su ficha.
        </p>
      ) : null}

      {foco && dibujo.tarjetas.length === 0 && !dibujo.soloEnFicha && dibujo.sinEnlazar.some((persona) => persona.id === foco.id) ? (
        <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ink-soft">
          <Link href={`/personas/${foco.id}`} className="font-semibold text-clay">
            {foco.nombre}
          </Link>{" "}
          todavía no tiene padre, hijo ni pareja.
        </p>
      ) : null}

      <ListaSinEnlazar dibujo={dibujo} />
    </>
  );
}
