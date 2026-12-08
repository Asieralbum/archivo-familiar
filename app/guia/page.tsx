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
          una y ponle su nombre. El círculo de un punto es solo el borde: el centro se ve.
        </p>
        <p className="mt-3 text-lg leading-relaxed">
          Se ordenan con Por fecha, Por persona o Por lugar. Las que no tienen ese dato van al final.
        </p>
        <p className="mt-3 text-lg leading-relaxed">
          Arriba dice cuántas faltan por nombrar. Ver solo esas las enseña, y se puede volver a ver
          todas. Si ya hay un nombre pero no están todos, la foto dice Falta alguien.
        </p>
        <p className="mt-3 text-lg leading-relaxed">
          Al subirla, y en el pie, está Cuánta gente sale. Ese número no se ve en el álbum. Si es
          mayor que los nombres puestos, sigue faltando alguien. En blanco, basta con un nombre.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Personas</h2>
        <p className="mt-3 text-lg leading-relaxed">
          En <Link href="/personas" className={enlace}>Personas</Link> se anotan los nombres. El mismo
          nombre se puede poner en muchas fotos. Esa persona no necesita una cuenta para salir en el
          álbum. Debajo del nombre están la fecha de nacimiento y, a su lado, la de defunción. El
          año, el mes o el día pueden quedarse en blanco. Al final de su ficha está Borrar esta ficha.
          Pregunta dos veces. Se van
          los parentescos y las marcas de su nombre. Las fotos se quedan.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Parentesco</h2>
        <p className="mt-3 text-lg leading-relaxed">
          Abre a una persona. Ahí se anotan el padre, la madre y los hijos. Puede haber más de una
          pareja. En cada hijo se elige con cuál se tuvo. Los hermanos no se escriben: aparecen
          solos cuando comparten padre o madre.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Árbol</h2>
        <p className="mt-3 text-lg leading-relaxed">
          <Link href="/arbol" className={enlace}>Árbol</Link> dibuja lo que ya está anotado. Quien
          tuvo más de una pareja queda en el centro, con una a cada lado. Cada hijo baja de la
          pareja con la que se tuvo. Los hermanos y los hijos van de mayor a menor. Quien no tiene
          fecha va al final, y entre ellos por el nombre. Encima del dibujo están Acercar, Alejar y
          Tamaño normal. La rueda del ratón, encima del dibujo, hace lo mismo. Arriba se elige desde
          quién mirarlo. Los padres no cambian.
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
