namespace Backend.DTOs;

/// <summary>
/// Aviso pendiente. <c>NombreActor</c> es el primer nombre y apellido de quien canceló
/// (la otra parte ya lo conoce por el viaje); nunca su correo, cédula ni teléfono.
/// </summary>
public sealed record NotificacionDto(
    long IdNotificacion,
    string Tipo,
    long? IdViaje,
    string? NombreActor,
    string? Origen,
    string? Destino,
    DateTime Fecha);

/// <summary>Marca como leídos los avisos del usuario con id hasta <c>HastaId</c> (incluido).</summary>
public sealed class MarcarNotificacionesDto
{
    public long HastaId { get; set; }
}
