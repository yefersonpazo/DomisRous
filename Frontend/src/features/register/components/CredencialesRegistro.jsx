// Renderiza las credenciales y los controles de envío del registro.
import { useState } from "react";
import AceptarTerminos from "../../legal/components/AceptarTerminos";
import BotonVerContrasena from "../../../components/BotonVerContrasena";

/**
 * Muestra correo, contraseñas y acciones de registro.
 * @param {object} props Datos y acciones de acceso del formulario.
 * @returns Campos de credenciales y botones de formulario.
 */
export default function CredencialesRegistro({
  asignarRef,
  datosUsuario,
  confirmarContrasena,
  setConfirmarContrasena,
  guardando,
  aceptaTerminos,
  setAceptaTerminos,
  aceptaDatos,
  setAceptaDatos,
  manejarCambio,
  manejarTeclado,
  manejarSiguiente,
}) {
  const [verContrasena, setVerContrasena] = useState(false);
  const [verConfirmacion, setVerConfirmacion] = useState(false);

  return (
    <>
      <div className="col-md-6">
        <label htmlFor="correo" className="form-label">Correo electrónico</label>
        <input
          id="correo"
          name="correo"
          type="email"
          className="form-control"
          placeholder="✉ sergio.gomez@correo.com"
          maxLength={150}
          value={datosUsuario.correo}
          onChange={manejarCambio}
          onKeyDown={(e) => manejarTeclado(e, "correo")}
          ref={asignarRef("correo")}
          disabled={guardando}
        />
      </div>
      <div className="col-md-6">
        <label htmlFor="contrasena" className="form-label">Contraseña</label>
        <div className="input-group">
          <input
            id="contrasena"
            name="contrasena"
            type={verContrasena ? "text" : "password"}
            className="form-control"
            placeholder=" 🔒 Ingrese su contraseña"
            value={datosUsuario.contrasena}
            onChange={manejarCambio}
            onKeyDown={(e) => manejarTeclado(e, "contrasena")}
            ref={asignarRef("contrasena")}
            disabled={guardando}
          />
          <BotonVerContrasena
            visible={verContrasena}
            onAlternar={() => setVerContrasena((v) => !v)}
            controla="contrasena"
            disabled={guardando}
          />
        </div>

        <label htmlFor="confirmar-contrasena" className="form-label mt-3">Confirmar Contraseña</label>
        <div className="input-group">
          <input
            id="confirmar-contrasena"
            name="confirmar-contrasena"
            type={verConfirmacion ? "text" : "password"}
            className="form-control"
            placeholder=" 🔒 Confirme su contraseña"
            value={confirmarContrasena}
            onChange={(e) => setConfirmarContrasena(e.target.value)}
            onKeyDown={(e) => manejarTeclado(e, "confirmar-contrasena")}
            ref={asignarRef("confirmar-contrasena")}
            disabled={guardando}
          />
          <BotonVerContrasena
            visible={verConfirmacion}
            onAlternar={() => setVerConfirmacion((v) => !v)}
            controla="confirmar-contrasena"
            disabled={guardando}
          />
        </div>

        <AceptarTerminos
          aceptado={aceptaTerminos}
          onChange={setAceptaTerminos}
          disabled={guardando}
          texto="los términos y condiciones de uso de DomisRous"
        />
        <AceptarTerminos
          id="acepta-datos"
          aceptado={aceptaDatos}
          onChange={setAceptaDatos}
          disabled={guardando}
          texto="el tratamiento de mis datos personales según la política de privacidad"
          enlace="/privacidad"
          textoEnlace="Leer política"
        />

        <button
          id="siguiente"
          type="button"
          className="btn btn-primary w-100 mt-4"
          onClick={manejarSiguiente}
          disabled={guardando}
        >
          {guardando ? "Procesando..." : "Crear cuenta"}
        </button>
      </div>
    </>
  );
}
