using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace Backend.Tests;

/// <summary>Rol de administrador y moderación de reportes.</summary>
public sealed class AdministracionTests
{
    private const int Admin = 1;
    private const int Reportador = 2;
    private const int Reportado = 3;
    private const int Normal = 4;

    private sealed class AlmacenFalso(bool fallar = false) : IAlmacenArchivos
    {
        public TimeSpan? Vigencia { get; private set; }

        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas,
            TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            if (fallar) throw new AlmacenNoConfiguradoException();
            Vigencia = vigencia;
            return Task.FromResult<IReadOnlyDictionary<string, string>>(rutas.ToDictionary(r => r, r => $"firmada:{r}"));
        }

        public Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
    }

    private static Usuarios NuevoUsuario(int id, bool admin = false) => new()
    {
        IdPersonas = id, Cedula = id.ToString(), PrimerNombre = $"Nombre{id}", SegundoNombre = "",
        PrimerApellido = $"Apellido{id}", SegundoApellido = "", Correo = $"{id}@x.co",
        Contrasena = "x", rol = "ambos", ocupacion = "Estudiante", EsAdministrador = admin
    };

    private static Reporte NuevoReporte(long id, int reportador, int reportado, string estado = "pendiente",
        int evidencias = 0, DateTime? fecha = null)
    {
        var reporte = new Reporte
        {
            IdReporte = id, IdViaje = 10 + id, IdReportador = reportador, IdReportado = reportado,
            RolReportado = "conductor", Motivo = "acoso", Descripcion = "Texto del reporte", Estado = estado,
            Origen = "A", Destino = "B", FechaViaje = new DateTime(2026, 11, 20, 8, 0, 0),
            FechaCreacion = fecha ?? new DateTime(2026, 11, 21), FechaActualizacion = new DateTime(2026, 11, 21)
        };
        for (var i = 0; i < evidencias; i++)
            reporte.Evidencias.Add(new ReporteEvidencia { Ruta = $"reportes/{reportador}/{id}-{i}.jpg", ContentType = "image/jpeg" });
        return reporte;
    }

    private static async Task<AppDbContext> Contexto()
    {
        var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        context.Usuarios.AddRange(NuevoUsuario(Admin, admin: true), NuevoUsuario(Reportador),
            NuevoUsuario(Reportado), NuevoUsuario(Normal));
        context.Reportes.AddRange(
            NuevoReporte(1, Reportador, Reportado, "pendiente", evidencias: 2, fecha: new DateTime(2026, 11, 22)),
            NuevoReporte(2, Reportador, Reportado, "resuelto", fecha: new DateTime(2026, 11, 21)),
            NuevoReporte(3, Normal, Reportado, "pendiente", fecha: new DateTime(2026, 11, 20)));
        await context.SaveChangesAsync();
        return context;
    }

    private static AdministracionController Controlador(AppDbContext c, AlmacenFalso? a = null) =>
        new(c, a ?? new AlmacenFalso(), NullLogger<AdministracionController>.Instance);

    private static int Codigo(ActionResult resultado) => (resultado as ObjectResult)?.StatusCode ?? 200;

    [Fact]
    public async Task YoSoloDiceSiEsAdministrador()
    {
        await using var context = await Contexto();
        var c = Controlador(context);

        Assert.True((await c.GetYo(Admin, default)).Value!.EsAdministrador);
        Assert.False((await c.GetYo(Normal, default)).Value!.EsAdministrador);
        Assert.False((await c.GetYo(999, default)).Value!.EsAdministrador);
    }

    [Fact]
    public async Task UnUsuarioNormalNoPuedeListarVerNiCambiarReportes()
    {
        await using var context = await Contexto();
        var c = Controlador(context);

        Assert.Equal(403, Codigo((await c.GetReportes(Normal, null, 1, default)).Result!));
        Assert.Equal(403, Codigo((await c.GetReportes(Reportador, null, 1, default)).Result!));
        Assert.Equal(403, Codigo((await c.GetReporte(1, Reportado, default)).Result!));
        var cambio = await c.PutEstado(1, new ReporteEstadoUpdateDto { IdAdmin = Normal, Estado = "resuelto" }, default);
        Assert.Equal(403, Codigo(cambio.Result!));
        Assert.Equal("pendiente", (await context.Reportes.FindAsync(1L))!.Estado);
    }

    [Fact]
    public async Task ElRolSeVerificaEnLaBaseEnCadaLlamada()
    {
        await using var context = await Contexto();
        var c = Controlador(context);
        Assert.NotNull((await c.GetReportes(Admin, null, 1, default)).Value);

        (await context.Usuarios.FindAsync(Admin))!.EsAdministrador = false;
        await context.SaveChangesAsync();

        Assert.Equal(403, Codigo((await c.GetReportes(Admin, null, 1, default)).Result!));
    }

    [Fact]
    public async Task ListaConConteosPorEstadoYFiltraPorEstadoMasAntiguoPrimero()
    {
        await using var context = await Contexto();
        var c = Controlador(context);

        var todos = (await c.GetReportes(Admin, null, 1, default)).Value!;
        var pendientes = (await c.GetReportes(Admin, "pendiente", 1, default)).Value!;

        Assert.Equal(3, todos.Total);
        Assert.Equal([3L, 2L, 1L], todos.Reportes.Select(r => r.IdReporte));
        Assert.Equal(2, pendientes.Total);
        Assert.All(pendientes.Reportes, r => Assert.Equal("pendiente", r.Estado));
        Assert.Equal(2, todos.Conteos["pendiente"]);
        Assert.Equal(1, todos.Conteos["resuelto"]);
        Assert.Equal(0, todos.Conteos["archivado"]);
        // Contexto para decidir: cuántos reportes acumula la persona reportada.
        Assert.All(todos.Reportes, r => Assert.Equal(3, r.ReportesContraReportado));
        Assert.Equal(2, todos.Reportes.Single(r => r.IdReporte == 1).TotalEvidencias);
    }

    [Fact]
    public async Task UnEstadoInvalidoEnElFiltroDa400()
    {
        await using var context = await Contexto();

        Assert.Equal(400, Codigo((await Controlador(context).GetReportes(Admin, "inventado", 1, default)).Result!));
    }

    [Fact]
    public async Task ElDetalleMuestraAlReportadorYLasEvidenciasConUrlFirmadaDeUnaHora()
    {
        await using var context = await Contexto();
        var almacen = new AlmacenFalso();

        var detalle = (await Controlador(context, almacen).GetReporte(1, Admin, default)).Value!;

        Assert.Equal(Reportador, detalle.Reportador.IdUsuario);
        Assert.Equal("Texto del reporte", detalle.Descripcion);
        Assert.Equal(2, detalle.Evidencias.Count);
        Assert.All(detalle.Evidencias, e => Assert.StartsWith("firmada:reportes/", e.Url));
        Assert.Equal(TimeSpan.FromHours(1), almacen.Vigencia);
    }

    [Fact]
    public async Task SiElAlmacenFallaElDetalleSeEntregaSinUrls()
    {
        await using var context = await Contexto();

        var detalle = (await Controlador(context, new AlmacenFalso(fallar: true)).GetReporte(1, Admin, default)).Value!;

        Assert.Equal(2, detalle.Evidencias.Count);
        Assert.All(detalle.Evidencias, e => Assert.Null(e.Url));
    }

    [Fact]
    public async Task CambiarElEstadoRegistraRevisorNotaYFecha()
    {
        await using var context = await Contexto();

        var r = await Controlador(context).PutEstado(1,
            new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = "en_revision", Nota = "  Contacté a ambas partes  " }, default);

        Assert.Equal("en_revision", r.Value!.Estado);
        var guardado = await context.Reportes.FindAsync(1L);
        Assert.Equal(Admin, guardado!.IdRevisor);
        Assert.Equal("Contacté a ambas partes", guardado.NotaRevision);
        Assert.True(guardado.FechaActualizacion > new DateTime(2026, 11, 21));

        // Cambiar de estado sin nota no borra la anterior.
        await Controlador(context).PutEstado(1, new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = "resuelto" }, default);
        Assert.Equal("Contacté a ambas partes", (await context.Reportes.FindAsync(1L))!.NotaRevision);
    }

    [Theory]
    [InlineData("inventado", null)]
    [InlineData("", null)]
    public async Task RechazaEstadosInvalidos(string estado, string? nota)
    {
        await using var context = await Contexto();

        var r = await Controlador(context).PutEstado(1, new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = estado, Nota = nota }, default);

        Assert.Equal(400, Codigo(r.Result!));
        Assert.Equal("pendiente", (await context.Reportes.FindAsync(1L))!.Estado);
    }

    [Fact]
    public async Task LaNotaNoPuedeSuperar500Caracteres()
    {
        await using var context = await Contexto();

        var r = await Controlador(context).PutEstado(1,
            new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = "resuelto", Nota = new string('a', 501) }, default);

        Assert.Equal(400, Codigo(r.Result!));
    }

    [Fact]
    public async Task UnReporteInexistenteDa404()
    {
        await using var context = await Contexto();
        var c = Controlador(context);

        Assert.Equal(404, Codigo((await c.GetReporte(99, Admin, default)).Result!));
        Assert.Equal(404, Codigo((await c.PutEstado(99, new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = "resuelto" }, default)).Result!));
    }

    [Fact]
    public async Task UnAdministradorNoModeraReportesEnLosQueEstaInvolucrado()
    {
        await using var context = await Contexto();
        context.Reportes.AddRange(NuevoReporte(4, Admin, Reportado), NuevoReporte(5, Reportador, Admin));
        await context.SaveChangesAsync();
        var c = Controlador(context);

        var lista = (await c.GetReportes(Admin, null, 1, default)).Value!;

        Assert.DoesNotContain(lista.Reportes, r => r.IdReporte is 4 or 5);
        Assert.Equal(3, lista.Total);
        Assert.Equal(403, Codigo((await c.GetReporte(4, Admin, default)).Result!));
        Assert.Equal(403, Codigo((await c.PutEstado(5, new ReporteEstadoUpdateDto { IdAdmin = Admin, Estado = "resuelto" }, default)).Result!));
        Assert.Equal("pendiente", (await context.Reportes.FindAsync(5L))!.Estado);
    }

    [Fact]
    public async Task ElComandoConcedeYRetiraElRolPorCorreo()
    {
        await using var context = await Contexto();
        var servicios = new ServiceCollectionPrueba(context).Construir();

        Assert.Equal(0, await GestionAdministradores.EjecutarAsync(servicios, ["--hacer-administrador", "4@X.co"]));
        Assert.True((await context.Usuarios.FindAsync(Normal))!.EsAdministrador);
        Assert.Equal(0, await GestionAdministradores.EjecutarAsync(servicios, ["--quitar-administrador", "4@x.co"]));
        Assert.False((await context.Usuarios.FindAsync(Normal))!.EsAdministrador);
        Assert.Equal(1, await GestionAdministradores.EjecutarAsync(servicios, ["--hacer-administrador", "nadie@x.co"]));
        Assert.Equal(2, await GestionAdministradores.EjecutarAsync(servicios, ["--hacer-administrador"]));
    }

    [Fact]
    public async Task ElUsuarioPorDefectoNoEsAdministrador()
    {
        await using var context = await Contexto();

        Assert.False((await context.Usuarios.FindAsync(Normal))!.EsAdministrador);
        Assert.False(await Administracion.EsAdministradorAsync(context, 0));
    }

    /// <summary>Proveedor mínimo que entrega el contexto de la prueba al comando.</summary>
    private sealed class ServiceCollectionPrueba(AppDbContext context)
    {
        public IServiceProvider Construir()
        {
            var servicios = new ServiceCollection();
            servicios.AddSingleton(context);
            return servicios.BuildServiceProvider(new ServiceProviderOptions());
        }
    }
}
