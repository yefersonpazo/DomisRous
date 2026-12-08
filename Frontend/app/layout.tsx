// Define el layout raíz, metadatos y recursos visuales compartidos.
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import LoadingScreen from "../src/components/LoadingScreen";
import "./globals.css";
import "./tema-oscuro.css";
import CustomCursor from "../src/components/CustomCursor";
import RegistroServiceWorker from "../src/components/RegistroServiceWorker";
import AvisoSinConexion from "../src/components/AvisoSinConexion";
import TemaDocumento from "../src/components/TemaDocumento";
import { COLOR_BARRA, SCRIPT_TEMA_INICIAL } from "../src/lib/tema";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cozymov",
  description: "Plataforma de viajes compartidos",
  applicationName: "Cozymov",
  // iOS: instalada desde "Agregar a pantalla de inicio" se abre sin barra de Safari.
  appleWebApp: {
    capable: true,
    title: "Cozymov",
    statusBarStyle: "default",
  },
};

// Color de la barra del sistema en la app instalada (el manifest usa el mismo).
export const viewport: Viewport = {
  // El script de <head> y TemaDocumento lo cambian en modo oscuro.
  themeColor: COLOR_BARRA.claro,
};

/**
 * Envuelve las páginas con el documento HTML y estilos compartidos.
 * @param props Contenido de la ruta actual.
 * @returns Estructura raíz del documento.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: el script de <head> marca <html> con el tema
    // (data-tema, data-bs-theme, color-scheme) antes de que React hidrate.
    <html lang="es" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Aplica el tema guardado antes de pintar, para que no parpadee en claro. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-full flex flex-col antialiased`}
      >
        <TemaDocumento />
        <RegistroServiceWorker />
        <AvisoSinConexion />
        <CustomCursor />
        <LoadingScreen />
        {children}
      </body>
    </html>
  );
}