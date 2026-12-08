using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

/// <summary>
/// Aviso pendiente para un usuario: hoy, que la otra parte canceló su viaje. Se guarda en
/// el mismo SaveChanges que la cancelación, así el usuario lo ve aunque tuviera la app
/// cerrada o sin tiempo real. No tiene FK a viaje (el viaje puede borrarse) ni a quien
/// canceló; origen y destino se copian para poder mostrarlos después.
/// </summary>
[Table("notificacion")]
public class Notificacion
{
    public const string TipoReservaCancelada = "reserva-cancelada";
    public const string TipoViajeCancelado = "viaje-cancelado";

    [Key]
    [Column("id_notificacion")]
    public long IdNotificacion { get; set; }

    /// <summary>Destinatario.</summary>
    [Column("id_usuario")]
    public int IdUsuario { get; set; }
    public Usuarios Usuario { get; set; } = null!;

    [Required, StringLength(40)]
    [Column("tipo")]
    public string Tipo { get; set; } = string.Empty;

    [Column("id_viaje")]
    public long? IdViaje { get; set; }

    /// <summary>Quien hizo el cambio (pasajero o conductor).</summary>
    [Column("id_actor")]
    public int? IdActor { get; set; }

    [StringLength(200)]
    [Column("origen")]
    public string? Origen { get; set; }

    [StringLength(200)]
    [Column("destino")]
    public string? Destino { get; set; }

    [Column("fecha", TypeName = "timestamp without time zone")]
    public DateTime Fecha { get; set; }

    [Column("leida")]
    public bool Leida { get; set; }
}
