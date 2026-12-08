// Coordina las vistas de vehículo, publicación y selección de pasajeros.
"use client";

import RegistroVehiculo from "./RegistroVehiculo";
import EsperandoPasajeros from "./EsperandoPasajeros";
import FormularioPublicarViaje from "./FormularioPublicarViaje";
import DetallePasajero from "./DetallePasajero";
import RegistroEnRevision from "./RegistroEnRevision";
import { useOfrecerViajes } from "../hooks/useOfrecerViajes";
import { estadoVerificacion, motivoSinVerificar } from "../utils/verificacionConductor";

/**
 * Muestra los flujos de registro de vehículo y publicación de viajes.
 * @param {object} props Pasajero seleccionado y estado de la acción local.
 * @returns Vista correspondiente al estado del conductor.
 */
export default function OfrecerViajes({
  pasajeroSeleccionado,
  setPasajeroSeleccionado,
  mensajeAccion,
  setMensajeAccion,
  onNavigate,
}) {
  const {
    idUsuario,
    vehiculoGuardado,
    fotoPerfilUsuario,
    pedirFotoPerfil,
    cargandoVehiculo,
    consultaFallida,
    vehiculo,
    errorVehiculo,
    guardandoVehiculo,
    origen,
    setOrigen,
    destino,
    setDestino,
    puntoEncuentro,
    setPuntoEncuentro,
    precioPasaje,
    setPrecioPasaje,
    cuposDisponibles,
    setCuposDisponibles,
    informacionAdicional,
    setInformacionAdicional,
    fechaSalida,
    setFechaSalida,
    horaSalida,
    setHoraSalida,
    atajoSalida,
    setAtajoSalida,
    errorPublicacion,
    setErrorPublicacion,
    estadoViajeEnCurso,
    viajePublicado,
    editandoViaje,
    cambiarCampoVehiculo,
    guardarVehiculo,
    publicarViaje,
    reintentarConsulta,
    reintentarValidacionViajeEnCurso,
    editarViajePublicado,
    aceptarPasajero,
  } = useOfrecerViajes({ pasajeroSeleccionado, setMensajeAccion });

  if (!idUsuario) {
    return (
      <div className="vista">
        <div className="alert alert-danger" role="alert">
          Inicia sesión para registrar y consultar tu vehículo.
        </div>
      </div>
    );
  }

  if (cargandoVehiculo) {
    return <div className="vista" role="status">Consultando tu vehículo...</div>;
  }

  // Solo con el vehículo aprobado por un administrador se publica. Si ya tenía un viaje
  // publicado (p. ej. le retiraron la aprobación), se le deja gestionarlo con un aviso.
  const verificacion = vehiculoGuardado ? estadoVerificacion(vehiculoGuardado) : null;
  const rechazado = verificacion === "rechazado" && !viajePublicado;

  if (verificacion === "pendiente" && !viajePublicado) {
    return <RegistroEnRevision vehiculo={vehiculoGuardado} onActualizar={reintentarConsulta} />;
  }

  if (vehiculoGuardado === null || rechazado) {
    if (consultaFallida) {
      return (
        <div className="vista">
          <div className="alert alert-danger" role="alert">
            {errorVehiculo}
            <button
              className="btn btn-outline-danger d-block mt-3"
              type="button"
              onClick={reintentarConsulta}
            >
              Volver a consultar
            </button>
          </div>
        </div>
      );
    }

    return (
      <RegistroVehiculo
        vehiculo={vehiculo}
        fotoPerfilUsuario={fotoPerfilUsuario}
        pedirFotoPerfil={pedirFotoPerfil}
        error={errorVehiculo}
        guardando={guardandoVehiculo}
        onFieldChange={cambiarCampoVehiculo}
        onSubmit={guardarVehiculo}
        rechazado={rechazado}
        motivoRechazo={rechazado ? vehiculoGuardado.nota_verificacion : null}
      />
    );
  }

  return (
    <div className="vista">
      {verificacion !== "aprobado" && (
        <div className="alert alert-warning" role="alert">{motivoSinVerificar(vehiculoGuardado)}</div>
      )}
      {viajePublicado ? (
        <EsperandoPasajeros
          viaje={viajePublicado}
          onEditarViaje={editarViajePublicado}
        />
      ) : estadoViajeEnCurso === "en-curso" ? (
        <div className="alert alert-warning" role="alert">
          No puedes publicar un viaje mientras tengas uno en curso. Completa tu viaje actual antes de publicar otro.
        </div>
      ) : estadoViajeEnCurso === "solicitud-pendiente" ? (
        <div className="alert alert-warning" role="alert">
          <p className="mb-2">
            No puedes publicar un viaje mientras tengas una solicitud de viaje pendiente. Elimínala
            en «Buscar» o espera a que un conductor la acepte.
          </p>
          <button
            className="btn btn-outline-primary"
            type="button"
            onClick={() => onNavigate?.("buscar")}
          >
            Ver mi solicitud
          </button>
        </div>
      ) : estadoViajeEnCurso === "cargando" ? (
        <p role="status">Validando si tienes un viaje en curso...</p>
      ) : estadoViajeEnCurso === "error" ? (
        <div className="alert alert-danger" role="alert">
          No se pudo validar si tienes un viaje en curso.
          <button
            className="btn btn-outline-danger d-block mt-3"
            type="button"
            onClick={reintentarValidacionViajeEnCurso}
          >
            Volver a consultar
          </button>
        </div>
      ) : pasajeroSeleccionado === null ? (
        <FormularioPublicarViaje
          origen={origen}
          setOrigen={setOrigen}
          destino={destino}
          setDestino={setDestino}
          puntoEncuentro={puntoEncuentro}
          setPuntoEncuentro={setPuntoEncuentro}
          precioPasaje={precioPasaje}
          setPrecioPasaje={setPrecioPasaje}
          cuposDisponibles={cuposDisponibles}
          setCuposDisponibles={setCuposDisponibles}
          informacionAdicional={informacionAdicional}
          setInformacionAdicional={setInformacionAdicional}
          fechaSalida={fechaSalida}
          setFechaSalida={setFechaSalida}
          horaSalida={horaSalida}
          setHoraSalida={setHoraSalida}
          atajoSalida={atajoSalida}
          setAtajoSalida={setAtajoSalida}
          errorPublicacion={errorPublicacion}
          setErrorPublicacion={setErrorPublicacion}
          editandoViaje={editandoViaje}
          onSubmit={publicarViaje}
        />
      ) : (
        <DetallePasajero
          pasajero={pasajeroSeleccionado}
          mensajeAccion={mensajeAccion}
          onAceptar={aceptarPasajero}
          onVolver={() => {
            setPasajeroSeleccionado(null);
            setMensajeAccion("");
          }}
        />
      )}
    </div>
  );
}
