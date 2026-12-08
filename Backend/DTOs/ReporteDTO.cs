using System.ComponentModel.DataAnnotations;

namespace Backend.DTOs;

/// <summary>Formulario multipart de un reporte; el reportador lo fija el proxy desde la sesión.</summary>
public class ReporteCreateForm
{
    [Range(1, int.MaxValue)]
    public int IdReportador { get; set; }

    [Range(1, long.MaxValue)]
    public long IdViaje { get; set; }

    [Range(1, int.MaxValue)]
    public int IdReportado { get; set; }

    [Required]
    public string Motivo { get; set; } = string.Empty;

    public string? Descripcion { get; set; }

    public List<IFormFile>? Evidencias { get; set; }
}

public class ReporteCreadoDto
{
    public long IdReporte { get; set; }
    public long IdViaje { get; set; }
    public int IdReportado { get; set; }
    public string Estado { get; set; } = string.Empty;
}

/// <summary>Reporte ya enviado por el usuario, solo para deshabilitar el botón (sin contenido).</summary>
public class ReporteEnviadoDto
{
    public long IdViaje { get; set; }
    public int IdReportado { get; set; }
}

/// <summary>Viaje en el que dos usuarios participaron juntos y que permite reportar.</summary>
public class ViajeReportableDto
{
    public long IdViaje { get; set; }
    public string? Origen { get; set; }
    public string? Destino { get; set; }
    public DateTime FechaHoraSalida { get; set; }
    /// <summary>Rol de la persona que se reportaría.</summary>
    public string RolReportado { get; set; } = string.Empty;
    public bool YaReportado { get; set; }
}
