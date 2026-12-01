import { FormularioSubida } from "@/componentes/formulario-subida";
import { esSesionLista, leerSesion } from "@/lib/sesion";

export const metadata = { title: "Subir fotos" };

export default async function SubirPage() {
  const sesion = await leerSesion();
  if (!esSesionLista(sesion)) return null;

  return (
    <main className="mx-auto max-w-3xl">
      <h1 className="font-serif text-5xl">Subir fotos</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Si el iPhone entrega la foto en HEIC, exporta una copia JPEG y súbela. Aquí no se
        convierte: el archivo que eliges se guarda tal cual, sin recortes ni retoques.
      </p>
      <div className="mt-8">
        <FormularioSubida />
      </div>
    </main>
  );
}
