using Backend.Services.Pedidos;
using Microsoft.AspNetCore.Http;

namespace Backend.DTOs;

// Central de domicilios. Todas las entradas llevan IdAdmin: el proxy de Next.js lo pone con el
// usuario de la sesión (con la central abierta) y el backend comprueba en cada llamada que sea
// administrador. Las fechas de salida van en milisegundos (UTC).

// ───────── Salidas ─────────

public sealed class ContactoDto
{
    public string Nombre { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
}

public sealed class VehiculoRepartidorDto
{
    public string Tipo { get; set; } = string.Empty;
    public string Marca { get; set; } = string.Empty;
    public string Modelo { get; set; } = string.Empty;
    public string Placa { get; set; } = string.Empty;
    public int Capacidad { get; set; } = 1;
    public string NumeroPuertas { get; set; } = string.Empty;
    public string Modalidad { get; set; } = string.Empty;
    public string NumeroSerie { get; set; } = string.Empty;
}

public sealed class RepartidorDto
{
    public long Id { get; set; }
    public string Origen { get; set; } = string.Empty;
    public int? IdUsuarioApp { get; set; }
    public string PrimerNombre { get; set; } = string.Empty;
    public string SegundoNombre { get; set; } = string.Empty;
    public string PrimerApellido { get; set; } = string.Empty;
    public string SegundoApellido { get; set; } = string.Empty;
    public string Cedula { get; set; } = string.Empty;
    public int? Edad { get; set; }
    public string Ocupacion { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public VehiculoRepartidorDto Vehiculo { get; set; } = new();
    /// <summary>Documentos cargados: campo → nombre del archivo.</summary>
    public Dictionary<string, string> Documentos { get; set; } = [];
    public string Zona { get; set; } = string.Empty;
    /// <summary>Disponibilidad: disponible, ocupado, descanso o desconectado.</summary>
    public string Estado { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public bool Verificado { get; set; }
    public string Notas { get; set; } = string.Empty;
    public double? Calificacion { get; set; }
    public long CreadoEn { get; set; }
}

public sealed class DocumentoRepartidorDto
{
    public string Campo { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    /// <summary>URL firmada de 1 hora (bucket privado), o null si no se pudo firmar.</summary>
    public string? Url { get; set; }
    public long CargadoEn { get; set; }
}

public sealed class ClienteCentralDto
{
    public long Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public string Barrio { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public string Notas { get; set; } = string.Empty;
    public bool Bloqueado { get; set; }
    public long CreadoEn { get; set; }
}

public sealed class ComercioDto
{
    public long Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string Categoria { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
    public string Correo { get; set; } = string.Empty;
    public string Contacto { get; set; } = string.Empty;
    public string Barrio { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public long CreadoEn { get; set; }
}

public sealed class CuponDto
{
    public long Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Descripcion { get; set; } = string.Empty;
    public string Tipo { get; set; } = string.Empty;
    public int Valor { get; set; }
    public int? Minimo { get; set; }
    public int? UsosMaximos { get; set; }
    public int Usos { get; set; }
    /// <summary>AAAA-MM-DD o vacío.</summary>
    public string Desde { get; set; } = string.Empty;
    public string Hasta { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public long CreadoEn { get; set; }
}

public sealed class VerificacionPedidoDto
{
    public bool Productos { get; set; }
    public bool Direccion { get; set; }
    public bool Pago { get; set; }
}

public sealed class EntregaVerificadaDto
{
    public long Fecha { get; set; }
    public int Satisfaccion { get; set; }
    public bool Completo { get; set; }
    public string Comentario { get; set; } = string.Empty;
}

public sealed class OperacionDto
{
    public ContactoDto? Cliente { get; set; }
    public long? ComercioId { get; set; }
    public string Productos { get; set; } = string.Empty;
    public string? Preparacion { get; set; }
    public VerificacionPedidoDto Verificado { get; set; } = new();
    public long? ConfirmadoEn { get; set; }
    public string? MetodoPago { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public string ReferenciaPago { get; set; } = string.Empty;
    public long? PagoActualizadoEn { get; set; }
    public string? Cupon { get; set; }
    public int Descuento { get; set; }
    public bool Liquidado { get; set; }
    public long? LiquidadoEn { get; set; }
    public EntregaVerificadaDto? EntregaVerificada { get; set; }
    public long ActualizadoEn { get; set; }
}

public sealed class NotaReclamoDto
{
    public string Texto { get; set; } = string.Empty;
    public long Fecha { get; set; }
}

public sealed class ReclamoDto
{
    public long Id { get; set; }
    public long? PedidoId { get; set; }
    public string CodigoPedido { get; set; } = string.Empty;
    public ContactoDto Cliente { get; set; } = new();
    public string Tipo { get; set; } = string.Empty;
    public string Prioridad { get; set; } = string.Empty;
    public string Descripcion { get; set; } = string.Empty;
    public string Estado { get; set; } = string.Empty;
    public List<NotaReclamoDto> Notas { get; set; } = [];
    public string Compensacion { get; set; } = string.Empty;
    public long CreadoEn { get; set; }
    public long? ResueltoEn { get; set; }
}

public sealed class NotificacionCentralDto
{
    public long Id { get; set; }
    public long? PedidoId { get; set; }
    public string Destinatario { get; set; } = string.Empty;
    public string Canal { get; set; } = string.Empty;
    public string Mensaje { get; set; } = string.Empty;
    public long Fecha { get; set; }
}

public sealed class BitacoraDto
{
    public long Id { get; set; }
    public string Accion { get; set; } = string.Empty;
    public string Detalle { get; set; } = string.Empty;
    public string Autor { get; set; } = string.Empty;
    public long Fecha { get; set; }
}

/// <summary>Todo lo de la central, salvo los pedidos (que van por su propia ruta).</summary>
public sealed class EstadoCentralDto
{
    public List<RepartidorDto> Repartidores { get; set; } = [];
    public List<ClienteCentralDto> Clientes { get; set; } = [];
    public List<ComercioDto> Comercios { get; set; } = [];
    public List<CuponDto> Cupones { get; set; } = [];
    /// <summary>Datos de la central por pedido (id del pedido → operación).</summary>
    public Dictionary<string, OperacionDto> Operaciones { get; set; } = [];
    public List<ReclamoDto> Reclamos { get; set; } = [];
    /// <summary>Del más antiguo al más reciente.</summary>
    public List<NotificacionCentralDto> Notificaciones { get; set; } = [];
    /// <summary>Del más antiguo al más reciente.</summary>
    public List<BitacoraDto> Bitacora { get; set; } = [];
}

// ───────── Entradas ─────────

public abstract class EntradaCentralDto
{
    public int IdAdmin { get; set; }
}

public sealed class ContactoEntradaDto
{
    public long? Id { get; set; }
    public string? Nombre { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
}

public sealed class RegistrarPedidoCentralDto : EntradaCentralDto
{
    public BorradorPedido? Borrador { get; set; }
    public string? Canal { get; set; }
    public ContactoEntradaDto? Cliente { get; set; }
    /// <summary>Guardar el cliente en la agenda si no viene uno ya registrado.</summary>
    public bool GuardarCliente { get; set; }
    public long? ComercioId { get; set; }
    public string? Productos { get; set; }
    public VerificacionPedidoDto? Verificado { get; set; }
    /// <summary>Método exacto (efectivo, transferencia, tarjeta, digital).</summary>
    public string? MetodoPago { get; set; }
    public string? Cupon { get; set; }
}

public sealed class AsignarPedidoDto : EntradaCentralDto
{
    public long IdRepartidor { get; set; }
}

public sealed class AccionCentralDto : EntradaCentralDto
{
    public string? Accion { get; set; }
    public string? Motivo { get; set; }
}

public sealed class EntregaVerificadaEntradaDto
{
    public int Satisfaccion { get; set; }
    public bool Completo { get; set; }
    public string? Comentario { get; set; }
}

/// <summary>Cambios parciales de la operación: solo se aplica lo que viene.</summary>
public sealed class OperacionUpdateDto : EntradaCentralDto
{
    /// <summary>Texto para la bitácora (opcional).</summary>
    public string? Accion { get; set; }
    public VerificacionPedidoDto? Verificado { get; set; }
    /// <summary>true: el pedido quedó confirmado con el cliente (fecha del servidor).</summary>
    public bool? Confirmar { get; set; }
    public string? Preparacion { get; set; }
    public string? MetodoPago { get; set; }
    public string? EstadoPago { get; set; }
    public string? ReferenciaPago { get; set; }
    /// <summary>true: el repartidor entregó el efectivo a la central.</summary>
    public bool? Liquidar { get; set; }
    public EntregaVerificadaEntradaDto? EntregaVerificada { get; set; }
}

public sealed class VehiculoRepartidorEntradaDto
{
    public string? Tipo { get; set; }
    public string? Marca { get; set; }
    public string? Modelo { get; set; }
    public string? Placa { get; set; }
    public int? Capacidad { get; set; }
    public string? NumeroPuertas { get; set; }
    public string? Modalidad { get; set; }
    public string? NumeroSerie { get; set; }
}

/// <summary>En la central todos los datos del repartidor son opcionales; solo se valida el formato.</summary>
public sealed class RepartidorEntradaDto : EntradaCentralDto
{
    /// <summary>Domiciliario verificado de la app que se suma al equipo (solo al crear).</summary>
    public int? IdUsuarioApp { get; set; }
    public string? PrimerNombre { get; set; }
    public string? SegundoNombre { get; set; }
    public string? PrimerApellido { get; set; }
    public string? SegundoApellido { get; set; }
    public string? Cedula { get; set; }
    public int? Edad { get; set; }
    public string? Ocupacion { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public VehiculoRepartidorEntradaDto? Vehiculo { get; set; }
    public string? Zona { get; set; }
    public string? Estado { get; set; }
    public bool? Activo { get; set; }
    public bool? Verificado { get; set; }
    public string? Notas { get; set; }
}

public sealed class DisponibilidadRepartidorDto : EntradaCentralDto
{
    public string? Estado { get; set; }
}

public sealed class DocumentoRepartidorEntradaDto
{
    public int IdAdmin { get; set; }
    public string? Campo { get; set; }
    public IFormFile? Archivo { get; set; }
}

public sealed class ClienteCentralEntradaDto : EntradaCentralDto
{
    public string? Nombre { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public string? Barrio { get; set; }
    public string? Direccion { get; set; }
    public string? Notas { get; set; }
    public bool Bloqueado { get; set; }
}

public sealed class ComercioEntradaDto : EntradaCentralDto
{
    public string? Nombre { get; set; }
    public string? Categoria { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public string? Contacto { get; set; }
    public string? Barrio { get; set; }
    public string? Direccion { get; set; }
    public bool? Activo { get; set; }
}

public sealed class CuponEntradaDto : EntradaCentralDto
{
    public string? Codigo { get; set; }
    public string? Descripcion { get; set; }
    public string? Tipo { get; set; }
    public int? Valor { get; set; }
    public int? Minimo { get; set; }
    public int? UsosMaximos { get; set; }
    public string? Desde { get; set; }
    public string? Hasta { get; set; }
    public bool? Activo { get; set; }
}

public sealed class ReclamoEntradaDto : EntradaCentralDto
{
    public long? PedidoId { get; set; }
    public string? CodigoPedido { get; set; }
    public ContactoEntradaDto? Cliente { get; set; }
    public string? Tipo { get; set; }
    public string? Prioridad { get; set; }
    public string? Descripcion { get; set; }
}

public sealed class ReclamoUpdateDto : EntradaCentralDto
{
    public string? Estado { get; set; }
    public string? Nota { get; set; }
    public string? Compensacion { get; set; }
    public string? Prioridad { get; set; }
}

public sealed class NotificacionEntradaDto : EntradaCentralDto
{
    public long? PedidoId { get; set; }
    public string? Destinatario { get; set; }
    public string? Canal { get; set; }
    public string? Mensaje { get; set; }
}

public sealed class BitacoraEntradaDto : EntradaCentralDto
{
    public string? Accion { get; set; }
    public string? Detalle { get; set; }
}
