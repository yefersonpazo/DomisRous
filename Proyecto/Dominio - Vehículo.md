# Vehículo

El modelo base `Vehiculo` está en `Backend/Models/Vehiculo.cs` y representa los datos comunes del vehículo asociado a un [[Dominio - Usuario|propietario]].

Los detalles especializados son `Automovil`, `Moto` y `Bicicleta` (bicicleta eléctrica), definidos en `Backend/Models`. Los viajes pueden asociar un vehículo: [[Dominio - Viaje]].

La interfaz para registrar vehículos está principalmente en `Frontend/src/features/ofrecer-viajes`; revisa también la configuración del perfil.

Relacionado con [[Mapa - Backend]], [[Mapa - Frontend]] y [[Mapa - Datos]].

