"use client";

// Rutas: orden óptimo de paradas para un repartidor con varios pedidos, con la opción de sumarle
// pedidos sin asignar que le queden de camino, y la ruta lista para enviarle por WhatsApp.
import dynamic from "next/dynamic";
import { useState } from "react";
import { ESTADOS, estaActivo } from "../../pedidos/dominio/estados";
import { coordenadaDeBarrio, metrosEntre, nombreBarrio } from "../../pedidos/dominio/geo";
import { formatearDistancia, minutosEstimados } from "../../pedidos/dominio/tarifa";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { optimizarRuta, paradasDePedidos } from "../dominio/rutas";
import { cargaPorRepartidor } from "../dominio/operacion";
import { repartidorParaPedido } from "../dominio/personas";
import { nombreRepartidor } from "../servicios/servicioCentral";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { posicionRepartidor } from "./SeguimientoCentral";
import { Avisos, BotonesContacto, Encabezado, Vacio } from "./Comunes";

const MapaOperacion = dynamic(() => import("./MapaOperacion"), {
  ssr: false,
  loading: () => <div className="mapa-pedido mapa-cargando" style={{ height: 420 }} role="status">Cargando mapa…</div>,
});

export default function RutasCentral({ ctx }) {
  const { pedidos, central, catalogo, ahora } = ctx;
  const carga = cargaPorRepartidor(pedidos);
  const repartidores = central.repartidores.filter((r) => r.activo !== false);
  const conPedidos = repartidores.filter((r) => carga[r.id]);
  const [idRepartidor, setIdRepartidor] = useState(conPedidos[0]?.id ?? repartidores[0]?.id ?? "");
  const [extras, setExtras] = useState([]);
  const accion = useAccionCentral();

  const repartidor = repartidores.find((r) => r.id === idRepartidor) ?? null;
  const suyos = pedidos.filter((p) => p.domiciliario?.id === idRepartidor && estaActivo(p.estado));
  const sinAsignar = pedidos.filter((p) => p.estado === ESTADOS.BUSCANDO);
  const elegidos = sinAsignar.filter((p) => extras.includes(p.id));

  // Punto de partida: donde va ahora (si se sabe) o su zona.
  const enCurso = suyos[0];
  const posicion = enCurso
    ? posicionRepartidor(enCurso, ahora, coordenadaDeBarrio(enCurso.recogida.barrio, catalogo), coordenadaDeBarrio(enCurso.entrega.barrio, catalogo)).coord
    : null;
  const inicio = posicion ?? coordenadaDeBarrio(repartidor?.zona, catalogo);

  const paradas = paradasDePedidos([...suyos, ...elegidos], catalogo);
  const plan = optimizarRuta(inicio, paradas);
  const minutos = minutosEstimados(plan.metros) + plan.orden.length * 3;

  // Pedidos sin asignar más cercanos a la ruta actual (o a la zona del repartidor).
  const referencia = [inicio, ...paradas.map((p) => p.coord)].filter(Boolean);
  const cercania = (p) => {
    const a = coordenadaDeBarrio(p.recogida.barrio, catalogo);
    if (!a || !referencia.length) return Infinity;
    return Math.min(...referencia.map((r) => metrosEntre(r, a)));
  };
  const candidatos = [...sinAsignar].sort((a, b) => cercania(a) - cercania(b)).slice(0, 8);

  const mensajeRuta = repartidor
    ? `Hola, ${nombreRepartidor(repartidor).split(" ")[0]}. Central de DomisRous: esta es tu ruta sugerida (${formatearDistancia(plan.metros)}, unos ${minutos} min):\n` +
      plan.orden.map((p, i) => `${i + 1}. ${p.tipo === "recogida" ? "Recoger" : "Entregar"} ${p.codigo}: ${p.direccion} (${nombreBarrio(p.barrio)})`).join("\n")
    : "";

  async function asignarElegidos() {
    const datos = repartidorParaPedido(repartidor);
    const ok = await accion.ejecutar(async () => {
      for (const p of elegidos) await obtenerServicioPedidos().asignarComoCentral(p.id, datos);
      await obtenerServicioCentral().registrar("Ruta agrupada", `${elegidos.map((p) => p.codigo).join(", ")} → ${datos.nombre}`);
    }, `${elegidos.length} pedido(s) asignados a ${datos.nombre}.`);
    if (ok) setExtras([]);
  }

  return (
    <section>
      <Encabezado icono="bi-signpost-split" titulo="Rutas" descripcion="Ordena las paradas para recorrer menos y agrupa pedidos que le quedan de camino a un repartidor." />
      <Avisos error={accion.error} aviso={accion.aviso} />

      {repartidores.length === 0 ? (
        <Vacio texto="Agrega repartidores en la sección «Repartidores»." />
      ) : (
        <div className="row g-3">
          <div className="col-xl-5">
            <div className="central-bloque">
              <label className="form-label fw-semibold" htmlFor="ruta-repartidor">Repartidor</label>
              <select
                id="ruta-repartidor"
                className="form-select"
                value={idRepartidor}
                onChange={(e) => {
                  setIdRepartidor(e.target.value);
                  setExtras([]);
                }}
              >
                {repartidores.map((r) => (
                  <option key={r.id} value={r.id}>
                    {nombreRepartidor(r)} {carga[r.id] ? `· ${carga[r.id]} en curso` : "· sin pedidos"}
                  </option>
                ))}
              </select>
              {!inicio && <small className="d-block texto-secundario mt-1">Sin posición ni zona: la ruta empieza en la primera parada. Asígnale una zona para mejorar la sugerencia.</small>}
            </div>

            <div className="central-bloque">
              <h3>Sumar pedidos sin asignar</h3>
              {candidatos.length === 0 ? (
                <p className="small texto-secundario mb-0">No hay pedidos esperando repartidor.</p>
              ) : (
                <>
                  <p className="small texto-secundario">Ordenados por cercanía a su ruta. Marca los que quieras agrupar y mira cómo cambia el recorrido.</p>
                  {candidatos.map((p) => (
                    <div className="form-check" key={p.id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`ruta-extra-${p.id}`}
                        checked={extras.includes(p.id)}
                        onChange={(e) => setExtras((lista) => (e.target.checked ? [...lista, p.id] : lista.filter((x) => x !== p.id)))}
                      />
                      <label className="form-check-label small" htmlFor={`ruta-extra-${p.id}`}>
                        <strong>{p.codigo}</strong> · {nombreBarrio(p.recogida.barrio)} → {nombreBarrio(p.entrega.barrio)}
                        {Number.isFinite(cercania(p)) && <span className="texto-secundario"> · a {formatearDistancia(cercania(p))}</span>}
                      </label>
                    </div>
                  ))}
                  <button type="button" className="btn btn-sm btn-primary mt-2" disabled={!elegidos.length || accion.enviando} onClick={() => void asignarElegidos()}>
                    Asignar {elegidos.length || ""} a {repartidor ? nombreRepartidor(repartidor) : "este repartidor"}
                  </button>
                </>
              )}
            </div>

            <div className="central-bloque">
              <h3>Ruta sugerida</h3>
              {plan.orden.length === 0 ? (
                <p className="small texto-secundario mb-0">Este repartidor no tiene paradas pendientes.</p>
              ) : (
                <>
                  <p className="mb-2">
                    <strong>{formatearDistancia(plan.metros)}</strong> · unos {minutos} min
                    {plan.ahorroMetros > 0 && (
                      <span className="badge text-bg-success ms-2">Ahorra {formatearDistancia(plan.ahorroMetros)} frente a ir pedido por pedido</span>
                    )}
                  </p>
                  <ol className="central-paradas">
                    {plan.orden.map((p) => (
                      <li key={p.id} className={p.tipo}>
                        <strong>{p.tipo === "recogida" ? "Recoger" : "Entregar"} {p.codigo}</strong>
                        <small className="d-block">{p.direccion} · {nombreBarrio(p.barrio)}</small>
                      </li>
                    ))}
                  </ol>
                  {repartidor && (
                    <>
                      <h4 className="h6 mt-3">Enviar la ruta a {nombreRepartidor(repartidor)}</h4>
                      <BotonesContacto
                        contacto={{ nombre: nombreRepartidor(repartidor), telefono: repartidor.telefono, correo: repartidor.correo }}
                        mensaje={mensajeRuta}
                        asunto="Tu ruta de DomisRous"
                        onUsado={(canal) => void obtenerServicioCentral().registrarNotificacion({ destinatario: `Repartidor: ${nombreRepartidor(repartidor)}`, canal, mensaje: mensajeRuta })}
                      />
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="col-xl-7">
            <MapaOperacion
              ruta={plan.orden.map((p) => ({ coord: p.coord, tipo: p.tipo, etiqueta: `${p.tipo === "recogida" ? "Recoger" : "Entregar"} ${p.codigo}` }))}
              inicioRuta={inicio}
              alto={420}
              encuadrar={`${idRepartidor}-${plan.orden.length}`}
            />
          </div>
        </div>
      )}
    </section>
  );
}
