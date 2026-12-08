using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Backend.Tests;

/// <summary>
/// Al cancelar, la otra parte recibe un aviso guardado en la base (no depende del tiempo
/// real) y lo consulta por HTTP hasta marcarlo como leído.
/// </summary>
public sealed class NotificacionesTests
{
    private const int Conductor = 1;
    private const int Pasajero = 2;
    private const int OtroPasajero = 3;

    private readonly string _baseDatos = Guid.NewGuid().ToString();
    private readonly NotificadorDePrueba _notificador = new();

    private AppDbContext NuevoContexto() => new(new DbContextOptionsBuilder<AppDbContext>()
        .UseInMemoryDatabase(_baseDatos)
        .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
        .Options);

    private static Usuarios NuevoUsuario(int id) => new()
    {
        IdPersonas = id, Cedula = id.ToString(), PrimerNombre = $"Nombre{id}", SegundoNombre = "",
        PrimerApellido = $"Apellido{id}", SegundoApellido = "", Correo = $"{id}@x.co",
        Contrasena = "x", rol = "ambos", ocupacion = "Estudiante"
    };

    /// <summary>Viaje 10 (A → B) del conductor con dos pasajeros activos, saliendo en 1 h.</summary>
    private async Task<AppDbContext> ContextoConViaje()
    {
        var context = NuevoContexto();
        context.Usuarios.AddRange(NuevoUsuario(Conductor), NuevoUsuario(Pasajero), NuevoUsuario(OtroPasajero));
        context.Viajes.Add(new Viaje
        {
            IdViaje = 10, IdUsuario = Conductor, Origen = "A", Destino = "B", Costo = 3000,
            CuposDisponibles = 1, Estado = "Activo",
            FechaHoraSalida = DateTime.SpecifyKind(DateTime.UtcNow.AddHours(-5).AddHours(1), DateTimeKind.Unspecified)
        });
        context.ReservasViaje.AddRange(
            new ReservaViaje { IdReserva = 20, IdViaje = 10, IdPasajero = Pasajero, Estado = "activa" },
            new ReservaViaje { IdReserva = 21, IdViaje = 10, IdPasajero = OtroPasajero, Estado = "activa" });
        await context.SaveChangesAsync();
        return context;
    }

    private async Task<List<NotificacionDto>> Pendientes(AppDbContext context, int idUsuario) =>
        (await new NotificacionesController(context).GetPendientes(idUsuario, CancellationToken.None)).Value!;

    [Fact]
    public async Task CuandoElPasajeroCancelaSoloSeAvisaAlConductor()
    {
        await using var context = await ContextoConViaje();

        await new ViajesController(context, _notificador).CancelarReservaActiva(Pasajero, CancellationToken.None);

        var aviso = Assert.Single(await Pendientes(context, Conductor));
        Assert.Equal(Notificacion.TipoReservaCancelada, aviso.Tipo);
        Assert.Equal(10, aviso.IdViaje);
        Assert.Equal("Nombre2 Apellido2", aviso.NombreActor);
        Assert.Equal(("A", "B"), (aviso.Origen, aviso.Destino));
        Assert.Empty(await Pendientes(context, Pasajero));
        Assert.Empty(await Pendientes(context, OtroPasajero));
    }

    [Fact]
    public async Task CuandoElConductorCancelaSeAvisaACadaPasajeroYNoAlConductor()
    {
        await using var context = await ContextoConViaje();

        await new ViajesController(context, _notificador).CancelarViajeConductor(Conductor, CancellationToken.None);

        foreach (var pasajero in new[] { Pasajero, OtroPasajero })
        {
            var aviso = Assert.Single(await Pendientes(context, pasajero));
            Assert.Equal(Notificacion.TipoViajeCancelado, aviso.Tipo);
            Assert.Equal("Nombre1 Apellido1", aviso.NombreActor);
        }
        Assert.Empty(await Pendientes(context, Conductor));
    }

    [Fact]
    public async Task BorrarElViajeAvisaALosPasajerosYElAvisoSobreviveAlBorrado()
    {
        await using var context = await ContextoConViaje();

        await new ViajesController(context, _notificador).DeleteViaje(10, CancellationToken.None);

        Assert.Empty(context.Viajes);
        var aviso = Assert.Single(await Pendientes(context, Pasajero));
        Assert.Equal(Notificacion.TipoViajeCancelado, aviso.Tipo);
        Assert.Equal(("A", "B"), (aviso.Origen, aviso.Destino));
    }

    [Fact]
    public async Task UnaCancelacionRechazadaNoDejaAviso()
    {
        await using var context = await ContextoConViaje();

        // El conductor no tiene reserva propia como pasajero: 404 y nada guardado.
        var resultado = await new ViajesController(context, _notificador).CancelarReservaActiva(Conductor, CancellationToken.None);

        Assert.IsType<NotFoundObjectResult>(resultado);
        Assert.Empty(context.Notificaciones);
    }

    [Fact]
    public async Task MarcarLeidasHastaUnIdSoloAfectaAlUsuarioYHastaEseId()
    {
        await using var context = NuevoContexto();
        context.Usuarios.AddRange(NuevoUsuario(Conductor), NuevoUsuario(Pasajero));
        context.Notificaciones.AddRange(
            new Notificacion { IdNotificacion = 1, IdUsuario = Pasajero, Tipo = Notificacion.TipoViajeCancelado },
            new Notificacion { IdNotificacion = 2, IdUsuario = Pasajero, Tipo = Notificacion.TipoViajeCancelado },
            new Notificacion { IdNotificacion = 3, IdUsuario = Conductor, Tipo = Notificacion.TipoReservaCancelada });
        await context.SaveChangesAsync();
        var controlador = new NotificacionesController(context);

        var resultado = await controlador.MarcarLeidas(Pasajero, new MarcarNotificacionesDto { HastaId = 1 }, CancellationToken.None);

        Assert.IsType<OkObjectResult>(resultado);
        Assert.Equal([2L], (await Pendientes(context, Pasajero)).Select(n => n.IdNotificacion));
        // Un id ajeno no se marca aunque sea menor que HastaId.
        await controlador.MarcarLeidas(Pasajero, new MarcarNotificacionesDto { HastaId = 3 }, CancellationToken.None);
        Assert.Empty(await Pendientes(context, Pasajero));
        Assert.Single(await Pendientes(context, Conductor));
    }

    [Fact]
    public async Task IdsInvalidosSeRechazan()
    {
        await using var context = NuevoContexto();
        var controlador = new NotificacionesController(context);

        Assert.IsType<BadRequestObjectResult>((await controlador.GetPendientes(0, CancellationToken.None)).Result);
        Assert.IsType<BadRequestObjectResult>(
            await controlador.MarcarLeidas(1, new MarcarNotificacionesDto { HastaId = 0 }, CancellationToken.None));
    }
}
