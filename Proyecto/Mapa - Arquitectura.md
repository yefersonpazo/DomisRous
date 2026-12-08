# Arquitectura

Cozymov está compuesto por una interfaz web, una API y una base de datos:

`Navegador -> [[Mapa - Frontend]] -> [[Mapa - Backend]] -> [[Mapa - Datos]]`

El frontend está en `Frontend/` y usa Next.js App Router. El backend está en `Backend/` y expone controladores ASP.NET Core. Entity Framework Core accede a PostgreSQL.

## Módulos conectados

- [[Flujo - Sesión]] describe la sesión y la autenticación del frontend.
- [[Flujo - Viajes]] describe los viajes y las reservas.
- [[Dominio - Usuario]] conecta la identidad con las demás funciones.
- [[Dominio - Viaje]] y [[Dominio - Reserva]] representan el flujo principal.
- [[Dominio - Vehículo]] y [[Dominio - Mensajes]] describen otros dominios funcionales.

## Archivos de referencia

- Frontend: `Frontend/app`, `Frontend/src/features` y `Frontend/src/lib`.
- Backend: `Backend/Program.cs`, `Backend/Controllers`, `Backend/Models` y `Backend/Data`.

