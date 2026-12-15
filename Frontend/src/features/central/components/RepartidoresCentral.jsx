"use client";

// Repartidores: el equipo con el que trabaja la central, la aprobación de quienes se registran en
// la app y los ya verificados, que se pueden sumar al equipo.
import { useEffect, useMemo, useState } from "react";
import { claveBarrio, nombreBarrio } from "../../pedidos/dominio/geo";
import ConductoresAdmin from "../../administracion/components/ConductoresAdmin";
import { etiquetaTipoVehiculo } from "../../administracion/utils/administracion";
import { TIPO_UI_POR_API } from "../../vehiculo/constants/vehiculos";
import { DISPONIBILIDAD, cargaPorRepartidor, disponibilidadDe } from "../dominio/operacion";
import { nombreRepartidor } from "../servicios/servicioCentral";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import FormularioRepartidor from "./FormularioRepartidor";
import { Avisos, BotonesContacto, Encabezado, Vacio } from "./Comunes";

const mensajeDisponibilidad = (nombre) => `Hola, ${nombre.split(" ")[0]}. Central de DomisRous: ¿estás disponible para recibir pedidos?`;

const PESTANAS = [
  { id: "equipo", etiqueta: "Equipo de la central", icono: "bi-people" },
  { id: "aprobar", etiqueta: "Aprobar registros", icono: "bi-person-vcard" },
  { id: "verificados", etiqueta: "Verificados en la app", icono: "bi-patch-check" },
];

/** Domiciliarios aprobados en la app (API real), para sumarlos al equipo con su celular. */
function VerificadosApp({ repartidores }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);
  const accion = useAccionCentral();

  useEffect(() => {
    const controlador = new AbortController();
    fetch(`/api/central/vehiculos?estado=aprobado&pagina=${pagina}`, { cache: "no-store", signal: controlador.signal })
      .then(async (r) => {
        const datos = await r.json().catch(() => null);
        if (!r.ok) throw new Error(datos?.error || "No se pudieron cargar los domiciliarios.");
        setLista(datos);
        setError("");
      })
      .catch((e) => e.name !== "AbortError" && setError(e.message));
    return () => controlador.abort();
  }, [pagina]);

  function sumar(v) {
    const [primerNombre, ...apellidos] = v.conductor.nombre.split(" ");
    return accion.ejecutar(
      () =>
        obtenerServicioCentral().guardarRepartidor({
          origen: "app",
          idUsuarioApp: v.conductor.idUsuario,
          primerNombre,
          primerApellido: apellidos.join(" "),
          telefono: v.conductor.telefono ?? "",
          correo: v.conductor.correo ?? "",
          vehiculo: { tipo: TIPO_UI_POR_API[v.tipo] ?? "", marca: v.marca ?? "", modelo: v.modelo ?? "", placa: v.placa ?? "", capacidad: 1 },
          estado: "desconectado",
          verificado: true,
          notas: `Domiciliario verificado en la app (vehículo #${v.idVehiculo}).`,
        }),
      `${v.conductor.nombre} se sumó al equipo.`,
    );
  }

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!lista) return <p role="status">Cargando domiciliarios verificados…</p>;
  if (lista.vehiculos.length === 0) return <Vacio texto="Todavía no hay domiciliarios aprobados en la app." />;
  const paginas = Math.max(1, Math.ceil(lista.total / lista.tamanoPagina));
  return (
    <>
      <Avisos error={accion.error} aviso={accion.aviso} />
      <ul className="list-group">
        {lista.vehiculos.map((v) => {
          const enEquipo = repartidores.some((r) => r.notas?.includes(`vehículo #${v.idVehiculo}`) || (v.conductor.telefono && r.telefono && v.conductor.telefono.endsWith(r.telefono)));
          return (
            <li key={v.idVehiculo} className="list-group-item">
              <div className="d-flex flex-wrap justify-content-between gap-2">
                <div>
                  <strong>{v.conductor.nombre}</strong>
                  <small className="d-block texto-secundario">
                    {etiquetaTipoVehiculo(v.tipo)} · {[v.marca, v.modelo].filter(Boolean).join(" ")} {v.placa && `· ${v.placa}`}
                  </small>
                </div>
                <button type="button" className="btn btn-sm btn-outline-primary" disabled={enEquipo || accion.enviando} onClick={() => void sumar(v)}>
                  {enEquipo ? "Ya está en el equipo" : "Sumar al equipo"}
                </button>
              </div>
              <div className="mt-2">
                <BotonesContacto
                  contacto={{ nombre: v.conductor.nombre, telefono: v.conductor.telefono, correo: v.conductor.correo }}
                  mensaje={`Hola, ${v.conductor.nombre.split(" ")[0]}. Te escribimos de la central de DomisRous.`}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {paginas > 1 && (
        <nav className="d-flex gap-2 align-items-center mt-2" aria-label="Páginas">
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Anterior</button>
          <span className="small">Página {pagina} de {paginas}</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)}>Siguiente</button>
        </nav>
      )}
    </>
  );
}

export default function RepartidoresCentral({ ctx }) {
  const { central, pedidos, catalogo } = ctx;
  const [pestana, setPestana] = useState("equipo");
  const [formulario, setFormulario] = useState(null); // null | {} (nuevo) | repartidor (editar)
  const [busqueda, setBusqueda] = useState("");
  const accion = useAccionCentral();
  const barrios = useMemo(() => Object.keys(catalogo ?? {}).sort(), [catalogo]);
  const carga = cargaPorRepartidor(pedidos);
  const servicio = obtenerServicioCentral();

  const buscado = claveBarrio(busqueda);
  const equipo = central.repartidores.filter(
    (r) => !buscado || [nombreRepartidor(r), r.telefono, r.cedula, r.vehiculo?.placa, r.zona].some((v) => v && claveBarrio(v).includes(buscado)),
  );

  return (
    <section>
      <Encabezado icono="bi-person-badge" titulo="Repartidores" descripcion="Disponibilidad, contacto y altas. Los que se registran en la app quedan en «Aprobar registros» hasta que los apruebes.">
        <button type="button" className="btn btn-primary" onClick={() => setFormulario({})}>
          <i className="bi bi-person-plus me-1" aria-hidden="true" /> Agregar repartidor
        </button>
      </Encabezado>

      <ul className="nav nav-tabs mb-3">
        {PESTANAS.map((p) => (
          <li className="nav-item" key={p.id}>
            <button type="button" className={`nav-link ${pestana === p.id ? "active" : ""}`} aria-current={pestana === p.id ? "page" : undefined} onClick={() => setPestana(p.id)}>
              <i className={`bi ${p.icono} me-1`} aria-hidden="true" />
              {p.etiqueta}
            </button>
          </li>
        ))}
      </ul>

      {pestana === "equipo" && (
        <>
          <Avisos error={accion.error} aviso={accion.aviso} />
          <input type="search" className="form-control form-control-sm central-busqueda mb-3" placeholder="Buscar nombre, celular, cédula, placa o zona…" aria-label="Buscar repartidores" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {equipo.length === 0 ? (
            <Vacio texto="No hay repartidores con ese criterio." />
          ) : (
            <div className="central-tarjetas">
              {equipo.map((r) => {
                const nombre = nombreRepartidor(r);
                const disp = disponibilidadDe(r.estado);
                return (
                  <article key={r.id} className={`central-tarjeta ${r.activo === false ? "inactiva" : ""}`}>
                    <header className="d-flex justify-content-between gap-2">
                      <div>
                        <h3 className="h6 mb-0">{nombre}</h3>
                        <small className="texto-secundario">
                          {[r.vehiculo?.tipo === "Bicicleta electrica" ? "Bicicleta eléctrica" : r.vehiculo?.tipo, r.vehiculo?.marca, r.vehiculo?.placa].filter(Boolean).join(" · ") || "Vehículo sin especificar"}
                        </small>
                      </div>
                      <span className={`badge align-self-start ${disp.clase}`}>{disp.etiqueta}</span>
                    </header>
                    <p className="small mb-2">
                      {r.zona ? `Zona: ${nombreBarrio(r.zona)}` : "Sin zona"} · {carga[r.id] ? `${carga[r.id]} pedido(s) en curso` : "sin pedidos"}
                      {r.origen === "demo" && <span className="badge text-bg-light border ms-1">Demostración</span>}
                      {r.origen === "app" && <span className="badge text-bg-light border ms-1">Desde la app</span>}
                      {r.verificado && <span className="badge text-bg-success ms-1">Verificado</span>}
                      {r.activo === false && <span className="badge text-bg-secondary ms-1">Inactivo</span>}
                    </p>
                    <BotonesContacto
                      contacto={{ nombre, telefono: r.telefono, correo: r.correo }}
                      mensaje={mensajeDisponibilidad(nombre)}
                      onUsado={(canal) => void servicio.registrarNotificacion({ destinatario: `Repartidor: ${nombre}`, canal, mensaje: mensajeDisponibilidad(nombre) })}
                    />
                    {!r.telefono && (
                      <small className="d-block mt-1">
                        <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setFormulario(r)}>Agregar su celular</button>
                      </small>
                    )}
                    <footer className="d-flex flex-wrap gap-2 mt-2 align-items-center">
                      <select
                        className="form-select form-select-sm w-auto"
                        aria-label={`Disponibilidad de ${nombre}`}
                        value={r.estado}
                        onChange={(e) => void accion.ejecutar(() => servicio.cambiarEstadoRepartidor(r.id, e.target.value))}
                      >
                        {DISPONIBILIDAD.map((d) => (
                          <option key={d.id} value={d.id}>{d.etiqueta}</option>
                        ))}
                      </select>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFormulario(r)}>Editar</button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={Boolean(carga[r.id])}
                        title={carga[r.id] ? "Tiene pedidos en curso: reasígnalos antes" : undefined}
                        onClick={() => {
                          if (window.confirm(`¿Eliminar a ${nombre} del equipo de la central?`)) void accion.ejecutar(() => servicio.eliminarRepartidor(r.id), "Repartidor eliminado.");
                        }}
                      >
                        Eliminar
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {pestana === "aprobar" && <ConductoresAdmin base="/api/central" />}
      {pestana === "verificados" && <VerificadosApp repartidores={central.repartidores} />}

      {formulario && <FormularioRepartidor key={formulario.id ?? "nuevo"} inicial={formulario.id ? formulario : null} barrios={barrios} onCerrar={() => setFormulario(null)} />}
    </section>
  );
}
