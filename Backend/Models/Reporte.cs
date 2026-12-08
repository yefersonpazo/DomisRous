using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

/// <summary>
/// Denuncia de un participante de un viaje contra otro (conductor ↔ pasajero). Solo la lee
/// el equipo de soporte: ninguna ruta pública devuelve a quien reportó ni el contenido.
/// No tiene FK a viaje ni a reserva (el viaje puede borrarse y la denuncia debe conservarse),
/// por eso copia origen, destino y fecha del viaje.
/// </summary>
[Table("reporte")]
public class Reporte
{
    public const string EstadoPendiente = "pendiente";
    public const string EstadoEnRevision = "en_revision";
    public const string EstadoResuelto = "resuelto";
    public const string EstadoRechazado = "rechazado";
    public const string EstadoArchivado = "archivado";

    public static readonly string[] Estados =
        [EstadoPendiente, EstadoEnRevision, EstadoResuelto, EstadoRechazado, EstadoArchivado];

    public const string RolConductor = "conductor";
    public const string RolPasajero = "pasajero";

    public const int MaxDescripcion = 500;
    public const int MaxEvidencias = 3;
    public const int MaxNota = 500;

    [Key]
    [Column("id_reporte")]
    public long IdReporte { get; set; }

    [Column("id_viaje")]
    public long IdViaje { get; set; }

    [Column("id_reportador")]
    public int IdReportador { get; set; }
    public Usuarios Reportador { get; set; } = null!;

    [Column("id_reportado")]
    public int IdReportado { get; set; }
    public Usuarios Reportado { get; set; } = null!;

    /// <summary>Rol que tenía la persona reportada en el viaje.</summary>
    [Required, StringLength(20)]
    [Column("rol_reportado")]
    public string RolReportado { get; set; } = string.Empty;

    [Required, StringLength(40)]
    [Column("motivo")]
    public string Motivo { get; set; } = string.Empty;

    [StringLength(MaxDescripcion)]
    [Column("descripcion")]
    public string? Descripcion { get; set; }

    [Required, StringLength(20)]
    [Column("estado")]
    public string Estado { get; set; } = EstadoPendiente;

    [StringLength(200)]
    [Column("origen")]
    public string? Origen { get; set; }

    [StringLength(200)]
    [Column("destino")]
    public string? Destino { get; set; }

    [Column("fecha_viaje", TypeName = "timestamp without time zone")]
    public DateTime? FechaViaje { get; set; }

    [Column("fecha_creacion", TypeName = "timestamp without time zone")]
    public DateTime FechaCreacion { get; set; }

    [Column("fecha_actualizacion", TypeName = "timestamp without time zone")]
    public DateTime FechaActualizacion { get; set; }

    /// <summary>Administrador que cambió el estado por última vez.</summary>
    [Column("id_revisor")]
    public int? IdRevisor { get; set; }
    public Usuarios? Revisor { get; set; }

    /// <summary>Nota interna de la revisión; nunca se muestra a los usuarios.</summary>
    [StringLength(MaxNota)]
    [Column("nota_revision")]
    public string? NotaRevision { get; set; }

    public ICollection<ReporteEvidencia> Evidencias { get; set; } = new List<ReporteEvidencia>();
}

/// <summary>Imagen adjunta a un reporte. Se guarda solo la ruta en el bucket privado.</summary>
[Table("reporte_evidencia")]
public class ReporteEvidencia
{
    [Key]
    [Column("id_evidencia")]
    public long IdEvidencia { get; set; }

    [Column("id_reporte")]
    public long IdReporte { get; set; }
    public Reporte Reporte { get; set; } = null!;

    [Required, StringLength(300)]
    [Column("ruta")]
    public string Ruta { get; set; } = string.Empty;

    [Required, StringLength(40)]
    [Column("content_type")]
    public string ContentType { get; set; } = string.Empty;
}

/// <summary>Motivos admitidos; el código es lo que se guarda y lo que valida el CHECK.</summary>
public static class MotivosReporte
{
    public const string Otro = "otro";

    public static readonly string[] Codigos =
    [
        "irrespetuoso", "acoso", "conduccion-imprudente", "incumple-condiciones", "dano-vehiculo",
        "no-asistio", "cancelacion-reiterada", "informacion-falsa", "sustancias", Otro
    ];
}
