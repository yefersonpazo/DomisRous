"use client";

// Cuenta: perfil, cambio de modo, ajustes, instalación de la app y cierre de sesión.
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { CLAVE_ID_USUARIO } from "../../../hooks/useSessionUserId";
import useInstalacionApp from "../../../hooks/useInstalacionApp";
import { usePerfil } from "../../configuracion/context/PerfilContext";
import { obtenerServicioPedidos } from "../../pedidos/servicios";
import { MODOS } from "../constants/navegacion";
import { useEsSuperAdministrador } from "../../administracion/hooks/useEsSuperAdministrador";

function Opcion({ icono, titulo, detalle, onClick, href, peligro = false }) {
  const contenido = (
    <>
      <span className="opcion-icono" aria-hidden="true">
        <i className={`bi ${icono}`} />
      </span>
      <span className="opcion-texto">
        <strong>{titulo}</strong>
        {detalle && <small>{detalle}</small>}
      </span>
      <i className="bi bi-chevron-right opcion-flecha" aria-hidden="true" />
    </>
  );
  const clase = `opcion-cuenta${peligro ? " peligro" : ""}`;
  return (
    <li>
      {href ? (
        <Link className={clase} href={href}>
          {contenido}
        </Link>
      ) : (
        <button type="button" className={clase} onClick={onClick}>
          {contenido}
        </button>
      )}
    </li>
  );
}

/**
 * @param {{modo: string, esAdministrador: boolean, estadoDomiciliario: string, onNavegar: (vista: string) => void,
 *   onCambiarModo: (modo: string) => void}} props
 */
export default function Cuenta({ modo, esAdministrador, estadoDomiciliario, onNavegar, onCambiarModo }) {
  const router = useRouter();
  const { perfil } = usePerfil();
  const { disponible: puedeInstalar, instalar } = useInstalacionApp();
  const esSuperAdministrador = useEsSuperAdministrador(esAdministrador);
  const otroModo = modo === MODOS.CLIENTE ? MODOS.DOMICILIARIO : MODOS.CLIENTE;
  const etiquetaDomiciliario = {
    aprobado: "Domiciliario verificado",
    pendiente: "Registro de domiciliario en revisión",
    rechazado: "Registro de domiciliario rechazado",
  }[estadoDomiciliario];

  async function cerrarSesion() {
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      window.sessionStorage.removeItem(CLAVE_ID_USUARIO);
      router.replace("/");
      router.refresh();
    }
  }

  async function reiniciarDemostracion() {
    const respuesta = await Swal.fire({
      icon: "warning",
      title: "¿Borrar los pedidos de demostración?",
      text: "Se borran de este dispositivo todos los pedidos y entregas simulados. Tu cuenta no cambia.",
      showCancelButton: true,
      confirmButtonText: "Sí, borrar",
      cancelButtonText: "Cancelar",
      reverseButtons: true,
    });
    if (respuesta.isConfirmed) await obtenerServicioPedidos().reiniciar();
  }

  return (
    <div className="vista cuenta">
      <section className="cuenta-perfil">
        <span className="avatar-grande" aria-hidden="true">
          {perfil.fotoUrl ? (
            <Image src={perfil.fotoUrl} alt="" width={72} height={72} unoptimized />
          ) : (
            perfil.nombre.trim().charAt(0).toUpperCase() || "D"
          )}
        </span>
        <div>
          <h1>{perfil.nombre || "Tu cuenta"}</h1>
          {etiquetaDomiciliario && (
            <span className={`chip-info${estadoDomiciliario === "aprobado" ? " exito" : ""}`}>
              <i className={`bi ${estadoDomiciliario === "aprobado" ? "bi-patch-check-fill" : "bi-hourglass-split"}`} aria-hidden="true" />{" "}
              {etiquetaDomiciliario}
            </span>
          )}
        </div>
      </section>

      <button type="button" className={`tarjeta-modo modo-${otroModo}`} onClick={() => onCambiarModo(otroModo)}>
        <i className={`bi ${otroModo === MODOS.DOMICILIARIO ? "bi-scooter" : "bi-bag-heart"}`} aria-hidden="true" />
        <span>
          <strong>{otroModo === MODOS.DOMICILIARIO ? "Cambiar a modo domiciliario" : "Cambiar a modo cliente"}</strong>
          <small>{otroModo === MODOS.DOMICILIARIO ? "Acepta pedidos y gana por cada entrega." : "Pide domicilios y sigue tus pedidos."}</small>
        </span>
        <i className="bi bi-arrow-left-right" aria-hidden="true" />
      </button>

      <h2 className="titulo-seccion">Tu cuenta</h2>
      <ul className="lista-opciones">
        <Opcion icono="bi-person-gear" titulo="Configuración" detalle="Perfil, seguridad, vehículo, contacto y apariencia" onClick={() => onNavegar("configuracion")} />
        <Opcion icono="bi-star" titulo="Calificaciones" detalle="Lo que opinan de ti y lo que has calificado" onClick={() => onNavegar("calificaciones")} />
        {esAdministrador && (
          <Opcion icono="bi-shield-check" titulo="Administración" detalle="Verificar domiciliarios y revisar reportes" onClick={() => onNavegar("administracion")} />
        )}
        {esSuperAdministrador && (
          <Opcion icono="bi-broadcast-pin" titulo="Central de domicilios" detalle="Pedidos, repartidores, rutas, pagos y soporte (pide verificación)" href="/central" />
        )}
        {puedeInstalar && <Opcion icono="bi-download" titulo="Instalar app" detalle="Ábrela desde la pantalla de inicio" onClick={() => void instalar()} />}
      </ul>

      <h2 className="titulo-seccion">Más</h2>
      <ul className="lista-opciones">
        <Opcion icono="bi-file-earmark-text" titulo="Términos y condiciones" href="/terminos" />
        <Opcion icono="bi-shield-lock" titulo="Política de privacidad" href="/privacidad" />
        <Opcion icono="bi-arrow-counterclockwise" titulo="Reiniciar datos de demostración" detalle="Borra los pedidos simulados de este dispositivo" onClick={reiniciarDemostracion} />
        <Opcion icono="bi-box-arrow-right" titulo="Cerrar sesión" onClick={cerrarSesion} peligro />
      </ul>
    </div>
  );
}
