"use client";

// Reportes: ventas, pedidos, repartidores, comercios, canales y formas de pago de un periodo,
// con exportación a CSV (se abre en Excel).
import { useState } from "react";
import { pesos } from "../../pedidos/dominio/tarifa";
import { aCsv, estadisticas } from "../dominio/operacion";
import { Encabezado, Indicador, Vacio, descargar } from "./Comunes";

const PERIODOS = [7, 14, 30];

/** Barras verticales de una sola serie: un color, tooltip al pasar o enfocar, etiqueta solo en el máximo. */
function GraficoBarras({ datos, formato, titulo }) {
  const maximo = Math.max(...datos.map((d) => d.valor), 0);
  const indiceMaximo = datos.findIndex((d) => d.valor === maximo && maximo > 0);
  return (
    <figure className="central-grafico" aria-label={titulo}>
      <div className="central-grafico-area">
        {datos.map((d, i) => (
          <div
            key={d.etiqueta}
            className="central-grafico-columna"
            tabIndex={0}
            role="img"
            aria-label={`${d.etiqueta}: ${formato(d.valor)}${d.detalle ? `, ${d.detalle}` : ""}`}
          >
            <span className="central-grafico-tooltip" aria-hidden="true">
              <strong>{formato(d.valor)}</strong>
              <span>{d.etiqueta}{d.detalle ? ` · ${d.detalle}` : ""}</span>
            </span>
            {i === indiceMaximo && <span className="central-grafico-valor" aria-hidden="true">{formato(d.valor)}</span>}
            <span className="central-grafico-barra" style={{ height: maximo ? `${Math.max(2, (d.valor / maximo) * 100)}%` : "2px" }} />
          </div>
        ))}
      </div>
      <div className="central-grafico-ejes" aria-hidden="true">
        {datos.map((d, i) => (
          <span key={d.etiqueta}>{datos.length > 14 && i % 3 !== 0 && i !== datos.length - 1 ? "" : d.etiqueta}</span>
        ))}
      </div>
    </figure>
  );
}

function Tabla({ titulo, filas, columnas, archivo }) {
  return (
    <div className="central-panel">
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <h2 className="h6 mb-0">{titulo}</h2>
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={!filas.length} onClick={() => descargar(archivo, aCsv(filas, columnas))}>
          <i className="bi bi-download me-1" aria-hidden="true" /> CSV
        </button>
      </div>
      {filas.length === 0 ? (
        <Vacio texto="Sin datos en el periodo." />
      ) : (
        <div className="table-responsive">
          <table className="table table-sm mb-0">
            <thead>
              <tr>
                {columnas.map((c) => (
                  <th key={c.clave} scope="col" className={c.numero ? "text-end" : ""}>{c.titulo}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={f.id ?? f.etiqueta ?? i}>
                  {columnas.map((c) => (
                    <td key={c.clave} className={c.numero ? "text-end" : ""}>{c.mostrar ? c.mostrar(f[c.clave]) : f[c.clave] ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ReportesCentral({ ctx }) {
  const { pedidos, central, ahora } = ctx;
  const [dias, setDias] = useState(7);
  const [verTabla, setVerTabla] = useState(false);
  const e = estadisticas(pedidos, central.operaciones, central.comercios, { ahora, dias });
  const t = e.totales;
  const sufijo = `${dias}-dias-${new Date(ahora).toISOString().slice(0, 10)}`;
  const minutos = (v) => (v === null || v === undefined ? "—" : `${v} min`);
  const nota = (v) => (v === null || v === undefined ? "—" : `${v}/5`);

  const columnasDia = [
    { clave: "etiqueta", titulo: "Día" },
    { clave: "pedidos", titulo: "Pedidos", numero: true },
    { clave: "entregados", titulo: "Entregados", numero: true },
    { clave: "ingresos", titulo: "Ingresos", numero: true, mostrar: pesos },
  ];

  return (
    <section>
      <Encabezado icono="bi-bar-chart-line" titulo="Reportes" descripcion="Ingresos = servicios entregados menos descuentos (sin el valor de las compras del cliente).">
        <div className="btn-group btn-group-sm" role="group" aria-label="Periodo">
          {PERIODOS.map((d) => (
            <button key={d} type="button" className={`btn ${dias === d ? "btn-primary" : "btn-outline-secondary"}`} aria-pressed={dias === d} onClick={() => setDias(d)}>
              {d} días
            </button>
          ))}
        </div>
      </Encabezado>

      <div className="central-indicadores">
        <Indicador icono="bi-cash-coin" titulo="Ingresos" valor={pesos(t.ingresos)} detalle={`${t.entregados} entregas`} />
        <Indicador icono="bi-receipt" titulo="Pedidos" valor={t.pedidos} detalle={`${t.cancelados} cancelados`} />
        <Indicador icono="bi-percent" titulo="Tasa de entrega" valor={t.pedidos ? `${Math.round((t.entregados / t.pedidos) * 100)} %` : "—"} />
        <Indicador icono="bi-stopwatch" titulo="Tiempo promedio" valor={minutos(t.minutosPromedio)} />
        <Indicador icono="bi-star" titulo="Satisfacción" valor={nota(t.satisfaccion)} />
      </div>

      <div className="central-panel mt-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h2 className="h6 mb-0">Ingresos por día</h2>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary" aria-pressed={verTabla} onClick={() => setVerTabla((v) => !v)}>
              <i className={`bi ${verTabla ? "bi-bar-chart" : "bi-table"} me-1`} aria-hidden="true" /> {verTabla ? "Ver gráfica" : "Ver tabla"}
            </button>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => descargar(`ventas-${sufijo}.csv`, aCsv(e.porDia, columnasDia))}>
              <i className="bi bi-download me-1" aria-hidden="true" /> CSV
            </button>
          </div>
        </div>
        {verTabla ? (
          <Tabla titulo="" filas={e.porDia} columnas={columnasDia} archivo={`ventas-${sufijo}.csv`} />
        ) : (
          <GraficoBarras
            titulo="Ingresos por día"
            formato={pesos}
            datos={e.porDia.map((d) => ({ etiqueta: d.etiqueta, valor: d.ingresos, detalle: `${d.entregados} de ${d.pedidos} entregados` }))}
          />
        )}
      </div>

      <div className="row g-3 mt-1">
        <div className="col-xl-7">
          <Tabla
            titulo="Repartidores"
            archivo={`repartidores-${sufijo}.csv`}
            filas={e.porRepartidor}
            columnas={[
              { clave: "nombre", titulo: "Repartidor" },
              { clave: "entregas", titulo: "Entregas", numero: true },
              { clave: "cancelados", titulo: "Cancelados", numero: true },
              { clave: "ingresos", titulo: "Ingresos", numero: true, mostrar: pesos },
              { clave: "minutosPromedio", titulo: "Tiempo prom.", numero: true, mostrar: minutos },
              { clave: "calificacion", titulo: "Calificación", numero: true, mostrar: nota },
            ]}
          />
          <div className="mt-3">
            <Tabla
              titulo="Comercios"
              archivo={`comercios-${sufijo}.csv`}
              filas={e.porComercio}
              columnas={[
                { clave: "nombre", titulo: "Comercio" },
                { clave: "pedidos", titulo: "Pedidos", numero: true },
                { clave: "entregados", titulo: "Entregados", numero: true },
                { clave: "ingresos", titulo: "Ingresos", numero: true, mostrar: pesos },
              ]}
            />
          </div>
        </div>
        <div className="col-xl-5">
          <Tabla titulo="Pedidos por canal" archivo={`canales-${sufijo}.csv`} filas={e.porCanal} columnas={[{ clave: "etiqueta", titulo: "Canal" }, { clave: "total", titulo: "Pedidos", numero: true }]} />
          <div className="mt-3">
            <Tabla titulo="Pedidos por forma de pago" archivo={`formas-pago-${sufijo}.csv`} filas={e.porMetodo} columnas={[{ clave: "etiqueta", titulo: "Forma de pago" }, { clave: "total", titulo: "Pedidos", numero: true }]} />
          </div>
        </div>
      </div>
    </section>
  );
}
