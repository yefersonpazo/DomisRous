"use client";

// Seguimiento de un pedido del cliente: estado en vivo, mapa, domiciliario, detalle y calificación.
import { useState } from "react";
import Swal from "sweetalert2";
import { ESTADOS, INFO_ESTADO, estaActivo } from "../../pedidos/dominio/estados";
import { LIMITES, METODOS_PAGO, tipoDePedido } from "../../pedidos/dominio/pedido";
import { TAMANOS, formatearDistancia, minutosEstimados, pesos, totalACobrar } from "../../pedidos/dominio/tarifa";
import { useAccionPedido, usePedido } from "../../pedidos/hooks/usePedidos";
import MapaPedidoDiferido from "../../pedidos/components/MapaPedidoDiferido";
import { EstadoVacio, IconoTipo, LineaTiempo, RutaPedido } from "../../pedidos/components/PiezasPedido";

function Estrellas({ valor, onCambiar, deshabilitado }) {
  return (
    <div className="estrellas" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
          className={n <= valor ? "llena" : undefined}
          onClick={() => onCambiar(n)}
          disabled={deshabilitado}
        >
          <i className={`bi ${n <= valor ? "bi-star-fill" : "bi-star"}`} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function Calificar({ pedido, idCliente }) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState("");
  const { ejecutar, enviando, error } = useAccionPedido();

  if (pedido.calificacion) {
    return (
      <section className="tarjeta-seccion calificacion-hecha" aria-label="Tu calificación">
        <h2 className="titulo-seccion">Tu calificación</h2>
        <Estrellas valor={pedido.calificacion.estrellas} onCambiar={() => {}} deshabilitado />
        {pedido.calificacion.comentario && <p>«{pedido.calificacion.comentario}»</p>}
      </section>
    );
  }

  return (
    <form
      className="tarjeta-seccion calificar"
      onSubmit={(evento) => {
        evento.preventDefault();
        void ejecutar((s) => s.calificar(pedido.id, idCliente, { estrellas, comentario }));
      }}
    >
      <h2 className="titulo-seccion">¿Cómo te fue con {pedido.domiciliario?.nombre.split(" ")[0] ?? "el domiciliario"}?</h2>
      <Estrellas valor={estrellas} onCambiar={setEstrellas} deshabilitado={enviando} />
      <label className="form-label mt-3" htmlFor="comentario-calificacion">
        Comentario (opcional)
      </label>
      <textarea
        id="comentario-calificacion"
        className="form-control"
        rows={2}
        maxLength={LIMITES.COMENTARIO}
        value={comentario}
        onChange={(evento) => setComentario(evento.target.value)}
        placeholder="Llegó rápido y fue muy amable"
      />
      {error && (
        <p className="text-danger small mt-2" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary mt-3 w-100" disabled={estrellas === 0 || enviando}>
        Enviar calificación
      </button>
    </form>
  );
}

/**
 * @param {{idPedido: string, usuario: {id: string}, onRepetir: (idPedido: string) => void, onVolver: () => void}} props
 */
export default function DetallePedido({ idPedido, usuario, onRepetir, onVolver }) {
  const { datos: pedido, cargando, error } = usePedido(idPedido);
  const { ejecutar, enviando, error: errorAccion } = useAccionPedido();

  if (cargando) {
    return (
      <div className="estado-vacio" role="status">
        <span className="spinner-border text-primary" aria-hidden="true" />
      </div>
    );
  }
  if (error || !pedido || pedido.cliente.id !== String(usuario.id)) {
    return (
      <EstadoVacio
        icono="bi-question-circle"
        titulo="No encontramos este pedido"
        texto={error || "Puede que se haya borrado de este dispositivo."}
        accion={
          <button type="button" className="btn btn-primary" onClick={onVolver}>
            Ver mis pedidos
          </button>
        }
      />
    );
  }

  const info = INFO_ESTADO[pedido.estado];
  const activo = estaActivo(pedido.estado);
  const puedeCancelar = pedido.estado === ESTADOS.BUSCANDO || pedido.estado === ESTADOS.ASIGNADO;
  const pago = METODOS_PAGO.find((metodo) => metodo.id === pedido.pago);
  const enRuta = pedido.estado === ESTADOS.ASIGNADO || pedido.estado === ESTADOS.EN_CAMINO;

  async function cancelar() {
    const respuesta = await Swal.fire({
      icon: "question",
      title: "¿Cancelar el pedido?",
      text:
        pedido.estado === ESTADOS.ASIGNADO
          ? "El domiciliario ya va en camino a recoger. Cancela solo si de verdad no lo necesitas."
          : "Dejaremos de buscar domiciliario.",
      input: "select",
      inputOptions: {
        "Ya no lo necesito": "Ya no lo necesito",
        "Me equivoqué en los datos": "Me equivoqué en los datos",
        "Tarda demasiado": "Tarda demasiado",
        Otro: "Otro motivo",
      },
      inputPlaceholder: "Motivo",
      showCancelButton: true,
      confirmButtonText: "Sí, cancelar",
      cancelButtonText: "No",
      reverseButtons: true,
    });
    if (respuesta.isConfirmed) await ejecutar((s) => s.cancelar(pedido.id, usuario.id, respuesta.value));
  }

  return (
    <div className="vista detalle-pedido">
      <section className={`cabecera-estado tono-${info.tono}`} aria-live="polite">
        <div className="cabecera-estado-texto">
          <span className="codigo">{pedido.codigo}</span>
          <h1>{info.etiqueta}</h1>
          <p>{info.cliente}</p>
          {pedido.estado === ESTADOS.EN_CAMINO && (
            <p className="eta">
              <i className="bi bi-clock" aria-hidden="true" /> Llega en unos {minutosEstimados(pedido.distanciaMetros)} min
            </p>
          )}
        </div>
        <span className="cabecera-estado-icono" aria-hidden="true">
          <i className={`bi ${info.icono}`} />
        </span>
      </section>

      <div className="detalle-rejilla">
        <div className="detalle-principal">
          <div className="tarjeta-seccion sin-relleno">
            <MapaPedidoDiferido pedido={pedido} seguir={enRuta} alto={280} />
          </div>

          {pedido.domiciliario && activo && (
            <section className="tarjeta-seccion tarjeta-domiciliario" aria-label="Tu domiciliario">
              <span className="avatar-letra" aria-hidden="true">
                {pedido.domiciliario.nombre.charAt(0)}
              </span>
              <div>
                <strong>{pedido.domiciliario.nombre}</strong>
                <span>
                  {pedido.domiciliario.vehiculo}
                  {pedido.domiciliario.calificacion && (
                    <>
                      {" "}
                      · <i className="bi bi-star-fill text-warning" aria-hidden="true" /> {pedido.domiciliario.calificacion.toFixed(1)}
                    </>
                  )}
                </span>
              </div>
            </section>
          )}

          <section className="tarjeta-seccion" aria-label="Progreso">
            <LineaTiempo pedido={pedido} />
          </section>

          {pedido.estado === ESTADOS.ENTREGADO && <Calificar pedido={pedido} idCliente={usuario.id} />}
        </div>

        <aside className="detalle-lateral">
          <section className="tarjeta-seccion" aria-labelledby="titulo-envio">
            <div className="detalle-que">
              <IconoTipo tipo={pedido.tipo} grande />
              <div>
                <h2 id="titulo-envio">{pedido.descripcion}</h2>
                <span>
                  {tipoDePedido(pedido.tipo).etiqueta} · {TAMANOS[pedido.tamano]?.etiqueta} · {formatearDistancia(pedido.distanciaMetros)}
                </span>
              </div>
            </div>
            <RutaPedido pedido={pedido} detallada />
            {pedido.notas && (
              <p className="nota-pedido">
                <i className="bi bi-chat-left-text" aria-hidden="true" /> {pedido.notas}
              </p>
            )}
          </section>

          <section className="tarjeta-seccion desglose" aria-labelledby="titulo-pago">
            <h2 className="titulo-seccion" id="titulo-pago">
              Pago · {pago?.etiqueta}
            </h2>
            <dl>
              <div>
                <dt>Domicilio</dt>
                <dd>{pesos(pedido.tarifa.envio)}</dd>
              </div>
              {pedido.compra && (
                <>
                  <div>
                    <dt>Servicio de compra</dt>
                    <dd>{pesos(pedido.tarifa.recargoCompra)}</dd>
                  </div>
                  <div>
                    <dt>Compra (aprox.)</dt>
                    <dd>{pesos(pedido.compra.valorEstimado)}</dd>
                  </div>
                </>
              )}
              <div className="total">
                <dt>{pedido.estado === ESTADOS.ENTREGADO ? "Pagaste" : "Pagas al recibir"}</dt>
                <dd>{pesos(totalACobrar(pedido))}</dd>
              </div>
            </dl>
          </section>

          {errorAccion && (
            <div className="alert alert-danger" role="alert">
              {errorAccion}
            </div>
          )}

          <div className="acciones-detalle">
            {puedeCancelar && (
              <button type="button" className="btn btn-outline-danger" onClick={cancelar} disabled={enviando}>
                <i className="bi bi-x-lg" aria-hidden="true" /> Cancelar pedido
              </button>
            )}
            {!activo && (
              <button type="button" className="btn btn-outline-primary" onClick={() => onRepetir(pedido.id)}>
                <i className="bi bi-arrow-repeat" aria-hidden="true" /> Repetir pedido
              </button>
            )}
          </div>
          {pedido.domiciliario?.simulado && (
            <p className="aviso-demo-mini">
              <i className="bi bi-info-circle" aria-hidden="true" /> Modo demostración: el domiciliario y su recorrido son simulados.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
