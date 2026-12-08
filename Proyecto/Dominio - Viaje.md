# Viaje

El modelo `Viaje` está en `Backend/Models/Viajes.cs`. Incluye conductor, usuario, ruta opcional, origen, destino, horario, costo, cupos y estado.

Un viaje puede asociarse a un [[Dominio - Vehículo|vehículo]] y tener pasajeros mediante [[Dominio - Reserva|reservas]]. El proceso funcional se describe en [[Flujo - Viajes]].

En el frontend, búsqueda y publicación viven principalmente en `Frontend/src/features/buscar-viajes` y `Frontend/src/features/ofrecer-viajes`. En el backend, revisa `Backend/Controllers/ViajesController.cs`.

Relacionado con [[Dominio - Usuario]], [[Mapa - Backend]] y [[Mapa - Frontend]].

