# Datos y configuración

El backend usa PostgreSQL mediante Entity Framework Core y Npgsql. Los conjuntos de entidades y sus configuraciones se registran en `Backend/Data/AppDbContext.cs` y `Backend/Data/Configurations`.

## Configuración relevante

- Backend: `ConnectionStrings:Supabase`.
- Sesión del frontend: `SESSION_SECRET`.
- Llamadas frontend-backend: `VITE_API_URL` e `INTERNAL_API_KEY`.

El frontend no se conecta a PostgreSQL: todo acceso a datos pasa por la API.

No guardes valores secretos en estas notas. `Frontend/README_BASE_DATOS.md` documenta el despliegue.

## Entidades persistidas

[[Dominio - Usuario]], [[Dominio - Viaje]], [[Dominio - Reserva]], [[Dominio - Vehículo]] y [[Dominio - Mensajes]].

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Backend]] y [[Mapa - Frontend]].

