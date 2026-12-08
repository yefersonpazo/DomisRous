using System.ComponentModel.DataAnnotations;

namespace Backend.DTOs;

public class AdminYoDto
{
    public bool EsAdministrador { get; set; }
}

public class PersonaAdminDto
{
    public int IdUsuario { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Correo { get; set; }
}

/// <summary>Fila de la lista de moderación. Solo la ven administradores.</summary>
public class ReporteAdminResumenDto
{
    public long IdReporte { get; set; }
    public string Estado { get; set; } = string.Empty;
    public string Motivo { get; set; } = string.Empty;
    public string RolReportado { get; set; } = string.Empty;
    public PersonaAdminDto Reportador { get; set; } = new();
    public PersonaAdminDto Reportado { get; set; } = new();
    public string? Origen { get; set; }
    public string? Destino { get; set; }
    public DateTime? FechaViaje { get; set; }
    public DateTime FechaCreacion { get; set; }
    public int TotalEvidencias { get; set; }
    /// <summary>Cuántos reportes en total tiene la persona reportada (contexto para decidir).</summary>
    public int ReportesContraReportado { get; set; }
}

public class ReporteAdminListaDto
{
    /// <summary>Reportes que cumplen el filtro (para paginar).</summary>
    public int Total { get; set; }
    public int Pagina { get; set; }
    public int TamanoPagina { get; set; }
    /// <summary>Cantidad por estado, sin importar el filtro (para las pestañas).</summary>
    public Dictionary<string, int> Conteos { get; set; } = new();
    public List<ReporteAdminResumenDto> Reportes { get; set; } = new();
}

public class EvidenciaAdminDto
{
    public long IdEvidencia { get; set; }
    public string ContentType { get; set; } = string.Empty;
    /// <summary>URL firmada temporal (1 h); null si el almacén no pudo firmarla.</summary>
    public string? Url { get; set; }
}

public class ReporteAdminDetalleDto : ReporteAdminResumenDto
{
    public string? Descripcion { get; set; }
    public string? NotaRevision { get; set; }
    public PersonaAdminDto? Revisor { get; set; }
    public DateTime FechaActualizacion { get; set; }
    public List<EvidenciaAdminDto> Evidencias { get; set; } = new();
}

public class ReporteEstadoUpdateDto
{
    [Range(1, int.MaxValue)]
    public int IdAdmin { get; set; }

    [Required]
    public string Estado { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Nota { get; set; }
}
