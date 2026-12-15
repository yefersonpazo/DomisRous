# DomisRous

DomisRous es una aplicación Next.js de domicilios y mandados punto a punto en
Valledupar. Un cliente pide que se recoja algo en un barrio y se entregue en
otro, y un domiciliario aprobado lo acepta y lo lleva. La misma cuenta puede
pedir (modo **Pedir**) y, si su vehículo está verificado, repartir (modo
**Repartir**).

El proyecto utiliza **App Router**: las rutas viven en `app/`, y la interfaz y
las reglas de cada dominio se organizan en `src/features/`.

## Estructura

```text
Frontend/
├── app/                         # Rutas de página y endpoints HTTP de Next.js
│   ├── api/                     # Proxy autenticado hacia el backend (login, registro,
│   │                            # mensajes, vehiculo, perfil, admin, reportes...)
│   ├── menu/                    # Página protegida: la plataforma
│   ├── register/                # Registro con correo o con Google
│   ├── terminos/ privacidad/    # Textos legales
│   ├── layout.tsx               # Layout raíz, fuente, metadatos y tema
│   └── page.tsx                 # Inicio de sesión
├── src/
│   ├── features/
│   │   ├── plataforma/          # Armazón: barras, cambio de modo, navegación, Cuenta
│   │   ├── pedidos/             # Dominio de pedidos, servicio de datos y piezas comunes
│   │   ├── cliente/             # Inicio, pedir en 3 pasos, mis pedidos y seguimiento
│   │   ├── domiciliario/        # Disponibles, entrega activa y ganancias
│   │   ├── vehiculo/            # Registro y verificación del domiciliario
│   │   ├── administracion/      # Verificación de domiciliarios y reportes
│   │   ├── mensajes/ calificaciones/ reportes/ perfil-publico/
│   │   ├── configuracion/       # Perfil, seguridad, vehículo, teléfonos y apariencia
│   │   ├── login/ register/ legal/
│   ├── components/              # Piezas compartidas (Marca, pantalla de carga...)
│   ├── hooks/                   # Hooks compartidos entre features
│   └── lib/                     # API del backend, sesión, tema, tiempo real, PWA
├── public/                      # Íconos, service worker y barrios de Valledupar
└── tests/                       # Pruebas con node:test
```

### Datos de pedidos

Los pedidos y los datos de la central se guardan en la base de datos a través
de la API. El navegador llama a las rutas de Next.js `/api/pedidos/*` (cliente
y domiciliario) y `/api/central/operacion/*` (central de domicilios); estas
solo dejan pasar las rutas de su lista blanca (`src/lib/proxyListaBlanca.ts`)
y ponen el id del usuario o del administrador a partir de la sesión, nunca
del navegador. Los cambios llegan por tiempo real (evento `PedidoActualizado`)
y, como respaldo, con una consulta periódica mientras la pestaña está visible.

Para ver el modo **Repartir** hace falta un registro de domiciliario aprobado
por un administrador (eso sí usa la API real `/api/vehiculo`).

### Organización dentro de una feature

- `components/`: componentes visuales del dominio.
- `hooks/`: estado y comportamiento de interfaz reutilizable.
- `dominio/` y `servicios/`: reglas puras y acceso a datos, cuando aplica.
- `types/` y `validations/`: tipos y validación de entrada.
- `constants/`, `utils/` y `styles/`: datos de referencia, funciones auxiliares
  y estilos propios del dominio.

## Desarrollo

Desde esta carpeta:

```bash
npm run dev
```

Para verificar el proyecto:

```bash
npm run lint
npm test
npm run build
```
