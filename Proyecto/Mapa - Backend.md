# Backend

API ASP.NET Core sobre .NET 10. `Backend/Program.cs` configura Entity Framework Core con Npgsql; los controladores están en `Backend/Controllers`, los modelos en `Backend/Models`, los DTOs en `Backend/DTOs` y el contexto en `Backend/Data/AppDbContext.cs`.

## Dominios

- [[Dominio - Usuario]]
- [[Dominio - Viaje]]
- [[Dominio - Reserva]]
- [[Dominio - Vehículo]]
- [[Dominio - Mensajes]]

El middleware `Backend/Middleware/InternalApiMiddleware.cs` protege el prefijo `/api/Viajes` mediante la cabecera `X-Internal-Api-Key`. El frontend usa `Frontend/src/lib/backendApi.ts` para configurar sus llamadas.

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Frontend]], [[Mapa - Datos]] y [[Flujo - Viajes]].

