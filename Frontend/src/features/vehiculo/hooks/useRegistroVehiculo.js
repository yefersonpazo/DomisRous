"use client";

// Estado y envío del formulario para hacerse domiciliario (registro del vehículo y documentos).
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { comprimirImagen, MAX_BYTES_SOLICITUD, tamanoArchivos } from "../utils/comprimirImagen";
import { usePerfil } from "../../configuracion/context/PerfilContext";
import { necesitaFotoPerfil, subirFotoPerfil } from "../utils/fotoPerfilDomiciliario";
import { useSessionUserId } from "../../../hooks/useSessionUserId";
import { normalizarCelular } from "../../register/validations/usuarios";

/**
 * @param {{alGuardar?: (vehiculo: object) => void}} [opciones] Se llama con el vehículo que confirmó el servidor.
 * @returns Estado del formulario y acciones.
 */
export function useRegistroVehiculo({ alGuardar } = {}) {
  const idUsuario = useSessionUserId();
  const { perfil, setPerfil, loading: cargandoPerfil } = usePerfil();
  // La foto de perfil es la del usuario: si aún no tiene, el registro la pide.
  const pedirFotoPerfil = !cargandoPerfil && necesitaFotoPerfil(perfil);
  /** @type {import("../types/vehiculos").EstadoFormularioVehiculo} */
  const [vehiculo, setVehiculo] = useState({
    tipo: "",
    marca: "",
    modelo: "",
    capacidad: "1",
    rutaCotidiana: "",
    fotoFrontal: null,
    fotoLateral: null,
    fotoPerfilUsuario: null,
    telefono: "",
  });
  // Celulares de la cuenta (null mientras cargan o si no se pudieron leer). Sin ninguno, el
  // registro lo pide: la central contacta a los domiciliarios por WhatsApp, llamada o SMS.
  const [telefonos, setTelefonos] = useState(null);
  const pedirTelefono = Array.isArray(telefonos) && telefonos.length === 0;

  useEffect(() => {
    const controlador = new AbortController();
    fetch("/api/telefonos", { cache: "no-store", signal: controlador.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((lista) => setTelefonos(Array.isArray(lista) ? lista : null))
      .catch(() => {});
    return () => controlador.abort();
  }, []);
  const [errorVehiculo, setErrorVehiculo] = useState("");
  const [guardandoVehiculo, setGuardandoVehiculo] = useState(false);

  useEffect(() => () => Swal.close(), []);

  /**
   * Cambia un campo; al cambiar el tipo se limpian los campos que no aplican.
   * @param {string} campo Nombre del campo.
   * @param {unknown} valor Valor nuevo.
   * @returns {void}
   */
  function cambiarCampoVehiculo(campo, valor) {
    setVehiculo((anterior) => {
      if (campo === "tipo") {
        const {
          fotoPlaca,
          fotoLicencia,
          docTecnomecanica,
          docSoat,
        } = anterior;
        const camposCondicionales = [
          "numeroPuertas",
          "modalidad",
          "placa",
          "numeroSerie",
          "velocidadMaxima",
          "capacidadPeso",
          "capacidadVehicular",
          "casco",
          "chaleco",
          "luces",
          "fotoPlaca",
          "fotoLicencia",
          "docTecnomecanica",
          "docSoat",
        ];
        const camposBase = Object.fromEntries(
          Object.entries(anterior).filter(([nombre]) => !camposCondicionales.includes(nombre)),
        );
        const aplicaDocumentos = valor === "Automovil" || valor === "Moto";

        return {
          ...camposBase,
          tipo: valor,
          ...(valor === "Automovil" && { numeroPuertas: "" }),
          ...(valor === "Moto" && { modalidad: "" }),
          ...(aplicaDocumentos && { placa: "" }),
          ...(valor === "Bicicleta electrica" && {
            numeroSerie: "",
            velocidadMaxima: "",
            capacidadPeso: "",
            capacidadVehicular: false,
            casco: false,
            chaleco: false,
            luces: false,
          }),
          ...(aplicaDocumentos && {
            fotoPlaca: fotoPlaca ?? null,
            fotoLicencia: fotoLicencia ?? null,
            docTecnomecanica: docTecnomecanica ?? null,
            docSoat: docSoat ?? null,
          }),
        };
      }

      return { ...anterior, [campo]: valor };
    });
    setErrorVehiculo("");
  }

  /**
   * Envía el vehículo y sus documentos para revisión.
   * @param {React.FormEvent<HTMLFormElement>} evento Envío del formulario.
   * @returns {Promise<void>}
   */
  async function guardarVehiculo(evento) {
    evento.preventDefault();
    if (!idUsuario || guardandoVehiculo) return;

    setGuardandoVehiculo(true);
    setErrorVehiculo("");

    try {
      if (pedirTelefono) {
        const celular = normalizarCelular(vehiculo.telefono ?? "");
        if (!celular) throw new Error("Escribe tu celular: 10 dígitos que empiecen por 3.");
        const respuestaTelefono = await fetch("/api/telefonos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ telefono: celular }),
        });
        const guardado = await respuestaTelefono.json().catch(() => null);
        if (!respuestaTelefono.ok) throw new Error(guardado?.error || "No se pudo guardar tu celular.");
        setTelefonos([guardado]);
      }

      // Primero la foto de perfil (obligatoria para domiciliarios): el backend rechaza
      // el vehículo de un usuario que no la tiene.
      if (pedirFotoPerfil) {
        const fotoUrl = await subirFotoPerfil(vehiculo.fotoPerfilUsuario);
        setPerfil((previo) => ({ ...previo, fotoUrl }));
        setVehiculo((anterior) => ({ ...anterior, fotoPerfilUsuario: null }));
      }

      // Los archivos viajan como multipart/form-data; los campos de texto, junto a ellos.
      const datos = new FormData();
      const agregar = (campo, valor) => {
        if (valor !== undefined && valor !== null && valor !== "") datos.set(campo, valor);
      };
      agregar("tipo", vehiculo.tipo);
      agregar("marca", vehiculo.marca.trim());
      agregar("modelo", vehiculo.modelo.trim());
      agregar("capacidad", vehiculo.capacidad);
      agregar("ruta_cotidiana", vehiculo.rutaCotidiana);
      // Las imágenes se reducen antes de enviarlas: Vercel rechaza (413) cuerpos de más de 4,5 MB.
      const imagenes = {
        foto_frontal: vehiculo.fotoFrontal,
        foto_lateral: vehiculo.fotoLateral,
      };
      if (vehiculo.tipo === "Automovil" || vehiculo.tipo === "Moto") {
        imagenes.foto_placa = vehiculo.fotoPlaca;
        imagenes.foto_licencia = vehiculo.fotoLicencia;
      }
      for (const [campo, archivo] of Object.entries(imagenes)) {
        agregar(campo, await comprimirImagen(archivo));
      }
      if (vehiculo.tipo === "Automovil") {
        agregar("numero_puertas", vehiculo.numeroPuertas);
        agregar("placa", vehiculo.placa?.trim());
      }
      if (vehiculo.tipo === "Moto") {
        agregar("modalidad", vehiculo.modalidad?.trim());
        agregar("placa", vehiculo.placa?.trim());
      }
      if (vehiculo.tipo === "Automovil" || vehiculo.tipo === "Moto") {
        agregar("doc_tecnomecanica", vehiculo.docTecnomecanica);
        agregar("doc_soat", vehiculo.docSoat);
      }
      if (vehiculo.tipo === "Bicicleta electrica") {
        agregar("numero_serie", vehiculo.numeroSerie?.trim());
        agregar("velocidad_maxima", vehiculo.velocidadMaxima);
        agregar("capacidad_peso", vehiculo.capacidadPeso);
        for (const campo of ["capacidadVehicular", "casco", "chaleco", "luces"]) {
          datos.set(
            campo.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase()),
            vehiculo[campo] ? "true" : "false",
          );
        }
      }
      // Si aun comprimidas las imágenes no caben, se reintenta con más compresión.
      if (tamanoArchivos(datos) > MAX_BYTES_SOLICITUD) {
        for (const [campo, archivo] of Object.entries(imagenes)) {
          if (!datos.has(campo)) continue;
          datos.set(campo, await comprimirImagen(archivo, { maxLado: 1024, calidad: 0.6 }));
        }
      }
      if (tamanoArchivos(datos) > MAX_BYTES_SOLICITUD) {
        throw new Error(
          "Los archivos pesan demasiado en conjunto (máximo 4 MB). Reduce el tamaño de los PDF o de las imágenes.",
        );
      }
      // Sin Content-Type: el navegador agrega el boundary del multipart.
      const respuesta = await fetch("/api/vehiculo", {
        method: "POST",
        body: datos,
      });
      // Los errores de la plataforma (p. ej. 413) llegan como texto plano, no como JSON.
      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        throw new Error(
          resultado.error ||
            (respuesta.status === 413
              ? "Los archivos pesan demasiado. Reduce su tamaño e inténtalo de nuevo."
              : "No se pudo guardar el vehículo."),
        );
      }
      if (!resultado.vehiculo?.id_vehiculo) {
        throw new Error("El servidor no confirmó el registro del vehículo.");
      }

      alGuardar?.(resultado.vehiculo);
      void Swal.fire({
        icon: "success",
        title: "¡Registro enviado!",
        text: "Un administrador revisará tus datos y documentos. Cuando los apruebe podrás aceptar pedidos.",
        confirmButtonText: "Entendido",
        allowOutsideClick: false,
        allowEscapeKey: false,
      });
    } catch (error) {
      console.error("No se pudo guardar el vehículo en la base de datos:", error);
      setErrorVehiculo(
        error.message || "No se pudo guardar el vehículo. Inténtalo de nuevo.",
      );
    } finally {
      setGuardandoVehiculo(false);
    }
  }

  return {
    vehiculo,
    fotoPerfilUsuario: perfil.fotoUrl,
    pedirFotoPerfil,
    pedirTelefono,
    errorVehiculo,
    guardandoVehiculo,
    cambiarCampoVehiculo,
    guardarVehiculo,
  };
}
