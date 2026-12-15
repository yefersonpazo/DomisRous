"use client";

// Inicio del cliente: pedir rápido por tipo de mandado y seguir lo que está en curso.
import { estaActivo, ESTADOS } from "../../pedidos/dominio/estados";
import { TIPOS_PEDIDO } from "../../pedidos/dominio/pedido";
import { useAhora, useMisPedidos } from "../../pedidos/hooks/usePedidos";
import { TarjetaPedido } from "../../pedidos/components/PiezasPedido";

const PASOS = [
  { icono: "bi-pencil-square", titulo: "Cuéntanos qué y a dónde", texto: "Recogida, entrega y lo que llevamos." },
  { icono: "bi-person-check", titulo: "Un domiciliario lo toma", texto: "Ves quién es y por dónde va." },
  { icono: "bi-house-check", titulo: "Llega a la puerta", texto: "Pagas al recibir y calificas el servicio." },
];

function saludo() {
  const hora = new Date().getHours();
  return hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
}

/**
 * @param {{usuario: {id: string, nombre: string}, onPedir: (tipo?: string) => void, onAbrirPedido: (id: string) => void,
 *   onVerPedidos: () => void, onRepetir: (id: string) => void, onModoDomiciliario: () => void}} props
 */
export default function InicioCliente({ usuario, onPedir, onAbrirPedido, onVerPedidos, onRepetir, onModoDomiciliario }) {
  const { datos: pedidos } = useMisPedidos(usuario.id);
  const ahora = useAhora(30_000);
  const activos = (pedidos ?? []).filter((p) => estaActivo(p.estado));
  const recientes = (pedidos ?? []).filter((p) => p.estado === ESTADOS.ENTREGADO).slice(0, 3);
  const primerNombre = usuario.nombre.trim().split(/\s+/)[0];

  return (
    <div className="vista inicio-cliente">
      <section className="hero-pedir" aria-labelledby="titulo-hero">
        <p className="hero-saludo" suppressHydrationWarning>
          {saludo()}
          {primerNombre ? `, ${primerNombre}` : ""} 👋
        </p>
        <h1 id="titulo-hero">¿Qué te llevamos hoy?</h1>
        <p className="hero-texto">Mandados de barrio a barrio en Valledupar. Tú pides, nosotros vamos.</p>
        <button type="button" className="btn btn-light btn-hero" onClick={() => onPedir()}>
          <i className="bi bi-search" aria-hidden="true" />
          <span>¿Qué necesitas enviar?</span>
        </button>
        <i className="bi bi-scooter hero-ilustracion" aria-hidden="true" />
      </section>

      <section aria-labelledby="titulo-tipos">
        <h2 className="titulo-seccion" id="titulo-tipos">
          Pide en un toque
        </h2>
        <div className="rejilla-tipos">
          {TIPOS_PEDIDO.map((tipo) => (
            <button key={tipo.id} type="button" className="tile-tipo" onClick={() => onPedir(tipo.id)}>
              <span className="tile-icono" aria-hidden="true">
                <i className={`bi ${tipo.icono}`} />
              </span>
              <strong>{tipo.etiqueta}</strong>
            </button>
          ))}
        </div>
      </section>

      {activos.length > 0 && (
        <section aria-labelledby="titulo-curso">
          <div className="titulo-con-accion">
            <h2 className="titulo-seccion" id="titulo-curso">
              En curso <span className="contador">{activos.length}</span>
            </h2>
            <button type="button" className="btn btn-link btn-sm" onClick={onVerPedidos}>
              Ver todos
            </button>
          </div>
          <div className="lista-pedidos">
            {activos.slice(0, 3).map((pedido) => (
              <TarjetaPedido key={pedido.id} pedido={pedido} ahora={ahora} onAbrir={() => onAbrirPedido(pedido.id)} />
            ))}
          </div>
        </section>
      )}

      {recientes.length > 0 && (
        <section aria-labelledby="titulo-recientes">
          <h2 className="titulo-seccion" id="titulo-recientes">
            Pedir de nuevo
          </h2>
          <ul className="lista-repetir">
            {recientes.map((pedido) => (
              <li key={pedido.id}>
                <div>
                  <strong>{pedido.descripcion}</strong>
                  <span>{pedido.codigo}</span>
                </div>
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onRepetir(pedido.id)}>
                  <i className="bi bi-arrow-repeat" aria-hidden="true" /> Repetir
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activos.length === 0 && (
        <section className="como-funciona" aria-labelledby="titulo-como">
          <h2 className="titulo-seccion" id="titulo-como">
            Así funciona
          </h2>
          <ol>
            {PASOS.map((paso) => (
              <li key={paso.titulo}>
                <span aria-hidden="true">
                  <i className={`bi ${paso.icono}`} />
                </span>
                <div>
                  <strong>{paso.titulo}</strong>
                  <p>{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="banner-repartir" aria-labelledby="titulo-repartir">
        <div>
          <h2 id="titulo-repartir">¿Tienes moto o bicicleta?</h2>
          <p>Reparte con DomisRous en tus horas libres y gana por cada entrega.</p>
        </div>
        <button type="button" className="btn btn-tinta" onClick={onModoDomiciliario}>
          Quiero repartir <i className="bi bi-arrow-right" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
