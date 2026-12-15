using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.DTOs;

/// <summary>Conductor de un vehículo en revisión. Solo lo ven administradores.</summary>
public class ConductorAdminDto
{
    public int IdUsuario { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Correo { get; set; }
    /// <summary>
    /// Celular registrado (el primero, como +57…), para que la central lo contacte por WhatsApp,
    /// llamada o SMS. null si la cuenta no tiene ninguno.
    /// </summary>
    public string? Telefono { get; set; }
}

/// <summary>Fila de la cola de verificación de conductores.</summary>
public class VehiculoAdminResumenDto
{
    public long IdVehiculo { get; set; }
    public string Tipo { get; set; } = string.Empty;
    public string? Marca { get; set; }
    public string Modelo { get; set; } = string.Empty;
    public string? Placa { get; set; }
    public string EstadoVerificacion { get; set; } = string.Empty;
    public DateTime? FechaRegistro { get; set; }
    public DateTime? FechaVerificacion { get; set; }
    public ConductorAdminDto Conductor { get; set; } = new();
}

public class VehiculoAdminListaDto
{
    public int Total { get; set; }
    public int Pagina { get; set; }
    public int TamanoPagina { get; set; }
    /// <summary>Cantidad por estado, sin importar el filtro (para las pestañas).</summary>
    public Dictionary<string, int> Conteos { get; set; } = new();
    public List<VehiculoAdminResumenDto> Vehiculos { get; set; } = new();
}

/// <summary>Datos personales que el administrador compara con la licencia.</summary>
public class ConductorAdminDetalleDto : ConductorAdminDto
{
    public string NombreCompleto { get; set; } = string.Empty;
    public string? Cedula { get; set; }
    public int? Edad { get; set; }
    public string? Ocupacion { get; set; }
    /// <summary>URL pública de la foto de perfil (null si no tiene).</summary>
    public string? FotoPerfil { get; set; }
    public DateTime? MiembroDesde { get; set; }
}

/// <summary>Documento del registro. Se muestra solo por URL firmada temporal.</summary>
public class DocumentoVehiculoAdminDto
{
    /// <summary>fotoFrontal, fotoLateral, fotoPlaca, fotoLicencia, docSoat o docTecnomecanica.</summary>
    public string Clave { get; set; } = string.Empty;
    public string Etiqueta { get; set; } = string.Empty;
    /// <summary>imagen o pdf.</summary>
    public string Formato { get; set; } = string.Empty;
    /// <summary>URL firmada (1 h); null si el almacén no pudo firmarla.</summary>
    public string? Url { get; set; }
}

public class VehiculoAdminDetalleDto
{
    public long IdVehiculo { get; set; }
    public string Tipo { get; set; } = string.Empty;
    public string? Marca { get; set; }
    public string Modelo { get; set; } = string.Empty;
    public string? Placa { get; set; }
    public int Capacidad { get; set; }
    public string EstadoVerificacion { get; set; } = string.Empty;
    public DateTime? FechaRegistro { get; set; }
    public DateTime? FechaVerificacion { get; set; }
    /// <summary>Datos propios del tipo (puertas, modalidad, número de serie…), ya en texto.</summary>
    public List<DatoVehiculoAdminDto> Datos { get; set; } = new();
    public ConductorAdminDetalleDto Conductor { get; set; } = new();
    public string? NotaVerificacion { get; set; }
    public PersonaAdminDto? Verificador { get; set; }
    public List<DocumentoVehiculoAdminDto> Documentos { get; set; } = new();
}

public record DatoVehiculoAdminDto(string Etiqueta, string Valor);

public class VerificacionVehiculoUpdateDto
{
    [Range(1, int.MaxValue)]
    public int IdAdmin { get; set; }

    [Required]
    public string Estado { get; set; } = string.Empty;

    /// <summary>Mensaje para el conductor; obligatorio al rechazar.</summary>
    [StringLength(VerificacionVehiculo.MaxNota)]
    public string? Nota { get; set; }
}
