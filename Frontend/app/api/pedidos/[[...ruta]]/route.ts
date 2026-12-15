// Pedidos de la app (cliente y domiciliario). Actúa siempre en nombre del usuario de la sesión:
// el idUsuario lo pone este proxy y el backend comprueba que sea parte del pedido, que su vehículo
// esté aprobado para repartir, etc.
import { contextoAutenticado } from "../../../../src/lib/proxyUsuario";
import { crearProxyListaBlanca } from "../../../../src/lib/proxyListaBlanca";

export const runtime = "nodejs";

const ID = String.raw`[1-9]\d{0,17}`;

export const { GET, POST, PUT } = crearProxyListaBlanca({
	prefijoBackend: "/api/pedidos",
	campoActor: "idUsuario",
	contexto: contextoAutenticado,
	reglas: [
		{ metodo: "GET", patron: /^(mios|disponibles|activa|entregas|disponibilidad)$/ },
		{ metodo: "GET", patron: new RegExp(`^${ID}$`) },
		{ metodo: "POST", patron: /^$/ },
		{ metodo: "POST", patron: new RegExp(`^${ID}/(cancelar|calificar|aceptar|recoger|entregar|liberar)$`) },
		{ metodo: "PUT", patron: /^disponibilidad$/ },
	],
});
