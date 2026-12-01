import { CerrarCuenta } from "@/componentes/cerrar-cuenta";
import { FormularioInvitar } from "@/componentes/formulario-invitar";
import { claveDeServicioConfigurada } from "@/lib/env";
import { esSesionLista, leerSesion } from "@/lib/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export const metadata = { title: "Familia" };

type EstadoCuenta = "activa" | "invitacion" | "cerrada";

type Participante = {
  id: string;
  nombre_visible: string;
  papel: "administrador" | "miembro";
  correo: string | null;
  estado: EstadoCuenta | null;
};

function estadoDeCuenta(usuario: {
  banned_until?: string | null;
  email_confirmed_at?: string | null;
}): EstadoCuenta {
  if (usuario.banned_until && new Date(usuario.banned_until).getTime() > Date.now()) {
    return "cerrada";
  }
  if (!usuario.email_confirmed_at) return "invitacion";
  return "activa";
}

function fraseEstado(estado: EstadoCuenta | null, papel: Participante["papel"]) {
  if (estado === "cerrada") return "Cuenta cerrada";
  if (estado === "invitacion") return "Invitación enviada";
  return papel === "administrador" ? "Administra el archivo" : "Participa";
}

export default async function FamiliaPage() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  const { data } = await sesion.supabase
    .from("miembros")
    .select("id, nombre_visible, papel")
    .order("creado_en", { ascending: true });

  const filas = (data ?? []) as unknown as Array<{
    id: string;
    nombre_visible: string;
    papel: "administrador" | "miembro";
  }>;

  const esAdmin = sesion.miembro.papel === "administrador";
  const cuentas = new Map<string, { email?: string; banned_until?: string | null; email_confirmed_at?: string | null }>();

  if (esAdmin && claveDeServicioConfigurada()) {
    try {
      const admin = crearClienteAdmin();
      const { data: lista, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (!error && lista) {
        lista.users.forEach((usuario) => {
          cuentas.set(usuario.id, {
            email: usuario.email,
            banned_until: usuario.banned_until,
            email_confirmed_at: usuario.email_confirmed_at,
          });
        });
      }
    } catch {
      // La lista de nombres sigue viéndose sin el correo.
    }
  }

  const participantes: Participante[] = filas.map((fila) => {
    const cuenta = cuentas.get(fila.id);
    return {
      id: fila.id,
      nombre_visible: fila.nombre_visible,
      papel: fila.papel,
      correo: esAdmin ? (cuenta?.email ?? null) : null,
      estado: cuenta ? estadoDeCuenta(cuenta) : null,
    };
  });

  const administradores = participantes.filter((persona) => persona.papel === "administrador").length;

  return (
    <main className="max-w-3xl">
      <h1 className="font-serif text-5xl">Familia</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Quien tiene invitación ve todo el archivo y puede añadir fotos.
      </p>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {participantes.map((persona) => {
          const puedeCerrar =
            esAdmin &&
            persona.id !== sesion.usuarioId &&
            (persona.papel !== "administrador" || administradores > 1);
          return (
            <li key={persona.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="text-lg font-semibold">
                  {persona.nombre_visible}
                  {persona.id === sesion.usuarioId ? <span className="font-normal text-ink-soft"> · tú</span> : null}
                </p>
                <p className="text-ink-soft">{fraseEstado(persona.estado, persona.papel)}</p>
                {persona.correo ? <p className="text-sm text-ink-soft">{persona.correo}</p> : null}
              </div>
              {puedeCerrar && persona.estado !== "cerrada" ? (
                <CerrarCuenta id={persona.id} nombre={persona.nombre_visible} />
              ) : null}
            </li>
          );
        })}
      </ul>

      {esAdmin ? (
        <div className="mt-10">
          {claveDeServicioConfigurada() ? (
            <FormularioInvitar />
          ) : (
            <p className="rounded-xl bg-paper-deep px-4 py-4 leading-relaxed">
              Para invitar falta la clave de administración en el servidor. Las fotos se pueden ver
              y subir igualmente. El README dice dónde va esa clave.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-8 text-ink-soft">Las invitaciones las envía quien administra el archivo.</p>
      )}
    </main>
  );
}
