# Frontend

Aplicación Next.js 16 con React 19 y App Router. Las rutas de página y API están en `Frontend/app`; las funcionalidades de interfaz se agrupan por dominio en `Frontend/src/features`.

La interfaz es la de una plataforma de domicilios punto a punto: el cliente pide que se recoja algo en un barrio y se entregue en otro, y un domiciliario aprobado lo acepta y lo lleva. Una misma cuenta tiene dos modos, **Pedir** (cliente) y **Repartir** (domiciliario), que se cambian desde la barra superior.

## Funcionalidades

- Plataforma: `src/features/plataforma`. Es el armazón de `/menu`, con barra superior, pestañas inferiores en el celular, cambio de modo, historial de vistas, avisos y Cuenta.
- Pedidos: `src/features/pedidos`.
  - `dominio/` guarda las reglas puras: estados, tarifa, validación del pedido y simulación.
  - `servicios/` es la capa de datos.
  - `hooks/` y `components/` son piezas compartidas, como la tarjeta, el mapa y la línea de tiempo.
- Cliente: `src/features/cliente` (inicio, pedir en tres pasos, mis pedidos y detalle con seguimiento).
- Domiciliario: `src/features/domiciliario` (acceso con verificación, pedidos disponibles, entrega activa y ganancias).
- Vehículo y verificación del domiciliario: `src/features/vehiculo`, que usa la API real `/api/vehiculo`. Un administrador aprueba el registro desde `src/features/administracion`.
- Login y registro: `src/features/login`, `src/features/register` y rutas `app/api/login` y `app/api/registro`.
- Mensajería: `src/features/mensajes`. Desde una conversación se abre el perfil público (`src/features/perfil-publico`).
- Configuración, calificaciones y reportes: `src/features/configuracion`, `src/features/calificaciones` y `src/features/reportes`.
- Textos legales: `src/features/legal`. Son borradores que debe revisar un abogado.

## Datos de pedidos: simulados por ahora

El backend todavía no tiene el modelo de pedidos (fases 1 a 3). Hasta entonces, `src/features/pedidos/servicios/servicioPedidos.js` guarda los pedidos en `localStorage` (`domisrous:pedidos:v1`) y simula clientes y domiciliarios. La interfaz lo indica como «Modo demostración».

Las pantallas solo usan el contrato asíncrono del servicio: `crear`, `cancelar`, `aceptar`, `recoger`, `entregar`, `suscribir` y los demás métodos. Cuando exista la API, se reemplaza la implementación en `servicios/index.js` sin tocar las vistas.

## Integraciones

- `src/lib/auth.ts` firma y verifica la sesión del frontend con JWT.
- `src/lib/backendApi.ts` prepara llamadas al backend.
- El frontend no accede a PostgreSQL directamente: todos los datos pasan por la API.

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Backend]], [[Flujo - Sesión]], [[Dominio - Mensajes]] y [[Mapa - Datos]].
