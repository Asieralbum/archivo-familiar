import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { AltaPendiente, SinConexion } from "@/componentes/avisos";
import { ConfiguracionPendiente } from "@/componentes/configuracion-pendiente";
import { Marco } from "@/componentes/marco";
import { leerSesion } from "@/lib/sesion";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Archivo familiar",
    template: "%s · Archivo familiar",
  },
  description: "Álbum privado de la familia. Solo por invitación.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const sesion = await leerSesion();
  let contenido = children;

  if (sesion.estado === "sin_configurar") {
    contenido = <ConfiguracionPendiente />;
  } else if (sesion.estado === "sin_conexion") {
    contenido = <SinConexion />;
  } else if (sesion.estado === "sin_alta") {
    contenido = <AltaPendiente />;
  } else if (sesion.estado === "lista") {
    contenido = <Marco nombre={sesion.miembro.nombre_visible}>{children}</Marco>;
  }

  return (
    <html lang="es">
      <body className={`${fraunces.variable} ${sourceSans.variable} font-sans antialiased`}>
        {contenido}
      </body>
    </html>
  );
}
