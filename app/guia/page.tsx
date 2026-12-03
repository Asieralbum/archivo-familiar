import Link from "next/link";
import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Guía" };

const enlace = "font-semibold text-clay";

export default async function GuiaPage() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  return (
    <main className="max-w-2xl">
      <h1 className="font-serif text-5xl">Cómo se usa</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Esto es lo que se puede hacer, con pocas palabras.
      </p>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Fotos</h2>
        <p className="mt-3 text-lg leading-relaxed">
          En <Link href="/fotos" className={enlace}>Fotos</Link> está el álbum. Para añadir una, pulsa
          Subir fotos. El título se puede poner al subirla, o después, al abrirla.
        </p>
        <p className="mt-3 text-lg leading-relaxed">
          Si sale una sola persona, nombra la foto entera. Si salen varias, marca un punto en cada
          una y ponle su nombre. Se pueden ordenar por fecha, por persona o por lugar. Las que no
          tienen ese dato van al final. Arriba se ve cuántas faltan por nombrar: se pueden ver solo
          esas, y volver a ver todas. Si ya hay un nombre pero falta alguien, la foto sigue ahí.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Personas</h2>
        <p className="mt-3 text-lg leading-relaxed">
          En <Link href="/personas" className={enlace}>Personas</Link> se anotan los nombres. El mismo
          nombre se puede poner en muchas fotos. Esa persona no necesita una cuenta para salir en el
          álbum.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Parentesco</h2>
        <p className="mt-3 text-lg leading-relaxed">
          Abre a una persona. Ahí se anotan el padre, la madre, los hijos y la pareja. Los hermanos
          no se escriben: aparecen solos cuando comparten padre o madre.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Árbol</h2>
        <p className="mt-3 text-lg leading-relaxed">
          <Link href="/arbol" className={enlace}>Árbol</Link> dibuja lo que ya está anotado. Las
          parejas van juntas y los hijos, debajo. Arriba se elige desde quién mirarlo.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Invitar</h2>
        <p className="mt-3 text-lg leading-relaxed">
          Quien administra el archivo invita desde <Link href="/familia" className={enlace}>Familia</Link>.
          Escribe el correo y el nombre, y pulsa Enviar invitación. Llega un correo para elegir la
          contraseña. Solo entra quien ha sido invitado.
        </p>
      </section>
    </main>
  );
}
