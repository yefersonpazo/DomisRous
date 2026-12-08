using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Backend.Tests;

/// <summary>
/// Reglas de los reportes: solo entre participantes reales del mismo viaje, sin duplicados,
/// con evidencias privadas y sin exponer el contenido a nadie por las rutas de lectura.
/// </summary>
public sealed class ReportesTests
{
    private const int Conductor = 1;
    private const int Pasajero = 2;
    private const int OtroPasajero = 3;
    private const int Ajeno = 4;
    private const long Viaje = 10;

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1];
    private static readonly byte[] Texto = "no soy una imagen"u8.ToArray();

    private sealed class AlmacenFalso : IAlmacenArchivos
    {
        public List<(string Ruta, DestinoArchivo Destino)> Subidas { get; } = [];
        public List<string> Eliminadas { get; } = [];
        public bool FallarAlSubirLaSegunda { get; init; }

        public Task<string> SubirAsync(string ruta, Stream contenido, string contentType,
            CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            if (FallarAlSubirLaSegunda && Subidas.Count == 1) throw new AlmacenNoConfiguradoException();
            Subidas.Add((ruta, destino));
            return Task.FromResult(ruta);
        }

        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken,
            DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            Eliminadas.AddRange(rutas);
            return Task.CompletedTask;
        }

        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
    }

    private static Usuarios NuevoUsuario(int id) => new()
    {
        IdPersonas = id, Cedula = id.ToString(), PrimerNombre = $"Nombre{id}", SegundoNombre = "",
        PrimerApellido = $"Apellido{id}", SegundoApellido = "", Correo = $"{id}@x.co",
        Contrasena = "x", rol = "ambos", ocupacion = "Estudiante"
    };

    /// <summary>Viaje 10 del conductor; el pasajero 2 está en trayecto y el 3 ya canceló. El 4 es ajeno.</summary>
    private static async Task<AppDbContext> ContextoConViaje()
    {
        var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        context.Usuarios.AddRange(NuevoUsuario(Conductor), NuevoUsuario(Pasajero),
            NuevoUsuario(OtroPasajero), NuevoUsuario(Ajeno));
        context.Viajes.Add(new Viaje
        {
            IdViaje = Viaje, IdUsuario = Conductor, Origen = "A", Destino = "B", Costo = 3000,
            CuposDisponibles = 1, Estado = "Activo", FechaHoraSalida = new DateTime(2026, 11, 23, 8, 0, 0)
        });
        context.ReservasViaje.AddRange(
            new ReservaViaje { IdReserva = 20, IdViaje = Viaje, IdPasajero = Pasajero, Estado = "activa" },
            new ReservaViaje { IdReserva = 21, IdViaje = Viaje, IdPasajero = OtroPasajero, Estado = "cancelada" });
        await context.SaveChangesAsync();
        return context;
    }

    private static ReportesController Controlador(AppDbContext context, AlmacenFalso? almacen = null) =>
        new(context, almacen ?? new AlmacenFalso(), NullLogger<ReportesController>.Instance);

    private static IFormFile Imagen(byte[]? contenido = null)
    {
        var bytes = contenido ?? Jpeg;
        return new FormFile(new MemoryStream(bytes), 0, bytes.Length, "evidencias", "foto.jpg");
    }

    private static ReporteCreateForm Formulario(int reportador, int reportado, string motivo = "acoso",
        string? descripcion = "Hechos objetivos.", params IFormFile[] evidencias) => new()
    {
        IdReportador = reportador, IdViaje = Viaje, IdReportado = reportado, Motivo = motivo,
        Descripcion = descripcion, Evidencias = evidencias.ToList()
    };

    private static int Estado(ActionResult resultado) => resultado switch
    {
        CreatedAtActionResult => 201,
        ObjectResult o => o.StatusCode ?? 200,
        StatusCodeResult s => s.StatusCode,
        _ => 200
    };

    private static async Task<int> Enviar(ReportesController c, ReporteCreateForm f)
    {
        var r = await c.PostReporte(f, CancellationToken.None);
        return r.Result is null ? 200 : Estado(r.Result);
    }

    [Fact]
    public async Task ElConductorReportaAUnPasajeroDelViaje()
    {
        await using var context = await ContextoConViaje();

        var r = await Controlador(context).PostReporte(Formulario(Conductor, Pasajero), CancellationToken.None);

        var creado = Assert.IsType<CreatedAtActionResult>(r.Result);
        var dto = Assert.IsType<ReporteCreadoDto>(creado.Value);
        Assert.Equal("pendiente", dto.Estado);
        var guardado = await context.Reportes.SingleAsync();
        Assert.Equal("pasajero", guardado.RolReportado);
        Assert.Equal(Conductor, guardado.IdReportador);
        Assert.Equal("A", guardado.Origen);
        Assert.Equal("B", guardado.Destino);
        Assert.Equal(new DateTime(2026, 11, 23, 8, 0, 0), guardado.FechaViaje);
        Assert.Equal("Hechos objetivos.", guardado.Descripcion);
    }

    [Fact]
    public async Task ElPasajeroReportaAlConductor()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(201, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, "conduccion-imprudente")));

        Assert.Equal("conductor", (await context.Reportes.SingleAsync()).RolReportado);
    }

    [Fact]
    public async Task NoSePuedeReportarseASiMismo()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(400, await Enviar(Controlador(context), Formulario(Pasajero, Pasajero)));
        Assert.Empty(context.Reportes);
    }

    [Fact]
    public async Task UnPasajeroNoPuedeReportarAOtroPasajero()
    {
        await using var context = await ContextoConViaje();
        context.ReservasViaje.Add(new ReservaViaje { IdReserva = 22, IdViaje = Viaje, IdPasajero = Ajeno, Estado = "activa" });
        await context.SaveChangesAsync();

        Assert.Equal(403, await Enviar(Controlador(context), Formulario(Ajeno, Pasajero)));
    }

    [Fact]
    public async Task QuienNoParticipoEnElViajeNoPuedeReportar()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(403, await Enviar(Controlador(context), Formulario(Ajeno, Conductor)));
        Assert.Equal(403, await Enviar(Controlador(context), Formulario(Conductor, Ajeno)));
        Assert.Empty(context.Reportes);
    }

    [Fact]
    public async Task UnaReservaCanceladaNoCuentaComoInteraccion()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(403, await Enviar(Controlador(context), Formulario(OtroPasajero, Conductor)));
        Assert.Equal(403, await Enviar(Controlador(context), Formulario(Conductor, OtroPasajero)));
    }

    [Fact]
    public async Task UnaReservaCompletadaPermiteReportar()
    {
        await using var context = await ContextoConViaje();
        (await context.ReservasViaje.FindAsync(20L))!.Estado = "completada";
        await context.SaveChangesAsync();

        Assert.Equal(201, await Enviar(Controlador(context), Formulario(Pasajero, Conductor)));
    }

    [Fact]
    public async Task UnViajeInexistenteDa404()
    {
        await using var context = await ContextoConViaje();
        var formulario = Formulario(Pasajero, Conductor);
        formulario.IdViaje = 999;

        Assert.Equal(404, await Enviar(Controlador(context), formulario));
    }

    [Fact]
    public async Task NoAdmiteDosReportesDeLaMismaPersonaEnElMismoViaje()
    {
        await using var context = await ContextoConViaje();
        var controlador = Controlador(context);

        Assert.Equal(201, await Enviar(controlador, Formulario(Pasajero, Conductor)));
        Assert.Equal(409, await Enviar(controlador, Formulario(Pasajero, Conductor, "otro", "Otra vez")));
        Assert.Equal(1, await context.Reportes.CountAsync());
        // La otra dirección es una relación distinta y sí se admite.
        Assert.Equal(201, await Enviar(controlador, Formulario(Conductor, Pasajero)));
    }

    [Theory]
    [InlineData("inventado")]
    [InlineData("")]
    public async Task ElMotivoDebeSerDeLaLista(string motivo)
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(400, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, motivo)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task OtroMotivoExigeDescripcion(string? descripcion)
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(400, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, "otro", descripcion)));
    }

    [Fact]
    public async Task LaDescripcionEsOpcionalConUnMotivoDeLaLista()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(201, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, "acoso", null)));
        Assert.Null((await context.Reportes.SingleAsync()).Descripcion);
    }

    [Fact]
    public async Task LaDescripcionNoPuedeSuperar500Caracteres()
    {
        await using var context = await ContextoConViaje();

        Assert.Equal(400, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, "acoso", new string('a', 501))));
        Assert.Equal(201, await Enviar(Controlador(context), Formulario(Pasajero, Conductor, "acoso", new string('a', 500))));
    }

    [Fact]
    public async Task LasEvidenciasVanAlBucketPrivadoYSeGuardanConElReporte()
    {
        await using var context = await ContextoConViaje();
        var almacen = new AlmacenFalso();

        var estado = await Enviar(Controlador(context, almacen),
            Formulario(Pasajero, Conductor, "acoso", "x", Imagen(), Imagen()));

        Assert.Equal(201, estado);
        Assert.Equal(2, almacen.Subidas.Count);
        Assert.All(almacen.Subidas, s =>
        {
            Assert.Equal(DestinoArchivo.Documentos, s.Destino);
            Assert.StartsWith($"reportes/{Pasajero}/", s.Ruta);
        });
        var evidencias = await context.ReporteEvidencias.ToListAsync();
        Assert.Equal(2, evidencias.Count);
        Assert.All(evidencias, e => Assert.Equal("image/jpeg", e.ContentType));
    }

    [Fact]
    public async Task AdmiteComoMaximoTresEvidencias()
    {
        await using var context = await ContextoConViaje();
        var almacen = new AlmacenFalso();

        var estado = await Enviar(Controlador(context, almacen),
            Formulario(Pasajero, Conductor, "acoso", "x", Imagen(), Imagen(), Imagen(), Imagen()));

        Assert.Equal(400, estado);
        Assert.Empty(almacen.Subidas);
        Assert.Empty(context.Reportes);
    }

    [Fact]
    public async Task RechazaArchivosQueNoSonImagenesSinSubirNada()
    {
        await using var context = await ContextoConViaje();
        var almacen = new AlmacenFalso();

        var estado = await Enviar(Controlador(context, almacen),
            Formulario(Pasajero, Conductor, "acoso", "x", Imagen(), Imagen(Texto)));

        Assert.Equal(400, estado);
        Assert.Empty(almacen.Subidas);
        Assert.Empty(context.Reportes);
    }

    [Fact]
    public async Task SiFallaLaSubidaSeBorranLasEvidenciasYNoQuedaReporte()
    {
        await using var context = await ContextoConViaje();
        var almacen = new AlmacenFalso { FallarAlSubirLaSegunda = true };

        var estado = await Enviar(Controlador(context, almacen),
            Formulario(Pasajero, Conductor, "acoso", "x", Imagen(), Imagen()));

        Assert.Equal(503, estado);
        Assert.Empty(context.Reportes);
        Assert.Equal(almacen.Subidas.Select(s => s.Ruta), almacen.Eliminadas);
    }

    [Fact]
    public async Task ElListadoDeEnviadosSoloDevuelveViajeYPersonaSinContenido()
    {
        await using var context = await ContextoConViaje();
        var controlador = Controlador(context);
        await Enviar(controlador, Formulario(Pasajero, Conductor, "acoso", "secreto"));

        var propios = (await controlador.GetEnviados(Pasajero, CancellationToken.None)).Value!.ToList();
        var delReportado = (await controlador.GetEnviados(Conductor, CancellationToken.None)).Value!;

        var unico = Assert.Single(propios);
        Assert.Equal(Viaje, unico.IdViaje);
        Assert.Equal(Conductor, unico.IdReportado);
        // Quien fue reportado no ve nada: su lista solo contiene lo que él mismo reportó.
        Assert.Empty(delReportado);
        Assert.Equal(["IdReportado", "IdViaje"],
            typeof(ReporteEnviadoDto).GetProperties().Select(p => p.Name).Order());
    }

    [Fact]
    public async Task LosViajesCompartidosSoloIncluyenInteraccionesRealesYMarcanLosYaReportados()
    {
        await using var context = await ContextoConViaje();
        var controlador = Controlador(context);

        var antes = (await controlador.GetViajesCompartidos(Pasajero, Conductor, CancellationToken.None)).Value!.ToList();
        await Enviar(controlador, Formulario(Pasajero, Conductor));
        var despues = (await controlador.GetViajesCompartidos(Pasajero, Conductor, CancellationToken.None)).Value!.ToList();

        Assert.Equal(Viaje, Assert.Single(antes).IdViaje);
        Assert.Equal("conductor", antes[0].RolReportado);
        Assert.False(antes[0].YaReportado);
        Assert.True(Assert.Single(despues).YaReportado);

        // Sin viaje en común (o con reserva cancelada) no hay nada que reportar.
        Assert.Empty((await controlador.GetViajesCompartidos(Ajeno, Conductor, CancellationToken.None)).Value!);
        Assert.Empty((await controlador.GetViajesCompartidos(OtroPasajero, Conductor, CancellationToken.None)).Value!);
        Assert.Empty((await controlador.GetViajesCompartidos(Pasajero, Pasajero, CancellationToken.None)).Value!);
    }

    [Fact]
    public async Task ElReporteSobreviveSiSeBorraElViaje()
    {
        await using var context = await ContextoConViaje();
        await Enviar(Controlador(context), Formulario(Pasajero, Conductor));

        context.ReservasViaje.RemoveRange(context.ReservasViaje);
        context.Viajes.RemoveRange(context.Viajes);
        await context.SaveChangesAsync();

        Assert.Equal(1, await context.Reportes.CountAsync());
    }
}
