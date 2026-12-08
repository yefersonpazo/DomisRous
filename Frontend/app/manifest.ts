// Manifest de la aplicación web progresiva (se sirve en /manifest.webmanifest).
import type { MetadataRoute } from "next";

/**
 * Describe cómo se instala Cozymov en el dispositivo.
 * `start_url` es /menu: con la sesión abierta entra directo; sin ella, /menu redirige al login.
 * @returns Manifest de la PWA.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identidad estable de la app instalada, aunque cambie start_url.
    id: "/",
    name: "Cozymov",
    short_name: "Cozymov",
    description: "Viajes compartidos para la comunidad universitaria",
    lang: "es-CO",
    dir: "ltr",
    start_url: "/menu",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8fa",
    theme_color: "#3867a9",
    categories: ["travel", "navigation"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
