// Verificación del domiciliario: un administrador revisa los documentos del vehículo antes de
// que su dueño pueda aceptar pedidos. El backend lo exige siempre; esto
// solo decide qué se muestra.

type Registro = Record<string, unknown>;

export const ESTADOS_VERIFICACION = Object.freeze(["pendiente", "aprobado", "rechazado"] as const);
export type EstadoVerificacion = (typeof ESTADOS_VERIFICACION)[number];

function campo(registro: Registro, ...nombres: string[]): unknown {
	for (const nombre of nombres) {
		if (registro[nombre] !== undefined) return registro[nombre];
	}
	return undefined;
}

/** Estado de un vehículo (de la API o ya normalizado); uno desconocido cuenta como pendiente. */
export function estadoVerificacion(vehiculo: unknown): EstadoVerificacion {
	if (typeof vehiculo !== "object" || vehiculo === null) return "pendiente";
	const estado = campo(vehiculo as Registro, "estadoVerificacion", "EstadoVerificacion", "estado_verificacion");
	return typeof estado === "string" && (ESTADOS_VERIFICACION as readonly string[]).includes(estado)
		? (estado as EstadoVerificacion)
		: "pendiente";
}

/**
 * Vehículo que representa al domiciliario: el primero aprobado (el mismo que el backend muestra
 * en su perfil); si no tiene ninguno, el más reciente, para mostrar su revisión o su rechazo.
 */
export function elegirVehiculo<T extends Registro>(vehiculos: T[]): T | null {
	const id = (v: T) => Number(campo(v, "idVehiculo", "IdVehiculo", "id_vehiculo"));
	const aprobados = vehiculos.filter((v) => estadoVerificacion(v) === "aprobado").sort((a, b) => id(a) - id(b));
	if (aprobados.length > 0) return aprobados[0];
	return [...vehiculos].sort((a, b) => id(b) - id(a))[0] ?? null;
}

/** true si el vehículo (normalizado por /api/vehiculo) habilita a repartir. */
export function puedeRepartir(vehiculo: unknown): boolean {
	return Boolean(vehiculo) && estadoVerificacion(vehiculo) === "aprobado";
}

/** Mensaje para quien aún no puede repartir con este vehículo, o null si sí puede. */
export function motivoSinVerificar(vehiculo: unknown): string | null {
	if (!vehiculo) return null;
	const estado = estadoVerificacion(vehiculo);
	if (estado === "pendiente") {
		return "Tu registro de domiciliario está en revisión. Podrás aceptar pedidos cuando un administrador verifique tus documentos.";
	}
	if (estado === "rechazado") {
		return "Tu registro de domiciliario fue rechazado. Revisa el motivo en el modo domiciliario y envía de nuevo tus documentos.";
	}
	return null;
}
