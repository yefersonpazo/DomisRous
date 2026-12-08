using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Moderación. Cada ruta (salvo /yo) exige que <c>idAdmin</c> sea un usuario con
/// <see cref="Usuarios.EsAdministrador"/>, verificado en la base en cada llamada; el proxy
/// de Next.js toma ese id de la sesión, nunca del cliente. Es el punto de entrada común
/// para lo que se modere después (p. ej. comprobantes de conductores): se añade aquí una
/// sección con la misma guarda.
/// </summary>
[Route("api/admin")]
[ApiController]
public class AdministracionController(
    AppDbContext context,
    IAlmacenArchivos almacen,
    ILogger<AdministracionController> logger) : ControllerBase
{
    private const int TamanoPagina = 20;
    private static readonly TimeSpan VigenciaUrls = TimeSpan.FromHours(1);

    private static ObjectResult Error(int estado, string mensaje) =>
        new(new { error = mensaje }) { StatusCode = estado };

    private static DateTime AhoraColombia() =>
        DateTime.SpecifyKind(DateTime.UtcNow.AddHours(-5), DateTimeKind.Unspecified);

    private async Task<ObjectResult?> DenegarSiNoEsAdmin(int idAdmin, CancellationToken ct) =>
        await Administracion.EsAdministradorAsync(context, idAdmin, ct)
            ? null
            : Error(403, "No tienes permiso para esta sección.");

    // GET: api/admin/yo/5 — para que la interfaz sepa si muestra la sección. No revela nada más.
    [HttpGet("yo/{idUsuario:int}")]
    public async Task<ActionResult<AdminYoDto>> GetYo(int idUsuario, CancellationToken ct) =>
        new AdminYoDto { EsAdministrador = await Administracion.EsAdministradorAsync(context, idUsuario, ct) };

    // GET: api/admin/reportes?idAdmin=1&estado=pendiente&pagina=1
    [HttpGet("reportes")]
    public async Task<ActionResult<ReporteAdminListaDto>> GetReportes(
        [FromQuery] int idAdmin,
        [FromQuery] string? estado,
        [FromQuery] int pagina = 1,
        CancellationToken ct = default)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        if (estado is not null && !Reporte.Estados.Contains(estado))
            return Error(400, "Estado inválido.");
        pagina = Math.Max(1, pagina);

        // Un administrador no modera lo que lo involucra.
        var propios = context.Reportes.AsNoTracking()
            .Where(r => r.IdReportador != idAdmin && r.IdReportado != idAdmin);

        var conteosCrudos = await propios.GroupBy(r => r.Estado)
            .Select(g => new { Estado = g.Key, Total = g.Count() })
            .ToListAsync(ct);
        var conteos = Reporte.Estados.ToDictionary(
            e => e, e => conteosCrudos.FirstOrDefault(c => c.Estado == e)?.Total ?? 0);

        var consulta = estado is null ? propios : propios.Where(r => r.Estado == estado);
        var total = await consulta.CountAsync(ct);

        // Más antiguos primero: es una cola de trabajo.
        var filas = await consulta
            .OrderBy(r => r.FechaCreacion).ThenBy(r => r.IdReporte)
            .Skip((pagina - 1) * TamanoPagina).Take(TamanoPagina)
            .Select(r => new
            {
                Reporte = r,
                NombreReportador = r.Reportador.PrimerNombre + " " + r.Reportador.PrimerApellido,
                CorreoReportador = r.Reportador.Correo,
                NombreReportado = r.Reportado.PrimerNombre + " " + r.Reportado.PrimerApellido,
                CorreoReportado = r.Reportado.Correo,
                Evidencias = r.Evidencias.Count,
                Contra = context.Reportes.Count(x => x.IdReportado == r.IdReportado)
            })
            .ToListAsync(ct);

        return new ReporteAdminListaDto
        {
            Total = total,
            Pagina = pagina,
            TamanoPagina = TamanoPagina,
            Conteos = conteos,
            Reportes = filas.Select(f => Resumen<ReporteAdminResumenDto>(
                f.Reporte, f.NombreReportador, f.CorreoReportador, f.NombreReportado, f.CorreoReportado,
                f.Evidencias, f.Contra)).ToList()
        };
    }

    // GET: api/admin/reportes/5?idAdmin=1
    [HttpGet("reportes/{idReporte:long}")]
    public async Task<ActionResult<ReporteAdminDetalleDto>> GetReporte(
        long idReporte, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;

        var reporte = await context.Reportes.AsNoTracking()
            .Include(r => r.Reportador).Include(r => r.Reportado).Include(r => r.Revisor)
            .Include(r => r.Evidencias)
            .FirstOrDefaultAsync(r => r.IdReporte == idReporte, ct);
        if (reporte is null) return Error(404, "El reporte no existe.");
        if (reporte.IdReportador == idAdmin || reporte.IdReportado == idAdmin)
            return Error(403, "No puedes revisar un reporte en el que estás involucrado.");

        var contra = await context.Reportes.CountAsync(r => r.IdReportado == reporte.IdReportado, ct);
        var detalle = Resumen<ReporteAdminDetalleDto>(
            reporte,
            NombreCompleto(reporte.Reportador), reporte.Reportador.Correo,
            NombreCompleto(reporte.Reportado), reporte.Reportado.Correo,
            reporte.Evidencias.Count, contra);
        detalle.Descripcion = reporte.Descripcion;
        detalle.NotaRevision = reporte.NotaRevision;
        detalle.FechaActualizacion = reporte.FechaActualizacion;
        detalle.Revisor = reporte.Revisor is null
            ? null
            : new PersonaAdminDto { IdUsuario = reporte.Revisor.IdPersonas, Nombre = NombreCompleto(reporte.Revisor) };

        // Bucket privado: solo se muestran por URL firmada de 1 h. Si el almacén falla, el
        // detalle se entrega igual (sin imágenes) para no bloquear la revisión.
        IReadOnlyDictionary<string, string> firmadas = new Dictionary<string, string>();
        if (reporte.Evidencias.Count > 0)
        {
            try
            {
                firmadas = await almacen.UrlsFirmadasAsync(
                    reporte.Evidencias.Select(e => e.Ruta).ToList(), VigenciaUrls, ct, DestinoArchivo.Documentos);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "No se pudieron firmar las evidencias del reporte {IdReporte}.", idReporte);
            }
        }
        detalle.Evidencias = reporte.Evidencias.OrderBy(e => e.IdEvidencia).Select(e => new EvidenciaAdminDto
        {
            IdEvidencia = e.IdEvidencia,
            ContentType = e.ContentType,
            Url = firmadas.TryGetValue(e.Ruta, out var url) ? url : null
        }).ToList();
        return detalle;
    }

    // PUT: api/admin/reportes/5/estado
    [HttpPut("reportes/{idReporte:long}/estado")]
    public async Task<ActionResult<ReporteAdminDetalleDto>> PutEstado(
        long idReporte, ReporteEstadoUpdateDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (!Reporte.Estados.Contains(dto.Estado)) return Error(400, "Estado inválido.");
        var nota = string.IsNullOrWhiteSpace(dto.Nota) ? null : dto.Nota.Trim();
        if (nota is not null && nota.Length > Reporte.MaxNota)
            return Error(400, $"La nota no puede superar los {Reporte.MaxNota} caracteres.");

        var reporte = await context.Reportes.FirstOrDefaultAsync(r => r.IdReporte == idReporte, ct);
        if (reporte is null) return Error(404, "El reporte no existe.");
        if (reporte.IdReportador == dto.IdAdmin || reporte.IdReportado == dto.IdAdmin)
            return Error(403, "No puedes revisar un reporte en el que estás involucrado.");

        reporte.Estado = dto.Estado;
        reporte.IdRevisor = dto.IdAdmin;
        // La nota se conserva si no se envía otra: no se borra por cambiar de estado.
        if (nota is not null) reporte.NotaRevision = nota;
        reporte.FechaActualizacion = AhoraColombia();
        await context.SaveChangesAsync(ct);

        return await GetReporte(idReporte, dto.IdAdmin, ct);
    }

    private static string NombreCompleto(Usuarios u) =>
        string.Join(" ", new[] { u.PrimerNombre, u.PrimerApellido }.Where(n => !string.IsNullOrWhiteSpace(n)));

    private static T Resumen<T>(
        Reporte r, string nombreReportador, string? correoReportador, string nombreReportado,
        string? correoReportado, int evidencias, int contra) where T : ReporteAdminResumenDto, new() => new()
    {
        IdReporte = r.IdReporte,
        Estado = r.Estado,
        Motivo = r.Motivo,
        RolReportado = r.RolReportado,
        Reportador = new PersonaAdminDto { IdUsuario = r.IdReportador, Nombre = nombreReportador.Trim(), Correo = correoReportador },
        Reportado = new PersonaAdminDto { IdUsuario = r.IdReportado, Nombre = nombreReportado.Trim(), Correo = correoReportado },
        Origen = r.Origen,
        Destino = r.Destino,
        FechaViaje = r.FechaViaje,
        FechaCreacion = r.FechaCreacion,
        TotalEvidencias = evidencias,
        ReportesContraReportado = contra
    };
}
