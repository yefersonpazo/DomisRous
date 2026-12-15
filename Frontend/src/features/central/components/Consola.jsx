"use client";

// Consola de la central: menú lateral, barra con el estado de la verificación y la sección activa.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAhora } from "../../pedidos/hooks/usePedidos";
import { estaActivo } from "../../pedidos/dominio/estados";
import { alertasDePedido } from "../dominio/operacion";
import { SECCIONES } from "../constants/secciones";
import { useDatosCentral } from "../hooks/useDatosCentral";
import Tablero from "./Tablero";
import PedidosCentral from "./PedidosCentral";
import NuevoPedidoCentral from "./NuevoPedidoCentral";
import DetallePedidoCentral from "./DetallePedidoCentral";
import SeguimientoCentral from "./SeguimientoCentral";
import RutasCentral from "./RutasCentral";
import RepartidoresCentral from "./RepartidoresCentral";
import UsuariosCentral from "./UsuariosCentral";
import SoporteCentral from "./SoporteCentral";
import NotificacionesCentral from "./NotificacionesCentral";
import PagosCentral from "./PagosCentral";
import PromocionesCentral from "./PromocionesCentral";
import CalidadCentral from "./CalidadCentral";
import ReportesCentral from "./ReportesCentral";
import BitacoraCentral from "./BitacoraCentral";

function restante(ms) {
  const segundos = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

/**
 * @param {{usuarioId: string, nombre: string, expira: number, maximo: number, onBloquear: () => void, onCaducada: () => void}} props
 */
export default function Consola({ usuarioId, nombre, expira, maximo, onBloquear, onCaducada }) {
  const [seccion, setSeccion] = useState("tablero");
  const [pedidoAbierto, setPedidoAbierto] = useState(null);
  const [menuAbierto, setMenuAbierto] = useState(false);
  // Si el servidor responde que la central está bloqueada (p. ej. por inactividad), se pide verificar de nuevo.
  const datos = useDatosCentral({ onBloqueada: onCaducada });
  const ahora = useAhora(1000);

  const alertas = useMemo(
    () => datos.pedidos.filter((p) => estaActivo(p.estado) && alertasDePedido(p, ahora).length > 0).length,
    [datos.pedidos, ahora],
  );
  const reclamosAbiertos = datos.central?.reclamos.filter((r) => r.estado !== "resuelto").length ?? 0;
  const insignias = { pedidos: alertas, soporte: reclamosAbiertos };

  const ctx = {
    ...datos,
    ahora,
    usuarioId,
    abrirPedido: setPedidoAbierto,
    ir: (id) => {
      setSeccion(id);
      setMenuAbierto(false);
      window.scrollTo({ top: 0 });
    },
  };

  function contenido() {
    if (datos.cargando) return <p role="status">Cargando la central…</p>;
    if (datos.error) return <div className="alert alert-danger">{datos.error}</div>;
    switch (seccion) {
      case "tablero":
        return <Tablero ctx={ctx} />;
      case "pedidos":
        return <PedidosCentral ctx={ctx} />;
      case "nuevo":
        return <NuevoPedidoCentral ctx={ctx} />;
      case "mapa":
        return <SeguimientoCentral ctx={ctx} />;
      case "rutas":
        return <RutasCentral ctx={ctx} />;
      case "repartidores":
        return <RepartidoresCentral ctx={ctx} />;
      case "usuarios":
        return <UsuariosCentral ctx={ctx} />;
      case "soporte":
        return <SoporteCentral ctx={ctx} />;
      case "notificaciones":
        return <NotificacionesCentral ctx={ctx} />;
      case "pagos":
        return <PagosCentral ctx={ctx} />;
      case "promociones":
        return <PromocionesCentral ctx={ctx} />;
      case "calidad":
        return <CalidadCentral ctx={ctx} />;
      case "reportes":
        return <ReportesCentral ctx={ctx} />;
      case "bitacora":
        return <BitacoraCentral ctx={ctx} />;
      default:
        return null;
    }
  }

  const grupos = [...new Set(SECCIONES.map((s) => s.grupo))];
  const actual = SECCIONES.find((s) => s.id === seccion);
  const pedido = pedidoAbierto ? datos.pedidos.find((p) => p.id === pedidoAbierto) : null;

  return (
    <div className={`central${menuAbierto ? " menu-abierto" : ""}`}>
      <a className="visually-hidden-focusable" href="#central-contenido">Saltar al contenido</a>
      <aside className="central-menu" aria-label="Secciones de la central">
        <div className="central-marca">
          <i className="bi bi-broadcast-pin" aria-hidden="true" />
          <span>
            <strong>DomisRous</strong>
            <small>Central de domicilios</small>
          </span>
        </div>
        <nav>
          {grupos.map((grupo) => (
            <div key={grupo} className="central-menu-grupo">
              <span className="central-menu-titulo">{grupo}</span>
              <ul>
                {SECCIONES.filter((s) => s.grupo === grupo).map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={seccion === s.id ? "activo" : ""}
                      aria-current={seccion === s.id ? "page" : undefined}
                      onClick={() => ctx.ir(s.id)}
                    >
                      <i className={`bi ${s.icono}`} aria-hidden="true" />
                      <span>{s.etiqueta}</span>
                      {insignias[s.id] > 0 && (
                        <span className="central-insignia" aria-label={`${insignias[s.id]} pendientes`}>{insignias[s.id]}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      {menuAbierto && <button type="button" className="central-velo" aria-label="Cerrar menú" onClick={() => setMenuAbierto(false)} />}

      <div className="central-cuerpo">
        <header className="central-barra">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary central-boton-menu"
            aria-expanded={menuAbierto}
            onClick={() => setMenuAbierto((v) => !v)}
          >
            <i className="bi bi-list" aria-hidden="true" />
            <span className="visually-hidden">Menú</span>
          </button>
          <strong className="central-barra-titulo">{actual?.etiqueta}</strong>
          <span className="central-sesion" title="La central se bloquea tras 15 minutos sin actividad y exige verificarte de nuevo cada 8 horas.">
            <i className="bi bi-shield-lock-fill" aria-hidden="true" />
            <span className="d-none d-md-inline">{nombre} · </span>
            <span>Verificación: {restante(expira - ahora)}</span>
            {maximo - ahora < 30 * 60 * 1000 && <span className="text-danger"> · reverifica en {restante(maximo - ahora)}</span>}
          </span>
          <Link href="/menu" className="btn btn-sm btn-outline-secondary">
            <i className="bi bi-box-arrow-left" aria-hidden="true" />
            <span className="d-none d-lg-inline ms-1">App</span>
          </Link>
          <button type="button" className="btn btn-sm btn-dark" onClick={onBloquear}>
            <i className="bi bi-lock-fill" aria-hidden="true" />
            <span className="d-none d-sm-inline ms-1">Bloquear</span>
          </button>
        </header>
        <main id="central-contenido" className="central-contenido" tabIndex={-1}>
          {contenido()}
        </main>
      </div>

      {pedido && <DetallePedidoCentral key={pedido.id} pedido={pedido} ctx={ctx} onCerrar={() => setPedidoAbierto(null)} />}
    </div>
  );
}
