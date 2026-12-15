// Formulario para hacerse domiciliario: datos del vehículo, documentos y foto de perfil.
"use client";

import { useState } from "react";
import "../styles/RegistroVehiculo.css";
import CampoArchivo from "./CampoArchivo";
import CamposBicicleta from "./CamposBicicleta";
import CamposMotoAutomovil from "./CamposMotoAutomovil";
import AceptarTerminos from "../../legal/components/AceptarTerminos";
import { urlImagenSegura } from "../../perfil-publico/utils/perfil";

/**
 * Renderiza los datos requeridos para guardar el vehículo.
 * @param {object} props Estado del vehículo, foto de perfil del usuario (y si hay que
 *   pedirla), errores y acciones del formulario.
 * @returns Formulario de registro de vehículo.
 */
export default function RegistroVehiculo({
  vehiculo,
  fotoPerfilUsuario = null,
  pedirFotoPerfil = false,
  pedirTelefono = false,
  error,
  guardando,
  onFieldChange,
  onSubmit,
  motivoRechazo = null,
  rechazado = false,
}) {
  const [mostrarErroresRequeridos, setMostrarErroresRequeridos] = useState(false);
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const fotoGuardada = urlImagenSegura(fotoPerfilUsuario);

  return (
    <div className="vista d-flex justify-content-center py-4">
      <form
        className="registro-vehiculo__card w-100 p-4 p-md-5 border rounded-4 shadow"
        onSubmit={onSubmit}
        onInvalidCapture={() => setMostrarErroresRequeridos(true)}
      >
        <div className="d-flex align-items-center gap-3 mb-4">
          <span className="registro-vehiculo__icon d-flex align-items-center justify-content-center flex-shrink-0 rounded-4" aria-hidden="true"><i className="bi bi-scooter" /></span>
          <div>
            <h3 className="h4 fw-bold mb-1">Hazte domiciliario</h3>
            <p className="text-secondary mb-0">
              Registra el vehículo con el que vas a repartir y empieza a ganar con tus entregas.
            </p>
          </div>
        </div>

        {rechazado && (
          <div className="alert alert-warning" role="alert">
            <p className="fw-semibold mb-1">Un administrador rechazó tu registro anterior.</p>
            {motivoRechazo && <p className="mb-1" style={{ whiteSpace: "pre-wrap" }}>Motivo: {motivoRechazo}</p>}
            <p className="mb-0">Corrige lo indicado y envía de nuevo tus datos y documentos.</p>
          </div>
        )}

        <p className="text-secondary small">
          <i className="bi bi-shield-check me-1" aria-hidden="true" />
          Un administrador revisará tus documentos antes de que puedas aceptar pedidos.
        </p>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {pedirTelefono && (
          <div className="registro-vehiculo__field">
            <label className="form-label fw-semibold" htmlFor="telefono-domiciliario">
              Tu celular (WhatsApp)
            </label>
            <input
              className="form-control"
              id="telefono-domiciliario"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              required
              placeholder="300 123 4567"
              aria-describedby="telefono-domiciliario-ayuda"
              value={vehiculo.telefono ?? ""}
              onChange={(evento) => onFieldChange("telefono", evento.target.value)}
            />
            <small id="telefono-domiciliario-ayuda" className="d-block text-secondary">
              Obligatorio: tu cuenta no tiene celular y la central lo usa para coordinar tus entregas por WhatsApp o llamada.
            </small>
          </div>
        )}

        <div className="mb-3">
          <label className="form-label fw-semibold" htmlFor="tipo-vehiculo">Tipo de vehículo</label>
          <select
            className="form-select rounded-3"
            id="tipo-vehiculo"
            required
            value={vehiculo.tipo}
            onChange={(evento) => onFieldChange("tipo", evento.target.value)}
          >
            <option value="" disabled>Selecciona un tipo</option>
            <option value="Automovil">Automóvil</option>
            <option value="Moto">Moto</option>
            <option value="Bicicleta electrica">Bicicleta eléctrica</option>
          </select>
        </div>

        <div className="registro-vehiculo__field">
          <label className="form-label" htmlFor="marca-vehiculo">Marca</label>
          <input
            className="form-control"
            id="marca-vehiculo"
            type="text"
            required
            value={vehiculo.marca}
            onChange={(evento) => onFieldChange("marca", evento.target.value)}
          />
        </div>

        <div className="registro-vehiculo__field">
          <label className="form-label" htmlFor="modelo-vehiculo">Modelo</label>
          <input
            className="form-control"
            id="modelo-vehiculo"
            type="text"
            required
            value={vehiculo.modelo}
            onChange={(evento) => onFieldChange("modelo", evento.target.value)}
          />
        </div>

        <div className="registro-vehiculo__field">
          <label className="form-label" htmlFor="capacidad-vehiculo">Pedidos que puedes llevar a la vez</label>
          <input
            className="form-control"
            id="capacidad-vehiculo"
            type="number"
            min="1"
            max="5"
            step="1"
            required
            value={vehiculo.capacidad}
            onChange={(evento) => onFieldChange("capacidad", evento.target.value)}
          />
        </div>

        {vehiculo.tipo === "Bicicleta electrica" && (
          <CamposBicicleta vehiculo={vehiculo} onFieldChange={onFieldChange} />
        )}

        {["Automovil", "Moto"].includes(vehiculo.tipo) && (
          <CamposMotoAutomovil
            tipo={vehiculo.tipo}
            vehiculo={vehiculo}
            onFieldChange={onFieldChange}
            mostrarErroresRequeridos={mostrarErroresRequeridos}
          />
        )}

        {pedirFotoPerfil ? (
          <div className="mb-3">
            <CampoArchivo
              id="foto-perfil-usuario"
              label="Tu foto de perfil"
              tipoArchivo="imagen"
              archivo={vehiculo.fotoPerfilUsuario}
              mostrarErrorRequerido={mostrarErroresRequeridos}
              onChange={(archivo) => onFieldChange("fotoPerfilUsuario", archivo)}
            />
            <small className="d-block text-secondary">
              Es obligatoria para domiciliarios: los clientes la verán para reconocerte. Usa una foto tuya.
            </small>
          </div>
        ) : (
          fotoGuardada && (
            <div className="d-flex align-items-center gap-3 mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoGuardada}
                alt="Tu foto de perfil"
                className="rounded-circle border flex-shrink-0"
                style={{ width: 56, height: 56, objectFit: "cover" }}
              />
              <small className="text-secondary">
                Los clientes verán esta foto para reconocerte. Puedes cambiarla en Configuración.
              </small>
            </div>
          )
        )}

        <div className="registro-vehiculo__fotos">
          <CampoArchivo
            id="foto-frontal"
            label="Foto frontal"
            tipoArchivo="imagen"
            archivo={vehiculo.fotoFrontal}
            mostrarErrorRequerido={mostrarErroresRequeridos}
            onChange={(archivo) => onFieldChange("fotoFrontal", archivo)}
          />
          <CampoArchivo
            id="foto-lateral"
            label="Foto lateral"
            tipoArchivo="imagen"
            archivo={vehiculo.fotoLateral}
            mostrarErrorRequerido={mostrarErroresRequeridos}
            onChange={(archivo) => onFieldChange("fotoLateral", archivo)}
          />
        </div>


        <div className="mb-3">
          <AceptarTerminos
            id="acepta-terminos-vehiculo"
            aceptado={aceptaTerminos}
            onChange={setAceptaTerminos}
            required
            texto="el tratamiento de mis documentos y los de mi vehículo (licencia, SOAT, revisión técnico-mecánica y placa) para verificar que cumplo los requisitos legales"
            enlace="/terminos#documentos"
            textoEnlace="Leer cómo se usan"
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary w-100 fw-bold py-2"
          disabled={guardando}
        >
          {guardando ? "Enviando registro..." : "Enviar registro"}
        </button>
      </form>
    </div>
  );
}
