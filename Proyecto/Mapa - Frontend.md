# Frontend

Aplicación Next.js 16 con React 19 y App Router. Las rutas de página y API están en `Frontend/app`; las funcionalidades de interfaz se agrupan por dominio en `Frontend/src/features`.

## Funcionalidades

- Login y registro: `src/features/login`, `src/features/register` y rutas `app/api/login` y `app/api/registro`.
- Buscar y ofrecer viajes: `src/features/buscar-viajes` y `src/features/ofrecer-viajes`.
- Mensajería: `src/features/mensajes`.
- Perfil y configuración: `src/features/configuracion` y `src/features/perfil-configuracion`.
- Viaje en curso: `src/features/viaje-en-curso`.

## Integraciones

- `src/lib/auth.ts` firma y verifica la sesión del frontend con JWT.
- `src/lib/backendApi.ts` prepara llamadas al backend.
- `src/lib/db.ts` mantiene un pool PostgreSQL directo usado por algunos flujos existentes.

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Backend]], [[Flujo - Sesión]], [[Flujo - Viajes]], [[Dominio - Mensajes]] y [[Mapa - Datos]].

