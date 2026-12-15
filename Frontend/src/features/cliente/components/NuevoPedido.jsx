"use client";

// Pedir un domicilio en tres pasos: qué se lleva, dónde se recoge y entrega, y confirmar.
import { useEffect, useId, useMemo, useState } from "react";
import { LIMITES, METODOS_PAGO, TIPOS_PEDIDO, borradorVacio, validarBorrador } from "../../pedidos/dominio/pedido";
import { TAMANOS, calcularTarifa, formatearDistancia, minutosEstimados, pesos } from "../../pedidos/dominio/tarifa";
import { nombreBarrio } from "../../pedidos/dominio/geo";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { useAccionPedido, useCatalogoBarrios, usePedido } from "../../pedidos/hooks/usePedidos";
import SelectorBarrio from "../../pedidos/components/SelectorBarrio";
import MapaPedidoDiferido from "../../pedidos/components/MapaPedidoDiferido";
import { AvisoDemostracion } from "../../pedidos/components/PiezasPedido";

const PASOS = [
  { id: "que", titulo: "¿Qué llevamos?" },
  { id: "donde", titulo: "¿Dónde?" },
  { id: "confirmar", titulo: "Confirmar" },
];

/** Borrador a partir de un pedido anterior («Repetir pedido»). */
function borradorDesde(pedido) {
  const base = borradorVacio(pedido.tipo);
  const punto = (p) => ({ ...p, telefono: p.telefono ?? "" });
  return {
    ...base,
    descripcion: pedido.descripcion,
    tamano: pedido.tamano,
    valorCompra: pedido.compra ? String(pedido.compra.valorEstimado) : "",
    recogida: punto(pedido.recogida),
    entrega: punto(pedido.entrega),
    pago: pedido.pago,
    notas: pedido.notas ?? "",
  };
}

function Campo({ id, etiqueta, error, ayuda, children }) {
  return (
    <div className="campo">
      <label className="form-label" htmlFor={id}>
        {etiqueta}
      </label>
      {children}
      {ayuda && !error && <div className="form-text">{ayuda}</div>}
      {error && (
        <div className="invalid-feedback d-block" id={`${id}-error`}>
          {error}
        </div>
      )}
    </div>
  );
}

function PuntoFormulario({ prefijo, titulo, letra, punto, errores, barrios, nombreUsuario, onCambiar }) {
  const campo = (nombre) => `${prefijo}-${nombre}`;
  const error = (nombre) => errores[`${prefijo}.${nombre}`];
  const propsCampo = (nombre) => ({
    id: campo(nombre),
    className: `form-control${error(nombre) ? " is-invalid" : ""}`,
    "aria-invalid": Boolean(error(nombre)),
    "aria-describedby": error(nombre) ? `${campo(nombre)}-error` : undefined,
    value: punto[nombre],
    onChange: (evento) => onCambiar({ ...punto, [nombre]: evento.target.value }),
  });

  return (
    <fieldset className={`punto-formulario punto-${prefijo}`}>
      <legend>
        <span className="ruta-letra" aria-hidden="true">{letra}</span> {titulo}
      </legend>
      <SelectorBarrio
        id={campo("barrio")}
        etiqueta="Barrio"
        valor={punto.barrio}
        barrios={barrios}
        error={error("barrio")}
        onCambiar={(barrio) => onCambiar({ ...punto, barrio })}
      />
      <Campo id={campo("direccion")} etiqueta="Dirección" error={error("direccion")}>
        <input {...propsCampo("direccion")} type="text" autoComplete="street-address" maxLength={LIMITES.DIRECCION} placeholder="Calle 16 # 9-20" />
      </Campo>
      <Campo id={campo("referencia")} etiqueta="Referencia (opcional)" error={error("referencia")}>
        <input {...propsCampo("referencia")} type="text" maxLength={LIMITES.REFERENCIA} placeholder="Apartamento, local, color del portón…" />
      </Campo>
      <div className="fila-campos">
        <Campo id={campo("contacto")} etiqueta={prefijo === "recogida" ? "¿Quién entrega?" : "¿Quién recibe?"} error={error("contacto")}>
          <div className="input-con-boton">
            <input {...propsCampo("contacto")} type="text" autoComplete="name" maxLength={LIMITES.CONTACTO} placeholder="Nombre" />
            {nombreUsuario && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onCambiar({ ...punto, contacto: nombreUsuario })}>
                Soy yo
              </button>
            )}
          </div>
        </Campo>
        <Campo id={campo("telefono")} etiqueta="Celular" error={error("telefono")}>
          <input {...propsCampo("telefono")} type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" />
        </Campo>
      </div>
    </fieldset>
  );
}

/**
 * @param {{usuario: {id: string, nombre: string}, parametro?: string|null, onCreado: (pedido: object) => void,
 *   onCancelar: () => void}} props `parametro`: id de un tipo de mandado, o «repetir-<id del pedido>».
 */
export default function NuevoPedido({ usuario, parametro, onCreado, onCancelar }) {
  const idTitulo = useId();
  const idRepetir = parametro?.startsWith("repetir-") ? parametro.slice("repetir-".length) : null;
  const tipoInicial = TIPOS_PEDIDO.some((tipo) => tipo.id === parametro) ? parametro : "paquete";
  const [borrador, setBorrador] = useState(() => borradorVacio(tipoInicial));
  const [paso, setPaso] = useState(0);
  const [errores, setErrores] = useState({});
  const [distancia, setDistancia] = useState(null);
  const { datos: catalogo, error: errorCatalogo } = useCatalogoBarrios();
  const { datos: anterior } = usePedido(idRepetir);
  const [repetidoDe, setRepetidoDe] = useState(null);
  const { ejecutar, enviando, error: errorEnvio } = useAccionPedido();

  // «Repetir pedido»: se copia el anterior una sola vez, cuando llega.
  if (anterior && repetidoDe !== anterior.id) {
    setRepetidoDe(anterior.id);
    setBorrador(borradorDesde(anterior));
  }

  // El primer teléfono guardado en Configuración se propone como celular de recogida.
  useEffect(() => {
    const controlador = new AbortController();
    fetch("/api/telefonos", { cache: "no-store", signal: controlador.signal })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((telefonos) => {
        const numero = Array.isArray(telefonos) ? telefonos[0]?.telefono : "";
        if (!numero) return;
        setBorrador((previo) =>
          previo.recogida.telefono ? previo : { ...previo, recogida: { ...previo.recogida, telefono: numero } },
        );
      })
      .catch(() => {});
    return () => controlador.abort();
  }, []);

  const barrios = useMemo(() => (catalogo ? Object.keys(catalogo).sort((a, b) => a.localeCompare(b, "es")) : []), [catalogo]);
  const barriosValidos = useMemo(() => (barrios.length ? new Set(barrios) : undefined), [barrios]);
  const pasoActual = PASOS[paso].id;
  const esCompra = borrador.tipo === "compra";

  // Distancia y tarifa en cuanto se conocen los dos barrios.
  const { recogida, entrega } = borrador;
  useEffect(() => {
    if (!recogida.barrio || !entrega.barrio) return undefined;
    let vigente = true;
    obtenerServicioPedidos()
      .estimarDistancia(recogida.barrio, entrega.barrio)
      .then((metros) => vigente && setDistancia({ metros, clave: `${recogida.barrio}|${entrega.barrio}` }));
    return () => {
      vigente = false;
    };
  }, [recogida.barrio, entrega.barrio]);
  const metros = distancia?.clave === `${recogida.barrio}|${entrega.barrio}` ? distancia.metros : null;
  const tarifa = metros !== null ? calcularTarifa({ distanciaMetros: metros, tamano: borrador.tamano, esCompra }) : null;

  function cambiar(cambios) {
    setBorrador((previo) => ({ ...previo, ...cambios }));
    setErrores((previos) => {
      const quedan = { ...previos };
      for (const clave of Object.keys(cambios)) {
        for (const error of Object.keys(quedan)) if (error === clave || error.startsWith(`${clave}.`)) delete quedan[error];
      }
      return quedan;
    });
  }

  function enfocarPrimerError(encontrados) {
    const primero = Object.keys(encontrados)[0];
    if (!primero) return;
    window.requestAnimationFrame(() => document.getElementById(primero.replace(".", "-"))?.focus());
  }

  function siguiente(evento) {
    evento.preventDefault();
    const encontrados = validarBorrador(borrador, { paso: pasoActual, barriosValidos });
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) {
      enfocarPrimerError(encontrados);
      return;
    }
    if (pasoActual !== "confirmar") {
      setPaso(paso + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    void ejecutar((servicio) => servicio.crear(borrador, usuario)).then((pedido) => pedido && onCreado(pedido));
  }

  function atras() {
    if (paso === 0) onCancelar();
    else setPaso(paso - 1);
  }

  return (
    <div className="vista nuevo-pedido">
      <header className="encabezado-vista">
        <h1 className="titulo-icono" id={idTitulo}>
          <i className="bi bi-send" aria-hidden="true" /> Nuevo domicilio
        </h1>
        <ol className="pasos-formulario" aria-label="Pasos">
          {PASOS.map((item, indice) => (
            <li key={item.id} className={indice < paso ? "hecho" : indice === paso ? "actual" : ""} aria-current={indice === paso ? "step" : undefined}>
              <span aria-hidden="true">{indice < paso ? <i className="bi bi-check-lg" /> : indice + 1}</span>
              {item.titulo}
            </li>
          ))}
        </ol>
      </header>

      {errorCatalogo && (
        <div className="alert alert-warning" role="alert">
          No se pudo cargar la lista de barrios. Revisa tu conexión y vuelve a intentarlo.
        </div>
      )}

      <form className="formulario-pedido" onSubmit={siguiente} noValidate aria-labelledby={idTitulo}>
        {pasoActual === "que" && (
          <section className="tarjeta-seccion" aria-labelledby="titulo-que">
            <h2 id="titulo-que">¿Qué vamos a llevar?</h2>
            <div className="selector-tipos" role="radiogroup" aria-label="Tipo de mandado">
              {TIPOS_PEDIDO.map((tipo) => (
                <button
                  key={tipo.id}
                  type="button"
                  role="radio"
                  aria-checked={borrador.tipo === tipo.id}
                  className={`opcion-tipo${borrador.tipo === tipo.id ? " elegida" : ""}`}
                  onClick={() => cambiar({ tipo: tipo.id })}
                >
                  <i className={`bi ${tipo.icono}`} aria-hidden="true" />
                  <strong>{tipo.etiqueta}</strong>
                  <span>{tipo.ayuda}</span>
                </button>
              ))}
            </div>

            <Campo id="descripcion" etiqueta={esCompra ? "¿Qué compramos y dónde?" : "Describe lo que enviamos"} error={errores.descripcion}>
              <textarea
                id="descripcion"
                className={`form-control${errores.descripcion ? " is-invalid" : ""}`}
                aria-invalid={Boolean(errores.descripcion)}
                aria-describedby={errores.descripcion ? "descripcion-error" : undefined}
                rows={2}
                maxLength={LIMITES.DESCRIPCION}
                placeholder={esCompra ? "Acetaminofén y suero en la droguería de la esquina" : "Caja con dos libros"}
                value={borrador.descripcion}
                onChange={(evento) => cambiar({ descripcion: evento.target.value })}
              />
            </Campo>

            {esCompra && (
              <Campo
                id="valorCompra"
                etiqueta="¿Cuánto cuesta, aproximadamente?"
                error={errores.valorCompra}
                ayuda="El domiciliario lo paga y tú se lo devuelves al recibir, junto con el domicilio."
              >
                <div className="input-group">
                  <span className="input-group-text">$</span>
                  <input
                    id="valorCompra"
                    type="number"
                    inputMode="numeric"
                    min={1000}
                    step={500}
                    className={`form-control${errores.valorCompra ? " is-invalid" : ""}`}
                    aria-invalid={Boolean(errores.valorCompra)}
                    aria-describedby={errores.valorCompra ? "valorCompra-error" : undefined}
                    placeholder="25000"
                    value={borrador.valorCompra}
                    onChange={(evento) => cambiar({ valorCompra: evento.target.value })}
                  />
                </div>
              </Campo>
            )}

            <fieldset className="campo">
              <legend className="form-label">Tamaño</legend>
              <div className="selector-tamanos">
                {Object.entries(TAMANOS).map(([id, tamano]) => (
                  <label key={id} className={`opcion-tamano${borrador.tamano === id ? " elegida" : ""}`}>
                    <input type="radio" name="tamano" value={id} checked={borrador.tamano === id} onChange={() => cambiar({ tamano: id })} />
                    <i className={`bi ${id === "pequeno" ? "bi-envelope" : id === "mediano" ? "bi-box" : "bi-box2"}`} aria-hidden="true" />
                    <strong>{tamano.etiqueta}</strong>
                    <span>{tamano.ayuda}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>
        )}

        {pasoActual === "donde" && (
          <section className="tarjeta-seccion" aria-label="Direcciones">
            <PuntoFormulario
              prefijo="recogida"
              titulo={esCompra ? "¿Dónde compramos?" : "¿Dónde recogemos?"}
              letra="A"
              punto={borrador.recogida}
              errores={errores}
              barrios={barrios}
              nombreUsuario={usuario.nombre}
              onCambiar={(punto) => cambiar({ recogida: punto })}
            />
            <PuntoFormulario
              prefijo="entrega"
              titulo="¿Dónde entregamos?"
              letra="B"
              punto={borrador.entrega}
              errores={errores}
              barrios={barrios}
              nombreUsuario={usuario.nombre}
              onCambiar={(punto) => cambiar({ entrega: punto })}
            />
          </section>
        )}

        {pasoActual === "confirmar" && (
          <section className="confirmar-pedido" aria-label="Resumen del pedido">
            <div className="tarjeta-seccion sin-relleno">
              <MapaPedidoDiferido recogida={borrador.recogida.barrio} entrega={borrador.entrega.barrio} alto={200} />
              <div className="resumen-ruta">
                <div>
                  <span className="ruta-letra" aria-hidden="true">A</span>
                  <div>
                    <strong>{nombreBarrio(borrador.recogida.barrio)}</strong>
                    <span>{borrador.recogida.direccion}</span>
                  </div>
                </div>
                <div>
                  <span className="ruta-letra entrega" aria-hidden="true">B</span>
                  <div>
                    <strong>{nombreBarrio(borrador.entrega.barrio)}</strong>
                    <span>{borrador.entrega.direccion}</span>
                  </div>
                </div>
                {metros !== null && (
                  <p className="resumen-distancia">
                    <i className="bi bi-signpost-2" aria-hidden="true" /> {formatearDistancia(metros)} · unos {minutosEstimados(metros)} min
                  </p>
                )}
              </div>
            </div>

            <fieldset className="tarjeta-seccion">
              <legend className="titulo-seccion">¿Cómo pagas?</legend>
              <div className="selector-pago">
                {METODOS_PAGO.map((metodo) => (
                  <label key={metodo.id} className={`opcion-pago${borrador.pago === metodo.id ? " elegida" : ""}`}>
                    <input type="radio" name="pago" value={metodo.id} checked={borrador.pago === metodo.id} onChange={() => cambiar({ pago: metodo.id })} />
                    <i className={`bi ${metodo.icono}`} aria-hidden="true" />
                    <span>
                      <strong>{metodo.etiqueta}</strong>
                      <small>{metodo.ayuda}</small>
                    </span>
                  </label>
                ))}
              </div>
              <Campo id="notas" etiqueta="Indicaciones para el domiciliario (opcional)" error={errores.notas}>
                <textarea
                  id="notas"
                  className={`form-control${errores.notas ? " is-invalid" : ""}`}
                  rows={2}
                  maxLength={LIMITES.NOTAS}
                  placeholder="Timbre dañado, llamar al llegar"
                  value={borrador.notas}
                  onChange={(evento) => cambiar({ notas: evento.target.value })}
                />
              </Campo>
            </fieldset>

            <div className="tarjeta-seccion desglose">
              <h2 className="titulo-seccion">Resumen</h2>
              {tarifa ? (
                <dl>
                  <div>
                    <dt>Domicilio ({TAMANOS[borrador.tamano].etiqueta.toLowerCase()})</dt>
                    <dd>{pesos(tarifa.envio)}</dd>
                  </div>
                  {esCompra && (
                    <>
                      <div>
                        <dt>Servicio de compra</dt>
                        <dd>{pesos(tarifa.recargoCompra)}</dd>
                      </div>
                      <div>
                        <dt>Compra (aprox.), se reembolsa al recibir</dt>
                        <dd>{pesos(Number(borrador.valorCompra))}</dd>
                      </div>
                    </>
                  )}
                  <div className="total">
                    <dt>Total a pagar</dt>
                    <dd>{pesos(tarifa.total + (esCompra ? Number(borrador.valorCompra) : 0))}</dd>
                  </div>
                </dl>
              ) : (
                <p role="status">Calculando tarifa…</p>
              )}
            </div>
            <AvisoDemostracion />
          </section>
        )}

        {errorEnvio && (
          <div className="alert alert-danger" role="alert">
            {errorEnvio}
          </div>
        )}

        <div className="acciones-formulario">
          <button type="button" className="btn btn-outline-secondary" onClick={atras} disabled={enviando}>
            {paso === 0 ? "Cancelar" : "Atrás"}
          </button>
          <button type="submit" className="btn btn-primary flex-grow-1" disabled={enviando || (pasoActual === "confirmar" && !tarifa)}>
            {pasoActual !== "confirmar" ? (
              <>
                Continuar <i className="bi bi-arrow-right" aria-hidden="true" />
              </>
            ) : enviando ? (
              "Pidiendo…"
            ) : (
              <>
                <i className="bi bi-scooter" aria-hidden="true" /> Pedir domiciliario
                {tarifa && <span className="precio-boton">{pesos(tarifa.total)}</span>}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
