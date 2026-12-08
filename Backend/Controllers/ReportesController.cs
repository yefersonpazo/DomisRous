using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Reportes de conducta entre participantes de un mismo viaje. Es de solo escritura para los
/// usuarios: el reportador solo puede saber QUÉ viajes/personas ya reportó (para deshabilitar
/// el botón); nunca el contenido, y la persona reportada no tiene ninguna ruta de lectura.
/// La revisión corresponde al equipo de soporte, fuera de esta API.
/// </summary>
[Route("api/reportes")]
[ApiController]
public class ReportesController(
    AppDbContext context,
    IAlmacenArchivos almacen,
    ILogger<ReportesController> logger) : ControllerBase
{
    /// <summary>Estados de reserva que prueban una interacción real en el viaje.</summary>
    private static readonly string[] EstadosConInteraccion = ["activa", "completada"];

    /// <summary>Fotos como máximo: 3 × 5 MB + campos de texto.</summary>
    private const long MaxBytesSolicitud = Reporte.MaxEvidencias * ValidadorArchivos.MaxBytes + 1024 * 1024;

    private static DateTime AhoraColombia() =>
        DateTime.SpecifyKind(DateTime.UtcNow.AddHours(-5), DateTimeKind.Unspecified);

    private static ObjectResult Error(int estado, string mensaje) =>
        new(new { error = mensaje }) { StatusCode = estado };

    // POST: api/reportes (multipart)
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxBytesSolicitud)]
    public async Task<ActionResult<ReporteCreadoDto>> PostReporte(
        [FromForm] ReporteCreateForm datos,
        CancellationToken cancellationToken)
    {
        if (datos.IdReportador == datos.IdReportado)
            return Error(400, "No puedes reportarte a ti mismo.");

        var motivo = (datos.Motivo ?? string.Empty).Trim();
        if (!MotivosReporte.Codigos.Contains(motivo))
            return Error(400, "Elige un motivo de la lista.");

        var descripcion = string.IsNullOrWhiteSpace(datos.Descripcion) ? null : datos.Descripcion.Trim();
        if (descripcion is not null && descripcion.Length > Reporte.MaxDescripcion)
            return Error(400, $"La descripción no puede superar los {Reporte.MaxDescripcion} caracteres.");
        if (descripcion is null && motivo == MotivosReporte.Otro)
            return Error(400, "Describe qué ocurrió cuando el motivo es «Otro comportamiento indebido».");

        var archivos = datos.Evidencias ?? [];
        if (archivos.Count > Reporte.MaxEvidencias)
            return Error(400, $"Puedes adjuntar hasta {Reporte.MaxEvidencias} imágenes.");

        var viaje = await context.Viajes.AsNoTracking()
            .Include(v => v.Ruta)
            .FirstOrDefaultAsync(v => v.IdViaje == datos.IdViaje, cancellationToken);
        if (viaje is null)
            return Error(404, "El viaje ya no existe, por lo que no se puede crear el reporte.");

        // Solo se reporta a quien participó en el mismo viaje, y siempre conductor ↔ pasajero.
        string rolReportado;
        if (viaje.IdUsuario == datos.IdReportador)
        {
            var pasajeroDelViaje = await context.ReservasViaje.AsNoTracking().AnyAsync(r =>
                r.IdViaje == viaje.IdViaje && r.IdPasajero == datos.IdReportado
                && EstadosConInteraccion.Contains(r.Estado), cancellationToken);
            if (!pasajeroDelViaje)
                return Error(403, "Solo puedes reportar a pasajeros que tuvieron una reserva en tu viaje.");
            rolReportado = Reporte.RolPasajero;
        }
        else
        {
            var fuePasajero = await context.ReservasViaje.AsNoTracking().AnyAsync(r =>
                r.IdViaje == viaje.IdViaje && r.IdPasajero == datos.IdReportador
                && EstadosConInteraccion.Contains(r.Estado), cancellationToken);
            if (!fuePasajero)
                return Error(403, "Solo puedes reportar en viajes en los que participaste.");
            if (viaje.IdUsuario != datos.IdReportado)
                return Error(403, "Como pasajero solo puedes reportar al conductor del viaje.");
            rolReportado = Reporte.RolConductor;
        }

        if (await context.Reportes.AnyAsync(r =>
                r.IdViaje == viaje.IdViaje && r.IdReportador == datos.IdReportador
                && r.IdReportado == datos.IdReportado, cancellationToken))
            return Error(409, "Ya enviaste un reporte sobre esta persona en este viaje.");

        // Se valida el contenido real de las imágenes antes de subir nada.
        var validados = new List<(IFormFile Archivo, ArchivoValidado Info)>();
        foreach (var archivo in archivos)
        {
            string? motivoError = null;
            var info = await ValidadorArchivos.ValidarAsync(
                archivo, ClaseArchivo.Imagen, cancellationToken, m => motivoError = m);
            if (info is null)
                return Error(400, motivoError ?? "La imagen no es válida.");
            validados.Add((archivo, info));
        }

        var rutasSubidas = new List<string>();
        try
        {
            var ahora = AhoraColombia();
            var reporte = new Reporte
            {
                IdViaje = viaje.IdViaje,
                IdReportador = datos.IdReportador,
                IdReportado = datos.IdReportado,
                RolReportado = rolReportado,
                Motivo = motivo,
                Descripcion = descripcion,
                Estado = Reporte.EstadoPendiente,
                Origen = viaje.Origen ?? viaje.Ruta?.Origen,
                Destino = viaje.Destino ?? viaje.Ruta?.Destino,
                FechaViaje = viaje.FechaHoraSalida,
                FechaCreacion = ahora,
                FechaActualizacion = ahora
            };

            // Bucket privado de documentos: nunca se genera una URL pública para estas rutas.
            foreach (var (archivo, info) in validados)
            {
                var ruta = $"reportes/{datos.IdReportador}/{Guid.NewGuid():N}.{info.Extension}";
                await using var flujo = archivo.OpenReadStream();
                await almacen.SubirAsync(ruta, flujo, info.ContentType, cancellationToken, DestinoArchivo.Documentos);
                rutasSubidas.Add(ruta);
                reporte.Evidencias.Add(new ReporteEvidencia { Ruta = ruta, ContentType = info.ContentType });
            }

            // Reporte y evidencias se guardan en un solo SaveChanges (una sola transacción).
            context.Reportes.Add(reporte);
            await context.SaveChangesAsync(cancellationToken);

            return CreatedAtAction(nameof(GetEnviados), new { idReportador = datos.IdReportador },
                new ReporteCreadoDto
                {
                    IdReporte = reporte.IdReporte,
                    IdViaje = reporte.IdViaje,
                    IdReportado = reporte.IdReportado,
                    Estado = reporte.Estado
                });
        }
        catch (AlmacenNoConfiguradoException)
        {
            await LimpiarAsync(rutasSubidas);
            return Error(503, "El almacenamiento de archivos no está configurado.");
        }
        catch (DbUpdateException ex)
        {
            // Carrera entre dos envíos: el índice único lo detiene; no queda nada subido.
            await LimpiarAsync(rutasSubidas);
            context.ChangeTracker.Clear();
            if (await context.Reportes.AnyAsync(r =>
                    r.IdViaje == viaje.IdViaje && r.IdReportador == datos.IdReportador
                    && r.IdReportado == datos.IdReportado, CancellationToken.None))
                return Error(409, "Ya enviaste un reporte sobre esta persona en este viaje.");
            logger.LogError(ex, "No se pudo guardar el reporte del viaje {IdViaje}.", viaje.IdViaje);
            throw;
        }
        catch
        {
            await LimpiarAsync(rutasSubidas);
            throw;
        }
    }

    // GET: api/reportes/enviados?idReportador=1
    // Solo (viaje, persona): sirve para mostrar «Reporte enviado». No devuelve el contenido.
    [HttpGet("enviados")]
    public async Task<ActionResult<IEnumerable<ReporteEnviadoDto>>> GetEnviados(
        [FromQuery] int idReportador, CancellationToken cancellationToken)
    {
        if (idReportador <= 0) return BadRequest(new { error = "Usuario inválido." });

        return await context.Reportes.AsNoTracking()
            .Where(r => r.IdReportador == idReportador)
            .Select(r => new ReporteEnviadoDto { IdViaje = r.IdViaje, IdReportado = r.IdReportado })
            .ToListAsync(cancellationToken);
    }

    // GET: api/reportes/viajes-compartidos?idReportador=1&idReportado=2
    // Viajes recientes en los que ambos participaron de verdad (más nuevo primero).
    [HttpGet("viajes-compartidos")]
    public async Task<ActionResult<IEnumerable<ViajeReportableDto>>> GetViajesCompartidos(
        [FromQuery] int idReportador, [FromQuery] int idReportado, CancellationToken cancellationToken)
    {
        if (idReportador <= 0 || idReportado <= 0 || idReportador == idReportado)
            return new List<ViajeReportableDto>();

        var reservas = await context.ReservasViaje.AsNoTracking()
            .Where(r => EstadosConInteraccion.Contains(r.Estado)
                && ((r.IdPasajero == idReportado && r.Viaje.IdUsuario == idReportador)
                    || (r.IdPasajero == idReportador && r.Viaje.IdUsuario == idReportado)))
            .OrderByDescending(r => r.Viaje.FechaHoraSalida)
            .Select(r => new
            {
                r.IdViaje,
                Origen = r.Viaje.Origen ?? r.Viaje.Ruta!.Origen,
                Destino = r.Viaje.Destino ?? r.Viaje.Ruta!.Destino,
                r.Viaje.FechaHoraSalida,
                ReportadoEsConductor = r.Viaje.IdUsuario == idReportado
            })
            .Take(20)
            .ToListAsync(cancellationToken);

        var reportados = await context.Reportes.AsNoTracking()
            .Where(r => r.IdReportador == idReportador && r.IdReportado == idReportado)
            .Select(r => r.IdViaje)
            .ToListAsync(cancellationToken);

        return reservas
            .DistinctBy(r => r.IdViaje)
            .Select(r => new ViajeReportableDto
            {
                IdViaje = r.IdViaje,
                Origen = r.Origen,
                Destino = r.Destino,
                FechaHoraSalida = r.FechaHoraSalida,
                RolReportado = r.ReportadoEsConductor ? Reporte.RolConductor : Reporte.RolPasajero,
                YaReportado = reportados.Contains(r.IdViaje)
            })
            .ToList();
    }

    private async Task LimpiarAsync(List<string> rutas)
    {
        if (rutas.Count == 0) return;
        try
        {
            await almacen.EliminarAsync(rutas, CancellationToken.None, DestinoArchivo.Documentos);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "No se pudieron borrar {Cantidad} evidencias huérfanas.", rutas.Count);
        }
    }
}
