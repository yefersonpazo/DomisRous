"use client";

// Pedidos que el domiciliario puede aceptar, con el interruptor para conectarse.
import Swal from "sweetalert2";
import { TAMANOS, formatearDistancia, pesos } from "../../pedidos/dominio/tarifa";
import { nombreBarrio } from "../../pedidos/dominio/geo";
import { useAccionPedido, useAhora, useConsultaPedidos } from "../../pedidos/hooks/usePedidos";
import { escaparHtml } from "../../pedidos/utils/html";
import { AvisoDemostracion, EstadoVacio, TarjetaPedido } from "../../pedidos/components/PiezasPedido";

/**
 * @param {{domiciliario: {id: string, nombre: string, vehiculo: string}, onIrAEntrega: () => void}} props
 */
export default function PedidosDisponibles({ domiciliario, onIrAEntrega }) {
  const id = domiciliario.id;
  const { datos } = useConsultaPedidos(`disponibles:${id}`, async (s) => {
    const [conectado, disponibles, activa] = await Promise.all([s.conectado(id), s.disponibles(id), s.entregaActiva(id)]);
    return { conectado, disponibles, activa };
  });
  const ahora = useAhora(30_000);
  const { ejecutar, enviando, error } = useAccionPedido();
  const conectado = datos?.conectado ?? false;
  const activa = datos?.activa ?? null;
  const disponibles = datos?.disponibles ?? [];

  async function aceptar(pedido) {
    const respuesta = await Swal.fire({
      title: `¿Aceptar ${escaparHtml(pedido.codigo)}?`,
      html: `Recoges en <strong>${escaparHtml(nombreBarrio(pedido.recogida.barrio))}</strong> y entregas en <strong>${escaparHtml(nombreBarrio(pedido.entrega.barrio))}</strong>.<br/>Ganas <strong>${pesos(pedido.tarifa.total)}</strong>.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Aceptar pedido",
      cancelButtonText: "Ahora no",
      reverseButtons: true,
    });
    if (!respuesta.isConfirmed) return;
    const aceptado = await ejecutar((s) => s.aceptar(pedido.id, domiciliario));
    if (aceptado) onIrAEntrega();
  }

  return (
    <div className="vista panel-domiciliario">
      <section className={`interruptor-turno${conectado ? " conectado" : ""}`} aria-labelledby="titulo-turno">
        <div>
          <h1 id="titulo-turno">{conectado ? "Estás conectado" : "Estás desconectado"}</h1>
          <p>{conectado ? "Te mostramos los pedidos cerca de ti." : "Conéctate para empezar a recibir pedidos."}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={conectado}
          aria-label={conectado ? "Desconectarme" : "Conectarme"}
          className="interruptor"
          onClick={() => void ejecutar((s) => s.cambiarConectado(id, !conectado))}
          disabled={!datos}
        >
          <span />
        </button>
      </section>

      {activa && (
        <button type="button" className="banner-entrega" onClick={onIrAEntrega}>
          <i className="bi bi-geo-alt-fill" aria-hidden="true" />
          <span>
            <strong>Tienes una entrega en curso</strong>
            {activa.codigo} · {nombreBarrio(activa.recogida.barrio)} → {nombreBarrio(activa.entrega.barrio)}
          </span>
          <i className="bi bi-chevron-right" aria-hidden="true" />
        </button>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!conectado ? (
        <EstadoVacio
          icono="bi-moon-stars"
          titulo="Fuera de turno"
          texto="Mientras estés desconectado no te llegan pedidos. Cuando quieras repartir, activa el interruptor."
        />
      ) : (
        <section aria-labelledby="titulo-disponibles">
          <div className="titulo-con-accion">
            <h2 className="titulo-seccion" id="titulo-disponibles">
              Disponibles cerca <span className="contador">{disponibles.length}</span>
            </h2>
            <span className="en-vivo">
              <span aria-hidden="true" /> En vivo
            </span>
          </div>
          {disponibles.length === 0 ? (
            <EstadoVacio icono="bi-hourglass-split" titulo="Sin pedidos por ahora" texto="En cuanto alguien pida un domicilio te aparecerá aquí." />
          ) : (
            <div className="lista-pedidos">
              {disponibles.map((pedido) => (
                <TarjetaPedido key={pedido.id} pedido={pedido} rol="domiciliario" ahora={ahora}>
                  <div className="tarjeta-pedido-acciones">
                    <span className="detalle-ganancia">
                      <i className="bi bi-box" aria-hidden="true" /> {TAMANOS[pedido.tamano]?.etiqueta} ·{" "}
                      {formatearDistancia(pedido.distanciaMetros)}
                    </span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => aceptar(pedido)} disabled={enviando || Boolean(activa)}>
                      Aceptar · {pesos(pedido.tarifa.total)}
                    </button>
                  </div>
                </TarjetaPedido>
              ))}
            </div>
          )}
          <AvisoDemostracion />
        </section>
      )}
    </div>
  );
}
