"use client";

// Puerta del modo domiciliario: solo con el vehículo aprobado se ven y aceptan pedidos.
// Antes, muestra el registro, la revisión en curso o el motivo del rechazo.
import RegistroVehiculo from "../../vehiculo/components/RegistroVehiculo";
import RegistroEnRevision from "../../vehiculo/components/RegistroEnRevision";
import { useRegistroVehiculo } from "../../vehiculo/hooks/useRegistroVehiculo";

const BENEFICIOS = [
  { icono: "bi-clock", titulo: "Tú eliges cuándo", texto: "Conéctate cuando quieras y desconéctate cuando termines." },
  { icono: "bi-cash-stack", titulo: "Ganancia por entrega", texto: "Ves cuánto ganas antes de aceptar cada pedido." },
  { icono: "bi-geo", titulo: "Cerca de ti", texto: "Mandados dentro de Valledupar, de barrio a barrio." },
];

function Registro({ verificacion, rechazado }) {
  const registro = useRegistroVehiculo({ alGuardar: verificacion.establecer });
  return (
    <div className="vista acceso-domiciliario">
      {!rechazado && (
        <section className="acceso-hero" aria-labelledby="titulo-acceso">
          <span className="acceso-hero-icono" aria-hidden="true">
            <i className="bi bi-scooter" />
          </span>
          <h2 id="titulo-acceso">Reparte con DomisRous</h2>
          <p>Para recibir pedidos necesitamos verificar tu vehículo y tus documentos. Solo lo haces una vez.</p>
          <ul className="acceso-beneficios">
            {BENEFICIOS.map((beneficio) => (
              <li key={beneficio.titulo}>
                <i className={`bi ${beneficio.icono}`} aria-hidden="true" />
                <div>
                  <strong>{beneficio.titulo}</strong>
                  <span>{beneficio.texto}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <RegistroVehiculo
        vehiculo={registro.vehiculo}
        fotoPerfilUsuario={registro.fotoPerfilUsuario}
        pedirFotoPerfil={registro.pedirFotoPerfil}
        pedirTelefono={registro.pedirTelefono}
        error={registro.errorVehiculo}
        guardando={registro.guardandoVehiculo}
        onFieldChange={registro.cambiarCampoVehiculo}
        onSubmit={registro.guardarVehiculo}
        rechazado={rechazado}
        motivoRechazo={rechazado ? verificacion.vehiculo?.nota_verificacion : null}
      />
    </div>
  );
}

/**
 * @param {{verificacion: ReturnType<typeof import("../../vehiculo/hooks/useVerificacionDomiciliario").useVerificacionDomiciliario>,
 *   children: React.ReactNode}} props
 * @returns El contenido del modo domiciliario o el paso que falta para acceder.
 */
export default function AccesoDomiciliario({ verificacion, children }) {
  if (verificacion.estado === "aprobado") return children;

  if (verificacion.estado === "cargando") {
    return (
      <div className="estado-vacio" role="status">
        <span className="spinner-border text-primary" aria-hidden="true" />
        <p>Consultando tu registro de domiciliario…</p>
      </div>
    );
  }

  if (verificacion.estado === "error") {
    return (
      <div className="estado-vacio" role="alert">
        <i className="bi bi-wifi-off" aria-hidden="true" />
        <h3>No pudimos consultar tu registro</h3>
        <p>{verificacion.error}</p>
        <button type="button" className="btn btn-primary" onClick={verificacion.recargar}>
          Intentar de nuevo
        </button>
      </div>
    );
  }

  if (verificacion.estado === "pendiente") {
    return <RegistroEnRevision vehiculo={verificacion.vehiculo} onActualizar={verificacion.recargar} />;
  }

  return <Registro verificacion={verificacion} rechazado={verificacion.estado === "rechazado"} />;
}
