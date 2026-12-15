"use client";

// Alta o edición manual de un repartidor desde la central. Tiene los mismos datos que el registro
// de la app (persona, vehículo y documentos), pero aquí todos son opcionales. Los documentos se
// guardan en el bucket privado y se ven con enlaces temporales.
import { useEffect, useMemo, useState } from "react";
import SelectorBarrio from "../../pedidos/components/SelectorBarrio";
import { DISPONIBILIDAD } from "../dominio/operacion";
import { DOCUMENTOS_REPARTIDOR, TIPOS_FOTO, errorDocumento, validarRepartidor } from "../servicios/servicioCentral";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, Modal } from "./Comunes";

/** Copia de `objeto` sin la clave `campo`. */
function sinCampo(objeto, campo) {
  const copia = { ...objeto };
  delete copia[campo];
  return copia;
}

const aceptaDe = (campo) => (campo.startsWith("doc_") ? "application/pdf" : TIPOS_FOTO.join(","));

export function repartidorVacio() {
  return {
    primerNombre: "",
    segundoNombre: "",
    primerApellido: "",
    segundoApellido: "",
    cedula: "",
    edad: "",
    ocupacion: "",
    telefono: "",
    correo: "",
    vehiculo: { tipo: "", marca: "", modelo: "", placa: "", capacidad: 1, numeroPuertas: "", modalidad: "", numeroSerie: "" },
    documentos: {},
    zona: "",
    estado: "disponible",
    activo: true,
    verificado: false,
    notas: "",
  };
}

/**
 * @param {{inicial?: object, barrios: string[], onCerrar: () => void}} props `inicial` con id = edición.
 */
export default function FormularioRepartidor({ inicial, barrios, onCerrar }) {
  const [datos, setDatos] = useState(() => {
    const base = repartidorVacio();
    return inicial ? { ...base, ...inicial, vehiculo: { ...base.vehiculo, ...(inicial.vehiculo ?? {}) } } : base;
  });
  const [errores, setErrores] = useState({});
  /** Archivos elegidos y aún no subidos: { campo: File }. */
  const [archivos, setArchivos] = useState({});
  /** Documentos ya guardados, con enlace temporal: { campo: {nombre, url} }. */
  const [cargados, setCargados] = useState({});
  const accion = useAccionCentral();
  const editando = Boolean(inicial?.id);
  const idGuardado = datos.id;

  useEffect(() => {
    if (!idGuardado) return undefined;
    let vigente = true;
    obtenerServicioCentral()
      .documentos(idGuardado)
      .then(
        (lista) => vigente && setCargados(Object.fromEntries((lista ?? []).map((d) => [d.campo, { nombre: d.nombre, url: d.url }]))),
        () => {},
      );
    return () => {
      vigente = false;
    };
  }, [idGuardado]);

  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const cambiarVehiculo = (campo, valor) => setDatos((d) => ({ ...d, vehiculo: { ...d.vehiculo, [campo]: valor } }));
  const tipo = datos.vehiculo.tipo;
  const documentos = useMemo(() => DOCUMENTOS_REPARTIDOR.filter((d) => !d.tipos || !tipo || d.tipos.includes(tipo)), [tipo]);

  function elegirArchivo(campo, archivo) {
    const error = archivo ? errorDocumento(campo, archivo) : "";
    setErrores((e) => ({ ...e, [`doc.${campo}`]: error || undefined }));
    setArchivos((a) => (archivo && !error ? { ...a, [campo]: archivo } : sinCampo(a, campo)));
  }

  async function quitarDocumento(campo) {
    if (!window.confirm("¿Quitar este documento? El archivo se borra del almacenamiento.")) return;
    const ok = await accion.ejecutar(() => obtenerServicioCentral().eliminarDocumento(idGuardado, campo), "Documento quitado.");
    if (ok) setCargados((c) => sinCampo(c, campo));
  }

  async function guardar(evento) {
    evento.preventDefault();
    const encontrados = Object.fromEntries(Object.entries({ ...errores, ...validarRepartidor(datos) }).filter(([, v]) => v));
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;
    const ok = await accion.ejecutar(async () => {
      const servicio = obtenerServicioCentral();
      const guardado = await servicio.guardarRepartidor(datos);
      // Si una subida falla, el siguiente intento edita este repartidor en vez de crear otro.
      setDatos((d) => ({ ...d, id: guardado.id }));
      for (const [campo, archivo] of Object.entries(archivos)) {
        await servicio.subirDocumento(guardado.id, campo, archivo);
        setArchivos((a) => sinCampo(a, campo));
      }
      return guardado;
    }, editando ? "Cambios guardados." : "Repartidor agregado.");
    if (ok) onCerrar();
  }

  const campo = (nombre, etiqueta, props = {}) => (
    <div className="col-sm-6 col-lg-4">
      <label className="form-label small" htmlFor={`rep-${nombre}`}>{etiqueta}</label>
      <input
        id={`rep-${nombre}`}
        className={`form-control form-control-sm ${errores[nombre] ? "is-invalid" : ""}`}
        value={datos[nombre]}
        onChange={(e) => cambiar(nombre, e.target.value)}
        {...props}
      />
      {errores[nombre] && <div className="invalid-feedback">{errores[nombre]}</div>}
    </div>
  );
  const campoVehiculo = (nombre, etiqueta, props = {}) => (
    <div className="col-sm-6 col-lg-4">
      <label className="form-label small" htmlFor={`rep-v-${nombre}`}>{etiqueta}</label>
      <input
        id={`rep-v-${nombre}`}
        className={`form-control form-control-sm ${errores[`vehiculo.${nombre}`] ? "is-invalid" : ""}`}
        value={datos.vehiculo[nombre] ?? ""}
        onChange={(e) => cambiarVehiculo(nombre, e.target.value)}
        {...props}
      />
      {errores[`vehiculo.${nombre}`] && <div className="invalid-feedback">{errores[`vehiculo.${nombre}`]}</div>}
    </div>
  );

  return (
    <Modal
      titulo={editando ? "Editar repartidor" : "Agregar repartidor"}
      onCerrar={onCerrar}
      tamano="xl"
      pie={
        <>
          <button type="button" className="btn btn-link" onClick={onCerrar}>Cancelar</button>
          <button type="submit" form="formulario-repartidor" className="btn btn-primary" disabled={accion.enviando}>
            {accion.enviando ? "Guardando…" : editando ? "Guardar cambios" : "Agregar repartidor"}
          </button>
        </>
      }
    >
      <form id="formulario-repartidor" onSubmit={guardar} noValidate>
        <div className="alert alert-light border small">
          <i className="bi bi-info-circle me-1" aria-hidden="true" />
          Todos los campos son opcionales para la central. Sin celular no podrás escribirle por WhatsApp, llamarle ni enviarle SMS.
        </div>
        <Avisos error={accion.error || (Object.keys(errores).length ? "Revisa los campos marcados." : "")} aviso={accion.aviso} />

        <fieldset className="central-bloque">
          <legend className="h6">Datos personales</legend>
          <div className="row g-2">
            {campo("primerNombre", "Primer nombre", { maxLength: 50, autoComplete: "off" })}
            {campo("segundoNombre", "Segundo nombre", { maxLength: 50, autoComplete: "off" })}
            {campo("primerApellido", "Primer apellido", { maxLength: 50, autoComplete: "off" })}
            {campo("segundoApellido", "Segundo apellido", { maxLength: 50, autoComplete: "off" })}
            {campo("cedula", "Cédula", { inputMode: "numeric", maxLength: 10 })}
            {campo("edad", "Edad", { inputMode: "numeric", maxLength: 2 })}
            {campo("ocupacion", "Ocupación", { maxLength: 50 })}
            {campo("telefono", "Celular (WhatsApp)", { inputMode: "tel", maxLength: 20, placeholder: "300 123 4567" })}
            {campo("correo", "Correo", { type: "email", maxLength: 120 })}
          </div>
        </fieldset>

        <fieldset className="central-bloque">
          <legend className="h6">Vehículo</legend>
          <div className="row g-2">
            <div className="col-sm-6 col-lg-4">
              <label className="form-label small" htmlFor="rep-v-tipo">Tipo de vehículo</label>
              <select id="rep-v-tipo" className="form-select form-select-sm" value={tipo} onChange={(e) => cambiarVehiculo("tipo", e.target.value)}>
                <option value="">Sin especificar</option>
                <option value="Moto">Moto</option>
                <option value="Automovil">Automóvil</option>
                <option value="Bicicleta electrica">Bicicleta eléctrica</option>
              </select>
            </div>
            {campoVehiculo("marca", "Marca", { maxLength: 50 })}
            {campoVehiculo("modelo", "Modelo", { maxLength: 50 })}
            {campoVehiculo("capacidad", "Pedidos a la vez (1 a 5)", { inputMode: "numeric", maxLength: 1 })}
            {(tipo === "Moto" || tipo === "Automovil") && campoVehiculo("placa", "Placa", { maxLength: 7, style: { textTransform: "uppercase" } })}
            {tipo === "Automovil" && campoVehiculo("numeroPuertas", "Número de puertas", { inputMode: "numeric", maxLength: 1 })}
            {tipo === "Moto" && campoVehiculo("modalidad", "Modalidad (cilindraje, tipo)", { maxLength: 40 })}
            {tipo === "Bicicleta electrica" && campoVehiculo("numeroSerie", "Número de serie", { maxLength: 60 })}
          </div>
        </fieldset>

        <fieldset className="central-bloque">
          <legend className="h6">Fotos y documentos</legend>
          <div className="row g-2">
            {documentos.map((d) => (
              <div className="col-sm-6 col-lg-4" key={d.campo}>
                <label className="form-label small" htmlFor={`rep-doc-${d.campo}`}>{d.etiqueta}</label>
                <input
                  id={`rep-doc-${d.campo}`}
                  type="file"
                  accept={aceptaDe(d.campo)}
                  className={`form-control form-control-sm ${errores[`doc.${d.campo}`] ? "is-invalid" : ""}`}
                  onChange={(e) => elegirArchivo(d.campo, e.target.files?.[0] ?? null)}
                />
                {errores[`doc.${d.campo}`] && <div className="invalid-feedback">{errores[`doc.${d.campo}`]}</div>}
                {cargados[d.campo] && !archivos[d.campo] && (
                  <small className="d-flex flex-wrap align-items-center gap-2 mt-1">
                    <span className="text-success text-truncate">
                      <i className="bi bi-paperclip" aria-hidden="true" /> {cargados[d.campo].nombre}
                    </span>
                    {cargados[d.campo].url && (
                      <a href={cargados[d.campo].url} target="_blank" rel="noopener noreferrer">Ver</a>
                    )}
                    <button type="button" className="btn btn-link btn-sm p-0 text-danger" disabled={accion.enviando} onClick={() => void quitarDocumento(d.campo)}>
                      Quitar
                    </button>
                  </small>
                )}
                {archivos[d.campo] && <small className="d-block texto-secundario mt-1">Se subirá al guardar.</small>}
              </div>
            ))}
          </div>
          <small className="d-block texto-secundario mt-2">
            Fotos en JPG, PNG o WEBP y documentos en PDF, de hasta 4 MB. Se guardan en un almacenamiento privado; los enlaces para verlos duran una hora.
          </small>
        </fieldset>

        <fieldset className="central-bloque">
          <legend className="h6">Operación</legend>
          <div className="row g-2">
            <div className="col-sm-6 col-lg-4">
              <SelectorBarrio id="rep-zona" etiqueta="Zona habitual" valor={datos.zona} barrios={barrios} onCambiar={(zona) => cambiar("zona", zona)} />
            </div>
            <div className="col-sm-6 col-lg-4">
              <label className="form-label small" htmlFor="rep-estado">Disponibilidad</label>
              <select id="rep-estado" className="form-select form-select-sm" value={datos.estado} onChange={(e) => cambiar("estado", e.target.value)}>
                {DISPONIBILIDAD.map((d) => (
                  <option key={d.id} value={d.id}>{d.etiqueta}</option>
                ))}
              </select>
            </div>
            <div className="col-sm-12 col-lg-4 d-flex flex-column justify-content-end gap-1">
              <div className="form-check">
                <input className="form-check-input" type="checkbox" id="rep-verificado" checked={datos.verificado} onChange={(e) => cambiar("verificado", e.target.checked)} />
                <label className="form-check-label small" htmlFor="rep-verificado">Documentos revisados por la central</label>
              </div>
              <div className="form-check">
                <input className="form-check-input" type="checkbox" id="rep-activo" checked={datos.activo} onChange={(e) => cambiar("activo", e.target.checked)} />
                <label className="form-check-label small" htmlFor="rep-activo">Activo (recibe pedidos)</label>
              </div>
            </div>
            <div className="col-12">
              <label className="form-label small" htmlFor="rep-notas">Notas internas</label>
              <textarea id="rep-notas" className="form-control form-control-sm" rows={2} maxLength={500} value={datos.notas} onChange={(e) => cambiar("notas", e.target.value)} />
            </div>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
