// Compone el cabezal de navegaciÃ³n y las vistas del menÃº principal.
"use client";

import { useCallback, useEffect, useRef } from "react";
import Swal from "sweetalert2";
import { sincronizarIdSesion } from "../../../hooks/useSessionUserId";
import { useRedirigirViajeEnCurso } from "../hooks/useRedirigirViajeEnCurso";
import OfrecerViajes from "../../ofrecer-viajes/components/OfrecerViajes";
import MensajesView from "../../mensajes/components/MensajesView";
import "../styles/menu-principal.css";
import BuscarViajes from "../../buscar-viajes/components/BuscarViajes";
import { conversacionEsDelViaje } from "../../buscar-viajes/utils/mensajesViaje";
import AvisoSolicitudes from "./AvisoSolicitudes";
import PanelInicio from "./PanelInicio";
import SidebarMenu from "./SidebarMenu";
import { useAvisosSolicitudes } from "../hooks/useAvisosSolicitudes";
import { useMenuPrincipal } from "../hooks/useMenuPrincipal";
import { useConfirmarSalida } from "../hooks/useConfirmarSalida";
import { useAvisosMensajes } from "../../mensajes/hooks/useAvisosMensajes";
import { useAvisosCancelacion } from "../hooks/useAvisosCancelacion";
import { etiquetaDeVista } from "../constants/menuPrincipal";
import ViajeEnCurso from "../../viaje-en-curso/components/ViajeEnCurso";
import ConfiguracionGeneral from "../../configuracion/components/ConfiguracionGeneral";
import { PerfilProvider } from "../../configuracion/context/PerfilContext";
import CalificacionesView from "../../calificaciones/components/CalificacionesView";
import RankingView from "../../ranking/components/RankingView";
import AdministracionView from "../../administracion/components/AdministracionView";
import { useEsAdministrador } from "../../administracion/hooks/useEsAdministrador";


/**
 * Compone la barra lateral y las vistas del menÃº de usuario.
 * @param {{usuarioActualId: string}} props Identidad autenticada.
 * @returns Vista principal de la aplicaciÃ³n.
 */
export default function MenuPrincipal({ usuarioActualId }) {
  // La sesión es permanente: sessionStorage puede estar vacío aunque la cookie sea válida.
  // Se alinea antes de que los hijos lean el id con useSessionUserId.
  sincronizarIdSesion(usuarioActualId);

  // Renueva la cookie de sesión para que no caduque mientras se use la aplicación.
  useEffect(() => {
    void fetch("/api/sesion", { method: "POST" }).catch(() => {});
  }, []);

  // «Atrás» en el navegador no saca de la plataforma sin preguntar antes.
  useConfirmarSalida();

  const {
    vistaActiva,
    contactoInicial,
    abrirChatConUsuario,
    abrirChatDesdeViaje,
    volverAlViaje,
    viajeSeleccionado,
    setViajeSeleccionado,
    mensajeBusqueda,
    setMensajeBusqueda,
    pasajeroSeleccionado,
    setPasajeroSeleccionado,
    mensajePasajero,
    setMensajePasajero,
    irAVista,
    volver,
    vistaAnterior,
  } = useMenuPrincipal();

  // Solo muestra la sección de moderación; el backend la protege por su cuenta.
  const esAdministrador = useEsAdministrador();

  // Cuando aceptan su viaje, conductor y pasajero pasan solos a «En curso».
  useRedirigirViajeEnCurso(usuarioActualId, { vistaActiva, irAVista });

  // «En curso» informa si muestra un viaje activo; mientras lo haya, salir de la sección se confirma.
  const viajeActivoRef = useRef(false);
  const alCambiarViajeActivo = useCallback((activo) => {
    viajeActivoRef.current = activo;
  }, []);

  /**
   * Ejecuta una navegación; si sale de «En curso» con un viaje activo, antes pregunta.
   * @param {string} destino Sección a la que se va.
   * @param {() => void} navegar Acción que cambia de sección.
   */
  async function salirDeEnCursoSiConfirma(destino, navegar) {
    if (vistaActiva !== "en-curso" || destino === "en-curso" || !viajeActivoRef.current) {
      navegar();
      return;
    }
    const respuesta = await Swal.fire({
      icon: "warning",
      title: "¿Salir de «En curso»?",
      text: "Tienes un viaje activo. ¿De verdad quieres salir de esta sección? El viaje sigue activo y puedes volver desde «En Curso» en el menú.",
      showCancelButton: true,
      confirmButtonText: "Sí, salir",
      cancelButtonText: "Quedarme en el viaje",
      reverseButtons: true,
      allowOutsideClick: false,
    });
    if (respuesta.isConfirmed) navegar();
  }

  const navegarConConfirmacion = (id) => salirDeEnCursoSiConfirma(id, () => irAVista(id));

  // Los conductores reciben aviso de las solicitudes de viaje nuevas.
  const { pendientes, aviso, cerrarAviso } = useAvisosSolicitudes(usuarioActualId, () =>
    navegarConConfirmacion("buscar"),
  );

  // Todos los usuarios reciben aviso de los mensajes nuevos. No hace falta avisar si ya están
  // en Mensajes con la pestaña visible.
  const { aviso: avisoMensaje, cerrarAviso: cerrarAvisoMensaje } = useAvisosMensajes(
    usuarioActualId,
    {
      alAbrirChat: (contacto) =>
        salirDeEnCursoSiConfirma("mensajes", () => abrirChatConUsuario(contacto)),
      silenciar: () => vistaActiva === "mensajes" && document.visibilityState === "visible",
    },
  );

  // Si el conductor o el pasajero cancela, a la otra parte se le abre una ventana
  // emergente que lo informa, esté en la sección que esté (también en «En curso»).
  useAvisosCancelacion(usuarioActualId, {
    alVer: (destino) => void navegarConConfirmacion(destino),
  });

  return (
    <PerfilProvider>
      <div className="app-shell">
        <div className="menu-fondo" aria-hidden="true" />
        <SidebarMenu
          vistaActiva={vistaActiva}
          onNavigate={navegarConConfirmacion}
          solicitudesPendientes={pendientes}
          esAdministrador={esAdministrador}
        />
        <AvisoSolicitudes
          aviso={aviso}
          onCerrar={cerrarAviso}
          onVer={() => {
            cerrarAviso();
            void navegarConConfirmacion("buscar");
          }}
        />

        <AvisoSolicitudes
          aviso={avisoMensaje}
          etiquetaVer="Ver mensaje"
          desplazado={Boolean(aviso)}
          onCerrar={cerrarAvisoMensaje}
          onVer={() => {
            const contacto = avisoMensaje?.contacto;
            cerrarAvisoMensaje();
            if (contacto) {
              void salirDeEnCursoSiConfirma("mensajes", () => abrirChatConUsuario(contacto));
            }
          }}
        />

        <main className="main-content flex-grow-1 p-4">
          {vistaAnterior && (
            <div className="volver-vista-barra">
              <button
                type="button"
                className="btn-volver-vista"
                onClick={() => salirDeEnCursoSiConfirma(vistaAnterior, volver)}
                aria-label={`Volver a ${etiquetaDeVista(vistaAnterior)}`}
              >
                <i className="bi bi-arrow-left" aria-hidden="true" />
                <span>Volver a {etiquetaDeVista(vistaAnterior)}</span>
              </button>
            </div>
          )}
          <div className="bloque_contenido" style={{ minHeight: 400 }}>
            {vistaActiva === "inicio" && <PanelInicio onNavigate={irAVista} />}

            {vistaActiva === "buscar" && (
              <div className="vista">
                <BuscarViajes
                  viajeSeleccionado={viajeSeleccionado}
                  setViajeSeleccionado={setViajeSeleccionado}
                  mensajeAccion={mensajeBusqueda}
                  setMensajeAccion={setMensajeBusqueda}
                  onEnviarMensaje={abrirChatDesdeViaje}
                  onNavigate={irAVista}
                  usuarioActualId={usuarioActualId}
                />
              </div>
            )}
            {vistaActiva === "ofrecer" && (
              <OfrecerViajes
                pasajeroSeleccionado={pasajeroSeleccionado}
                setPasajeroSeleccionado={setPasajeroSeleccionado}
                mensajeAccion={mensajePasajero}
                setMensajeAccion={setMensajePasajero}
                onNavigate={irAVista}
              />
            )}

            {vistaActiva === "mensajes" && (
              <div className="vista">
                <MensajesView
                  key={contactoInicial?.id ?? "lista"}
                  usuarioActualId={usuarioActualId}
                  contactoInicial={contactoInicial}
                  viajeOrigen={conversacionEsDelViaje(viajeSeleccionado, contactoInicial) ? viajeSeleccionado : null}
                  onVolverAlViaje={volverAlViaje}
                />
              </div>
            )}

            {vistaActiva === "en-curso" && (
              <div className="vista">
                {/* Sus acciones propias (mensaje, calificar al finalizar) no piden confirmación. */}
                <ViajeEnCurso
                  onNavigate={irAVista}
                  onViajeActivo={alCambiarViajeActivo}
                  onMensajeConductor={(id, nombre) => abrirChatConUsuario({ id, nombre })}
                />

              </div>
            )}

            {vistaActiva === "calificaciones" && (
              <div className="vista">
                <CalificacionesView />
              </div>
            )}

            {vistaActiva === "ranking" && (
              <div className="vista">
                <RankingView />
              </div>
            )}

            {vistaActiva === "administracion" && esAdministrador && (
              <div className="vista">
                <AdministracionView />
              </div>
            )}

            {vistaActiva === "configuracion" && (
              <div className="vista">
                <ConfiguracionGeneral />
              </div>
            )}
          </div>
        </main>
      </div>
    </PerfilProvider>
  );
}
