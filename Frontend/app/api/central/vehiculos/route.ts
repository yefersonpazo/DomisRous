// Verificación de domiciliarios desde la central: exige la central abierta (404 si no es super administrador).
import { contextoCentral } from "../../../../src/lib/central/contextoCentral";
import { rutasVerificacion } from "../../../../src/lib/rutasModeracion";

export const runtime = "nodejs";

export const { GET, PUT } = rutasVerificacion(contextoCentral);
