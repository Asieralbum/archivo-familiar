"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  descartarMarca,
  marcarPunto,
  nombrarFotoEntera,
  opinarSobreMarca,
  quedarEn,
} from "@/app/acciones/identificar";
import { boton, botonSecundario, botonTexto, campo, etiqueta } from "@/componentes/estilos";
import { fraseDeMarca, opinionesVivas, rotuloDeMarca, type Marca, type PersonaResumen } from "@/lib/marcas";

type EstadoNombre = "aceptada" | "provisional";

function ElegirNombre({
  personas,
  ocupado,
  onElegir,
}: {
  personas: PersonaResumen[];
  ocupado: boolean;
  onElegir: (personaId: string, nombre: string, estado: EstadoNombre) => Promise<void>;
}) {
  const [nombre, setNombre] = useState("");
  const [personaId, setPersonaId] = useState<string | null>(null);
  const consulta = nombre.trim().toLocaleLowerCase("es");
  const sugerencias =
    consulta.length === 0
      ? []
      : personas.filter((persona) => persona.nombre.toLocaleLowerCase("es").includes(consulta)).slice(0, 6);
  const listo = Boolean(personaId) || nombre.trim().length > 0;

  return (
    <div className="space-y-3">
      <label className={etiqueta}>
        Nombre
        <input
          value={nombre}
          onChange={(evento) => {
            setNombre(evento.target.value);
            setPersonaId(null);
          }}
          className={campo}
          maxLength={80}
          placeholder="Rosario, o el niño del sombrero"
        />
      </label>
      {sugerencias.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {sugerencias.map((persona) => (
            <li key={persona.id}>
              <button
                type="button"
                className={personaId === persona.id ? botonSecundario : botonTexto}
                onClick={() => {
                  setPersonaId(persona.id);
                  setNombre(persona.nombre);
                }}
              >
                {persona.nombre}
                {persona.provisional ? " · provisional" : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={boton}
          disabled={!listo || ocupado}
          onClick={() => void onElegir(personaId ?? "", nombre, "aceptada")}
        >
          Es esta persona
        </button>
        <button
          type="button"
          className={botonSecundario}
          disabled={!listo || ocupado}
          onClick={() => void onElegir(personaId ?? "", nombre, "provisional")}
        >
          Creo que es
        </button>
      </div>
    </div>
  );
}

function MarcaEscrita({
  fotoId,
  marca,
  personas,
  ocupado,
  onError,
  onOcupado,
}: {
  fotoId: string;
  marca: Marca;
  personas: PersonaResumen[];
  ocupado: boolean;
  onError: (texto: string | null) => void;
  onOcupado: (valor: boolean) => void;
}) {
  const [opinando, setOpinando] = useState(false);
  const vivas = opinionesVivas(marca.opiniones);
  const historial = marca.opiniones.filter((opinion) => opinion.estado === "descartada");
  const titulo = marca.clase === "foto" ? "La foto entera" : rotuloDeMarca(marca.opiniones);

  async function ejecutar(tarea: () => Promise<{ error: string } | null>) {
    onError(null);
    onOcupado(true);
    const resultado = await tarea();
    onOcupado(false);
    if (resultado?.error) onError(resultado.error);
  }

  return (
    <article className="rounded-xl border border-line bg-card px-4 py-4">
      <h3 className="font-serif text-2xl leading-tight">{titulo}</h3>
      <p className="mt-2 leading-relaxed">{fraseDeMarca(marca.opiniones)}</p>
      {marca.repetida ? (
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Esta persona ya está en otro punto de la misma foto. Puede ser un doble marcado, o la
          misma persona dos veces.
        </p>
      ) : null}
      <ul className="mt-3 space-y-2">
        {vivas.map((opinion) => (
          <li key={opinion.id} className="flex flex-wrap items-center gap-2">
            <Link href={`/personas/${opinion.personaId}`} className="font-semibold text-clay">
              {opinion.nombre}
              {opinion.estado === "provisional" ? "?" : ""}
            </Link>
            <span className="text-ink-soft">según {opinion.autor}</span>
            {opinion.provisional ? <span className="text-sm text-gold">provisional</span> : null}
            {opinion.estado === "provisional" ? (
              <button
                type="button"
                className={botonTexto}
                disabled={ocupado}
                onClick={() => void ejecutar(() => quedarEn(fotoId, opinion.id))}
              >
                Quedamos en que es esta
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={botonTexto} onClick={() => setOpinando((abierto) => !abierto)}>
          {opinando ? "Cerrar" : "Añadir una opinión"}
        </button>
        <button
          type="button"
          className={botonTexto}
          disabled={ocupado}
          onClick={() => void ejecutar(() => descartarMarca(fotoId, marca.id))}
        >
          Descartar esta marca
        </button>
      </div>
      {opinando ? (
        <div className="mt-3">
          <ElegirNombre
            personas={personas}
            ocupado={ocupado}
            onElegir={(personaId, nombre, estado) =>
              ejecutar(() => opinarSobreMarca(fotoId, marca.id, personaId, nombre, estado))
            }
          />
        </div>
      ) : null}
      {historial.length > 0 ? (
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold">Historial de esta marca</summary>
          <ul className="mt-2 space-y-1 text-ink-soft">
            {historial.map((opinion) => (
              <li key={opinion.id}>
                {opinion.nombre}, lo dijo {opinion.autor}. Descartada.
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </article>
  );
}

export function IdentificarFoto({
  fotoId,
  url,
  ancho,
  alto,
  alt,
  marcas,
  personas,
  faltaTabla,
  children,
}: {
  fotoId: string;
  url: string | null;
  ancho: number;
  alto: number;
  alt: string;
  marcas: Marca[];
  personas: PersonaResumen[];
  faltaTabla: boolean;
  children?: ReactNode;
}) {
  const [marcando, setMarcando] = useState(false);
  const [punto, setPunto] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const activas = marcas.filter((marca) => marca.estado === "activo");
  const puntos = activas.filter((marca) => marca.clase === "punto");
  const entera = activas.find((marca) => marca.clase === "foto") ?? null;
  const descartadas = marcas.filter((marca) => marca.estado === "descartado");
  const relacion = ancho > 0 && alto > 0 ? ancho / alto : 1;

  async function ejecutar(tarea: () => Promise<{ error: string } | null>, alTerminar?: () => void) {
    setError(null);
    setOcupado(true);
    const resultado = await tarea();
    setOcupado(false);
    if (resultado?.error) {
      setError(resultado.error);
      return;
    }
    alTerminar?.();
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_22rem]">
      <div>
        {url ? (
          <div
            className={`relative mx-auto ${marcando ? "cursor-crosshair" : ""}`}
            style={{ width: `min(100%, calc(70vh * ${relacion}))`, aspectRatio: `${ancho} / ${alto}` }}
            onClick={(evento) => {
              if (!marcando) return;
              const rect = evento.currentTarget.getBoundingClientRect();
              if (rect.width < 1 || rect.height < 1) return;
              const x = (evento.clientX - rect.left) / rect.width;
              const y = (evento.clientY - rect.top) / rect.height;
              if (x < 0 || y < 0 || x > 1 || y > 1) return;
              setPunto({ x, y });
              setMarcando(false);
            }}
          >
            {/* El original no se reescribe. El punto es una fracción de esta presentación. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={alt}
              width={ancho}
              height={alto}
              referrerPolicy="no-referrer"
              decoding="async"
              draggable={false}
              className="block h-full w-full rounded-sm border border-line bg-paper-deep"
            />
            {puntos.map((marca, indice) => (
              <span
                key={marca.id}
                className="pointer-events-none absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                style={{ left: `${marca.x * 100}%`, top: `${marca.y * 100}%` }}
              >
                <span className="absolute left-1.5 top-1.5 h-8 w-8 rounded-full border-[3px] border-clay bg-transparent ring-2 ring-white" />
                <span className="absolute right-0 top-0 text-xs font-semibold leading-none text-clay [text-shadow:0_0_3px_#fff,0_0_3px_#fff]">
                  {indice + 1}
                </span>
              </span>
            ))}
            {punto ? (
              <span
                className="pointer-events-none absolute z-10 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-gold bg-transparent ring-2 ring-white"
                style={{ left: `${punto.x * 100}%`, top: `${punto.y * 100}%` }}
              />
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-64 items-center justify-center rounded-sm border border-line bg-paper-deep px-6 text-center text-ink-soft">
            No se ha podido preparar la imagen. Recarga la página.
          </div>
        )}
        {marcando ? (
          <p className="mt-3 text-ink-soft">Pulsa la foto sobre la persona. El archivo no se modifica.</p>
        ) : null}
        {children}
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-3xl">Quién sale</h2>
          <p className="mt-2 leading-relaxed text-ink-soft">
            Si es una sola persona, nómbrala. Si hay varias, marca un punto en cada una. El nombre
            se puede volver a usar, y cada opinión queda firmada.
          </p>
        </div>

        {faltaTabla ? (
          <p role="alert" className="rounded-xl bg-paper-deep px-4 py-3 leading-relaxed">
            Falta preparar la identificación en Supabase. Hay que ejecutar una vez el SQL de las
            personas y las marcas.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-clay">
            {error}
          </p>
        ) : null}

        {entera ? (
          <MarcaEscrita
            fotoId={fotoId}
            marca={entera}
            personas={personas}
            ocupado={ocupado}
            onError={setError}
            onOcupado={setOcupado}
          />
        ) : (
          <div className="rounded-xl border border-line bg-card px-4 py-4">
            <h3 className="font-serif text-2xl">La foto entera</h3>
            <p className="mt-2 text-ink-soft">Si solo sale una persona, no hace falta un punto.</p>
            <div className="mt-3">
              <ElegirNombre
                personas={personas}
                ocupado={ocupado || faltaTabla}
                onElegir={(personaId, nombre, estado) =>
                  ejecutar(() => nombrarFotoEntera(fotoId, personaId, nombre, estado))
                }
              />
            </div>
          </div>
        )}

        <div className="rounded-xl border border-line bg-card px-4 py-4">
          <h3 className="font-serif text-2xl">Un punto</h3>
          <p className="mt-2 text-ink-soft">Un punto por persona. Varios, si hay varias.</p>
          {punto ? (
            <div className="mt-3">
              <p className="text-sm text-ink-soft">
                Punto en {(punto.x * 100).toFixed(0)}% a lo ancho y {(punto.y * 100).toFixed(0)}% a
                lo alto.
              </p>
              <div className="mt-3">
                <ElegirNombre
                  personas={personas}
                  ocupado={ocupado || faltaTabla}
                  onElegir={(personaId, nombre, estado) =>
                    ejecutar(
                      () => marcarPunto(fotoId, punto.x, punto.y, personaId, nombre, estado),
                      () => setPunto(null),
                    )
                  }
                />
              </div>
              <button type="button" className={`${botonTexto} mt-2`} onClick={() => setPunto(null)}>
                Cancelar este punto
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={`${botonSecundario} mt-3`}
              disabled={!url || ocupado || faltaTabla}
              onClick={() => setMarcando((activo) => !activo)}
            >
              {marcando ? "Dejar de marcar" : "Marcar un punto"}
            </button>
          )}
        </div>

        {puntos.length > 0 ? (
          <ol className="space-y-3">
            {puntos.map((marca, indice) => (
              <li key={marca.id} className="flex gap-3">
                <span className="mt-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-clay text-sm font-semibold text-white">
                  {indice + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <MarcaEscrita
                    fotoId={fotoId}
                    marca={marca}
                    personas={personas}
                    ocupado={ocupado}
                    onError={setError}
                    onOcupado={setOcupado}
                  />
                </div>
              </li>
            ))}
          </ol>
        ) : null}

        {descartadas.length > 0 ? (
          <details>
            <summary className="cursor-pointer font-semibold">Marcas descartadas</summary>
            <ul className="mt-2 space-y-1 text-ink-soft">
              {descartadas.map((marca) => (
                <li key={marca.id}>
                  {marca.clase === "foto" ? "La foto entera" : "Un punto"}: {rotuloDeMarca(marca.opiniones)}.
                  Ya no se dibuja.
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
    </div>
  );
}
