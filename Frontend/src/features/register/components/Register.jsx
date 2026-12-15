// Compone las secciones personales y de credenciales del registro.
"use client";

import Link from "next/link";
import DatosPersonalesRegistro from "./DatosPersonalesRegistro";
import CredencialesRegistro from "./CredencialesRegistro";
import BotonGoogle from "../../../components/BotonGoogle";
import { useRegisterForm } from "../hooks/useRegisterForm";
import Marca from "../../../components/Marca";
import "../styles/register.css";

/**
 * Presenta el formulario de creación de cuenta.
 * @returns Interfaz de registro de usuario.
 */
export default function Register() {
  const {
    asignarRef,
    enfocarCampo,
    datosUsuario,
    tipoOcupacion,
    setTipoOcupacion,
    ocupacionOtro,
    setOcupacionOtro,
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
  } = useRegisterForm();

  return (
    <div className="register-page d-flex justify-content-center align-items-center min-vh-100">
      <div className="card p-4 register-card">
        {/* Estático dentro de la tarjeta, como el "Volver" del menú. Lleva siempre
            al inicio de sesión: history.back() fallaba al volver de Google o al
            abrir /register directamente. */}
        <div className="mb-2">
          <Link href="/" className="btn-volver-vista" aria-label="Volver al inicio de sesión">
            <i className="bi bi-arrow-left" aria-hidden="true" />
            <span>Atrás</span>
          </Link>
        </div>
        <div className="register-marca"><Marca tamano={40} /></div>
        <h1 className="text-center mb-3 titulo-icono"><i className="bi bi-person-heart" aria-hidden="true" /> Crear cuenta</h1>
        <h5 className="text-center text-muted mb-4">Pide domicilios o reparte en tu barrio con una sola cuenta.</h5>

        <div className="d-grid gap-2 mb-3">
          <BotonGoogle texto="Registrarse con Google" deshabilitado={guardando} />
        </div>
        <div className="separador-google mb-3" role="separator" aria-label="o">
          <span>o</span>
        </div>

        <div className="row g-3">
          <DatosPersonalesRegistro
            asignarRef={asignarRef}
            enfocarCampo={enfocarCampo}
            datosUsuario={datosUsuario}
            tipoOcupacion={tipoOcupacion}
            setTipoOcupacion={setTipoOcupacion}
            ocupacionOtro={ocupacionOtro}
            setOcupacionOtro={setOcupacionOtro}
            manejarCambio={manejarCambio}
            manejarTeclado={manejarTeclado}
          />
          <CredencialesRegistro
            asignarRef={asignarRef}
            datosUsuario={datosUsuario}
            confirmarContrasena={confirmarContrasena}
            setConfirmarContrasena={setConfirmarContrasena}
            guardando={guardando}
            aceptaTerminos={aceptaTerminos}
            setAceptaTerminos={setAceptaTerminos}
            aceptaDatos={aceptaDatos}
            setAceptaDatos={setAceptaDatos}
            manejarCambio={manejarCambio}
            manejarTeclado={manejarTeclado}
            manejarSiguiente={manejarSiguiente}
          />
        </div>
      </div>
    </div>
  );
}
