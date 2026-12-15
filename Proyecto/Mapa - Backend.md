# Backend

API ASP.NET Core sobre .NET 10. `Backend/Program.cs` configura Entity Framework Core con Npgsql; los controladores están en `Backend/Controllers`, los modelos en `Backend/Models`, los DTOs en `Backend/DTOs` y el contexto en `Backend/Data/AppDbContext.cs`.

## Dominios

- [[Dominio - Usuario]]
- [[Dominio - Viaje]]
- [[Dominio - Reserva]]
- [[Dominio - Vehículo]]
- [[Dominio - Mensajes]]

## Pedidos y central de domicilios

- `Backend/Controllers/PedidosController.cs` (`/api/pedidos`): el cliente crea, cancela y califica; el domiciliario con vehículo aprobado se conecta, ve los disponibles y acepta, recoge, entrega o libera. Siempre con el `idUsuario` que pone el proxy de Next.js desde la sesión.
- `Backend/Controllers/CentralController.cs` (`/api/central`): toda la operación de la central (pedidos por teléfono o WhatsApp, asignación, pagos, repartidores y sus documentos, clientes, comercios, cupones, reclamos, notificaciones y bitácora). Cada llamada comprueba en la base que `idAdmin` sea administrador y queda en la bitácora.
- `Backend/Services/Pedidos/`: reglas compartidas (estados, tarifa, validación del borrador y catálogo de barrios embebido) y `ServicioPedidos`, que también publica el evento de tiempo real `PedidoActualizado`.
- Modelos en `Backend/Models/Pedido.cs` y `Backend/Models/Central.cs`; configuración y restricciones CHECK en `Backend/Data/Configurations/PedidoConfiguration.cs`.

El middleware `Backend/Middleware/InternalApiMiddleware.cs` protege todo el prefijo `/api` mediante la cabecera `X-Internal-Api-Key`. El frontend usa `Frontend/src/lib/backendApi.ts` para configurar sus llamadas.

Relacionado con [[Mapa - Arquitectura]], [[Mapa - Frontend]], [[Mapa - Datos]] y [[Flujo - Viajes]].

