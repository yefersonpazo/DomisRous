"use client";

// Formulario con los datos públicos del usuario.
import { useRef, useState } from "react";
import Image from "next/image";
import { validarPerfil, validarFoto } from "../validations/configuracion";
import { usePerfil } from "../context/PerfilContext";
import CampoFormulario from "./CampoFormulario";

/**
 * Permite editar foto, nombre y descripción.
 * @returns Sección de perfil.
 */
export default function TuPerfil() {
  const { perfil, setPerfil, loading, error: errorPerfil } = usePerfil();

  if (loading) {
    return (
      <>
        <h5 className="config-titulo">Tu perfil</h5>
        <p className="config-ayuda">Esto es lo que ven otros usuarios al reservar contigo.</p>
        <p role="status">Cargando los datos de tu perfil...</p>
      </>
    );
  }

  return (
    <FormularioPerfil
      perfil={perfil}
      setPerfil={setPerfil}
      errorPerfil={errorPerfil}
    />
  );
}

function FormularioPerfil({ perfil, setPerfil, errorPerfil }) {

  // Al volver a esta sección se parte de lo ya guardado en el contexto.
  const inicial = {
    nombre: perfil.nombre,
    descripcion: perfil.descripcion ?? "",
  };
  const fotoInicial = perfil.fotoUrl ? { archivo: null, url: perfil.fotoUrl } : null;

  const [datos, setDatos] = useState(inicial);
  const [foto, setFoto] = useState(fotoInicial); // { archivo, url } o null
  const [guardado, setGuardado] = useState({ datos: inicial, foto: fotoInicial });
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);

  const inputFoto = useRef(null);

  const cambiar = (e) => {
    setDatos((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setMensaje("");
  };

  const elegirFoto = (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    const error = validarFoto(archivo);
    if (error) {
      setErrores((prev) => ({ ...prev, foto: error }));
      return;
    }
    // La URL no se revoca: la barra superior también la usa.
    const url = URL.createObjectURL(archivo);
    setFoto({ archivo, url });
    setErrores((prev) => ({ ...prev, foto: undefined }));
    setMensaje("");
  };

  const quitarFoto = () => {
    setFoto(null);
    setErrores((prev) => ({ ...prev, foto: undefined }));
    setMensaje("");
  };

  const restablecer = () => {
    setDatos(guardado.datos);
    setFoto(guardado.foto);
    setErrores({});
    setMensaje("");
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevos = validarPerfil(datos);
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    // La foto solo se envía si cambió: archivo nuevo, o quitada tras haber una guardada.
    let fotoGuardada = foto;
    const quitada = !foto && guardado.foto;
    if (foto?.archivo || quitada) {
      const formulario = new FormData();
      if (foto?.archivo) formulario.append("foto", foto.archivo);
      else formulario.append("quitar", "true");

      setGuardando(true);
      try {
        const respuesta = await fetch("/api/usuario/foto-perfil", {
          method: "PUT",
          body: formulario,
        });
        const resultado = await respuesta.json().catch(() => null);
        if (!respuesta.ok) {
          throw new Error(resultado?.error || "No se pudo guardar la foto de perfil.");
        }
        // Desde ahora la foto es la URL guardada en la base de datos.
        fotoGuardada = resultado.fotoUrl ? { archivo: null, url: resultado.fotoUrl } : null;
        setFoto(fotoGuardada);
      } catch (error) {
        setErrores({ foto: error.message || "No se pudo guardar la foto de perfil." });
        return;
      } finally {
        setGuardando(false);
      }
    }

    // La descripción solo se envía si cambió respecto a lo guardado.
    const descripcion = datos.descripcion.trim();
    if (descripcion !== guardado.datos.descripcion.trim()) {
      setGuardando(true);
      try {
        const respuesta = await fetch("/api/usuario/descripcion", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ descripcion }),
        });
        const resultado = await respuesta.json().catch(() => null);
        if (!respuesta.ok) {
          throw new Error(resultado?.error || "No se pudo guardar la descripción.");
        }
      } catch (error) {
        setErrores({ descripcion: error.message || "No se pudo guardar la descripción." });
        return;
      } finally {
        setGuardando(false);
      }
    }

    const datosGuardados = { ...datos, descripcion };
    setDatos(datosGuardados);
    setGuardado({ datos: datosGuardados, foto: fotoGuardada });
    setPerfil((previo) => ({
      ...previo,
      nombre: datos.nombre,
      fotoUrl: fotoGuardada?.url ?? null,
      descripcion,
    }));
    setMensaje("Perfil actualizado.");
  };

  return (
    <form onSubmit={guardar} noValidate>
      <h5 className="config-titulo">Tu perfil</h5>
      <p className="config-ayuda">Esto es lo que ven otros usuarios al reservar contigo.</p>
      {errorPerfil && <div className="alert alert-danger" role="alert">{errorPerfil}</div>}

      <div className="config-foto">
        <div className="config-avatar" aria-hidden={!foto}>
          {foto ? (
            <Image
              src={foto.url}
              alt="Tu foto de perfil"
              width={72}
              height={72}
              unoptimized
            />
          ) : (
            datos.nombre.trim().charAt(0).toUpperCase() || "A"
          )}
        </div>

        <div>
          <input
            ref={inputFoto}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={elegirFoto}
            hidden
          />
          <div className="config-acciones">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => inputFoto.current?.click()}
            >
              Cambiar foto
            </button>
            {foto && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={quitarFoto}
              >
                Quitar
              </button>
            )}
          </div>
          <small className="config-ayuda d-block mt-1">JPG, PNG o WEBP · máx. 2 MB</small>
          {errores.foto && (
            <small className="config-error" role="alert">{errores.foto}</small>
          )}
        </div>
      </div>

      <CampoFormulario id="nombre" label="Nombre completo" value={datos.nombre} onChange={cambiar} error={errores.nombre} />
      <CampoFormulario
        id="descripcion"
        as="textarea"
        rows={3}
        label={`Descripción (${datos.descripcion.length}/160)`}
        value={datos.descripcion}
        onChange={cambiar}
        error={errores.descripcion}
        placeholder="Cuéntales algo breve sobre ti"
      />

      <div className="config-acciones">
        <button type="button" className="btn btn-outline-secondary" onClick={restablecer} disabled={guardando}>
          Restablecer
        </button>
        <button type="submit" className="btn btn-primary" disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar cambios"}
        </button>
        {mensaje && <span className="config-ok" role="status">{mensaje}</span>}
      </div>
    </form>
  );
}