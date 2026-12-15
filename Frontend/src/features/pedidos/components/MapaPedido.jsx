"use client";

// Mapa del pedido: punto de recogida (A), de entrega (B) y, si va en camino, el domiciliario.
// Se importa con next/dynamic y ssr:false (ver MapaPedidoDiferido): Leaflet necesita `window`.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { CENTRO_VALLEDUPAR } from "../dominio/geo";

const crearPin = (clase, letra) =>
  L.divIcon({
    className: "",
    html: `<div class="mapa-pin ${clase}"><span>${letra}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });

const PIN_RECOGIDA = crearPin("pin-recogida", "A");
const PIN_ENTREGA = crearPin("pin-entrega", "B");
const ICONO_DOMICILIARIO = L.divIcon({
  className: "",
  html: '<div class="mapa-domiciliario"><i class="bi bi-scooter"></i></div>',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

/** Encuadra A y B cuando cambian. */
function Encuadre({ recogida, entrega }) {
  const mapa = useMap();
  const clave = `${recogida?.join(",")}|${entrega?.join(",")}`;
  useEffect(() => {
    const puntos = [recogida, entrega].filter(Boolean);
    if (puntos.length === 2) mapa.fitBounds(puntos, { padding: [48, 48], maxZoom: 16 });
    else if (puntos.length === 1) mapa.setView(puntos[0], 15);
    // `clave` resume las coordenadas: solo se reencuadra si cambian de verdad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, clave]);
  return null;
}

/**
 * @param {{recogida: [number, number]|null, entrega: [number, number]|null, domiciliario?: [number, number]|null,
 *   etiquetaRecogida?: string, etiquetaEntrega?: string, alto?: number}} props
 */
export default function MapaPedido({ recogida, entrega, domiciliario = null, etiquetaRecogida, etiquetaEntrega, alto = 260 }) {
  return (
    <MapContainer
      center={recogida ?? CENTRO_VALLEDUPAR}
      zoom={14}
      scrollWheelZoom={false}
      className="mapa-pedido"
      style={{ height: alto }}
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadre recogida={recogida} entrega={entrega} />
      {recogida && entrega && (
        <Polyline positions={[recogida, entrega]} pathOptions={{ color: "#c2410c", weight: 4, dashArray: "8 10", opacity: 0.85 }} />
      )}
      {recogida && (
        <Marker position={recogida} icon={PIN_RECOGIDA}>
          {etiquetaRecogida && <Tooltip direction="top" offset={[0, -30]}>{etiquetaRecogida}</Tooltip>}
        </Marker>
      )}
      {entrega && (
        <Marker position={entrega} icon={PIN_ENTREGA}>
          {etiquetaEntrega && <Tooltip direction="top" offset={[0, -30]}>{etiquetaEntrega}</Tooltip>}
        </Marker>
      )}
      {domiciliario && <Marker position={domiciliario} icon={ICONO_DOMICILIARIO} zIndexOffset={1000} />}
    </MapContainer>
  );
}
