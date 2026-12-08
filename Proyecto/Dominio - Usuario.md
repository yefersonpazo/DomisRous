# Usuario

El modelo `Usuarios` está en `Backend/Models/Usuarios.cs`. Representa a las personas registradas y se relaciona con sus vehículos y viajes.

- Un usuario puede registrar varios [[Dominio - Vehículo|vehículos]].
- Un usuario puede publicar [[Dominio - Viaje|viajes]].
- Un usuario puede participar como pasajero a través de [[Dominio - Reserva|reservas]].
- La cuenta inicia sesión mediante el [[Flujo - Sesión|flujo de sesión]].

Persistencia: `Backend/Data/Configurations/UsuariosConfiguration.cs`. Ver también [[Mapa - Backend]] y [[Mapa - Datos]].

