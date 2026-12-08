"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  anadirFiliacion,
  anadirUnion,
  anotarParejaDelHijo,
  cerrarUnion,
  quitarFiliacion,
  quitarUnion,
} from "@/app/acciones/parentesco";
import { boton, botonSecundario, botonTexto, campo, etiqueta } from "@/componentes/estilos";
import type {
  FiliacionVisible,
  HermanoVisible,
  ParentescoDeFicha,
  PersonaOpcion,
  UnionVisible,
} from "@/lib/cargar-parentesco";
import { fraseDeHermano, textoDeAnios, textoDeUnion, AVISO_TABLA_PARENTESCO, type TipoFiliacion, type TipoUnion } from "@/lib/parentesco";

function ElegirPersona({
  opciones,
  nombre,
  personaId,
  onNombre,
  onPersona,
}: {
  opciones: PersonaOpcion[];
  nombre: string;
  personaId: string;
  onNombre: (valor: string) => void;
  onPersona: (id: string) => void;
}) {
  const consulta = nombre.trim().toLocaleLowerCase("es");
  const sugerencias =
    consulta.length === 0
      ? []
      : opciones.filter((persona) => persona.nombre.toLocaleLowerCase("es").includes(consulta)).slice(0, 6);

  return (
    <div className="space-y-3">
      <label className={etiqueta}>
        Nombre
        <input
          value={nombre}
          autoComplete="off"
          maxLength={80}
          className={campo}
          onChange={(evento) => onNombre(evento.target.value)}
        />
      </label>
      {sugerencias.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {sugerencias.map((persona) => (
            <li key={persona.id}>
              <button
                type="button"
                className={personaId === persona.id ? botonSecundario : botonTexto}
                onClick={() => onPersona(persona.id)}
              >
                {persona.nombre}
                {persona.provisional ? " · provisional" : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Aviso({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-clay">
      {texto}
    </p>
  );
}

function QuitarVinculo({
  texto,
  confirmar,
  onQuitar,
}: {
  texto: string;
  confirmar: string;
  onQuitar: () => Promise<string | null>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!abierto) {
    return (
      <button type="button" className={botonTexto} onClick={() => setAbierto(true)}>
        {texto}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm leading-relaxed text-ink-soft">{confirmar}</p>
      <Aviso texto={error} />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={boton}
          disabled={ocupado}
          onClick={() => {
            setOcupado(true);
            void onQuitar().then((fallo) => {
              setOcupado(false);
              if (fallo) setError(fallo);
            });
          }}
        >
          {ocupado ? "Quitando…" : "Sí, quitar el vínculo"}
        </button>
        <button type="button" className={botonSecundario} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function FormularioFiliacion({
  personaId,
  sentido,
  opciones,
  parejas,
  botonTextoAlta,
}: {
  personaId: string;
  sentido: "progenitor" | "hijo";
  opciones: PersonaOpcion[];
  parejas: { id: string; nombre: string }[];
  botonTextoAlta: string;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [elegida, setElegida] = useState("");
  const [tipo, setTipo] = useState<TipoFiliacion>("registrada");
  const [conPareja, setConPareja] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listo = Boolean(elegida) || nombre.trim().length > 0;

  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        setOcupado(true);
        setError(null);
        void anadirFiliacion(personaId, elegida, nombre, sentido, tipo, conPareja).then((resultado) => {
          setOcupado(false);
          if (resultado?.error) {
            setError(resultado.error);
            return;
          }
          setNombre("");
          setElegida("");
          setTipo("registrada");
          setConPareja("");
          router.refresh();
        });
      }}
    >
      <ElegirPersona
        opciones={opciones}
        nombre={nombre}
        personaId={elegida}
        onNombre={(valor) => {
          setNombre(valor);
          setElegida("");
        }}
        onPersona={(id) => {
          const persona = opciones.find((opcion) => opcion.id === id);
          setElegida(id);
          setNombre(persona?.nombre ?? "");
        }}
      />
      {sentido === "hijo" && parejas.length > 0 ? (
        <label className={etiqueta}>
          Con qué pareja se tuvo
          <select className={campo} value={conPareja} onChange={(evento) => setConPareja(evento.target.value)}>
            <option value="">No consta</option>
            {parejas.map((pareja) => (
              <option key={pareja.id} value={pareja.id}>
                {pareja.nombre}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className={etiqueta}>
        Tipo
        <select
          className={campo}
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value as TipoFiliacion)}
        >
          <option value="registrada">Padre o madre</option>
          <option value="adoptiva">Adoptivo</option>
          <option value="de_crianza">De crianza</option>
        </select>
      </label>
      <Aviso texto={error} />
      <button className={boton} type="submit" disabled={!listo || ocupado}>
        {ocupado ? "Guardando…" : botonTextoAlta}
      </button>
    </form>
  );
}

function ListaFiliacion({
  personaId,
  filas,
  vacio,
}: {
  personaId: string;
  filas: FiliacionVisible[];
  vacio: string;
}) {
  const router = useRouter();
  if (filas.length === 0) return <p className="mt-3 text-ink-soft">{vacio}</p>;
  return (
    <ul className="mt-4 divide-y divide-line">
      {filas.map((fila) => (
        <li key={fila.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <Link href={`/personas/${fila.personaId}`} className="font-semibold text-clay">
              {fila.nombre}
            </Link>
            {fila.detalle ? <p className="text-sm text-ink-soft">{fila.detalle}</p> : null}
          </div>
          <QuitarVinculo
            texto="Quitar"
            confirmar="Se quita el vínculo. La ficha sigue."
            onQuitar={async () => {
              const resultado = await quitarFiliacion(personaId, fila.id);
              if (resultado?.error) return resultado.error;
              router.refresh();
              return null;
            }}
          />
        </li>
      ))}
    </ul>
  );
}

function Separacion({ personaId, unionId }: { personaId: string; unionId: string }) {
  const router = useRouter();
  const [anio, setAnio] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        setOcupado(true);
        setError(null);
        void cerrarUnion(personaId, unionId, anio).then((resultado) => {
          setOcupado(false);
          if (resultado?.error) {
            setError(resultado.error);
            return;
          }
          setAnio("");
          router.refresh();
        });
      }}
    >
      <label className={etiqueta}>
        Año en que se separaron
        <input value={anio} inputMode="numeric" maxLength={4} className={campo} onChange={(evento) => setAnio(evento.target.value)} />
      </label>
      <button className={botonSecundario} type="submit" disabled={ocupado || anio.trim().length === 0}>
        {ocupado ? "Guardando…" : "Anotar la separación"}
      </button>
      <Aviso texto={error} />
    </form>
  );
}

function ListaParejas({ personaId, parejas }: { personaId: string; parejas: UnionVisible[] }) {
  const router = useRouter();
  if (parejas.length === 0) return <p className="mt-3 text-ink-soft">Todavía no hay parejas.</p>;
  return (
    <ul className="mt-4 divide-y divide-line">
      {parejas.map((pareja) => {
        const detalle = [textoDeUnion(pareja.tipo), textoDeAnios(pareja.anioInicio, pareja.anioFin), pareja.lugar]
          .filter((parte): parte is string => Boolean(parte))
          .join(" · ");
        return (
          <li key={pareja.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link href={`/personas/${pareja.personaId}`} className="font-semibold text-clay">
                  {pareja.nombre}
                </Link>
                <p className="text-sm text-ink-soft">{detalle}</p>
              </div>
              <QuitarVinculo
                texto="Quitar"
                confirmar="Se quita la unión. Las fichas siguen."
                onQuitar={async () => {
                  const resultado = await quitarUnion(personaId, pareja.id);
                  if (resultado?.error) return resultado.error;
                  router.refresh();
                  return null;
                }}
              />
            </div>
            {pareja.anioFin === null ? <Separacion personaId={personaId} unionId={pareja.id} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function FormularioUnion({
  personaId,
  opciones,
  otra,
}: {
  personaId: string;
  opciones: PersonaOpcion[];
  otra: boolean;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [elegida, setElegida] = useState("");
  const [tipo, setTipo] = useState<TipoUnion>("pareja");
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [lugar, setLugar] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listo = Boolean(elegida) || nombre.trim().length > 0;

  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        setOcupado(true);
        setError(null);
        void anadirUnion(personaId, elegida, nombre, tipo, inicio, fin, lugar).then((resultado) => {
          setOcupado(false);
          if (resultado?.error) {
            setError(resultado.error);
            return;
          }
          setNombre("");
          setElegida("");
          setTipo("pareja");
          setInicio("");
          setFin("");
          setLugar("");
          router.refresh();
        });
      }}
    >
      <ElegirPersona
        opciones={opciones}
        nombre={nombre}
        personaId={elegida}
        onNombre={(valor) => {
          setNombre(valor);
          setElegida("");
        }}
        onPersona={(id) => {
          const persona = opciones.find((opcion) => opcion.id === id);
          setElegida(id);
          setNombre(persona?.nombre ?? "");
        }}
      />
      <label className={etiqueta}>
        Tipo
        <select className={campo} value={tipo} onChange={(evento) => setTipo(evento.target.value as TipoUnion)}>
          <option value="matrimonio">Matrimonio</option>
          <option value="pareja">Pareja</option>
          <option value="otro">Otro vínculo</option>
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={etiqueta}>
          Año de inicio
          <input value={inicio} inputMode="numeric" maxLength={4} className={campo} onChange={(evento) => setInicio(evento.target.value)} />
        </label>
        <label className={etiqueta}>
          Año de fin
          <input value={fin} inputMode="numeric" maxLength={4} className={campo} onChange={(evento) => setFin(evento.target.value)} />
        </label>
      </div>
      <label className={etiqueta}>
        Lugar
        <input value={lugar} maxLength={200} className={campo} onChange={(evento) => setLugar(evento.target.value)} />
      </label>
      <Aviso texto={error} />
      <button className={boton} type="submit" disabled={!listo || ocupado}>
        {ocupado ? "Guardando…" : otra ? "Añadir otra pareja" : "Añadir pareja"}
      </button>
    </form>
  );
}

function AnotarConPareja({
  personaId,
  hijoId,
  parejas,
}: {
  personaId: string;
  hijoId: string;
  parejas: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [elegida, setElegida] = useState(parejas[0]?.id ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (parejas.length === 0) return null;

  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        setOcupado(true);
        setError(null);
        void anotarParejaDelHijo(personaId, hijoId, elegida).then((resultado) => {
          setOcupado(false);
          if (resultado?.error) {
            setError(resultado.error);
            return;
          }
          router.refresh();
        });
      }}
    >
      <label className={etiqueta}>
        Con qué pareja se tuvo
        <select className={campo} value={elegida} onChange={(evento) => setElegida(evento.target.value)}>
          {parejas.map((pareja) => (
            <option key={pareja.id} value={pareja.id}>
              {pareja.nombre}
            </option>
          ))}
        </select>
      </label>
      <button className={botonSecundario} type="submit" disabled={ocupado || !elegida}>
        {ocupado ? "Guardando…" : "Anotar"}
      </button>
      <Aviso texto={error} />
    </form>
  );
}

function ListaHijos({
  personaId,
  filas,
  parejas,
}: {
  personaId: string;
  filas: FiliacionVisible[];
  parejas: UnionVisible[];
}) {
  const router = useRouter();
  if (filas.length === 0) return <p className="mt-3 text-ink-soft">Todavía no hay hijos.</p>;
  return (
    <ul className="mt-4 divide-y divide-line">
      {filas.map((fila) => {
        const ya = new Set(fila.conPareja.map((pareja) => pareja.id));
        const pendientes = parejas
          .filter((pareja) => !ya.has(pareja.personaId))
          .map((pareja) => ({ id: pareja.personaId, nombre: pareja.nombre }));
        const con = fila.conPareja.map((pareja) => pareja.nombre).join(", ");
        return (
          <li key={fila.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link href={`/personas/${fila.personaId}`} className="font-semibold text-clay">
                  {fila.nombre}
                </Link>
                {fila.detalle ? <p className="text-sm text-ink-soft">{fila.detalle}</p> : null}
                {con ? <p className="text-sm text-ink-soft">Con {con}</p> : null}
              </div>
              <QuitarVinculo
                texto="Quitar"
                confirmar="Se quita el vínculo. La ficha sigue."
                onQuitar={async () => {
                  const resultado = await quitarFiliacion(personaId, fila.id);
                  if (resultado?.error) return resultado.error;
                  router.refresh();
                  return null;
                }}
              />
            </div>
            <AnotarConPareja personaId={personaId} hijoId={fila.personaId} parejas={pendientes} />
          </li>
        );
      })}
    </ul>
  );
}

function ListaHermanos({ hermanos, hayPadres }: { hermanos: HermanoVisible[]; hayPadres: boolean }) {
  if (hermanos.length === 0) {
    return (
      <p className="mt-3 text-ink-soft">
        {hayPadres
          ? "Nadie más consta con esos mismos padres."
          : "Hace falta anotar al menos un padre o una madre. Los hermanos salen de ahí."}
      </p>
    );
  }
  return (
    <ul className="mt-4 divide-y divide-line">
      {hermanos.map((hermano) => (
        <li key={hermano.personaId} className="py-3">
          <Link href={`/personas/${hermano.personaId}`} className="font-semibold text-clay">
            {hermano.nombre}
          </Link>
          <p className="text-sm text-ink-soft">{fraseDeHermano(hermano.medio, hermano.progenitores)}</p>
        </li>
      ))}
    </ul>
  );
}

export function Parentesco({ personaId, datos }: { personaId: string; datos: ParentescoDeFicha }) {
  if (datos.faltaTabla) {
    return (
      <p role="alert" className="max-w-2xl rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
        {AVISO_TABLA_PARENTESCO}
      </p>
    );
  }

  const sinEnlazar =
    datos.padres.length === 0 && datos.hijos.length === 0 && datos.hermanos.length === 0 && datos.parejas.length === 0;

  return (
    <div className="max-w-2xl space-y-12">
      {datos.error ? (
        <p role="alert" className="rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
          {datos.error}
        </p>
      ) : null}
      {sinEnlazar && !datos.error ? <p className="text-lg text-ink-soft">Sin enlazar todavía.</p> : null}

      <section>
        <h2 className="font-serif text-3xl">Padres y madres</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">Puede haber más de dos: la madre, el padre y quien crio.</p>
        <ListaFiliacion personaId={personaId} filas={datos.padres} vacio="Todavía no hay padres ni madres." />
        <FormularioFiliacion
          personaId={personaId}
          sentido="progenitor"
          opciones={datos.opciones}
          parejas={[]}
          botonTextoAlta="Añadir padre o madre"
        />
      </section>

      <section>
        <h2 className="font-serif text-3xl">Hijos</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Si se tuvo con una de las parejas, elígela. El árbol lo pone debajo de esa pareja, y no de las otras.
        </p>
        <ListaHijos personaId={personaId} filas={datos.hijos} parejas={datos.parejas} />
        <FormularioFiliacion
          personaId={personaId}
          sentido="hijo"
          opciones={datos.opciones}
          parejas={datos.parejas.map((pareja) => ({ id: pareja.personaId, nombre: pareja.nombre }))}
          botonTextoAlta="Añadir hijo o hija"
        />
      </section>

      <section>
        <h2 className="font-serif text-3xl">Hermanos</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Salen de los padres en común. Si solo comparten uno, es medio hermano.
        </p>
        <ListaHermanos hermanos={datos.hermanos} hayPadres={datos.padres.length > 0} />
      </section>

      <section>
        <h2 className="font-serif text-3xl">Parejas</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Puede haber más de una. El año de fin deja constancia de una separación. La unión sigue escrita.
        </p>
        <ListaParejas personaId={personaId} parejas={datos.parejas} />
        <FormularioUnion personaId={personaId} opciones={datos.opciones} otra={datos.parejas.length > 0} />
      </section>
    </div>
  );
}
