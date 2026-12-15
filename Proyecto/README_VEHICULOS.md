# API de vehículos

Este documento explica la implementación de vehículos en el proyecto `Backend`.

## Modelo implementado

`Vehiculo` es la entidad principal. Cada vehículo puede tener un único detalle especializado:

```text
Vehiculo
├── Automovil
├── Moto
└── Bicicleta eléctrica
```

`Automovil`, `Moto` y `Bicicleta` utilizan `IdVehiculo` como clave primaria y como clave foránea hacia `Vehiculo`. Esto corresponde a una relación uno a uno con clave primaria compartida.

`Automovil` se utiliza como equivalente de `Carro`; no existe una entidad separada llamada `Carro`.

## Entidades

### Vehiculo

Contiene la información común:

- `IdVehiculo`: identificador `BIGINT`.
- `Tipo`: tipo de vehículo.
- `Modelo`: modelo del vehículo.
- `Capacidad`: capacidad de pasajeros o carga.
- `Foto`: imagen opcional.
- `IdUsuario`: usuario propietario.

### Automovil

Contiene la información específica del automóvil:

- `IdVehiculo`: clave primaria y foránea.
- `NumeroPuertas`: cantidad de puertas permitida: `2`, `3`, `4` o `5`.

### Moto

Contiene la información específica de la moto:

- `IdVehiculo`: clave primaria y foránea.
- `Modalidad`: modalidad de la moto, con máximo 20 caracteres.

### Bicicleta eléctrica

Está representada por la clase `Bicicleta` y se almacena en la tabla `bicicleta_electrica`.

- `IdVehiculo`: clave primaria y foránea.

## Relaciones y borrado en cascada

Las relaciones se configuran en `Backend/Data/AppDbContext.cs`.

Cuando se elimina un registro de `Vehiculo`, Entity Framework Core elimina automáticamente el detalle relacionado de:

- `automovil`.
- `moto`.
- `bicicleta_electrica`.

Esto se configura con `DeleteBehavior.Cascade`.

## Tablas de PostgreSQL

La migración crea las siguientes tablas:

```text
vehiculo
automovil
moto
bicicleta_electrica
```

Las tablas especializadas tienen la siguiente estructura lógica:

```sql
CREATE TABLE automovil (
	id_vehiculo BIGINT PRIMARY KEY,
	numero_puertas SMALLINT NOT NULL
		CHECK (numero_puertas IN (2, 3, 4, 5)),
	FOREIGN KEY (id_vehiculo)
		REFERENCES vehiculo(id_vehiculo)
		ON DELETE CASCADE
);
```

Para `moto`:

```sql
CREATE TABLE moto (
	id_vehiculo BIGINT PRIMARY KEY,
	modalidad VARCHAR(20) NOT NULL,
	FOREIGN KEY (id_vehiculo)
		REFERENCES vehiculo(id_vehiculo)
		ON DELETE CASCADE
);
```

Para la bicicleta eléctrica:

```sql
CREATE TABLE bicicleta_electrica (
	id_vehiculo BIGINT PRIMARY KEY,
	FOREIGN KEY (id_vehiculo)
		REFERENCES vehiculo(id_vehiculo)
		ON DELETE CASCADE
);
```

## Endpoints

### Vehículos

```text
GET    /api/vehiculos
GET    /api/vehiculos/{idVehiculo}
POST   /api/vehiculos
PUT    /api/vehiculos/{idVehiculo}
DELETE /api/vehiculos/{idVehiculo}
```

Los endpoints `GET` incluyen el detalle relacionado mediante `Include`.

### Automóviles

```text
GET    /api/automoviles
GET    /api/automoviles/{idVehiculo}
POST   /api/automoviles/{idVehiculo}
PUT    /api/automoviles/{idVehiculo}
DELETE /api/automoviles/{idVehiculo}
```

### Motos

```text
GET    /api/motos
GET    /api/motos/{idVehiculo}
POST   /api/motos/{idVehiculo}
PUT    /api/motos/{idVehiculo}
DELETE /api/motos/{idVehiculo}
```

### Bicicletas eléctricas

```text
GET    /api/bicicletas-electricas
GET    /api/bicicletas-electricas/{idVehiculo}
POST   /api/bicicletas-electricas/{idVehiculo}
DELETE /api/bicicletas-electricas/{idVehiculo}
```

## Flujo de creación

Primero se crea el registro principal en `Vehiculo`.

```http
POST /api/vehiculos
Content-Type: application/json
```

```json
{
  "tipo": "Automovil",
  "modelo": "2024",
  "capacidad": 5,
  "foto": "vehiculo.jpg",
  "idUsuario": 1
}
```

La respuesta devuelve el `idVehiculo` generado. Después se crea el detalle específico.

```http
POST /api/automoviles/10
Content-Type: application/json
```

```json
{
  "numeroPuertas": 4
}
```

Para una moto:

```http
POST /api/motos/11
Content-Type: application/json
```

```json
{
  "modalidad": "Deportiva"
}
```

Para una bicicleta eléctrica:

```http
POST /api/bicicletas-electricas/12
```

No se necesita cuerpo JSON para crear el detalle de la bicicleta.

## DTOs

Los controladores utilizan DTOs para no recibir directamente las entidades completas:

- `VehiculoCreateDto`.
- `AutomovilDto`.
- `MotoDto`.
- `BicicletaDto`.

Los DTOs evitan exponer claves internas que no deben ser modificadas por el cliente.

## Migración

Las tablas de vehículos forman parte de la migración única `Inicial`, en `Backend/Migrations`. Las migraciones nuevas se generan con GitHub Actions: ver la sección «Migraciones» de `Frontend/README_BASE_DATOS.md`.

También se agregó:

```text
Backend/Data/AppDbContextFactory.cs
```

Esta fábrica permite generar migraciones en tiempo de diseño sin iniciar la aplicación.

## Archivos principales modificados

```text
Backend/Models/Vehiculo.cs
Backend/Models/Automovil.cs
Backend/Models/Moto.cs
Backend/Models/Bicicleta.cs
Backend/Data/AppDbContext.cs
Backend/Data/AppDbContextFactory.cs
Backend/Controllers/VehiculoesController.cs
Backend/Controllers/AutomovilsController.cs
Backend/Controllers/MotoesController.cs
Backend/Controllers/BicicletasController.cs
Backend/DTOs/VehiculosDTO.cs
Backend/DTOs/AutomovilDTO.cs
Backend/DTOs/MotoDTO.cs
Backend/DTOs/BicicletaDTO.cs
```
