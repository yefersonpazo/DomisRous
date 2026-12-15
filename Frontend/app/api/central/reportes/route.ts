// Reportes de conducta desde la central: exige la central abierta (404 si no es super administrador).
import { contextoCentral } from "../../../../src/lib/central/contextoCentral";
import { rutasReportes } from "../../../../src/lib/rutasModeracion";

export const runtime = "nodejs";

export const { GET, PUT } = rutasReportes(contextoCentral);
