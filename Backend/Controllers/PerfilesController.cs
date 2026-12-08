using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Perfil público (solo lectura) de un usuario: conductor de un viaje o pasajero
/// que solicita uno. Las fotos del vehículo están en un bucket privado: se
/// devuelven como URLs firmadas de corta duración.
/// </summary>
[Route("api/perfiles")]
[ApiController]
public class PerfilesController(
    AppDbContext context,
    IAlmacenArchivos almacen,
    ILogger<PerfilesController> logger) : ControllerBase
{
    /// <summary>Reseñas que se devuelven como máximo, las más recientes primero.</summary>
    public const int MaximoResenas = 20;

    /// <summary>Vigencia de las URLs firmadas de las fotos del vehículo.</summary>
    public static readonly TimeSpan VigenciaFotos = TimeSpan.FromHours(1);

    [HttpGet("{idUsuario:int}")]
    public async Task<ActionResult<PerfilPublicoDto>> GetPerfil(int idUsuario, CancellationToken cancellationToken = default)
    {
        var perfil = await context.Usuarios.AsNoTracking()
            .Where(u => u.IdPersonas == idUsuario)
            .Select(u => new PerfilPublicoDto
            {
                IdUsuario = u.IdPersonas,
                Nombre = (u.PrimerNombre ?? "") + " " + (u.PrimerApellido ?? ""),
                Ocupacion = u.ocupacion,
                Edad = u.Edad > 0 ? u.Edad : null,
                FotoPerfil = u.FotoPerfil,
                Descripcion = u.Descripcion,
                MiembroDesde = u.fechaderegistro,
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (perfil is null)
            return NotFound();

        perfil.Nombre = perfil.Nombre.Trim();

        var puntuaciones = await context.Calificaciones.AsNoTracking()
            .Where(c => c.IdEvaluado == idUsuario)
            .Select(c => (int)c.Puntuacion)
            .ToListAsync(cancellationToken);
        perfil.TotalCalificaciones = puntuaciones.Count;
        perfil.PromedioCalificacion = puntuaciones.Count == 0
            ? null
            : Math.Round(puntuaciones.Average(), 1);

        // Anónimas: sin evaluador ni reserva, que permitirían identificar a quien calificó.
        perfil.Resenas = await context.Calificaciones.AsNoTracking()
            .Where(c => c.IdEvaluado == idUsuario)
            .OrderByDescending(c => c.IdCalificacion)
            .Take(MaximoResenas)
            .Select(c => new ResenaPublicaDto(c.IdCalificacion, c.Puntuacion, c.Comentario))
            .ToListAsync(cancellationToken);

        perfil.ViajesPublicados = await context.Viajes.CountAsync(v => v.IdUsuario == idUsuario, cancellationToken);
        perfil.ViajesRealizados = await context.Viajes.CountAsync(v =>
            v.IdUsuario == idUsuario
            && context.ReservasViaje.Any(r => r.IdViaje == v.IdViaje && r.Estado == "completada"),
            cancellationToken);
        perfil.ViajesComoPasajero = await context.ReservasViaje
            .CountAsync(r => r.IdPasajero == idUsuario && r.Estado == "completada", cancellationToken);

        // TPT: cada vehículo se carga con su subtipo para leer la placa. Solo los aprobados por
        // un administrador: uno en revisión o rechazado no se muestra, ni sus fotos.
        var vehiculos = await context.Vehiculos.AsNoTracking()
            .Where(v => v.IdUsuario == idUsuario && v.EstadoVerificacion == VerificacionVehiculo.Aprobado)
            .OrderBy(v => v.IdVehiculo)
            .ToListAsync(cancellationToken);
        var urls = await FirmarFotosAsync(idUsuario, vehiculos, cancellationToken);
        perfil.Vehiculos = vehiculos.Select(v => new VehiculoPublicoDto
        {
            Tipo = v.Tipo,
            Marca = v.Marca,
            Modelo = v.Modelo,
            Capacidad = v.Capacidad,
            Placa = v switch
            {
                Automovil a => a.Placa,
                Moto m => m.Placa,
                _ => null,
            },
            Fotos = FotosPublicas(v)
                .Where(f => urls.ContainsKey(f.Ruta))
                .Select(f => new FotoVehiculoPublicaDto(f.Tipo, urls[f.Ruta]))
                .ToList(),
        }).ToList();

        return perfil;
    }

    /// <summary>Usuarios que se muestran en cada ranking.</summary>
    public const int MaximoRanking = 10;

    /// <summary>
    /// Ranking de usuarios: los mejor calificados (solo quienes tienen al menos una
    /// calificación) y los que más viajes han realizado (como conductor o pasajero).
    /// </summary>
    [HttpGet("ranking")]
    public async Task<ActionResult<RankingDto>> GetRanking(CancellationToken cancellationToken = default)
    {
        var calificaciones = (await context.Calificaciones.AsNoTracking()
            .GroupBy(c => c.IdEvaluado)
            .Select(g => new { Id = g.Key, Total = g.Count(), Suma = g.Sum(c => (int)c.Puntuacion) })
            .ToListAsync(cancellationToken))
            .ToDictionary(x => x.Id, x => (x.Total, Promedio: Math.Round((double)x.Suma / x.Total, 1)));

        var comoConductor = (await context.Viajes.AsNoTracking()
            .Where(v => context.ReservasViaje.Any(r => r.IdViaje == v.IdViaje && r.Estado == "completada"))
            .GroupBy(v => v.IdUsuario)
            .Select(g => new { Id = g.Key, Total = g.Count() })
            .ToListAsync(cancellationToken))
            .ToDictionary(x => x.Id, x => x.Total);

        var comoPasajero = (await context.ReservasViaje.AsNoTracking()
            .Where(r => r.Estado == "completada")
            .GroupBy(r => r.IdPasajero)
            .Select(g => new { Id = g.Key, Total = g.Count() })
            .ToListAsync(cancellationToken))
            .ToDictionary(x => x.Id, x => x.Total);

        int Conductor(int id) => comoConductor.GetValueOrDefault(id);
        int Pasajero(int id) => comoPasajero.GetValueOrDefault(id);
        double Promedio(int id) => calificaciones.TryGetValue(id, out var c) ? c.Promedio : 0;
        int TotalCalif(int id) => calificaciones.TryGetValue(id, out var c) ? c.Total : 0;

        var mejores = calificaciones.Keys
            .OrderByDescending(Promedio).ThenByDescending(TotalCalif).ThenBy(id => id)
            .Take(MaximoRanking).ToList();
        var masViajes = comoConductor.Keys.Union(comoPasajero.Keys)
            .OrderByDescending(id => Conductor(id) + Pasajero(id)).ThenByDescending(Promedio).ThenBy(id => id)
            .Take(MaximoRanking).ToList();

        var ids = mejores.Union(masViajes).ToList();
        var usuarios = await context.Usuarios.AsNoTracking()
            .Where(u => ids.Contains(u.IdPersonas))
            .Select(u => new { u.IdPersonas, u.PrimerNombre, u.PrimerApellido, u.FotoPerfil })
            .ToDictionaryAsync(u => u.IdPersonas, cancellationToken);

        List<RankingUsuarioDto> Armar(IEnumerable<int> orden) => orden
            .Where(usuarios.ContainsKey)
            .Select((id, i) => new RankingUsuarioDto
            {
                Posicion = i + 1,
                IdUsuario = id,
                Nombre = $"{usuarios[id].PrimerNombre} {usuarios[id].PrimerApellido}".Trim(),
                FotoPerfil = usuarios[id].FotoPerfil,
                PromedioCalificacion = calificaciones.ContainsKey(id) ? Promedio(id) : null,
                TotalCalificaciones = TotalCalif(id),
                ViajesComoConductor = Conductor(id),
                ViajesComoPasajero = Pasajero(id),
                ViajesRealizados = Conductor(id) + Pasajero(id),
            })
            .ToList();

        return new RankingDto { MejorCalificados = Armar(mejores), MasViajes = Armar(masViajes) };
    }

    /// <summary>Solo fotos del vehículo; placa, licencia y documentos siguen privados.</summary>
    private static IEnumerable<(string Tipo, string Ruta)> FotosPublicas(Vehiculo v)
    {
        if (!string.IsNullOrWhiteSpace(v.FotoFrontal)) yield return ("frontal", v.FotoFrontal);
        if (!string.IsNullOrWhiteSpace(v.FotoLateral)) yield return ("lateral", v.FotoLateral);
    }

    /// <summary>
    /// Firma todas las fotos en una llamada. Si el almacén falla o no está
    /// configurado, el perfil se devuelve igual, sin fotos de vehículo.
    /// </summary>
    private async Task<IReadOnlyDictionary<string, string>> FirmarFotosAsync(
        int idUsuario, List<Vehiculo> vehiculos, CancellationToken cancellationToken)
    {
        var rutas = vehiculos.SelectMany(FotosPublicas).Select(f => f.Ruta).Distinct().ToList();
        if (rutas.Count == 0)
            return new Dictionary<string, string>();
        try
        {
            return await almacen.UrlsFirmadasAsync(rutas, VigenciaFotos, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "No se pudieron firmar las fotos de vehículo del perfil {IdUsuario}.", idUsuario);
            return new Dictionary<string, string>();
        }
    }
}
