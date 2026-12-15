"use client";

// Armazón de DomisRous: barras de navegación, modo (cliente o domiciliario) y la vista activa.
import { useEffect } from "react";
import { sincronizarIdSesion } from "../../../hooks/useSessionUserId";
import { PerfilProvider, usePerfil } from "../../configuracion/context/PerfilContext";
import { useEsAdministrador } from "../../administracion/hooks/useEsAdministrador";
import { useAvisosMensajes } from "../../mensajes/hooks/useAvisosMensajes";
import { useConsultaPedidos, useSimulacionPedidos } from "../../pedidos/hooks/usePedidos";
import { estaActivo } from "../../pedidos/dominio/estados";
import { useVerificacionDomiciliario, descripcionVehiculo } from "../../vehiculo/hooks/useVerificacionDomiciliario";
import MensajesView from "../../mensajes/components/MensajesView";
import ConfiguracionGeneral from "../../configuracion/components/ConfiguracionGeneral";
import CalificacionesView from "../../calificaciones/components/CalificacionesView";
import AdministracionView from "../../administracion/components/AdministracionView";
import InicioCliente from "../../cliente/components/InicioCliente";
import NuevoPedido from "../../cliente/components/NuevoPedido";
import MisPedidos from "../../cliente/components/MisPedidos";
import DetallePedido from "../../cliente/components/DetallePedido";
import AccesoDomiciliario from "../../domiciliario/components/AccesoDomiciliario";
import PedidosDisponibles from "../../domiciliario/components/PedidosDisponibles";
import EntregaActiva from "../../domiciliario/components/EntregaActiva";
import Ganancias from "../../domiciliario/components/Ganancias";
import { useConfirmarSalida } from "../hooks/useConfirmarSalida";
import { guardarModo, useModo } from "../hooks/useModo";
import { useNavegacion } from "../hooks/useNavegacion";
import { useAvisosPedidos } from "../hooks/useAvisosPedidos";
import { MODOS, VISTA_INICIAL, etiquetaDeVista, modoDeVista } from "../constants/navegacion";
import { BarraInferior, BarraSuperior } from "./Barras";
import AvisoFlotante from "./AvisoFlotante";
import Cuenta from "./Cuenta";
import "../styles/plataforma.css";
import "../../pedidos/styles/pedidos.css";

function Plataforma({ usuarioActualId }) {
  const modo = useModo();
  const nav = useNavegacion(VISTA_INICIAL[MODOS.CLIENTE]);
  const { perfil } = usePerfil();
  const esAdministrador = useEsAdministrador();
  const verificacion = useVerificacionDomiciliario();
  const usuario = { id: String(usuarioActualId), nombre: perfil.nombre };
  const domiciliario = { ...usuario, vehiculo: descripcionVehiculo(verificacion.vehiculo) || "Moto" };

  useSimulacionPedidos();

  // El modo se guarda en el dispositivo (y puede cambiar desde otra pestaña): si la vista
  // abierta es del otro modo, se pasa a la vista inicial del modo actual.
  const { reiniciar } = nav;
  const modoDeLaVista = modoDeVista(nav.vista);
  useEffect(() => {
    if (modoDeLaVista && modoDeLaVista !== modo) reiniciar(VISTA_INICIAL[modo]);
  }, [modo, modoDeLaVista, reiniciar]);

  function cambiarModo(nuevo) {
    guardarModo(nuevo);
    reiniciar(VISTA_INICIAL[nuevo]);
  }

  /** Navega; si la vista es del otro modo, cambia de modo a la vez. */
  function navegar(vista, parametro = null) {
    const modoVista = modoDeVista(vista);
    if (modoVista && modoVista !== modo) {
      guardarModo(modoVista);
      reiniciar(vista, parametro);
      return;
    }
    nav.irA(vista, parametro);
  }

  // Insignias: pedidos en curso del cliente y entrega activa del domiciliario.
  const { datos: resumen } = useConsultaPedidos(`resumen:${usuario.id}`, async (s) => {
    const [mios, activa] = await Promise.all([s.misPedidos(usuario.id), s.entregaActiva(usuario.id)]);
    return { enCurso: mios.filter((p) => estaActivo(p.estado)).length, entregaActiva: Boolean(activa) };
  });
  const insignias = { pedidos: resumen?.enCurso ?? 0, entrega: resumen?.entregaActiva ?? false };

  const { aviso: avisoPedido, cerrarAviso: cerrarAvisoPedido } = useAvisosPedidos(usuario.id, {
    silenciar: (idPedido) => nav.vista === "pedido" && nav.parametro === idPedido && document.visibilityState === "visible",
  });

  const { aviso: avisoMensaje, cerrarAviso: cerrarAvisoMensaje } = useAvisosMensajes(usuario.id, {
    alAbrirChat: (contacto) => navegar("mensajes", contacto?.id ? `${contacto.id}|${contacto.nombre}` : null),
    silenciar: () => nav.vista === "mensajes" && document.visibilityState === "visible",
  });

  const contactoMensajes = (() => {
    if (nav.vista !== "mensajes" || !nav.parametro) return null;
    const [id, ...nombre] = nav.parametro.split("|");
    return { id, nombre: nombre.join("|") };
  })();

  const conAcceso = (contenido) => <AccesoDomiciliario verificacion={verificacion}>{contenido}</AccesoDomiciliario>;

  function vistaActual() {
    switch (nav.vista) {
      case "inicio":
        return (
          <InicioCliente
            usuario={usuario}
            onPedir={(tipo) => navegar("pedir", tipo ?? null)}
            onAbrirPedido={(id) => navegar("pedido", id)}
            onVerPedidos={() => navegar("pedidos")}
            onRepetir={(id) => navegar("pedir", `repetir-${id}`)}
            onModoDomiciliario={() => cambiarModo(MODOS.DOMICILIARIO)}
          />
        );
      case "pedir":
        return (
          <NuevoPedido
            key={nav.parametro ?? "nuevo"}
            usuario={usuario}
            parametro={nav.parametro}
            onCreado={(pedido) => navegar("pedido", pedido.id)}
            onCancelar={() => (nav.anterior ? nav.volver() : navegar("inicio"))}
          />
        );
      case "pedidos":
        return <MisPedidos usuario={usuario} onAbrir={(id) => navegar("pedido", id)} onPedir={() => navegar("pedir")} />;
      case "pedido":
        return (
          <DetallePedido
            key={nav.parametro}
            idPedido={nav.parametro}
            usuario={usuario}
            onRepetir={(id) => navegar("pedir", `repetir-${id}`)}
            onVolver={() => navegar("pedidos")}
          />
        );
      case "disponibles":
        return conAcceso(<PedidosDisponibles domiciliario={domiciliario} onIrAEntrega={() => navegar("entrega")} />);
      case "entrega":
        return conAcceso(<EntregaActiva domiciliario={domiciliario} onVerDisponibles={() => navegar("disponibles")} />);
      case "ganancias":
        return conAcceso(<Ganancias domiciliario={domiciliario} onVerDisponibles={() => navegar("disponibles")} />);
      case "mensajes":
        return (
          <div className="vista">
            <MensajesView key={contactoMensajes?.id ?? "lista"} usuarioActualId={usuario.id} contactoInicial={contactoMensajes} />
          </div>
        );
      case "cuenta":
        return (
          <Cuenta
            modo={modo}
            esAdministrador={esAdministrador}
            estadoDomiciliario={verificacion.estado}
            onNavegar={navegar}
            onCambiarModo={cambiarModo}
          />
        );
      case "configuracion":
        return (
          <div className="vista">
            <ConfiguracionGeneral />
          </div>
        );
      case "calificaciones":
        return (
          <div className="vista">
            <CalificacionesView />
          </div>
        );
      case "administracion":
        return esAdministrador ? (
          <div className="vista">
            <AdministracionView />
          </div>
        ) : null;
      default:
        return null;
    }
  }

  return (
    <div className="plataforma" data-modo={modo}>
      <a className="visually-hidden-focusable" href="#contenido">
        Saltar al contenido
      </a>
      <BarraSuperior modo={modo} vista={nav.vista} insignias={insignias} onNavegar={navegar} onCambiarModo={cambiarModo} />

      <AvisoFlotante
        aviso={avisoPedido}
        variante={avisoPedido?.titulo.endsWith("Entregado") ? "exito" : "info"}
        etiquetaVer="Ver pedido"
        onCerrar={cerrarAvisoPedido}
        onVer={() => {
          const id = avisoPedido?.idPedido;
          cerrarAvisoPedido();
          if (id) navegar("pedido", id);
        }}
      />
      <AvisoFlotante
        aviso={avisoMensaje}
        nivel={avisoPedido ? 1 : 0}
        etiquetaVer="Responder"
        onCerrar={cerrarAvisoMensaje}
        onVer={() => {
          const contacto = avisoMensaje?.contacto;
          cerrarAvisoMensaje();
          if (contacto) navegar("mensajes", `${contacto.id}|${contacto.nombre}`);
        }}
      />

      <main id="contenido" className="plataforma-contenido" tabIndex={-1}>
        {nav.anterior && (
          <button type="button" className="boton-volver" onClick={nav.volver}>
            <i className="bi bi-arrow-left" aria-hidden="true" />
            <span>{etiquetaDeVista(nav.anterior)}</span>
          </button>
        )}
        {vistaActual()}
      </main>

      <BarraInferior modo={modo} vista={nav.vista} insignias={insignias} onNavegar={navegar} />
    </div>
  );
}

/**
 * Entrada de la plataforma para un usuario con sesión.
 * @param {{usuarioActualId: string}} props Identidad verificada por el servidor (la cookie).
 */
export default function AppDomicilios({ usuarioActualId }) {
  // La sesión es permanente: sessionStorage puede estar vacío aunque la cookie sea válida.
  sincronizarIdSesion(usuarioActualId);

  // Renueva la cookie de sesión para que no caduque mientras se use la aplicación.
  useEffect(() => {
    void fetch("/api/sesion", { method: "POST" }).catch(() => {});
  }, []);

  // «Atrás» en el navegador no saca de la plataforma sin preguntar antes.
  useConfirmarSalida();

  return (
    <PerfilProvider>
      <Plataforma usuarioActualId={usuarioActualId} />
    </PerfilProvider>
  );
}
