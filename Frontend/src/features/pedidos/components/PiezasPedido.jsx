"use client";

// Piezas visuales que comparten cliente y domiciliario: estado, línea de tiempo, ruta y tarjeta.
import { INFO_ESTADO, RECORRIDO, ESTADOS, pasoDelRecorrido, progresoDelPedido } from "../dominio/estados";
import { fechaDeEstado, tipoDePedido } from "../dominio/pedido";
import { formatearDistancia, pesos } from "../dominio/tarifa";
import { nombreBarrio } from "../dominio/geo";
import { horaDoceDeFecha, fechaConHoraDoce } from "../../../lib/formatoHora";

/** «hace 3 min», «hace 2 h», o la fecha si pasó más de un día. */
export function haceCuanto(fecha, ahora = Date.now()) {
  const minutos = Math.floor((ahora - fecha) / 60_000);
  if (minutos < 1) return "ahora mismo";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return fechaConHoraDoce(fecha);
}

/** Insignia con el estado del pedido. */
export function EstadoPedido({ estado, corta = false }) {
  const info = INFO_ESTADO[estado] ?? INFO_ESTADO[ESTADOS.BUSCANDO];
  return (
    <span className={`estado-pedido tono-${info.tono}`}>
      <i className={`bi ${info.icono}`} aria-hidden="true" />
      {corta ? info.corta : info.etiqueta}
    </span>
  );
}

/** Icono redondo del tipo de mandado. */
export function IconoTipo({ tipo, grande = false }) {
  const info = tipoDePedido(tipo);
  return (
    <span className={`icono-tipo${grande ? " grande" : ""}`} aria-hidden="true">
      <i className={`bi ${info.icono}`} />
    </span>
  );
}

/** Línea de tiempo del recorrido: buscando → asignado → en camino → entregado. */
export function LineaTiempo({ pedido, rol = "cliente" }) {
  if (pedido.estado === ESTADOS.CANCELADO) {
    return (
      <div className="linea-cancelada" role="status">
        <i className="bi bi-x-circle-fill" aria-hidden="true" />
        <div>
          <strong>Pedido cancelado</strong>
          {pedido.motivoCancelacion && <span>Motivo: {pedido.motivoCancelacion}</span>}
          <span>{fechaConHoraDoce(fechaDeEstado(pedido, ESTADOS.CANCELADO) ?? pedido.actualizadoEn)}</span>
        </div>
      </div>
    );
  }
  const actual = pasoDelRecorrido(pedido.estado);
  return (
    <ol className="linea-tiempo" aria-label="Progreso del pedido">
      {RECORRIDO.map((estado, indice) => {
        const info = INFO_ESTADO[estado];
        const fecha = fechaDeEstado(pedido, estado);
        const situacion = indice < actual ? "hecho" : indice === actual ? "actual" : "pendiente";
        return (
          <li key={estado} className={`paso-${situacion}`} aria-current={situacion === "actual" ? "step" : undefined}>
            <span className="punto" aria-hidden="true">
              <i className={`bi ${situacion === "hecho" ? "bi-check-lg" : info.icono}`} />
            </span>
            <div>
              <strong>{info.etiqueta}</strong>
              {situacion === "actual" && <span>{rol === "cliente" ? info.cliente : info.domiciliario}</span>}
              {fecha && situacion !== "pendiente" && <small>{horaDoceDeFecha(fecha)}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Barra de progreso delgada para las tarjetas. */
export function BarraProgreso({ estado }) {
  const valor = Math.round(progresoDelPedido(estado) * 100);
  return (
    <div className="barra-progreso" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del pedido">
      <span style={{ width: `${Math.max(6, valor)}%` }} />
    </div>
  );
}

/** Recogida (A) y entrega (B), con dirección completa o solo el barrio. */
export function RutaPedido({ pedido, detallada = false }) {
  const puntos = [
    { letra: "A", clase: "recogida", titulo: "Recogida", punto: pedido.recogida },
    { letra: "B", clase: "entrega", titulo: "Entrega", punto: pedido.entrega },
  ];
  return (
    <ol className={`ruta-pedido${detallada ? " detallada" : ""}`}>
      {puntos.map(({ letra, clase, titulo, punto }) => (
        <li key={letra} className={clase}>
          <span className="ruta-letra" aria-hidden="true">{letra}</span>
          <div>
            <span className="visually-hidden">{titulo}: </span>
            <strong>{nombreBarrio(punto.barrio)}</strong>
            {detallada ? (
              <>
                <span>{punto.direccion}</span>
                {punto.referencia && <span className="ruta-referencia">{punto.referencia}</span>}
                <span className="ruta-contacto">
                  <i className="bi bi-person" aria-hidden="true" /> {punto.contacto}
                </span>
              </>
            ) : (
              <span>{punto.direccion}</span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * Tarjeta de un pedido para las listas.
 * @param {{pedido: object, onAbrir?: () => void, rol?: "cliente"|"domiciliario", ahora?: number, children?: React.ReactNode}} props
 */
export function TarjetaPedido({ pedido, onAbrir, rol = "cliente", ahora, children }) {
  const tipo = tipoDePedido(pedido.tipo);
  const contenido = (
    <>
      <div className="tarjeta-pedido-cabeza">
        <IconoTipo tipo={pedido.tipo} />
        <div className="tarjeta-pedido-titulo">
          <strong>{pedido.descripcion}</strong>
          <span>
            {tipo.etiqueta} · {pedido.codigo} · {haceCuanto(pedido.creadoEn, ahora)}
          </span>
        </div>
        <div className="tarjeta-pedido-precio">
          <strong>{pesos(pedido.tarifa.total)}</strong>
          <span>{formatearDistancia(pedido.distanciaMetros)}</span>
        </div>
      </div>
      <RutaPedido pedido={pedido} />
      <div className="tarjeta-pedido-pie">
        <EstadoPedido estado={pedido.estado} corta={rol === "domiciliario"} />
        {pedido.compra && (
          <span className="chip-info">
            <i className="bi bi-bag" aria-hidden="true" /> Compra {pesos(pedido.compra.valorEstimado)}
          </span>
        )}
      </div>
      {pedido.estado !== ESTADOS.ENTREGADO && pedido.estado !== ESTADOS.CANCELADO && <BarraProgreso estado={pedido.estado} />}
    </>
  );

  return (
    <article className="tarjeta-pedido">
      {onAbrir ? (
        <button type="button" className="tarjeta-pedido-boton" onClick={onAbrir} aria-label={`Ver pedido ${pedido.codigo}: ${pedido.descripcion}`}>
          {contenido}
        </button>
      ) : (
        <div className="tarjeta-pedido-boton">{contenido}</div>
      )}
      {children}
    </article>
  );
}

/** Estado vacío con icono, título y acción opcional. */
export function EstadoVacio({ icono, titulo, texto, accion }) {
  return (
    <div className="estado-vacio">
      <i className={`bi ${icono}`} aria-hidden="true" />
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {accion}
    </div>
  );
}

/** Aviso de que los pedidos son una simulación mientras se construye el backend. */
export function AvisoDemostracion() {
  return (
    <p className="aviso-demo">
      <i className="bi bi-info-circle" aria-hidden="true" />
      <span>
        <strong>Modo demostración.</strong> Los pedidos y domiciliarios de esta sección son simulados y se guardan solo en este
        dispositivo.
      </span>
    </p>
  );
}
