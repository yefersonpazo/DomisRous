using Backend.Data;
using Backend.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Avisos pendientes de un usuario (hoy: cancelaciones de viaje). Como todo /api, solo lo
/// llama el servidor de Next.js con la clave interna; el proxy toma el usuario de la sesión.
/// </summary>
[Route("api/notificaciones")]
[ApiController]
public class NotificacionesController(AppDbContext context) : ControllerBase
{
    /// <summary>Avisos sin leer que se devuelven como máximo, los más antiguos primero.</summary>
    public const int MaximoPendientes = 20;

    // GET: api/notificaciones/5
    [HttpGet("{idUsuario:int}")]
    public async Task<ActionResult<List<NotificacionDto>>> GetPendientes(
        int idUsuario, CancellationToken cancellationToken)
    {
        if (idUsuario <= 0)
            return BadRequest("Falta un identificador de usuario válido.");

        var pendientes = await (
                from n in context.Notificaciones.AsNoTracking()
                where n.IdUsuario == idUsuario && !n.Leida
                join u in context.Usuarios on n.IdActor equals (int?)u.IdPersonas into actores
                from actor in actores.DefaultIfEmpty()
                orderby n.IdNotificacion
                select new NotificacionDto(
                    n.IdNotificacion,
                    n.Tipo,
                    n.IdViaje,
                    actor == null ? null : (actor.PrimerNombre ?? "") + " " + (actor.PrimerApellido ?? ""),
                    n.Origen,
                    n.Destino,
                    n.Fecha))
            .Take(MaximoPendientes)
            .ToListAsync(cancellationToken);

        return pendientes
            .Select(n => n with { NombreActor = string.IsNullOrWhiteSpace(n.NombreActor) ? null : n.NombreActor.Trim() })
            .ToList();
    }

    /// <summary>Marca leídos los avisos del usuario hasta el id indicado (el último que vio).</summary>
    // POST: api/notificaciones/5/leidas
    [HttpPost("{idUsuario:int}/leidas")]
    public async Task<IActionResult> MarcarLeidas(
        int idUsuario, MarcarNotificacionesDto dto, CancellationToken cancellationToken)
    {
        if (idUsuario <= 0 || dto.HastaId <= 0)
            return BadRequest("Faltan identificadores válidos.");

        var pendientes = await context.Notificaciones
            .Where(n => n.IdUsuario == idUsuario && !n.Leida && n.IdNotificacion <= dto.HastaId)
            .ToListAsync(cancellationToken);
        foreach (var notificacion in pendientes)
            notificacion.Leida = true;

        await context.SaveChangesAsync(cancellationToken);
        return Ok(new { marcadas = pendientes.Count });
    }
}
