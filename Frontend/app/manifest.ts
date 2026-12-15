// Manifest de la aplicación web progresiva (se sirve en /manifest.webmanifest).
import type { MetadataRoute } from "next";

/**
 * Describe cómo se instala DomisRous en el dispositivo.
 * `start_url` es /menu: con la sesión abierta entra directo; sin ella, /menu redirige al login.
 * @returns Manifest de la PWA.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identidad estable de la app instalada, aunque cambie start_url.
    id: "/",
    name: "DomisRous",
    short_name: "DomisRous",
    description: "Domicilios y mandados de barrio a barrio en Valledupar",
    lang: "es-CO",
    dir: "ltr",
    start_url: "/menu",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f4",
    theme_color: "#c2410c",
    categories: ["shopping", "lifestyle", "business"],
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
