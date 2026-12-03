"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  anotarFoto,
  fichaConLaMismaHuella,
  pedirPermisoDeOriginal,
  retirarOriginalSinFicha,
} from "@/app/acciones/subida";
import { CamposFecha } from "@/componentes/campos-fecha";
import { boton, botonSecundario, botonTexto, campo, etiqueta } from "@/componentes/estilos";
import { metadatosOVacios, type Orientacion } from "@/lib/exif";
import {
  archivoConTipo,
  clasificarArchivo,
  CUBO_FOTOS,
  nombreDeArchivo,
  rutaOriginal,
  type TipoImagen,
} from "@/lib/fotos";
import { huellaSha256 } from "@/lib/huella";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { leerCuantaGente } from "@/lib/gente";
import { leerFechaDeFormulario, leerTextoOpcional } from "@/lib/validar";

type Elemento = {
  clave: string;
  archivo: File;
  nombre: string;
  tipo: TipoImagen | null;
  tamano: number;
  estado: "leyendo" | "lista" | "subiendo" | "guardando" | "guardada" | "error";
  error?: string;
  ancho?: number;
  alto?: number;
  orientacion: Orientacion;
  anio: string;
  mes: string;
  dia: string;
  lugar: string;
  titulo: string;
  gente: string;
  fechaDeCamara: boolean;
  huella?: string;
  duplicada?: string;
  decision: "subir" | "fuera";
  vistaLocal?: string;
  idGuardada?: string;
};

async function medidasDePresentacion(
  archivo: File,
  orientacion: Orientacion,
): Promise<{ ancho: number; alto: number }> {
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    try {
      return { ancho: bitmap.width, alto: bitmap.height };
    } finally {
      bitmap.close();
    }
  } catch {
    const bitmap = await createImageBitmap(archivo);
    try {
      const girada = orientacion === 90 || orientacion === 270;
      return girada
        ? { ancho: bitmap.height, alto: bitmap.width }
        : { ancho: bitmap.width, alto: bitmap.height };
    } finally {
      bitmap.close();
    }
  }
}

export function FormularioSubida() {
  const [elementos, setElementos] = useState<Elemento[]>([]);
  const [lugarComun, setLugarComun] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const ocupadoRef = useRef(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const elementosRef = useRef(elementos);
  elementosRef.current = elementos;

  useEffect(() => {
    return () => {
      elementosRef.current.forEach((item) => {
        if (item.vistaLocal) URL.revokeObjectURL(item.vistaLocal);
      });
    };
  }, []);

  useEffect(() => {
    if (!ocupado) return;
    const avisar = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [ocupado]);

  function actualizar(clave: string, cambio: Partial<Elemento>) {
    setElementos((actuales) =>
      actuales.map((item) => (item.clave === clave ? { ...item, ...cambio } : item)),
    );
  }

  function quitar(clave: string) {
    setElementos((actuales) => {
      const item = actuales.find((candidato) => candidato.clave === clave);
      if (item?.vistaLocal) URL.revokeObjectURL(item.vistaLocal);
      return actuales.filter((candidato) => candidato.clave !== clave);
    });
  }

  async function incorporar(lista: FileList | File[]) {
    const archivos = Array.from(lista);
    if (archivos.length === 0) return;
    if (elementosRef.current.length + archivos.length > 40) {
      setErrorGeneral("Elige hasta 40 fotos cada vez.");
      return;
    }
    setErrorGeneral(null);

    const supabase = crearClienteNavegador();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setErrorGeneral("La sesión se ha cerrado. Vuelve a entrar.");
      return;
    }

    const huellasVistas = new Set(
      elementosRef.current.flatMap((item) => (item.huella ? [item.huella] : [])),
    );

    for (const archivo of archivos) {
      const clave = crypto.randomUUID();
      const nombre = nombreDeArchivo(archivo.name);
      const base: Elemento = {
        clave,
        archivo,
        nombre,
        tipo: null,
        tamano: archivo.size,
        estado: "leyendo",
        orientacion: 0,
        anio: "",
        mes: "",
        dia: "",
        lugar: "",
        titulo: "",
        gente: "",
        fechaDeCamara: false,
        decision: "subir",
      };
      setElementos((actuales) => [...actuales, base]);

      const clase = clasificarArchivo(archivo);
      if (!clase.ok) {
        actualizar(clave, { estado: "error", error: clase.error });
        continue;
      }

      try {
        const buffer = await archivo.arrayBuffer();
        const huella = await huellaSha256(buffer);
        const meta = metadatosOVacios(buffer);
        const { ancho, alto } = await medidasDePresentacion(archivo, meta.orientacion);
        if (ancho < 1 || alto < 1 || ancho > 30000 || alto > 30000) {
          actualizar(clave, {
            estado: "error",
            error: "No se han podido leer las medidas de esta foto.",
            tipo: clase.tipo,
          });
          continue;
        }

        let duplicada: string | undefined;
        if (huellasVistas.has(huella)) {
          duplicada = "Ya va otra igual en esta subida.";
        } else {
          const data = await fichaConLaMismaHuella(huella);
          if (data) {
            const etiqueta = data.titulo?.trim() || data.nombre_archivo;
            duplicada = `Ya hay una foto con el mismo contenido: «${etiqueta}». Puede ser la misma, o dos escaneos de la misma copia.`;
          }
        }
        huellasVistas.add(huella);

        actualizar(clave, {
          estado: "lista",
          tipo: clase.tipo,
          ancho,
          alto,
          orientacion: meta.orientacion,
          anio: meta.fecha?.anio ? String(meta.fecha.anio) : "",
          mes: meta.fecha?.mes ? String(meta.fecha.mes) : "",
          dia: meta.fecha?.dia ? String(meta.fecha.dia) : "",
          fechaDeCamara: Boolean(meta.fecha),
          huella,
          duplicada,
          decision: duplicada ? "fuera" : "subir",
          vistaLocal: URL.createObjectURL(archivo),
        });
      } catch {
        actualizar(clave, {
          estado: "error",
          error: "No se ha podido leer esta foto.",
          tipo: clase.tipo,
        });
      }
    }
  }

  async function guardar() {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    const preparadas = elementosRef.current.filter((item) => item.estado === "lista" || item.estado === "error");
    const elegidas = preparadas.filter((item) => item.estado === "lista" && item.decision === "subir");
    if (elegidas.length === 0) {
      ocupadoRef.current = false;
      setErrorGeneral("No hay ninguna foto marcada para guardar.");
      return;
    }

    setOcupado(true);
    setErrorGeneral(null);
    const supabase = crearClienteNavegador();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      ocupadoRef.current = false;
      setOcupado(false);
      setErrorGeneral("La sesión se ha cerrado. Vuelve a entrar.");
      return;
    }

    for (const item of elegidas) {
      if (!item.tipo || !item.huella || !item.ancho || !item.alto) {
        actualizar(item.clave, { estado: "error", error: "Faltan datos de esta foto." });
        continue;
      }
      const fecha = leerFechaDeFormulario(item.anio, item.mes, item.dia);
      const titulo = leerTextoOpcional(item.titulo, 200, "El título");
      const lugarPropio = leerTextoOpcional(item.lugar, 200, "El lugar");
      const lugarCompartido = leerTextoOpcional(lugarComun, 200, "El lugar");
      const gente = leerCuantaGente(item.gente);
      if (!fecha.ok) {
        actualizar(item.clave, { estado: "error", error: fecha.error });
        continue;
      }
      if (!titulo.ok || !lugarPropio.ok || !lugarCompartido.ok || !gente.ok) {
        const fallo = !titulo.ok
          ? titulo.error
          : !lugarPropio.ok
            ? lugarPropio.error
            : !lugarCompartido.ok
              ? lugarCompartido.error
              : !gente.ok
                ? gente.error
                : "Revisa el título y el lugar.";
        actualizar(item.clave, { estado: "error", error: fallo });
        continue;
      }

      const id = crypto.randomUUID();
      const ruta = rutaOriginal(user.id, id, item.tipo);
      actualizar(item.clave, { estado: "subiendo", error: undefined });

      const permiso = await pedirPermisoDeOriginal(ruta);
      if ("error" in permiso) {
        actualizar(item.clave, {
          estado: "error",
          error: permiso.error,
        });
        continue;
      }

      const cuerpo = archivoConTipo(item.archivo, item.tipo);
      const { error: errorSubida } = await supabase.storage
        .from(CUBO_FOTOS)
        .uploadToSignedUrl(ruta, permiso.token, cuerpo, { contentType: item.tipo });
      if (errorSubida) {
        actualizar(item.clave, {
          estado: "error",
          error: "La foto no ha llegado al armario. El original de tu ordenador sigue igual.",
        });
        continue;
      }

      actualizar(item.clave, { estado: "guardando" });
      const anotada = await anotarFoto({
        id,
        ruta,
        nombre: item.nombre,
        tipo: item.tipo,
        tamano: item.archivo.size,
        ancho: item.ancho,
        alto: item.alto,
        orientacion: item.orientacion,
        anio: fecha.fecha.anio,
        mes: fecha.fecha.mes,
        dia: fecha.fecha.dia,
        lugar: lugarPropio.valor ?? lugarCompartido.valor,
        titulo: titulo.valor,
        huella: item.huella,
        cuantaGente: gente.valor,
      });

      if ("error" in anotada) {
        await retirarOriginalSinFicha(ruta);
        actualizar(item.clave, {
          estado: "error",
          error: anotada.error,
        });
        continue;
      }

      actualizar(item.clave, { estado: "guardada", idGuardada: id });
    }

    ocupadoRef.current = false;
    setOcupado(false);
  }

  const guardadas = elementos.filter((item) => item.estado === "guardada" && item.idGuardada);
  const leyendo = elementos.some((item) => item.estado === "leyendo");
  const hayParaGuardar = elementos.some((item) => item.estado === "lista" && item.decision === "subir");

  return (
    <div className="space-y-8">
      <label
        className="block cursor-pointer rounded-sm border border-dashed border-line bg-card px-6 py-10"
        onDragOver={(evento) => {
          evento.preventDefault();
        }}
        onDrop={(evento) => {
          evento.preventDefault();
          if (!ocupado) void incorporar(evento.dataTransfer.files);
        }}
      >
        <span className="block font-serif text-3xl">Arrastra las fotos aquí</span>
        <span className="mt-2 block text-ink-soft">o elige archivos. JPEG, PNG o WEBP, hasta 30 MB.</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          disabled={ocupado}
          className="mt-6 block w-full text-base file:mr-4 file:min-h-12 file:rounded-full file:border-0 file:bg-clay file:px-5 file:font-semibold file:text-white"
          onChange={(evento) => {
            if (evento.target.files) void incorporar(evento.target.files);
            evento.target.value = "";
          }}
        />
      </label>

      {errorGeneral ? (
        <p role="alert" className="text-clay">
          {errorGeneral}
        </p>
      ) : null}

      {elementos.length > 0 ? (
        <div className="space-y-6">
          <label className={etiqueta}>
            Lugar común
            <span className="mt-1 block font-normal text-ink-soft">
              Se usa en las fotos cuyo lugar dejes en blanco.
            </span>
            <input
              value={lugarComun}
              onChange={(evento) => setLugarComun(evento.target.value)}
              disabled={ocupado}
              className={campo}
            />
          </label>

          <ul className="space-y-6">
            {elementos.map((item) => (
              <li key={item.clave} className="rounded-sm border border-line bg-card p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
                  <div className="overflow-hidden rounded-sm bg-paper-deep">
                    {item.vistaLocal ? (
                      // Vista local del archivo elegido. No se vuelve a codificar.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.vistaLocal}
                        alt=""
                        className="h-36 w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-36 items-center justify-center px-3 text-center text-sm text-ink-soft">
                        {item.nombre}
                      </div>
                    )}
                  </div>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="font-semibold">{item.nombre}</p>
                      {item.estado === "lista" || item.estado === "error" ? (
                        <button type="button" className={botonTexto} onClick={() => quitar(item.clave)}>
                          Quitar de la lista
                        </button>
                      ) : null}
                    </div>

                    {item.estado === "leyendo" ? <p className="text-ink-soft">Leyendo la foto…</p> : null}
                    {item.estado === "subiendo" ? (
                      <div>
                        <p className="text-ink-soft">Subiendo el archivo original…</p>
                        <div className="barra-indeterminada mt-2 rounded-full" />
                      </div>
                    ) : null}
                    {item.estado === "guardando" ? <p className="text-ink-soft">Anotándola en el álbum…</p> : null}
                    {item.estado === "guardada" && item.idGuardada ? (
                      <p>
                        Guardada.{" "}
                        <Link href={`/fotos/${item.idGuardada}`} className="font-semibold text-clay">
                          Verla
                        </Link>
                      </p>
                    ) : null}
                    {item.error ? (
                      <p role="alert" className="text-clay">
                        {item.error}
                      </p>
                    ) : null}

                    {item.estado === "lista" ? (
                      <>
                        {item.duplicada ? (
                          <div className="rounded-xl bg-paper px-4 py-3">
                            <p>{item.duplicada}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={item.decision === "fuera" ? boton : botonSecundario}
                                onClick={() => actualizar(item.clave, { decision: "fuera" })}
                              >
                                No subir esta
                              </button>
                              <button
                                type="button"
                                className={item.decision === "subir" ? boton : botonSecundario}
                                onClick={() => actualizar(item.clave, { decision: "subir" })}
                              >
                                Subirla igualmente
                              </button>
                            </div>
                          </div>
                        ) : null}
                        <label className={etiqueta}>
                          Título
                          <input
                            value={item.titulo}
                            onChange={(evento) => actualizar(item.clave, { titulo: evento.target.value })}
                            className={campo}
                          />
                        </label>
                        <CamposFecha
                          idPrefijo={item.clave}
                          anio={item.anio}
                          mes={item.mes}
                          dia={item.dia}
                          onChange={(campoFecha, valor) => actualizar(item.clave, { [campoFecha]: valor })}
                        />
                        {item.fechaDeCamara ? (
                          <p className="text-sm text-ink-soft">
                            Fecha leída de la cámara. Cámbiala si la escena fue otro día.
                          </p>
                        ) : null}
                        <label className={etiqueta}>
                          Lugar
                          <input
                            value={item.lugar}
                            onChange={(evento) => actualizar(item.clave, { lugar: evento.target.value })}
                            className={campo}
                          />
                        </label>
                        <label className={etiqueta}>
                          Cuánta gente sale
                          <span className="mt-1 block font-normal text-ink-soft">
                            Si lo dejas en blanco, con un nombre basta. Si escribes un número, falta
                            alguien hasta llegar a él. No se enseña en el álbum.
                          </span>
                          <input
                            inputMode="numeric"
                            value={item.gente}
                            onChange={(evento) => actualizar(item.clave, { gente: evento.target.value })}
                            className={campo}
                          />
                        </label>
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {guardadas.length > 0 && !ocupado ? (
            <p className="text-lg">
              {guardadas.length === 1 ? "La foto ya está en el álbum." : "Esas fotos ya están en el álbum."}{" "}
              <Link href="/fotos" className="font-semibold text-clay">
                Ver las fotos
              </Link>
            </p>
          ) : null}

          <button
            type="button"
            className={boton}
            disabled={ocupado || leyendo || !hayParaGuardar}
            onClick={() => void guardar()}
          >
            {ocupado ? "Guardando…" : "Guardar en el archivo"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
