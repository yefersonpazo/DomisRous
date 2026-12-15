using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

/// <summary>
/// Mandado punto a punto: se recoge algo en A y se entrega en B. Lo crea un cliente de la app
/// o la central de domicilios (pedidos por llamada o WhatsApp). La tarifa la calcula siempre el
/// servidor a partir de los barrios (ver <see cref="Services.Pedidos.TarifaPedido"/>).
/// </summary>
[Table("pedido")]
public class Pedido
{
    [Key]
    [Column("id_pedido")]
    public long IdPedido { get; set; }

    [Required, StringLength(20)]
    [Column("tipo")]
    public string Tipo { get; set; } = string.Empty;

    [Required, StringLength(ReglasPedido.MaxDescripcion)]
    [Column("descripcion")]
    public string Descripcion { get; set; } = string.Empty;

    [Required, StringLength(10)]
    [Column("tamano")]
    public string Tamano { get; set; } = string.Empty;

    /// <summary>Valor aproximado de la compra (solo tipo «compra»): el cliente lo reembolsa al recibir.</summary>
    [Column("valor_compra")]
    public int? ValorCompra { get; set; }

    [Required, StringLength(80)]
    [Column("recogida_barrio")]
    public string RecogidaBarrio { get; set; } = string.Empty;

    [Required, StringLength(ReglasPedido.MaxDireccion)]
    [Column("recogida_direccion")]
    public string RecogidaDireccion { get; set; } = string.Empty;

    [StringLength(ReglasPedido.MaxReferencia)]
    [Column("recogida_referencia")]
    public string? RecogidaReferencia { get; set; }

    [Required, StringLength(ReglasPedido.MaxContacto)]
    [Column("recogida_contacto")]
    public string RecogidaContacto { get; set; } = string.Empty;

    [Required, StringLength(10)]
    [Column("recogida_telefono")]
    public string RecogidaTelefono { get; set; } = string.Empty;

    [Required, StringLength(80)]
    [Column("entrega_barrio")]
    public string EntregaBarrio { get; set; } = string.Empty;

    [Required, StringLength(ReglasPedido.MaxDireccion)]
    [Column("entrega_direccion")]
    public string EntregaDireccion { get; set; } = string.Empty;

    [StringLength(ReglasPedido.MaxReferencia)]
    [Column("entrega_referencia")]
    public string? EntregaReferencia { get; set; }

    [Required, StringLength(ReglasPedido.MaxContacto)]
    [Column("entrega_contacto")]
    public string EntregaContacto { get; set; } = string.Empty;

    [Required, StringLength(10)]
    [Column("entrega_telefono")]
    public string EntregaTelefono { get; set; } = string.Empty;

    [StringLength(ReglasPedido.MaxNotas)]
    [Column("notas")]
    public string? Notas { get; set; }

    /// <summary>Cómo paga el cliente al recibir: efectivo o transferencia.</summary>
    [Required, StringLength(20)]
    [Column("metodo_pago")]
    public string MetodoPago { get; set; } = string.Empty;

    [Column("distancia_metros")]
    public int DistanciaMetros { get; set; }

    [Column("tarifa_envio")]
    public int TarifaEnvio { get; set; }

    [Column("recargo_compra")]
    public int RecargoCompra { get; set; }

    [Column("tarifa_total")]
    public int TarifaTotal { get; set; }

    [Required, StringLength(20)]
    [Column("estado")]
    public string Estado { get; set; } = ReglasPedido.Buscando;

    /// <summary>«app» (lo pidió un usuario) o «central» (lo registró la central).</summary>
    [Required, StringLength(10)]
    [Column("origen")]
    public string Origen { get; set; } = ReglasPedido.OrigenApp;

    /// <summary>Por dónde llegó: app, telefono, whatsapp o web.</summary>
    [Required, StringLength(20)]
    [Column("canal")]
    public string Canal { get; set; } = "app";

    /// <summary>Usuario de la app que pidió el domicilio (null si lo registró la central).</summary>
    [Column("id_cliente")]
    public int? IdCliente { get; set; }
    public Usuarios? Cliente { get; set; }

    /// <summary>Cliente de la agenda de la central (pedidos por llamada o WhatsApp).</summary>
    [Column("id_cliente_central")]
    public long? IdClienteCentral { get; set; }
    public ClienteCentral? ClienteCentral { get; set; }

    [Required, StringLength(80)]
    [Column("nombre_cliente")]
    public string NombreCliente { get; set; } = string.Empty;

    /// <summary>Usuario de la app que lleva el pedido (si lo tomó él o la central se lo asignó).</summary>
    [Column("id_domiciliario")]
    public int? IdDomiciliario { get; set; }
    public Usuarios? Domiciliario { get; set; }

    /// <summary>Repartidor del equipo de la central que lleva el pedido.</summary>
    [Column("id_repartidor")]
    public long? IdRepartidor { get; set; }
    public Repartidor? Repartidor { get; set; }

    /// <summary>Copia del nombre y el vehículo de quien lo lleva, tal como estaban al asignarlo.</summary>
    [StringLength(80)]
    [Column("domiciliario_nombre")]
    public string? DomiciliarioNombre { get; set; }

    [StringLength(80)]
    [Column("domiciliario_vehiculo")]
    public string? DomiciliarioVehiculo { get; set; }

    [StringLength(ReglasPedido.MaxNotas)]
    [Column("motivo_cancelacion")]
    public string? MotivoCancelacion { get; set; }

    /// <summary>Estrellas que el cliente le dio al domiciliario (1 a 5).</summary>
    [Column("calificacion")]
    public short? Calificacion { get; set; }

    [StringLength(ReglasPedido.MaxComentario)]
    [Column("comentario_calificacion")]
    public string? ComentarioCalificacion { get; set; }

    [Column("fecha_calificacion")]
    public DateTime? FechaCalificacion { get; set; }

    [Column("fecha_creacion")]
    public DateTime FechaCreacion { get; set; }

    [Column("fecha_actualizacion")]
    public DateTime FechaActualizacion { get; set; }

    /// <summary>
    /// Columna del sistema xmin de PostgreSQL como token de concurrencia: si dos domiciliarios
    /// aceptan el mismo pedido a la vez, solo uno guarda y el otro recibe un conflicto.
    /// </summary>
    [Timestamp]
    public uint Version { get; set; }

    public ICollection<PedidoHistorial> Historial { get; set; } = new List<PedidoHistorial>();
    public PedidoOperacion? Operacion { get; set; }
}

/// <summary>Cada cambio de estado del pedido, con su fecha (línea de tiempo y tiempos de servicio).</summary>
[Table("pedido_historial")]
public class PedidoHistorial
{
    [Key]
    [Column("id_historial")]
    public long IdHistorial { get; set; }

    [Column("id_pedido")]
    public long IdPedido { get; set; }
    public Pedido Pedido { get; set; } = null!;

    [Required, StringLength(20)]
    [Column("estado")]
    public string Estado { get; set; } = string.Empty;

    [Column("fecha")]
    public DateTime Fecha { get; set; }

    /// <summary>El cambio lo hizo la central en nombre de una de las partes.</summary>
    [Column("por_central")]
    public bool PorCentral { get; set; }
}

/// <summary>
/// Datos internos de la central sobre un pedido: verificación con el cliente, comercio, pago,
/// cupón y verificación de la entrega. Ningún usuario de la app los ve.
/// </summary>
[Table("pedido_operacion")]
public class PedidoOperacion
{
    [Key]
    [Column("id_pedido")]
    public long IdPedido { get; set; }
    public Pedido Pedido { get; set; } = null!;

    [StringLength(80)]
    [Column("cliente_nombre")]
    public string? ClienteNombre { get; set; }

    [StringLength(10)]
    [Column("cliente_telefono")]
    public string? ClienteTelefono { get; set; }

    [StringLength(120)]
    [Column("cliente_correo")]
    public string? ClienteCorreo { get; set; }

    [Column("id_comercio")]
    public long? IdComercio { get; set; }
    public Comercio? Comercio { get; set; }

    [StringLength(1000)]
    [Column("productos")]
    public string? Productos { get; set; }

    /// <summary>Preparación en el comercio: por_confirmar, confirmado, preparando o listo.</summary>
    [StringLength(20)]
    [Column("preparacion")]
    public string? Preparacion { get; set; }

    [Column("verificado_productos")]
    public bool VerificadoProductos { get; set; }

    [Column("verificado_direccion")]
    public bool VerificadoDireccion { get; set; }

    [Column("verificado_pago")]
    public bool VerificadoPago { get; set; }

    [Column("confirmado_en")]
    public DateTime? ConfirmadoEn { get; set; }

    /// <summary>Método exacto: efectivo, transferencia, tarjeta o digital.</summary>
    [StringLength(20)]
    [Column("metodo_pago")]
    public string? MetodoPago { get; set; }

    [Required, StringLength(20)]
    [Column("estado_pago")]
    public string EstadoPago { get; set; } = ReglasCentral.PagoPendiente;

    [StringLength(80)]
    [Column("referencia_pago")]
    public string? ReferenciaPago { get; set; }

    [Column("pago_actualizado_en")]
    public DateTime? PagoActualizadoEn { get; set; }

    [StringLength(20)]
    [Column("cupon")]
    public string? Cupon { get; set; }

    /// <summary>Descuento sobre el servicio, calculado por el servidor con el cupón vigente.</summary>
    [Column("descuento")]
    public int Descuento { get; set; }

    /// <summary>El repartidor ya le entregó a la central el efectivo cobrado.</summary>
    [Column("liquidado")]
    public bool Liquidado { get; set; }

    [Column("liquidado_en")]
    public DateTime? LiquidadoEn { get; set; }

    [Column("entrega_verificada_en")]
    public DateTime? EntregaVerificadaEn { get; set; }

    [Column("satisfaccion")]
    public short? Satisfaccion { get; set; }

    [Column("entrega_completa")]
    public bool? EntregaCompleta { get; set; }

    [StringLength(300)]
    [Column("comentario_verificacion")]
    public string? ComentarioVerificacion { get; set; }

    [Column("fecha_actualizacion")]
    public DateTime FechaActualizacion { get; set; }
}

/// <summary>Si un domiciliario de la app está recibiendo pedidos (interruptor «conectado»).</summary>
[Table("disponibilidad_domiciliario")]
public class DisponibilidadDomiciliario
{
    [Key]
    [Column("id_usuario")]
    public int IdUsuario { get; set; }
    public Usuarios Usuario { get; set; } = null!;

    [Column("conectado")]
    public bool Conectado { get; set; }

    [Column("fecha_actualizacion")]
    public DateTime FechaActualizacion { get; set; }
}

/// <summary>Reglas del pedido; las mismas del frontend (src/features/pedidos/dominio).</summary>
public static class ReglasPedido
{
    public const string Buscando = "buscando";
    public const string Asignado = "asignado";
    public const string EnCamino = "en-camino";
    public const string Entregado = "entregado";
    public const string Cancelado = "cancelado";

    public static readonly string[] Estados = [Buscando, Asignado, EnCamino, Entregado, Cancelado];
    public static readonly string[] EstadosActivos = [Buscando, Asignado, EnCamino];

    public const string Aceptar = "aceptar";
    public const string Recoger = "recoger";
    public const string Entregar = "entregar";
    public const string Liberar = "liberar";
    public const string Cancelar = "cancelar";

    public const string OrigenApp = "app";
    public const string OrigenCentral = "central";
    public static readonly string[] Origenes = [OrigenApp, OrigenCentral];

    public static readonly string[] Tipos = ["paquete", "documentos", "compra", "comida", "llaves", "otro"];
    public static readonly string[] Tamanos = ["pequeno", "mediano", "grande"];
    public static readonly string[] MetodosPago = ["efectivo", "transferencia"];
    public static readonly string[] Canales = ["app", "telefono", "whatsapp", "web"];

    public const int MaxDescripcion = 160;
    public const int MaxDireccion = 120;
    public const int MaxReferencia = 120;
    public const int MaxContacto = 60;
    public const int MaxNotas = 240;
    public const int MaxComentario = 300;
    public const int CompraMinima = 1000;
    public const int CompraMaxima = 300000;

    /// <summary>Pedidos abiertos que puede tener un cliente de la app a la vez.</summary>
    public const int MaxActivosPorCliente = 3;

    public static bool EstaActivo(string estado) => EstadosActivos.Contains(estado);

    /// <summary>
    /// Estado al que lleva una acción, o null si no se permite. La central además puede cancelar
    /// un pedido que ya va en camino (el cliente se arrepiente y el repartidor lo devuelve).
    /// </summary>
    public static string? EstadoTrasAccion(string estado, string accion, bool porCentral = false) => accion switch
    {
        Aceptar when estado == Buscando => Asignado,
        Recoger when estado == Asignado => EnCamino,
        Entregar when estado == EnCamino => Entregado,
        Liberar when estado == Asignado => Buscando,
        Cancelar when estado is Buscando or Asignado => Cancelado,
        Cancelar when porCentral && estado == EnCamino => Cancelado,
        _ => null
    };

    /// <summary>Por qué no se permite la acción (mismos textos que la app).</summary>
    public static string MensajeNoPermitida(string estado, string accion) =>
        estado == Cancelado ? "Este pedido ya fue cancelado."
        : estado == Entregado ? "Este pedido ya fue entregado."
        : accion == Aceptar ? "Otro domiciliario ya tomó este pedido."
        : accion == Cancelar ? "El pedido ya fue recogido: no se puede cancelar."
        : "Esa acción no está disponible en este momento.";

    /// <summary>Código corto y legible para hablar del pedido: DR-4821.</summary>
    public static string Codigo(long idPedido) => $"DR-{Math.Abs(idPedido + 1000) % 10000:0000}";
}
