"use client";

// Alta o edición manual de un repartidor desde la central. Tiene los mismos datos que el registro
// de la app (persona, vehículo y documentos), pero aquí todos son opcionales.
import { useMemo, useState } from "react";
import SelectorBarrio from "../../pedidos/components/SelectorBarrio";
import { DISPONIBILIDAD } from "../dominio/operacion";
import { validarRepartidor } from "../servicios/servicioCentral";
import { obtenerServicioCentral } from "../servicios";
import { useAccionCentral } from "../hooks/useDatosCentral";
import { Avisos, Modal } from "./Comunes";

const DOCUMENTOS = [
  { campo: "foto_perfil", etiqueta: "Foto de perfil", accept: "image/*", tipos: null },
  { campo: "foto_frontal", etiqueta: "Foto frontal del vehículo", accept: "image/*", tipos: null },
  { campo: "foto_lateral", etiqueta: "Foto lateral del vehículo", accept: "image/*", tipos: null },
  { campo: "foto_placa", etiqueta: "Foto de la placa", accept: "image/*", tipos: ["Automovil", "Moto"] },
  { campo: "foto_licencia", etiqueta: "Licencia de conducción", accept: "image/*", tipos: ["Automovil", "Moto"] },
  { campo: "doc_soat", etiqueta: "SOAT (PDF)", accept: "application/pdf", tipos: ["Automovil", "Moto"] },
  { campo: "doc_tecnomecanica", etiqueta: "Revisión técnico-mecánica (PDF)", accept: "application/pdf", tipos: ["Automovil", "Moto"] },
];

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
  const accion = useAccionCentral();
  const editando = Boolean(inicial?.id);

  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const cambiarVehiculo = (campo, valor) => setDatos((d) => ({ ...d, vehiculo: { ...d.vehiculo, [campo]: valor } }));
  const tipo = datos.vehiculo.tipo;
  const documentos = useMemo(() => DOCUMENTOS.filter((d) => !d.tipos || !tipo || d.tipos.includes(tipo)), [tipo]);

  async function guardar(evento) {
    evento.preventDefault();
    const encontrados = validarRepartidor(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;
    const ok = await accion.ejecutar(() => obtenerServicioCentral().guardarRepartidor(datos), editando ? "Cambios guardados." : "Repartidor agregado.");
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
                  accept={d.accept}
                  className="form-control form-control-sm"
                  onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    setDatos((x) => ({ ...x, documentos: { ...x.documentos, [d.campo]: archivo ? archivo.name.slice(0, 120) : "" } }));
                  }}
                />
                {datos.documentos?.[d.campo] && (
                  <small className="d-block text-success">
                    <i className="bi bi-paperclip" aria-hidden="true" /> {datos.documentos[d.campo]}
                  </small>
                )}
              </div>
            ))}
          </div>
          <small className="d-block texto-secundario mt-2">
            Por ahora la central anota qué documentos recibió; la carga de los archivos llega con la API de la central (fase 2).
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
