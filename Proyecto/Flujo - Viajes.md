# Flujo de viajes

El flujo principal conecta publicación, consulta y reserva:

1. El usuario autenticado publica o busca un [[Dominio - Viaje|viaje]] desde el frontend.
2. Las páginas y funciones de interfaz están en `Frontend/src/features/ofrecer-viajes` y `Frontend/src/features/buscar-viajes`.
3. Las rutas HTTP del frontend están en `Frontend/app/api/viajes`.
4. El backend procesa viajes y [[Dominio - Reserva|reservas]] mediante `Backend/Controllers/ViajesController.cs`.
5. Entity Framework Core persiste los datos en [[Mapa - Datos]].

El viaje puede asociarse con un [[Dominio - Vehículo|vehículo]]; el [[Dominio - Usuario|usuario]] publica como conductor o participa como pasajero. La comunicación entre capas está en [[Mapa - Arquitectura]].

