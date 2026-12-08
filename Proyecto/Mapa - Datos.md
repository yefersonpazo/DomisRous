# Datos y configuración

El backend usa PostgreSQL mediante Entity Framework Core y Npgsql. Los conjuntos de entidades y sus configuraciones se registran en `Backend/Data/AppDbContext.cs` y `Backend/Data/Configurations`.

## Configuración relevante

- Backend: `ConnectionStrings:Supabase`.
- Sesión del frontend: `SESSION_SECRET`.
- Llamadas frontend-backend: `VITE_API_URL` e `INTERNAL_API_KEY`.
- Acceso PostgreSQL directo desde el frontend: `DATABASE_URL`.

No guardes valores secretos en estas notas. `Frontend/README_BASE_DATOS.md` documenta el despliegue y señala que la recuperación de contraseña todavía usa el acceso directo configurado por `DATABASE_URL`.

## Entidades persistidas

[[Dominio - Usuario]], [[Dominio - Viaje]], [[Dominio - Reserva]], [[Dominio - Vehículo]] y [[Dominio - Mensajes]].

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Backend]] y [[Mapa - Frontend]].

