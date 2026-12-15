// Presenta los campos de acceso y muestra el resultado del inicio de sesión.
"use client";

import Link from 'next/link';
import '../styles/Login.css';
import { useState } from 'react';
import { useLogin } from '../hooks/useLogin';
import BotonVerContrasena from '../../../components/BotonVerContrasena';
import BotonGoogle from '../../../components/BotonGoogle';
import useInstalacionApp from '../../../hooks/useInstalacionApp';
import Marca from '../../../components/Marca';

/**
 * Renderiza el formulario de acceso a la aplicación.
 * @returns Interfaz de inicio de sesión.
 */
function Login({ errorGoogle = '' }) {
    const [verContrasena, setVerContrasena] = useState(false);
    const {
        correo,
        setCorreo,
        contrasena,
        setContrasena,
        cargando,
        errorLogin,
        setErrorLogin,
        handleSubmit,
    } = useLogin();
    const { disponible: puedeInstalar, instalar } = useInstalacionApp();

    return (
        <main className="acceso">
            <section className="acceso-portada" aria-label="Qué es DomisRous">
                <Marca tamano={44} />
                <p className="acceso-lema">Tus mandados, de barrio a barrio.</p>
                <ul className="acceso-puntos">
                    <li><i className="bi bi-geo-alt-fill" aria-hidden="true" /> Recogemos donde digas</li>
                    <li><i className="bi bi-lightning-charge-fill" aria-hidden="true" /> Entregamos en minutos</li>
                    <li><i className="bi bi-cash-coin" aria-hidden="true" /> Pagas al recibir</li>
                </ul>
            </section>

            <div className="contenedor">
                <div className="acceso-marca-movil">
                    <Marca tamano={40} />
                </div>

                <h1 className="titulo">Inicia sesión</h1>
                <p className="acceso-subtitulo">Pide un domicilio o empieza a repartir.</p>

                {/* Formulario */}
                <form id="formularioLogin" className="formulario" onSubmit={handleSubmit}>

                    {/* Correo */}
                    <div className="mb-3">
                        <label htmlFor="correo" className="form-label">
                            Correo electrónico
                        </label>

                        <input
                            type="email"
                            className="form-control"
                            id="correo"
                            placeholder="tucorreo@ejemplo.com"
                            value={correo}
                            onChange={(e) => {
                                setCorreo(e.target.value);
                                setErrorLogin('');
                            }}
                            aria-invalid={Boolean(errorLogin)}
                            aria-describedby={errorLogin ? 'error-inicio-sesion' : undefined}
                            required
                        />
                    </div>

                    {/* Contraseña */}
                    <div className="mb-3">
                        <label htmlFor="contrasena" className="form-label">
                            Contraseña
                        </label>

                        <div className="input-group">
                            <input
                                type={verContrasena ? 'text' : 'password'}
                                className="form-control"
                                id="contrasena"
                                placeholder="Tu contraseña"
                                value={contrasena}
                                onChange={(e) => {
                                    setContrasena(e.target.value);
                                    setErrorLogin('');
                                }}
                                aria-invalid={Boolean(errorLogin)}
                                aria-describedby={errorLogin ? 'error-inicio-sesion' : undefined}
                                required
                            />
                            <BotonVerContrasena
                                visible={verContrasena}
                                onAlternar={() => setVerContrasena((v) => !v)}
                                controla="contrasena"
                                disabled={cargando}
                            />
                        </div>
                    </div>

                    {(errorLogin || errorGoogle) && (
                        <p
                            className="small text-danger mb-3"
                            id="error-inicio-sesion"
                            role="alert"
                        >
                            {errorLogin || errorGoogle}
                        </p>
                    )}

                    {/* Botones */}
                    <div className="d-grid gap-2">
                        <button type="submit" className="btn btn-login" disabled={cargando} aria-busy={cargando}>
                            Iniciar sesión
                        </button>

                        <div className="separador-google" role="separator" aria-label="o">
                            <span>o</span>
                        </div>

                        <BotonGoogle texto="Continuar con Google" deshabilitado={cargando} />

                        <p className="acceso-registro">
                            ¿Aún no tienes cuenta? <Link href="/register">Regístrate</Link>
                        </p>

                        {puedeInstalar && (
                            <button type="button" className="btn btn-instalar-app" onClick={instalar}>
                                <i className="bi bi-download me-2" aria-hidden="true" />
                                Instalar DomisRous en el celular
                            </button>
                        )}
                    </div>

                </form>
            </div>
        </main>
    );
}

export default Login;
