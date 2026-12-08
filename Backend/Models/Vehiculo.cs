using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

[Table("vehiculo")]
public class Vehiculo
{
    [Key]
    [Column("id_vehiculo")]
    public long IdVehiculo { get; set; }

    [StringLength(100)]
    [Column("marca")]
    public string? Marca { get; set; }

    [Required]
    [Column("tipo")]
    public string Tipo { get; set; } = string.Empty;

    [Required]
    [Column("modelo")]
    public string Modelo { get; set; } = string.Empty;

    [Column("capacidad")]
    public int Capacidad { get; set; }

    [StringLength(500)]
    [Column("foto_frontal")]
    public string? FotoFrontal { get; set; }

    [StringLength(500)]
    [Column("foto_lateral")]
    public string? FotoLateral { get; set; }

    // La foto de perfil es la del conductor (Usuarios.FotoPerfil), no del vehículo.

    [Column("id_usuario")]
    public int IdUsuario { get; set; }

    public Usuarios Usuario { get; set; } = null!;

    /// <summary>
    /// Revisión de los documentos por un administrador (<see cref="VerificacionVehiculo"/>).
    /// Solo con un vehículo aprobado se puede conducir y el vehículo se ve en público.
    /// </summary>
    [Required, StringLength(20)]
    [Column("estado_verificacion")]
    public string EstadoVerificacion { get; set; } = VerificacionVehiculo.Pendiente;

    /// <summary>Mensaje del administrador para el conductor (obligatorio al rechazar).</summary>
    [StringLength(VerificacionVehiculo.MaxNota)]
    [Column("nota_verificacion")]
    public string? NotaVerificacion { get; set; }

    [Column("id_verificador")]
    public int? IdVerificador { get; set; }
    public Usuarios? Verificador { get; set; }

    [Column("fecha_verificacion", TypeName = "timestamp without time zone")]
    public DateTime? FechaVerificacion { get; set; }

    /// <summary>Cuándo se enviaron los documentos (null en vehículos anteriores a la verificación).</summary>
    [Column("fecha_registro", TypeName = "timestamp without time zone")]
    public DateTime? FechaRegistro { get; set; }
}

/// <summary>
/// Estados de la verificación de un vehículo. Un vehículo nuevo queda pendiente hasta que
/// un administrador revisa sus documentos; mientras tanto su dueño no puede publicar viajes
/// ni aceptar solicitudes, y ni el vehículo ni sus fotos se muestran a otros usuarios.
/// </summary>
public static class VerificacionVehiculo
{
    public const string Pendiente = "pendiente";
    public const string Aprobado = "aprobado";
    public const string Rechazado = "rechazado";

    public static readonly string[] Estados = [Pendiente, Aprobado, Rechazado];

    public const int MaxNota = 500;

    public const string MensajeEnRevision =
        "Tu registro de conductor está en revisión: un administrador debe verificar tus documentos antes de que puedas conducir.";

    public const string MensajeRechazado =
        "Tu registro de conductor fue rechazado. Revisa el motivo en «Ofrecer viaje» y envía de nuevo tus documentos.";

    public const string MensajeSinVehiculo = "Debes registrar un vehículo antes de publicar un viaje.";

    /// <summary>
    /// Mensaje para quien no puede conducir según los estados de sus vehículos, o null si
    /// tiene al menos uno aprobado.
    /// </summary>
    public static string? MotivoNoPuedeConducir(IReadOnlyCollection<string> estados) =>
        estados.Contains(Aprobado) ? null
        : estados.Count == 0 ? MensajeSinVehiculo
        : estados.Contains(Pendiente) ? MensajeEnRevision
        : MensajeRechazado;
}
