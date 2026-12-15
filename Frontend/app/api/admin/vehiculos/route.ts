// Verificación de domiciliarios desde la administración (ver src/lib/rutasModeracion.ts).
import { contextoAutenticado } from "../../../../src/lib/proxyUsuario";
import { rutasVerificacion } from "../../../../src/lib/rutasModeracion";

export const runtime = "nodejs";

export const { GET, PUT } = rutasVerificacion(contextoAutenticado);
