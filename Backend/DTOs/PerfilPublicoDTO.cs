namespace Backend.DTOs;

/// <summary>
/// Datos de un usuario que cualquier persona autenticada puede ver: nunca incluye
/// cédula, correo, teléfonos ni quién escribió cada reseña. La edad y la placa sí se
/// muestran para que el pasajero identifique al conductor y su vehículo.
/// </summary>
public sealed class PerfilPublicoDto
{
    public int IdUsuario { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Ocupacion { get; set; }
    /// <summary>Null si no está registrada (0 o menos en la base).</summary>
    public int? Edad { get; set; }
    /// <summary>URL pública de la foto de perfil (bucket público); null si no tiene.</summary>
    public string? FotoPerfil { get; set; }
    public string? Descripcion { get; set; }
    public DateTime MiembroDesde { get; set; }
    public double? PromedioCalificacion { get; set; }
    public int TotalCalificaciones { get; set; }
    public int ViajesPublicados { get; set; }
    /// <summary>Viajes como conductor con al menos una reserva completada.</summary>
    public int ViajesRealizados { get; set; }
    public int ViajesComoPasajero { get; set; }
    public List<VehiculoPublicoDto> Vehiculos { get; set; } = [];
    /// <summary>Reseñas recibidas más recientes, anónimas.</summary>
    public List<ResenaPublicaDto> Resenas { get; set; } = [];
}

/// <summary>
/// Vehículo visible en el perfil. Solo las fotos del vehículo (frontal, lateral y
/// de perfil), nunca las de placa, licencia ni los documentos.
/// </summary>
public sealed class VehiculoPublicoDto
{
    public string Tipo { get; set; } = string.Empty;
    public string? Marca { get; set; }
    public string Modelo { get; set; } = string.Empty;
    /// <summary>Solo automóvil y moto; null en bicicletas o registros anteriores.</summary>
    public string? Placa { get; set; }
    public int Capacidad { get; set; }
    /// <summary>URLs firmadas de corta duración (bucket privado).</summary>
    public List<FotoVehiculoPublicaDto> Fotos { get; set; } = [];
}

/// <summary><c>Tipo</c>: frontal, lateral o perfil.</summary>
public sealed record FotoVehiculoPublicaDto(string Tipo, string Url);

public sealed record ResenaPublicaDto(long IdCalificacion, short Puntuacion, string? Comentario);

/// <summary>
/// Fila del ranking de usuarios. Solo datos que ya son públicos en el perfil:
/// nombre (primer nombre y apellido), foto, promedio y conteos.
/// </summary>
public sealed class RankingUsuarioDto
{
    public int Posicion { get; set; }
    public int IdUsuario { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? FotoPerfil { get; set; }
    /// <summary>Null si todavía no ha recibido calificaciones.</summary>
    public double? PromedioCalificacion { get; set; }
    public int TotalCalificaciones { get; set; }
    /// <summary>Viajes como conductor (con una reserva completada) más viajes como pasajero.</summary>
    public int ViajesRealizados { get; set; }
    public int ViajesComoConductor { get; set; }
    public int ViajesComoPasajero { get; set; }
}

/// <summary>Los dos rankings de la sección «Ranking».</summary>
public sealed class RankingDto
{
    /// <summary>Mejor promedio primero; a igualdad, más calificaciones.</summary>
    public List<RankingUsuarioDto> MejorCalificados { get; set; } = [];
    /// <summary>Más viajes realizados primero; a igualdad, mejor promedio.</summary>
    public List<RankingUsuarioDto> MasViajes { get; set; } = [];
}
