"use client";

// Mapa de la central: todos los pedidos abiertos (A y B), dónde va cada repartidor y, en la
// sección de rutas, el recorrido optimizado numerado. Solo en el navegador (ver MapaOperacionDiferido).
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Fragment, useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { CENTRO_VALLEDUPAR } from "../../pedidos/dominio/geo";

const pin = (clase, texto) =>
  L.divIcon({ className: "", html: `<div class="mapa-pin ${clase}"><span>${texto}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30] });
const ICONO_REPARTIDOR = L.divIcon({
  className: "",
  html: '<div class="mapa-domiciliario"><i class="bi bi-scooter"></i></div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const COLOR_ESTADO = { buscando: "#b45309", asignado: "#c2410c", "en-camino": "#15803d" };

function Encuadre({ puntos }) {
  const mapa = useMap();
  const clave = puntos.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (puntos.length > 1) mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 16 });
    else if (puntos.length === 1) mapa.setView(puntos[0], 15);
    // `clave` resume los puntos: solo se reencuadra si cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, clave]);
  return null;
}

/**
 * @param {{pedidos?: {id: string, codigo: string, estado: string, a: [number, number]|null, b: [number, number]|null,
 *   repartidor: [number, number]|null, nombreRepartidor?: string}[], ruta?: {coord: [number, number], etiqueta: string, tipo: string}[],
 *   inicioRuta?: [number, number]|null, onSeleccionar?: (id: string) => void, alto?: number, encuadrar?: string}} props
 */
export default function MapaOperacion({ pedidos = [], ruta = [], inicioRuta = null, onSeleccionar, alto = 520, encuadrar = "" }) {
  const puntos = ruta.length
    ? [inicioRuta, ...ruta.map((r) => r.coord)].filter(Boolean)
    : pedidos.flatMap((p) => [p.a, p.b]).filter(Boolean);
  return (
    <MapContainer center={CENTRO_VALLEDUPAR} zoom={13} scrollWheelZoom className="mapa-pedido" style={{ height: alto }} attributionControl>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Encuadre key={encuadrar} puntos={puntos} />

      {pedidos.map((p) => (
        <Fragment key={p.id}>
          {p.a && p.b && (
            <Polyline positions={[p.a, p.b]} pathOptions={{ color: COLOR_ESTADO[p.estado] ?? "#6b625b", weight: 3, dashArray: "6 8", opacity: 0.8 }} eventHandlers={{ click: () => onSeleccionar?.(p.id) }} />
          )}
          {p.a && (
            <Marker position={p.a} icon={pin("pin-recogida", "A")} eventHandlers={{ click: () => onSeleccionar?.(p.id) }}>
              <Tooltip direction="top" offset={[0, -28]}>{p.codigo} · recogida</Tooltip>
            </Marker>
          )}
          {p.b && (
            <Marker position={p.b} icon={pin("pin-entrega", "B")} eventHandlers={{ click: () => onSeleccionar?.(p.id) }}>
              <Tooltip direction="top" offset={[0, -28]}>{p.codigo} · entrega</Tooltip>
            </Marker>
          )}
          {p.repartidor && (
            <Marker position={p.repartidor} icon={ICONO_REPARTIDOR} zIndexOffset={1000} eventHandlers={{ click: () => onSeleccionar?.(p.id) }}>
              <Tooltip direction="top" offset={[0, -16]}>{p.nombreRepartidor ?? "Repartidor"} · {p.codigo}</Tooltip>
            </Marker>
          )}
        </Fragment>
      ))}

      {ruta.length > 0 && (
        <>
          <Polyline positions={[inicioRuta, ...ruta.map((r) => r.coord)].filter(Boolean)} pathOptions={{ color: "#c2410c", weight: 4, opacity: 0.9 }} />
          {inicioRuta && <Marker position={inicioRuta} icon={ICONO_REPARTIDOR} zIndexOffset={1000} />}
          {ruta.map((r, i) => (
            <Marker key={`${r.etiqueta}-${i}`} position={r.coord} icon={pin(r.tipo === "recogida" ? "pin-recogida" : "pin-entrega", String(i + 1))}>
              <Tooltip direction="top" offset={[0, -28]}>{i + 1}. {r.etiqueta}</Tooltip>
            </Marker>
          ))}
        </>
      )}
    </MapContainer>
  );
}
