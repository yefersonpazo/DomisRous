"use client";

// Verificación reforzada para abrir la central: contraseña de la cuenta + código de la app de autenticación.
import Link from "next/link";
import { useId, useRef, useState } from "react";
import BotonVerContrasena from "../../../components/BotonVerContrasena";

/**
 * @param {{correo: string, motivo?: string, onAbierta: (estado: {expira: number, maximo: number}) => void}} props
 */
export default function AccesoCentral({ correo, motivo = "", onAbierta }) {
  const uid = useId();
  const [contrasena, setContrasena] = useState("");
  const [codigo, setCodigo] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const campoCodigo = useRef(null);

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setError("");
    if (!contrasena || !/^\d{6}$/.test(codigo)) {
      setError("Escribe tu contraseña y el código de 6 dígitos de tu app de autenticación.");
      return;
    }
    setEnviando(true);
    try {
      const respuesta = await fetch("/api/central/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contrasena, codigo }),
        cache: "no-store",
      });
      const datos = await respuesta.json().catch(() => null);
      if (!respuesta.ok || !datos?.abierta) throw new Error(datos?.error || "No se pudo verificar tu identidad.");
      setContrasena("");
      setCodigo("");
      onAbierta({ expira: datos.expira, maximo: datos.maximo });
    } catch (causa) {
      setError(causa.message || "No se pudo verificar tu identidad.");
      setCodigo("");
      campoCodigo.current?.focus();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="central-acceso">
      <form className="central-acceso-tarjeta" onSubmit={enviar} noValidate>
        <span className="central-acceso-icono" aria-hidden="true">
          <i className="bi bi-shield-lock-fill" />
        </span>
        <h1>Central de domicilios</h1>
        <p className="texto-secundario">
          Zona restringida. Confirma que eres tú para abrirla: se bloquea sola tras 15 minutos sin actividad
          y pide verificarte de nuevo cada 8 horas.
        </p>
        {motivo && (
          <div className="alert alert-warning py-2" role="status">
            {motivo}
          </div>
        )}
        <p className="small mb-3">
          Cuenta: <strong>{correo}</strong>
        </p>

        <div className="mb-3">
          <label className="form-label fw-semibold" htmlFor={`${uid}-clave`}>Contraseña</label>
          <div className="input-group">
            <input
              id={`${uid}-clave`}
              className="form-control"
              type={ver ? "text" : "password"}
              autoComplete="current-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              maxLength={200}
              required
              autoFocus
            />
            <BotonVerContrasena visible={ver} onAlternar={() => setVer((v) => !v)} controla={`${uid}-clave`} />
          </div>
        </div>

        <div className="mb-3">
          <label className="form-label fw-semibold" htmlFor={`${uid}-codigo`}>Código de verificación</label>
          <input
            ref={campoCodigo}
            id={`${uid}-codigo`}
            className="form-control central-codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
            aria-describedby={`${uid}-ayuda`}
            required
          />
          <small id={`${uid}-ayuda`} className="form-text">
            Los 6 dígitos que muestra tu app de autenticación (Google Authenticator, Microsoft Authenticator…). Cada código sirve una sola vez.
          </small>
        </div>

        {error && (
          <div className="alert alert-danger py-2" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary w-100 fw-bold" disabled={enviando} aria-busy={enviando}>
          {enviando ? "Verificando…" : "Abrir la central"}
        </button>
        <Link href="/menu" className="btn btn-link w-100 mt-2">
          Volver a la aplicación
        </Link>
      </form>
    </main>
  );
}
