// Moderación de reportes desde la administración (ver src/lib/rutasModeracion.ts).
import { contextoAutenticado } from "../../../../src/lib/proxyUsuario";
import { rutasReportes } from "../../../../src/lib/rutasModeracion";

export const runtime = "nodejs";

export const { GET, PUT } = rutasReportes(contextoAutenticado);
