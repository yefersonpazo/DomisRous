using Backend.Services.Pedidos;

namespace Backend.DTOs;

// Pedido tal como lo ve la app y la central. Las fechas van en milisegundos desde 1970 (UTC),
// que es como las maneja el frontend. Los identificadores de usuario nunca salen de aquí sin
// necesidad: el cliente ve el nombre del domiciliario, no su teléfono ni su cuenta.

public sealed class PuntoPedidoDto
{
    public string Barrio { get; set; } = string.Empty;
    public string Direccion { get; set; } = string.Empty;
    public string Referencia { get; set; } = string.Empty;
    public string Contacto { get; set; } = string.Empty;
    public string Telefono { get; set; } = string.Empty;
}

public sealed class CompraPedidoDto
{
    public int ValorEstimado { get; set; }
}

public sealed class TarifaPedidoDto
{
    public int Envio { get; set; }
    public int RecargoCompra { get; set; }
    public int Total { get; set; }
}

public sealed class HistorialPedidoDto
{
    public string Estado { get; set; } = string.Empty;
    public long Fecha { get; set; }
    public bool PorCentral { get; set; }
}

public sealed class ClientePedidoDto
{
    /// <summary>Usuario de la app que lo pidió (solo para él mismo y para la central).</summary>
    public int? IdUsuario { get; set; }
    /// <summary>Cliente de la agenda de la central (solo para la central).</summary>
    public long? IdClienteCentral { get; set; }
    public string Nombre { get; set; } = string.Empty;
}

public sealed class DomiciliarioPedidoDto
{
    public int? IdUsuario { get; set; }
    public long? IdRepartidor { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string Vehiculo { get; set; } = string.Empty;
    public double? Calificacion { get; set; }
    /// <summary>Solo para la central.</summary>
    public string? Telefono { get; set; }
}

public sealed class CalificacionPedidoDto
{
    public int Estrellas { get; set; }
    public string Comentario { get; set; } = string.Empty;
    public long Fecha { get; set; }
}

public sealed class PedidoDto
{
    public long Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Tipo { get; set; } = string.Empty;
    public string Descripcion { get; set; } = string.Empty;
    public string Tamano { get; set; } = string.Empty;
    public CompraPedidoDto? Compra { get; set; }
    public PuntoPedidoDto Recogida { get; set; } = new();
    public PuntoPedidoDto Entrega { get; set; } = new();
    public string Notas { get; set; } = string.Empty;
    public string Pago { get; set; } = string.Empty;
    public int DistanciaMetros { get; set; }
    public TarifaPedidoDto Tarifa { get; set; } = new();
    public string Estado { get; set; } = string.Empty;
    public List<HistorialPedidoDto> Historial { get; set; } = [];
    public ClientePedidoDto Cliente { get; set; } = new();
    public DomiciliarioPedidoDto? Domiciliario { get; set; }
    public CalificacionPedidoDto? Calificacion { get; set; }
    public string? MotivoCancelacion { get; set; }
    public string Origen { get; set; } = string.Empty;
    public string Canal { get; set; } = string.Empty;
    public long CreadoEn { get; set; }
    public long ActualizadoEn { get; set; }
}

/// <summary>Respuesta de la entrega en curso: <see cref="Pedido"/> es null si no hay ninguna.</summary>
public sealed class EntregaActivaDto
{
    public PedidoDto? Pedido { get; set; }
}

public sealed class DisponibilidadDomiciliarioDto
{
    public bool Conectado { get; set; }
    /// <summary>Tiene un vehículo aprobado por un administrador.</summary>
    public bool PuedeRepartir { get; set; }
}

// ───────── Entradas ─────────

/// <summary>El proxy de Next.js pone <see cref="IdUsuario"/> con el usuario de la sesión, nunca el cliente.</summary>
public sealed class PedidoCreateDto
{
    public int IdUsuario { get; set; }
    public BorradorPedido? Borrador { get; set; }
}

public sealed class PedidoAccionDto
{
    public int IdUsuario { get; set; }
    public string? Motivo { get; set; }
    public int? Estrellas { get; set; }
    public string? Comentario { get; set; }
}

public sealed class DisponibilidadUpdateDto
{
    public int IdUsuario { get; set; }
    public bool Conectado { get; set; }
}
