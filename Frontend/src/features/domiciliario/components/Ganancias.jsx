"use client";

// Ganancias del domiciliario: cifras de hoy y de la semana, barras por día e historial de entregas.
import { useId, useState } from "react";
import { gananciaDe, resumenGanancias } from "../../pedidos/dominio/ganancias";
import { pesos } from "../../pedidos/dominio/tarifa";
import { nombreBarrio } from "../../pedidos/dominio/geo";
import { useAhora, useConsultaPedidos } from "../../pedidos/hooks/usePedidos";
import { AvisoDemostracion, EstadoVacio, IconoTipo } from "../../pedidos/components/PiezasPedido";
import { fechaConHoraDoce } from "../../../lib/formatoHora";

/** Pesos abreviados para el eje: 12,5 mil. */
function pesosCortos(valor) {
  if (valor >= 1000) return `$${(valor / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} mil`;
  return pesos(valor);
}

/**
 * Barras de los últimos 7 días (una serie: sin leyenda). Cada barra se enfoca y muestra su valor;
 * la tabla oculta da los mismos datos a lectores de pantalla.
 */
function BarrasSemana({ dias }) {
  const idTabla = useId();
  const [activo, setActivo] = useState(null);
  const maximo = Math.max(...dias.map((dia) => dia.total), 1);
  const etiquetado = activo ?? 6; // Sin interacción, se rotula solo el día de hoy.

  return (
    <figure className="barras-semana">
      <div className="barras-area" role="group" aria-describedby={idTabla} onMouseLeave={() => setActivo(null)}>
        {dias.map((dia, indice) => {
          const alto = dia.total > 0 ? Math.max(4, (dia.total / maximo) * 100) : 0;
          return (
            <button
              key={dia.inicio}
              type="button"
              className={`barra-dia${dia.esHoy ? " hoy" : ""}${activo === indice ? " activa" : ""}`}
              aria-label={`${dia.esHoy ? "Hoy" : dia.etiqueta}: ${pesos(dia.total)}, ${dia.entregas} ${dia.entregas === 1 ? "entrega" : "entregas"}`}
              onMouseEnter={() => setActivo(indice)}
              onFocus={() => setActivo(indice)}
              onBlur={() => setActivo(null)}
            >
              {etiquetado === indice && (
                <span className="barra-valor" aria-hidden="true">
                  {pesosCortos(dia.total)}
                  {activo === indice && <small>{dia.entregas} {dia.entregas === 1 ? "entrega" : "entregas"}</small>}
                </span>
              )}
              <span className="barra-relleno" style={{ height: `${alto}%` }} aria-hidden="true" />
              <span className="barra-etiqueta" aria-hidden="true">
                {dia.etiqueta}
              </span>
            </button>
          );
        })}
      </div>
      <figcaption className="visually-hidden">Ganancias de los últimos 7 días</figcaption>
      <table className="visually-hidden" id={idTabla}>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Ganancia</th>
            <th scope="col">Entregas</th>
          </tr>
        </thead>
        <tbody>
          {dias.map((dia) => (
            <tr key={dia.inicio}>
              <th scope="row">{dia.esHoy ? "Hoy" : dia.etiqueta}</th>
              <td>{pesos(dia.total)}</td>
              <td>{dia.entregas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/**
 * @param {{domiciliario: {id: string}, onVerDisponibles: () => void}} props
 */
export default function Ganancias({ domiciliario, onVerDisponibles }) {
  const { datos: entregas } = useConsultaPedidos(`entregas:${domiciliario.id}`, (s) => s.entregasDe(domiciliario.id));
  const ahora = useAhora(60_000);
  const resumen = resumenGanancias(entregas ?? [], ahora);

  return (
    <div className="vista ganancias">
      <header className="encabezado-vista">
        <h1 className="titulo-icono">
          <i className="bi bi-wallet-fill" aria-hidden="true" /> Ganancias
        </h1>
      </header>

      <section className="hero-ganancias" aria-label="Ganancias de hoy">
        <span>Hoy</span>
        <strong>{pesos(resumen.hoy)}</strong>
        <span>
          {resumen.entregasHoy} {resumen.entregasHoy === 1 ? "entrega" : "entregas"}
        </span>
      </section>

      <div className="rejilla-cifras">
        <div className="cifra">
          <span>Últimos 7 días</span>
          <strong>{pesos(resumen.semana)}</strong>
        </div>
        <div className="cifra">
          <span>Entregas en 7 días</span>
          <strong>{resumen.entregasSemana}</strong>
        </div>
        <div className="cifra">
          <span>Calificación</span>
          <strong>
            {resumen.promedio !== null ? (
              <>
                <i className="bi bi-star-fill text-warning" aria-hidden="true" /> {resumen.promedio.toFixed(1)}
              </>
            ) : (
              "—"
            )}
          </strong>
          {resumen.promedio === null && <small>Aún sin calificaciones</small>}
        </div>
      </div>

      <section className="tarjeta-seccion" aria-labelledby="titulo-semana">
        <h2 className="titulo-seccion" id="titulo-semana">
          Tu semana
        </h2>
        <BarrasSemana dias={resumen.dias} />
      </section>

      <section aria-labelledby="titulo-historial">
        <h2 className="titulo-seccion" id="titulo-historial">
          Entregas recientes
        </h2>
        {entregas && entregas.length === 0 ? (
          <EstadoVacio
            icono="bi-cash-coin"
            titulo="Aún no tienes entregas"
            texto="Cada pedido que entregues suma aquí."
            accion={
              <button type="button" className="btn btn-primary" onClick={onVerDisponibles}>
                Buscar pedidos
              </button>
            }
          />
        ) : (
          <ul className="lista-entregas">
            {(entregas ?? []).slice(0, 20).map((pedido) => (
              <li key={pedido.id}>
                <IconoTipo tipo={pedido.tipo} />
                <div>
                  <strong>
                    {nombreBarrio(pedido.recogida.barrio)} → {nombreBarrio(pedido.entrega.barrio)}
                  </strong>
                  <span>
                    {pedido.codigo} · {fechaConHoraDoce(pedido.actualizadoEn)}
                  </span>
                </div>
                <strong className="monto">+{pesos(gananciaDe(pedido))}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AvisoDemostracion />
    </div>
  );
}
