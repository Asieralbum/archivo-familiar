import Link from "next/link";
import { FormularioPersona } from "@/componentes/formulario-persona";
import { botonSecundario, campo, etiqueta } from "@/componentes/estilos";
import { clienteDelArchivo } from "@/lib/archivo";
import { faltaTablaDeMarcas } from "@/lib/cargar-marcas";
import { nombrePersona } from "@/lib/marcas";
import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Personas" };

function uno(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? "";
}

export default async function PersonasPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const q = uno((await searchParams).q)
    .trim()
    .slice(0, 80)
    .replace(/[%_]/g, "");
  let consulta = clienteDelArchivo(sesion)
    .from("personas")
    .select("id, nombre, apellidos, nombre_familiar, provisional")
    .is("fusionada_en_id", null)
    .order("nombre", { ascending: true });
  if (q) consulta = consulta.ilike("nombre", `%${q}%`);
  const { data, error } = await consulta;

  return (
    <main className="max-w-2xl">
      <h1 className="font-serif text-5xl">Personas</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Cada nombre se puede poner en muchas fotos. La ficha no es una cuenta: quien no entra
        también puede salir en el álbum.
      </p>

      {faltaTablaDeMarcas(error) ? (
        <p role="alert" className="mt-6 rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          Falta preparar la identificación en Supabase. Hay que ejecutar una vez el SQL de las
          personas y las marcas.
        </p>
      ) : null}
      {error && !faltaTablaDeMarcas(error) ? (
        <p role="alert" className="mt-6 text-clay">
          No se han podido leer las personas.
        </p>
      ) : null}

      <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
        <label className={etiqueta}>
          Buscar
          <input name="q" defaultValue={q} className={campo} />
        </label>
        <button className={botonSecundario} type="submit">
          Ver
        </button>
      </form>

      <ul className="mt-8 divide-y divide-line">
        {(data ?? []).map((fila) => (
          <li key={fila.id}>
            <Link href={`/personas/${fila.id}`} className="flex min-h-14 items-center justify-between gap-4 py-3">
              <span className="font-serif text-2xl">{nombrePersona(fila)}</span>
              {fila.provisional ? <span className="text-sm font-semibold text-gold">provisional</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {!error && (data ?? []).length === 0 ? (
        <p className="mt-6 text-ink-soft">
          {q ? "Nadie se llama así todavía." : "Todavía no hay nombres. Se crean al marcar una foto, o aquí."}
        </p>
      ) : null}

      <div className="mt-10">
        <FormularioPersona />
      </div>
    </main>
  );
}
