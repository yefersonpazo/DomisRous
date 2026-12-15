using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

// Tablas de la central de domicilios. Solo las leen y escriben las rutas /api/central, que
// exigen un administrador (verificado en la base en cada llamada) y, en el frontend, la central
// abierta por un super administrador con contraseña y código TOTP.

/// <summary>
/// Repartidor del equipo de la central. Puede ser alguien sin cuenta en la app (registrado a mano,
/// con todos los datos opcionales) o un domiciliario verificado de la app (<see cref="IdUsuario"/>).
/// </summary>
[Table("repartidor")]
public class Repartidor
{
    [Key]
    [Column("id_repartidor")]
    public long IdRepartidor { get; set; }

    /// <summary>Cuenta de la app, si es un domiciliario verificado que se sumó al equipo.</summary>
    [Column("id_usuario")]
    public int? IdUsuario { get; set; }
    public Usuarios? Usuario { get; set; }

    /// <summary>«central» (alta manual) o «app» (domiciliario de la app).</summary>
    [Required, StringLength(10)]
    [Column("origen")]
    public string Origen { get; set; } = ReglasCentral.OrigenCentral;

    [StringLength(50)] [Column("primer_nombre")] public string? PrimerNombre { get; set; }
    [StringLength(50)] [Column("segundo_nombre")] public string? SegundoNombre { get; set; }
    [StringLength(50)] [Column("primer_apellido")] public string? PrimerApellido { get; set; }
    [StringLength(50)] [Column("segundo_apellido")] public string? SegundoApellido { get; set; }
    [StringLength(10)] [Column("cedula")] public string? Cedula { get; set; }
    [Column("edad")] public short? Edad { get; set; }
    [StringLength(50)] [Column("ocupacion")] public string? Ocupacion { get; set; }
    [StringLength(10)] [Column("telefono")] public string? Telefono { get; set; }
    [StringLength(120)] [Column("correo")] public string? Correo { get; set; }

    [StringLength(30)] [Column("vehiculo_tipo")] public string? VehiculoTipo { get; set; }
    [StringLength(50)] [Column("vehiculo_marca")] public string? VehiculoMarca { get; set; }
    [StringLength(50)] [Column("vehiculo_modelo")] public string? VehiculoModelo { get; set; }
    [StringLength(10)] [Column("vehiculo_placa")] public string? VehiculoPlaca { get; set; }

    /// <summary>Pedidos que puede llevar a la vez (1 a 5).</summary>
    [Column("capacidad")] public short Capacidad { get; set; } = 1;
    [StringLength(2)] [Column("numero_puertas")] public string? NumeroPuertas { get; set; }
    [StringLength(40)] [Column("modalidad")] public string? Modalidad { get; set; }
    [StringLength(60)] [Column("numero_serie")] public string? NumeroSerie { get; set; }

    /// <summary>Barrio donde suele estar (para sugerir asignaciones).</summary>
    [StringLength(80)] [Column("zona")] public string? Zona { get; set; }

    /// <summary>disponible, ocupado, descanso o desconectado.</summary>
    [Required, StringLength(20)]
    [Column("disponibilidad")]
    public string Disponibilidad { get; set; } = ReglasCentral.Desconectado;

    [Column("activo")] public bool Activo { get; set; } = true;
    [Column("verificado")] public bool Verificado { get; set; }
    [StringLength(500)] [Column("notas")] public string? Notas { get; set; }

    [Column("fecha_creacion")] public DateTime FechaCreacion { get; set; }
    [Column("fecha_actualizacion")] public DateTime FechaActualizacion { get; set; }

    public ICollection<RepartidorDocumento> Documentos { get; set; } = new List<RepartidorDocumento>();
}

/// <summary>Foto o documento de un repartidor. Se guarda solo la ruta en el bucket privado.</summary>
[Table("repartidor_documento")]
public class RepartidorDocumento
{
    [Key]
    [Column("id_documento")]
    public long IdDocumento { get; set; }

    [Column("id_repartidor")]
    public long IdRepartidor { get; set; }
    public Repartidor Repartidor { get; set; } = null!;

    /// <summary>Qué documento es (foto_perfil, doc_soat…); uno por campo.</summary>
    [Required, StringLength(30)]
    [Column("campo")]
    public string Campo { get; set; } = string.Empty;

    [Required, StringLength(300)]
    [Column("ruta")]
    public string Ruta { get; set; } = string.Empty;

    [Required, StringLength(40)]
    [Column("content_type")]
    public string ContentType { get; set; } = string.Empty;

    [StringLength(120)]
    [Column("nombre_archivo")]
    public string? NombreArchivo { get; set; }

    [Column("fecha_carga")]
    public DateTime FechaCarga { get; set; }
}

/// <summary>Cliente de la agenda de la central (pide por llamada o WhatsApp, sin cuenta en la app).</summary>
[Table("cliente_central")]
public class ClienteCentral
{
    [Key] [Column("id_cliente")] public long IdCliente { get; set; }
    [Required, StringLength(80)] [Column("nombre")] public string Nombre { get; set; } = string.Empty;
    [StringLength(10)] [Column("telefono")] public string? Telefono { get; set; }
    [StringLength(120)] [Column("correo")] public string? Correo { get; set; }
    [StringLength(80)] [Column("barrio")] public string? Barrio { get; set; }
    [StringLength(120)] [Column("direccion")] public string? Direccion { get; set; }
    [StringLength(300)] [Column("notas")] public string? Notas { get; set; }
    [Column("bloqueado")] public bool Bloqueado { get; set; }
    [Column("fecha_creacion")] public DateTime FechaCreacion { get; set; }
    [Column("fecha_actualizacion")] public DateTime FechaActualizacion { get; set; }
}

/// <summary>Comercio aliado del que salen pedidos (droguería, restaurante…).</summary>
[Table("comercio")]
public class Comercio
{
    [Key] [Column("id_comercio")] public long IdComercio { get; set; }
    [Required, StringLength(80)] [Column("nombre")] public string Nombre { get; set; } = string.Empty;
    [StringLength(40)] [Column("categoria")] public string? Categoria { get; set; }
    [StringLength(30)] [Column("telefono")] public string? Telefono { get; set; }
    [StringLength(120)] [Column("correo")] public string? Correo { get; set; }
    [StringLength(60)] [Column("contacto")] public string? Contacto { get; set; }
    [StringLength(80)] [Column("barrio")] public string? Barrio { get; set; }
    [StringLength(120)] [Column("direccion")] public string? Direccion { get; set; }
    [Column("activo")] public bool Activo { get; set; } = true;
    [Column("fecha_creacion")] public DateTime FechaCreacion { get; set; }
    [Column("fecha_actualizacion")] public DateTime FechaActualizacion { get; set; }
}

/// <summary>Cupón de descuento sobre el servicio (nunca sobre la compra del cliente).</summary>
[Table("cupon")]
public class Cupon
{
    [Key] [Column("id_cupon")] public long IdCupon { get; set; }
    [Required, StringLength(20)] [Column("codigo")] public string Codigo { get; set; } = string.Empty;
    [StringLength(120)] [Column("descripcion")] public string? Descripcion { get; set; }
    /// <summary>porcentaje, valor o envio_gratis.</summary>
    [Required, StringLength(20)] [Column("tipo")] public string Tipo { get; set; } = string.Empty;
    [Column("valor")] public int Valor { get; set; }
    /// <summary>Valor mínimo del servicio para que aplique.</summary>
    [Column("minimo")] public int? Minimo { get; set; }
    [Column("usos_maximos")] public int? UsosMaximos { get; set; }
    /// <summary>Lo lleva el servidor: sube en uno cada vez que un pedido usa el cupón.</summary>
    [Column("usos")] public int Usos { get; set; }
    [Column("desde")] public DateOnly? Desde { get; set; }
    [Column("hasta")] public DateOnly? Hasta { get; set; }
    [Column("activo")] public bool Activo { get; set; } = true;
    [Column("fecha_creacion")] public DateTime FechaCreacion { get; set; }
    [Column("fecha_actualizacion")] public DateTime FechaActualizacion { get; set; }
}

/// <summary>Reclamo de un cliente atendido por la central.</summary>
[Table("reclamo")]
public class Reclamo
{
    [Key] [Column("id_reclamo")] public long IdReclamo { get; set; }
    [Column("id_pedido")] public long? IdPedido { get; set; }
    public Pedido? Pedido { get; set; }
    [StringLength(20)] [Column("codigo_pedido")] public string? CodigoPedido { get; set; }
    [StringLength(80)] [Column("cliente_nombre")] public string? ClienteNombre { get; set; }
    [StringLength(30)] [Column("cliente_telefono")] public string? ClienteTelefono { get; set; }
    [StringLength(120)] [Column("cliente_correo")] public string? ClienteCorreo { get; set; }
    [Required, StringLength(20)] [Column("tipo")] public string Tipo { get; set; } = string.Empty;
    [Required, StringLength(10)] [Column("prioridad")] public string Prioridad { get; set; } = "media";
    [Required, StringLength(1000)] [Column("descripcion")] public string Descripcion { get; set; } = string.Empty;
    [Required, StringLength(20)] [Column("estado")] public string Estado { get; set; } = ReglasCentral.ReclamoAbierto;
    [StringLength(200)] [Column("compensacion")] public string? Compensacion { get; set; }
    [Column("fecha_creacion")] public DateTime FechaCreacion { get; set; }
    [Column("fecha_resolucion")] public DateTime? FechaResolucion { get; set; }

    public ICollection<ReclamoNota> Notas { get; set; } = new List<ReclamoNota>();
}

/// <summary>Seguimiento de un reclamo (nota interna de la central).</summary>
[Table("reclamo_nota")]
public class ReclamoNota
{
    [Key] [Column("id_nota")] public long IdNota { get; set; }
    [Column("id_reclamo")] public long IdReclamo { get; set; }
    public Reclamo Reclamo { get; set; } = null!;
    [Required, StringLength(500)] [Column("texto")] public string Texto { get; set; } = string.Empty;
    [Column("id_autor")] public int? IdAutor { get; set; }
    public Usuarios? Autor { get; set; }
    [Column("fecha")] public DateTime Fecha { get; set; }
}

/// <summary>Mensaje o llamada que la central le hizo a alguien (WhatsApp, llamada, SMS, correo).</summary>
[Table("notificacion_central")]
public class NotificacionCentral
{
    [Key] [Column("id_notificacion")] public long IdNotificacion { get; set; }
    [Column("id_pedido")] public long? IdPedido { get; set; }
    public Pedido? Pedido { get; set; }
    [Required, StringLength(80)] [Column("destinatario")] public string Destinatario { get; set; } = string.Empty;
    [Required, StringLength(20)] [Column("canal")] public string Canal { get; set; } = string.Empty;
    [StringLength(1000)] [Column("mensaje")] public string? Mensaje { get; set; }
    [Column("id_autor")] public int? IdAutor { get; set; }
    public Usuarios? Autor { get; set; }
    [Column("fecha")] public DateTime Fecha { get; set; }
}

/// <summary>Registro de todo lo que se hace en la central, con quién lo hizo.</summary>
[Table("bitacora_central")]
public class BitacoraCentral
{
    [Key] [Column("id_bitacora")] public long IdBitacora { get; set; }
    [Required, StringLength(80)] [Column("accion")] public string Accion { get; set; } = string.Empty;
    [StringLength(300)] [Column("detalle")] public string? Detalle { get; set; }
    [Column("id_autor")] public int? IdAutor { get; set; }
    public Usuarios? Autor { get; set; }
    [Column("fecha")] public DateTime Fecha { get; set; }
}

/// <summary>Valores admitidos por la central (los mismos de src/features/central/dominio).</summary>
public static class ReglasCentral
{
    public const string OrigenCentral = "central";
    public const string OrigenApp = "app";

    public const string Disponible = "disponible";
    public const string Ocupado = "ocupado";
    public const string Descanso = "descanso";
    public const string Desconectado = "desconectado";
    public static readonly string[] Disponibilidades = [Disponible, Ocupado, Descanso, Desconectado];

    public static readonly string[] TiposVehiculo = ["Automovil", "Moto", "Bicicleta electrica"];

    public static readonly string[] CamposDocumento =
        ["foto_perfil", "foto_frontal", "foto_lateral", "foto_placa", "foto_licencia", "doc_soat", "doc_tecnomecanica"];

    public static readonly string[] CamposDocumentoPdf = ["doc_soat", "doc_tecnomecanica"];

    public static readonly string[] Preparaciones = ["por_confirmar", "confirmado", "preparando", "listo"];

    public static readonly string[] MetodosPago = ["efectivo", "transferencia", "tarjeta", "digital"];

    public const string PagoPendiente = "pendiente";
    public const string PagoPagado = "pagado";
    public static readonly string[] EstadosPago = [PagoPendiente, PagoPagado, "fallido", "reembolsado"];

    public const string CuponPorcentaje = "porcentaje";
    public const string CuponValor = "valor";
    public const string CuponEnvioGratis = "envio_gratis";
    public static readonly string[] TiposCupon = [CuponPorcentaje, CuponValor, CuponEnvioGratis];

    public static readonly string[] TiposReclamo =
        ["retraso", "error_pedido", "producto_danado", "cobro", "conducta", "otro"];
    public static readonly string[] Prioridades = ["alta", "media", "baja"];

    public const string ReclamoAbierto = "abierto";
    public const string ReclamoResuelto = "resuelto";
    public static readonly string[] EstadosReclamo = [ReclamoAbierto, "en_proceso", ReclamoResuelto];

    public static readonly string[] CanalesContacto = ["whatsapp", "llamada", "sms", "correo"];
}
