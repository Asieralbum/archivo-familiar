import { salir } from "@/app/acciones/sesion";
import { botonSecundario } from "@/componentes/estilos";

export function SinConexion() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-16">
      <p className="font-serif text-3xl italic text-clay">Archivo familiar</p>
      <h1 className="mt-6 font-serif text-4xl leading-tight">No se ha podido hablar con Supabase</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Revisa que la URL del proyecto y las claves de{" "}
        <code className="rounded bg-paper-deep px-1.5 py-0.5">.env.local</code> sean las de ese
        proyecto, y que el proyecto esté en marcha. Luego vuelve a arrancar la aplicación.
      </p>
    </main>
  );
}

export function AltaPendiente() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-16">
      <p className="font-serif text-3xl italic text-clay">Archivo familiar</p>
      <h1 className="mt-6 font-serif text-4xl leading-tight">Tu cuenta aún no está en el archivo</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Has entrado, pero no hay una fila tuya en la tabla de miembros. Si eres la primera
        persona, en el SQL Editor de Supabase marca tu usuario como administrador. La frase está
        en el README.
      </p>
      <p className="mt-4 leading-relaxed text-ink-soft">
        Si te han invitado y esto sigue igual, quien administra el archivo tiene que revisar la
        invitación.
      </p>
      <form action={salir} className="mt-8">
        <button className={botonSecundario} type="submit">
          Salir
        </button>
      </form>
    </main>
  );
}
