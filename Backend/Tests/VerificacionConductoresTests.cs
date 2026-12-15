using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Backend.Tests;

/// <summary>
/// Verificación de conductores: solo un administrador revisa los documentos, y hasta que
/// aprueba el vehículo su dueño no conduce ni se muestra en público.
/// </summary>
public sealed class VerificacionConductoresTests
{
    private const int Admin = 1;
    private const int Conductor = 2;
    private const int Normal = 3;
    private const int OtroConductor = 4;

    private sealed class AlmacenFalso(bool fallar = false) : IAlmacenArchivos
    {
        public List<string> Firmadas { get; } = [];
        public TimeSpan? Vigencia { get; private set; }

        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas,
            TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            if (fallar) throw new AlmacenNoConfiguradoException();
            Assert.Equal(DestinoArchivo.Documentos, destino);
            Vigencia = vigencia;
            Firmadas.AddRange(rutas);
            return Task.FromResult<IReadOnlyDictionary<string, string>>(rutas.ToDictionary(r => r, r => $"https://firmada/{r}"));
        }

        public Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
    }

    private static Usuarios NuevoUsuario(int id, bool admin = false) => new()
    {
        IdPersonas = id, Cedula = $"10{id}", PrimerNombre = $"Nombre{id}", SegundoNombre = "Segundo",
        PrimerApellido = $"Apellido{id}", SegundoApellido = "", Correo = $"{id}@x.co", Edad = 21,
        Contrasena = "x", rol = "ambos", ocupacion = "Estudiante", EsAdministrador = admin,
        FotoPerfil = $"https://publica/perfiles/{id}.jpg",
    };

    private static Automovil Carro(long id, int idUsuario, string estado = VerificacionVehiculo.Pendiente) => new()
    {
        IdVehiculo = id, IdUsuario = idUsuario, Tipo = "automovil", Marca = "Mazda", Modelo = "2", Capacidad = 4,
        NumeroPuertas = 4, Placa = "ABC123", EstadoVerificacion = estado,
        FotoFrontal = $"vehiculos/{idUsuario}/{id}/fotoFrontal.jpg", FotoLateral = $"vehiculos/{idUsuario}/{id}/fotoLateral.jpg",
        FotoPlaca = $"vehiculos/{idUsuario}/{id}/fotoPlaca.jpg", FotoLicencia = $"vehiculos/{idUsuario}/{id}/fotoLicencia.jpg",
        DocSoat = $"vehiculos/{idUsuario}/{id}/docSoat.pdf", DocTecnomecanica = $"vehiculos/{idUsuario}/{id}/docTecnomecanica.pdf",
        FechaRegistro = new DateTime(2026, 11, 20).AddHours(id),
    };

    private static async Task<AppDbContext> Contexto()
    {
        var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        context.Usuarios.AddRange(NuevoUsuario(Admin, admin: true), NuevoUsuario(Conductor),
            NuevoUsuario(Normal), NuevoUsuario(OtroConductor));
        context.Vehiculos.AddRange(
            Carro(5, Conductor),
            Carro(6, OtroConductor, VerificacionVehiculo.Aprobado),
            Carro(7, Admin)); // del propio administrador: no lo ve
        await context.SaveChangesAsync();
        return context;
    }

    private static VerificacionConductoresController Controlador(AppDbContext c, AlmacenFalso? a = null) =>
        new(c, a ?? new AlmacenFalso(), NullLogger<VerificacionConductoresController>.Instance);

    private static int Codigo(ActionResult resultado) => (resultado as ObjectResult)?.StatusCode ?? 200;

    private static Task<ActionResult<VehiculoAdminDetalleDto>> Decidir(
        AppDbContext c, long id, string estado, string? nota = null, int idAdmin = Admin) =>
        Controlador(c).PutVerificacion(id, new VerificacionVehiculoUpdateDto { IdAdmin = idAdmin, Estado = estado, Nota = nota }, default);

    [Fact]
    public async Task UnUsuarioNormalNoPuedeVerNiDecidir()
    {
        await using var context = await Contexto();
        var c = Controlador(context);

        Assert.Equal(403, Codigo((await c.GetVehiculos(Normal, null, 1, default)).Result!));
        Assert.Equal(403, Codigo((await c.GetVehiculo(5, Conductor, default)).Result!));
        Assert.Equal(403, Codigo((await Decidir(context, 5, VerificacionVehiculo.Aprobado, idAdmin: Conductor)).Result!));
        Assert.Equal(VerificacionVehiculo.Pendiente, (await context.Vehiculos.FindAsync(5L))!.EstadoVerificacion);
    }

    [Fact]
    public async Task ListaConConteosSinLosVehiculosDelPropioAdministrador()
    {
        await using var context = await Contexto();

        var lista = (await Controlador(context).GetVehiculos(Admin, VerificacionVehiculo.Pendiente, 1, default)).Value!;

        var fila = Assert.Single(lista.Vehiculos);
        Assert.Equal(5, fila.IdVehiculo);
        Assert.Equal("ABC123", fila.Placa);
        Assert.Equal(("Nombre2 Apellido2", "2@x.co"), (fila.Conductor.Nombre, fila.Conductor.Correo));
        Assert.Equal(1, lista.Conteos[VerificacionVehiculo.Pendiente]);
        Assert.Equal(1, lista.Conteos[VerificacionVehiculo.Aprobado]);
        Assert.Equal(0, lista.Conteos[VerificacionVehiculo.Rechazado]);

        Assert.Equal(400, Codigo((await Controlador(context).GetVehiculos(Admin, "otro", 1, default)).Result!));
    }

    [Fact]
    public async Task ElDetalleMuestraLosDatosDelConductorYTodosLosDocumentosFirmados()
    {
        await using var context = await Contexto();
        var almacen = new AlmacenFalso();

        var detalle = (await Controlador(context, almacen).GetVehiculo(5, Admin, default)).Value!;

        Assert.Equal("102", detalle.Conductor.Cedula);
        Assert.Equal("Nombre2 Segundo Apellido2", detalle.Conductor.NombreCompleto);
        Assert.Equal(
            ["fotoFrontal", "fotoLateral", "fotoPlaca", "fotoLicencia", "docSoat", "docTecnomecanica"],
            detalle.Documentos.Select(d => d.Clave));
        Assert.All(detalle.Documentos, d => Assert.StartsWith("https://firmada/vehiculos/2/5/", d.Url));
        Assert.Equal(["imagen", "imagen", "imagen", "imagen", "pdf", "pdf"], detalle.Documentos.Select(d => d.Formato));
        Assert.Contains(detalle.Datos, d => d.Etiqueta == "Número de puertas" && d.Valor == "4");
        Assert.Equal(TimeSpan.FromHours(1), almacen.Vigencia);
    }

    [Fact]
    public async Task LaListaYElDetalleIncluyenElPrimerCelularDelConductor()
    {
        await using var context = await Contexto();
        context.Set<TelefonoUsuario>().AddRange(
            new TelefonoUsuario { IdTelefono = 11, IdUsuario = Conductor, Telefono = "+573001112233" },
            new TelefonoUsuario { IdTelefono = 12, IdUsuario = Conductor, Telefono = "+573004445566" });
        await context.SaveChangesAsync();

        var lista = (await Controlador(context).GetVehiculos(Admin, null, 1, default)).Value!;
        var detalle = (await Controlador(context).GetVehiculo(5, Admin, default)).Value!;

        Assert.Equal("+573001112233", lista.Vehiculos.Single(v => v.IdVehiculo == 5).Conductor.Telefono);
        Assert.Null(lista.Vehiculos.Single(v => v.IdVehiculo == 6).Conductor.Telefono);
        Assert.Equal("+573001112233", detalle.Conductor.Telefono);
    }

    [Fact]
    public async Task SiElAlmacenFallaElDetalleLlegaSinEnlaces()
    {
        await using var context = await Contexto();

        var detalle = (await Controlador(context, new AlmacenFalso(fallar: true)).GetVehiculo(5, Admin, default)).Value!;

        Assert.Equal(6, detalle.Documentos.Count);
        Assert.All(detalle.Documentos, d => Assert.Null(d.Url));
    }

    [Fact]
    public async Task UnAdministradorNoVerificaSuPropioVehiculo()
    {
        await using var context = await Contexto();

        Assert.Equal(403, Codigo((await Controlador(context).GetVehiculo(7, Admin, default)).Result!));
        Assert.Equal(403, Codigo((await Decidir(context, 7, VerificacionVehiculo.Aprobado)).Result!));
        Assert.Equal(VerificacionVehiculo.Pendiente, (await context.Vehiculos.FindAsync(7L))!.EstadoVerificacion);
    }

    [Fact]
    public async Task RechazarExigeMotivoYLoGuardaParaElConductor()
    {
        await using var context = await Contexto();

        Assert.Equal(400, Codigo((await Decidir(context, 5, VerificacionVehiculo.Rechazado, "  ")).Result!));
        Assert.Equal(400, Codigo((await Decidir(context, 5, "verificado")).Result!));

        var detalle = (await Decidir(context, 5, VerificacionVehiculo.Rechazado, " La licencia está vencida. ")).Value!;

        Assert.Equal(VerificacionVehiculo.Rechazado, detalle.EstadoVerificacion);
        Assert.Equal("La licencia está vencida.", detalle.NotaVerificacion);
        Assert.Equal(Admin, detalle.Verificador!.IdUsuario);
        var guardado = (await context.Vehiculos.FindAsync(5L))!;
        Assert.Equal(Admin, guardado.IdVerificador);
        Assert.NotNull(guardado.FechaVerificacion);
    }

    [Fact]
    public async Task AprobarNoArrastraElMotivoDeUnRechazoAnterior()
    {
        await using var context = await Contexto();
        await Decidir(context, 5, VerificacionVehiculo.Rechazado, "Foto borrosa");

        var detalle = (await Decidir(context, 5, VerificacionVehiculo.Aprobado)).Value!;

        Assert.Equal(VerificacionVehiculo.Aprobado, detalle.EstadoVerificacion);
        Assert.Null(detalle.NotaVerificacion);
    }

    [Fact]
    public async Task ElRolSeVerificaEnLaBaseEnCadaLlamada()
    {
        await using var context = await Contexto();
        (await context.Usuarios.FindAsync(Admin))!.EsAdministrador = false;
        await context.SaveChangesAsync();

        Assert.Equal(403, Codigo((await Decidir(context, 5, VerificacionVehiculo.Aprobado)).Result!));
    }

    [Theory]
    [InlineData(VerificacionVehiculo.Pendiente, VerificacionVehiculo.MensajeEnRevision)]
    [InlineData(VerificacionVehiculo.Rechazado, VerificacionVehiculo.MensajeRechazado)]
    public async Task SinVehiculoAprobadoNoSePuedePublicarUnViaje(string estado, string mensaje)
    {
        await using var context = await Contexto();
        (await context.Vehiculos.FindAsync(5L))!.EstadoVerificacion = estado;
        await context.SaveChangesAsync();

        var resultado = await new ViajesController(context).PostViaje(new ViajeCreateDTO
        {
            IdUsuario = Conductor, Origen = "C", Destino = "D", FechaHoraSalida = DateTime.Now.AddHours(3),
            Costo = 3000, CuposDisponibles = 2, Estado = "Activo"
        }, CancellationToken.None);

        var conflicto = Assert.IsType<ConflictObjectResult>(resultado.Result);
        Assert.Equal(mensaje, conflicto.Value);
        Assert.Empty(context.Viajes);
    }

    [Fact]
    public async Task SinVehiculoAprobadoNoSePuedeAceptarUnaSolicitud()
    {
        await using var context = await Contexto();
        context.Rutas.Add(new Ruta { IdRuta = 1, Origen = "CENTRO", Destino = "UPC" });
        context.Solicitudes.Add(new Solicitud
        {
            IdSolicitud = 100, IdUsuario = Normal, IdRuta = 1,
            FechaHora = DateTime.SpecifyKind(DateTime.Now.AddHours(1), DateTimeKind.Unspecified),
            Presupuesto = 3500, Estado = Solicitud.EstadoPendiente
        });
        await context.SaveChangesAsync();

        var resultado = await new SolicitudesController(context).AceptarSolicitud(
            100, new SolicitudAceptarDto { IdConductor = Conductor }, CancellationToken.None);

        var conflicto = Assert.IsType<ConflictObjectResult>(resultado.Result);
        Assert.Equal(VerificacionVehiculo.MensajeEnRevision, conflicto.Value);
        Assert.Equal(Solicitud.EstadoPendiente, (await context.Solicitudes.FindAsync(100L))!.Estado);
    }

    [Fact]
    public async Task LaBusquedaPublicaSoloMuestraConductoresAprobadosYSuVehiculoAprobado()
    {
        await using var context = await Contexto();
        // El conductor aprobado también tiene un vehículo nuevo en revisión: no se muestra.
        context.Vehiculos.Add(new Moto
        {
            IdVehiculo = 4, IdUsuario = OtroConductor, Tipo = "moto", Modelo = "NKD", Capacidad = 1,
            Modalidad = "particular", EstadoVerificacion = VerificacionVehiculo.Pendiente,
        });
        DateTime Salida() => DateTime.SpecifyKind(DateTime.Now.AddHours(2), DateTimeKind.Unspecified);
        context.Viajes.AddRange(
            new Viaje { IdViaje = 10, IdUsuario = Conductor, Origen = "A", Destino = "B", FechaHoraSalida = Salida(), Costo = 3000, CuposDisponibles = 2, Estado = "Activo" },
            new Viaje { IdViaje = 11, IdUsuario = OtroConductor, Origen = "A", Destino = "B", FechaHoraSalida = Salida(), Costo = 3000, CuposDisponibles = 2, Estado = "Activo" });
        await context.SaveChangesAsync();
        var controlador = new ViajesController(context);

        var publicos = (await controlador.GetViajes(null, null, null, null, null, CancellationToken.None)).Value!.ToList();

        var visible = Assert.Single(publicos);
        Assert.Equal(11, visible.IdViaje);
        Assert.Equal("automovil", visible.TipoVehiculo);

        // El conductor en revisión sigue viendo su propio viaje.
        var propios = (await controlador.GetViajes(null, null, null, Conductor, null, CancellationToken.None)).Value!;
        Assert.Single(propios);
    }
}
