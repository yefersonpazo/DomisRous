"use client";

// Registrar un pedido que llega por llamada, WhatsApp o la página web: datos del cliente, comercio,
// productos, direcciones, forma de pago y cupón, con verificación antes de confirmarlo.
import { useEffect, useMemo, useState } from "react";
import { LIMITES, TIPOS_PEDIDO, borradorVacio, validarBorrador } from "../../pedidos/dominio/pedido";
import { TAMANOS, calcularTarifa, formatearDistancia, pesos } from "../../pedidos/dominio/tarifa";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import SelectorBarrio from "../../pedidos/components/SelectorBarrio";
import { celularInternacional, correoValido } from "../dominio/contacto";
import { CANALES, METODOS_PAGO, aplicarCupon, normalizarCodigo } from "../dominio/operacion";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, Encabezado } from "./Comunes";

const clienteVacio = { id: "", nombre: "", telefono: "", correo: "" };
// El dominio del pedido conoce efectivo y transferencia (cobro al entregar); la central guarda el método exacto.
const PAGO_DOMINIO = { efectivo: "efectivo", tarjeta: "efectivo", transferencia: "transferencia", digital: "transferencia" };

function CamposPunto({ prefijo, titulo, punto, barrios, errores, onCambiar }) {
  const id = (campo) => `nuevo-${prefijo}-${campo}`;
  const error = (campo) => errores[`${prefijo}.${campo}`];
  const campo = (nombre, etiqueta, props = {}) => (
    <div className="col-sm-6">
      <label className="form-label small" htmlFor={id(nombre)}>{etiqueta}</label>
      <input
        id={id(nombre)}
        className={`form-control form-control-sm ${error(nombre) ? "is-invalid" : ""}`}
        value={punto[nombre]}
        onChange={(e) => onCambiar({ ...punto, [nombre]: e.target.value })}
        {...props}
      />
      {error(nombre) && <div className="invalid-feedback">{error(nombre)}</div>}
    </div>
  );
  return (
    <fieldset className="central-bloque">
      <legend className="h6">{titulo}</legend>
      <div className="row g-2">
        <div className="col-sm-6">
          <SelectorBarrio id={id("barrio")} etiqueta="Barrio" valor={punto.barrio} barrios={barrios} error={error("barrio")} onCambiar={(barrio) => onCambiar({ ...punto, barrio })} />
        </div>
        {campo("direccion", "Dirección", { maxLength: LIMITES.DIRECCION, placeholder: "Calle 16 # 12-40" })}
        {campo("referencia", "Referencia (opcional)", { maxLength: LIMITES.REFERENCIA })}
        {campo("contacto", "Quién entrega / recibe", { maxLength: LIMITES.CONTACTO })}
        {campo("telefono", "Celular de contacto", { inputMode: "tel", maxLength: 20 })}
      </div>
    </fieldset>
  );
}

export default function NuevoPedidoCentral({ ctx }) {
  const { central, catalogo } = ctx;
  const barrios = useMemo(() => Object.keys(catalogo ?? {}).sort(), [catalogo]);
  const [canal, setCanal] = useState("telefono");
  const [cliente, setCliente] = useState(clienteVacio);
  const [guardarCliente, setGuardarCliente] = useState(true);
  const [comercioId, setComercioId] = useState("");
  const [borrador, setBorrador] = useState(() => borradorVacio("paquete"));
  const [productos, setProductos] = useState("");
  const [metodo, setMetodo] = useState("efectivo");
  const [codigoCupon, setCodigoCupon] = useState("");
  const [verificado, setVerificado] = useState({ productos: false, direccion: false, pago: false });
  const [errores, setErrores] = useState({});
  const [distancia, setDistancia] = useState(null);
  const accion = useAccionCentral();

  const { recogida, entrega } = borrador;
  useEffect(() => {
    if (!recogida.barrio || !entrega.barrio) return undefined;
    let vigente = true;
    void obtenerServicioPedidos()
      .estimarDistancia(recogida.barrio, entrega.barrio)
      .then((m) => vigente && setDistancia(m));
    return () => {
      vigente = false;
    };
  }, [recogida.barrio, entrega.barrio]);

  const tarifa = distancia !== null && recogida.barrio && entrega.barrio
    ? calcularTarifa({ distanciaMetros: distancia, tamano: borrador.tamano, esCompra: borrador.tipo === "compra" })
    : null;
  const cupon = codigoCupon ? central.cupones.find((c) => c.codigo === normalizarCodigo(codigoCupon)) : null;
  const resultadoCupon = codigoCupon && tarifa ? aplicarCupon(cupon, { envio: tarifa.total, ahora: ctx.ahora }) : null;
  const descuento = resultadoCupon?.valido ? resultadoCupon.descuento : 0;

  const cambiar = (campo, valor) => setBorrador((b) => ({ ...b, [campo]: valor }));

  function elegirCliente(id) {
    const registrado = central.clientes.find((c) => c.id === id);
    if (!registrado) {
      setCliente(clienteVacio);
      return;
    }
    setCliente({ id: registrado.id, nombre: registrado.nombre, telefono: registrado.telefono, correo: registrado.correo });
    setGuardarCliente(false);
    setBorrador((b) => ({
      ...b,
      entrega: {
        ...b.entrega,
        barrio: registrado.barrio || b.entrega.barrio,
        direccion: registrado.direccion || b.entrega.direccion,
        contacto: registrado.nombre,
        telefono: registrado.telefono,
      },
    }));
  }

  function elegirComercio(id) {
    setComercioId(id);
    const comercio = central.comercios.find((c) => c.id === id);
    if (!comercio) return;
    setBorrador((b) => ({
      ...b,
      tipo: comercio.categoria === "Restaurante" ? "comida" : b.tipo,
      recogida: {
        ...b.recogida,
        barrio: comercio.barrio || b.recogida.barrio,
        direccion: comercio.direccion || b.recogida.direccion,
        contacto: comercio.contacto ? `${comercio.nombre} (${comercio.contacto})` : comercio.nombre,
        telefono: celularInternacional(comercio.telefono) ? comercio.telefono : b.recogida.telefono,
      },
    }));
  }

  async function registrar(evento) {
    evento.preventDefault();
    const propios = {};
    if (cliente.nombre.trim().length < 2) propios["cliente.nombre"] = "Escribe el nombre del cliente.";
    if (!celularInternacional(cliente.telefono)) propios["cliente.telefono"] = "Celular de 10 dígitos que empiece por 3.";
    if (cliente.correo.trim() && !correoValido(cliente.correo)) propios["cliente.correo"] = "Correo no válido.";
    if (codigoCupon && !resultadoCupon?.valido) propios.cupon = resultadoCupon?.error ?? "Cupón no válido.";
    const completo = { ...borrador, pago: PAGO_DOMINIO[metodo] };
    const todos = { ...propios, ...validarBorrador(completo, { barriosValidos: barrios.length ? new Set(barrios) : undefined }) };
    setErrores(todos);
    if (Object.keys(todos).length) {
      accion.limpiar();
      return;
    }

    const creado = await accion.ejecutar(async () => {
      const servicioCentral = obtenerServicioCentral();
      let idCliente = cliente.id;
      if (!idCliente && guardarCliente) {
        const nuevo = await servicioCentral.guardarCliente({
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          correo: cliente.correo,
          barrio: entrega.barrio,
          direccion: entrega.direccion,
        });
        idCliente = nuevo.id;
      }
      const pedido = await obtenerServicioPedidos().crearComoCentral(
        completo,
        { id: idCliente || `tel-${celularInternacional(cliente.telefono)}`, nombre: cliente.nombre.trim() },
        { canal },
      );
      const todoVerificado = verificado.productos && verificado.direccion && verificado.pago;
      await servicioCentral.actualizarOperacion(
        pedido.id,
        {
          canal,
          cliente: { nombre: cliente.nombre.trim(), telefono: celularInternacional(cliente.telefono).slice(2), correo: cliente.correo.trim() },
          comercioId: comercioId || null,
          productos: productos.trim().slice(0, 1000),
          preparacion: comercioId ? "por_confirmar" : null,
          verificado,
          confirmadoEn: todoVerificado ? Date.now() : null,
          metodoPago: metodo,
          estadoPago: "pendiente",
          cupon: resultadoCupon?.valido ? cupon.codigo : null,
          descuento,
        },
        `Pedido ${pedido.codigo} registrado (${CANALES.find((c) => c.id === canal)?.etiqueta})`,
      );
      return pedido;
    }, "Pedido registrado.");

    if (creado?.id) {
      setBorrador(borradorVacio("paquete"));
      setCliente(clienteVacio);
      setComercioId("");
      setProductos("");
      setCodigoCupon("");
      setVerificado({ productos: false, direccion: false, pago: false });
      setDistancia(null);
      ctx.abrirPedido(creado.id);
    }
  }

  const err = (campo) => errores[campo];

  return (
    <section>
      <Encabezado icono="bi-telephone-plus" titulo="Registrar pedido" descripcion="Para pedidos que llegan por llamada, WhatsApp o la página web. Luego asignas el repartidor en el detalle." />
      <Avisos error={accion.error || (Object.keys(errores).length ? "Revisa los campos marcados." : "")} aviso={accion.aviso} />

      <form onSubmit={registrar} noValidate className="row g-3">
        <div className="col-xl-7">
          <fieldset className="central-bloque">
            <legend className="h6">Canal y cliente</legend>
            <div className="d-flex flex-wrap gap-2 mb-3" role="radiogroup" aria-label="Canal por el que llegó">
              {CANALES.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={canal === c.id} className={`btn btn-sm ${canal === c.id ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setCanal(c.id)}>
                  <i className={`bi ${c.icono} me-1`} aria-hidden="true" /> {c.etiqueta}
                </button>
              ))}
            </div>
            <div className="row g-2">
              <div className="col-12">
                <label className="form-label small" htmlFor="nuevo-cliente-registrado">Cliente registrado (opcional)</label>
                <select id="nuevo-cliente-registrado" className="form-select form-select-sm" value={cliente.id} onChange={(e) => elegirCliente(e.target.value)}>
                  <option value="">Cliente nuevo</option>
                  {central.clientes.filter((c) => !c.bloqueado).map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre} · {c.telefono}</option>
                  ))}
                </select>
              </div>
              <div className="col-sm-4">
                <label className="form-label small" htmlFor="nuevo-cliente-nombre">Nombre</label>
                <input id="nuevo-cliente-nombre" className={`form-control form-control-sm ${err("cliente.nombre") ? "is-invalid" : ""}`} maxLength={80} value={cliente.nombre} onChange={(e) => setCliente((c) => ({ ...c, nombre: e.target.value }))} />
                {err("cliente.nombre") && <div className="invalid-feedback">{err("cliente.nombre")}</div>}
              </div>
              <div className="col-sm-4">
                <label className="form-label small" htmlFor="nuevo-cliente-telefono">Celular</label>
                <input id="nuevo-cliente-telefono" inputMode="tel" className={`form-control form-control-sm ${err("cliente.telefono") ? "is-invalid" : ""}`} maxLength={20} value={cliente.telefono} onChange={(e) => setCliente((c) => ({ ...c, telefono: e.target.value }))} />
                {err("cliente.telefono") && <div className="invalid-feedback">{err("cliente.telefono")}</div>}
              </div>
              <div className="col-sm-4">
                <label className="form-label small" htmlFor="nuevo-cliente-correo">Correo (opcional)</label>
                <input id="nuevo-cliente-correo" type="email" className={`form-control form-control-sm ${err("cliente.correo") ? "is-invalid" : ""}`} maxLength={120} value={cliente.correo} onChange={(e) => setCliente((c) => ({ ...c, correo: e.target.value }))} />
                {err("cliente.correo") && <div className="invalid-feedback">{err("cliente.correo")}</div>}
              </div>
              {!cliente.id && (
                <div className="col-12 form-check ms-1">
                  <input className="form-check-input" type="checkbox" id="nuevo-guardar-cliente" checked={guardarCliente} onChange={(e) => setGuardarCliente(e.target.checked)} />
                  <label className="form-check-label small" htmlFor="nuevo-guardar-cliente">Guardar en «Clientes» para la próxima vez</label>
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="central-bloque">
            <legend className="h6">Qué se lleva</legend>
            <div className="row g-2">
              <div className="col-sm-6">
                <label className="form-label small" htmlFor="nuevo-comercio">Comercio (opcional)</label>
                <select id="nuevo-comercio" className="form-select form-select-sm" value={comercioId} onChange={(e) => elegirComercio(e.target.value)}>
                  <option value="">Ninguno: mandado punto a punto</option>
                  {central.comercios.filter((c) => c.activo).map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="col-sm-6">
                <label className="form-label small" htmlFor="nuevo-tipo">Tipo</label>
                <select id="nuevo-tipo" className="form-select form-select-sm" value={borrador.tipo} onChange={(e) => cambiar("tipo", e.target.value)}>
                  {TIPOS_PEDIDO.map((t) => (
                    <option key={t.id} value={t.id}>{t.etiqueta}</option>
                  ))}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small" htmlFor="nuevo-descripcion">Descripción corta</label>
                <input id="nuevo-descripcion" className={`form-control form-control-sm ${err("descripcion") ? "is-invalid" : ""}`} maxLength={LIMITES.DESCRIPCION} value={borrador.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} />
                {err("descripcion") && <div className="invalid-feedback">{err("descripcion")}</div>}
              </div>
              <div className="col-12">
                <label className="form-label small" htmlFor="nuevo-productos">Productos y cantidades (opcional)</label>
                <textarea id="nuevo-productos" className="form-control form-control-sm" rows={2} maxLength={1000} value={productos} onChange={(e) => setProductos(e.target.value)} placeholder={"2 arepas de huevo\n1 jugo de mango"} />
              </div>
              <div className="col-sm-6">
                <label className="form-label small" htmlFor="nuevo-tamano">Tamaño</label>
                <select id="nuevo-tamano" className="form-select form-select-sm" value={borrador.tamano} onChange={(e) => cambiar("tamano", e.target.value)}>
                  {Object.entries(TAMANOS).map(([id, t]) => (
                    <option key={id} value={id}>{t.etiqueta} · {t.ayuda}</option>
                  ))}
                </select>
              </div>
              {borrador.tipo === "compra" && (
                <div className="col-sm-6">
                  <label className="form-label small" htmlFor="nuevo-valor-compra">Valor aproximado de la compra</label>
                  <input id="nuevo-valor-compra" inputMode="numeric" className={`form-control form-control-sm ${err("valorCompra") ? "is-invalid" : ""}`} value={borrador.valorCompra} onChange={(e) => cambiar("valorCompra", e.target.value.replace(/\D/g, ""))} />
                  {err("valorCompra") && <div className="invalid-feedback">{err("valorCompra")}</div>}
                </div>
              )}
            </div>
          </fieldset>

          <CamposPunto prefijo="recogida" titulo="A · Recogida" punto={recogida} barrios={barrios} errores={errores} onCambiar={(p) => cambiar("recogida", p)} />
          <CamposPunto prefijo="entrega" titulo="B · Entrega" punto={entrega} barrios={barrios} errores={errores} onCambiar={(p) => cambiar("entrega", p)} />
        </div>

        <div className="col-xl-5">
          <div className="central-pegajoso">
            <fieldset className="central-bloque">
              <legend className="h6">Pago y promoción</legend>
              <div className="d-flex flex-wrap gap-2 mb-3" role="radiogroup" aria-label="Forma de pago">
                {METODOS_PAGO.map((m) => (
                  <button key={m.id} type="button" role="radio" aria-checked={metodo === m.id} className={`btn btn-sm ${metodo === m.id ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setMetodo(m.id)}>
                    <i className={`bi ${m.icono} me-1`} aria-hidden="true" /> {m.etiqueta}
                  </button>
                ))}
              </div>
              <label className="form-label small" htmlFor="nuevo-cupon">Cupón (opcional)</label>
              <input id="nuevo-cupon" className={`form-control form-control-sm text-uppercase ${err("cupon") || (resultadoCupon && !resultadoCupon.valido) ? "is-invalid" : resultadoCupon?.valido ? "is-valid" : ""}`} maxLength={20} value={codigoCupon} onChange={(e) => setCodigoCupon(normalizarCodigo(e.target.value))} />
              {resultadoCupon && !resultadoCupon.valido && <div className="invalid-feedback">{resultadoCupon.error}</div>}
              {resultadoCupon?.valido && <div className="valid-feedback">Descuento de {pesos(descuento)}.</div>}
              <label className="form-label small mt-2" htmlFor="nuevo-notas">Notas para el repartidor</label>
              <textarea id="nuevo-notas" className="form-control form-control-sm" rows={2} maxLength={LIMITES.NOTAS} value={borrador.notas} onChange={(e) => cambiar("notas", e.target.value)} />
            </fieldset>

            <section className="central-bloque">
              <h3>Resumen</h3>
              {tarifa ? (
                <dl className="row small mb-0">
                  <dt className="col-7">Distancia estimada</dt>
                  <dd className="col-5 text-end">{formatearDistancia(distancia)}</dd>
                  <dt className="col-7">Servicio</dt>
                  <dd className="col-5 text-end">{pesos(tarifa.total)}</dd>
                  {borrador.tipo === "compra" && Number(borrador.valorCompra) > 0 && (
                    <>
                      <dt className="col-7">Compra</dt>
                      <dd className="col-5 text-end">{pesos(Number(borrador.valorCompra))}</dd>
                    </>
                  )}
                  {descuento > 0 && (
                    <>
                      <dt className="col-7">Cupón</dt>
                      <dd className="col-5 text-end text-success">− {pesos(descuento)}</dd>
                    </>
                  )}
                  <dt className="col-7">Total a cobrar</dt>
                  <dd className="col-5 text-end fw-bold">
                    {pesos(tarifa.total + (borrador.tipo === "compra" ? Number(borrador.valorCompra) || 0 : 0) - descuento)}
                  </dd>
                </dl>
              ) : (
                <p className="small texto-secundario mb-0">Elige los barrios de recogida y entrega para calcular la tarifa.</p>
              )}
            </section>

            <fieldset className="central-bloque">
              <legend className="h6">Verificación con el cliente</legend>
              {[
                ["productos", "Leí los productos y el valor al cliente"],
                ["direccion", "Confirmé las direcciones y referencias"],
                ["pago", "Confirmé la forma de pago y el total"],
              ].map(([clave, texto]) => (
                <div className="form-check" key={clave}>
                  <input className="form-check-input" type="checkbox" id={`nuevo-verificar-${clave}`} checked={verificado[clave]} onChange={(e) => setVerificado((v) => ({ ...v, [clave]: e.target.checked }))} />
                  <label className="form-check-label small" htmlFor={`nuevo-verificar-${clave}`}>{texto}</label>
                </div>
              ))}
              <small className="d-block texto-secundario mt-1">Si falta algo, el pedido queda «sin confirmar» y aparece en el tablero.</small>
            </fieldset>

            <button type="submit" className="btn btn-primary w-100 fw-bold" disabled={accion.enviando} aria-busy={accion.enviando}>
              {accion.enviando ? "Registrando…" : "Registrar pedido"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
