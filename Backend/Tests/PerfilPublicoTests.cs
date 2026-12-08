using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Backend.Tests;

public sealed class PerfilPublicoTests
{
    /// <summary>Almacén falso: firma cada ruta como "firmada:{ruta}" y registra lo pedido.</summary>
    private sealed class AlmacenFalso(bool fallar = false) : IAlmacenArchivos
    {
        public List<string> Firmadas { get; } = [];
        public TimeSpan? Vigencia { get; private set; }

        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(
            IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            if (fallar) throw new AlmacenNoConfiguradoException();
            Firmadas.AddRange(rutas);
            Vigencia = vigencia;
            return Task.FromResult<IReadOnlyDictionary<string, string>>(
                rutas.ToDictionary(r => r, r => $"firmada:{r}"));
        }

        public Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
    }

    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static PerfilesController Controlador(AppDbContext context, IAlmacenArchivos? almacen = null) =>
        new(context, almacen ?? new AlmacenFalso(), NullLogger<PerfilesController>.Instance);

    private static Usuarios NuevoUsuario(int id, string nombre) => new()
    {
        IdPersonas = id, Cedula = $"100{id}", PrimerNombre = nombre, SegundoNombre = "Segundo",
        PrimerApellido = "Pérez", SegundoApellido = "Gómez", Correo = $"{id}@unicesar.edu.co",
        Contrasena = "hash", rol = "ambos", ocupacion = "Estudiante", Edad = 21
    };

    private static async Task<AppDbContext> ContextoConHistorial()
    {
        var context = NewContext();
        var ana = NuevoUsuario(1, "Ana");
        ana.FotoPerfil = "https://almacen.example/perfiles/1.jpg";
        ana.Descripcion = "Voy a la universidad todos los días.";
        context.Usuarios.AddRange(ana, NuevoUsuario(2, "Luis"), NuevoUsuario(3, "Eva"));
        context.Vehiculos.AddRange(
            new Moto
            {
                IdVehiculo = 5, IdUsuario = 1, Tipo = "moto", EstadoVerificacion = VerificacionVehiculo.Aprobado, Marca = "Yamaha", Modelo = "NKD", Capacidad = 1,
                Modalidad = "particular", Placa = "ABC12D",
                FotoFrontal = "vehiculos/1/a/fotoFrontal.jpg", FotoLateral = "vehiculos/1/a/fotoLateral.jpg",
                FotoPlaca = "vehiculos/1/a/fotoPlaca.jpg",
                FotoLicencia = "vehiculos/1/a/fotoLicencia.jpg", DocSoat = "vehiculos/1/a/docSoat.pdf",
            },
            new BicicletaElectrica
            {
                IdVehiculo = 6, IdUsuario = 1, Tipo = "bicicleta_electrica", EstadoVerificacion = VerificacionVehiculo.Aprobado, Marca = "Xiaomi", Modelo = "S1", Capacidad = 1,
                NumeroSerie = "SERIE-1",
            });
        context.Viajes.AddRange(
            new Viaje { IdViaje = 10, IdUsuario = 1, Estado = "disponible" },
            new Viaje { IdViaje = 11, IdUsuario = 1, Estado = "disponible" },
            new Viaje { IdViaje = 12, IdUsuario = 1, Estado = "disponible" });
        context.ReservasViaje.AddRange(
            new ReservaViaje { IdReserva = 20, IdViaje = 10, IdPasajero = 2, Estado = "completada" },
            new ReservaViaje { IdReserva = 21, IdViaje = 11, IdPasajero = 3, Estado = "completada" },
            new ReservaViaje { IdReserva = 22, IdViaje = 11, IdPasajero = 2, Estado = "completada" },
            new ReservaViaje { IdReserva = 23, IdViaje = 12, IdPasajero = 3, Estado = "activa" });
        context.Calificaciones.AddRange(
            new Calificacion { IdCalificacion = 30, IdReserva = 20, IdEvaluador = 2, IdEvaluado = 1, Puntuacion = 5, Comentario = "Puntual" },
            new Calificacion { IdCalificacion = 31, IdReserva = 21, IdEvaluador = 3, IdEvaluado = 1, Puntuacion = 4 });
        await context.SaveChangesAsync();
        return context;
    }

    [Fact]
    public async Task PerfilIncluyeDatosBasicosResumenYResenas()
    {
        await using var context = await ContextoConHistorial();

        var perfil = (await Controlador(context).GetPerfil(1)).Value!;

        Assert.Equal("Ana Pérez", perfil.Nombre);
        Assert.Equal("Estudiante", perfil.Ocupacion);
        Assert.Equal(21, perfil.Edad);
        Assert.Equal("https://almacen.example/perfiles/1.jpg", perfil.FotoPerfil);
        Assert.Equal("Voy a la universidad todos los días.", perfil.Descripcion);
        Assert.Equal(4.5, perfil.PromedioCalificacion);
        Assert.Equal(2, perfil.TotalCalificaciones);
        Assert.Equal(3, perfil.ViajesPublicados);
        // El viaje 12 solo tiene una reserva activa: aún no cuenta como realizado.
        Assert.Equal(2, perfil.ViajesRealizados);
        Assert.Equal([31L, 30L], perfil.Resenas.Select(r => r.IdCalificacion));
        Assert.Equal("Puntual", perfil.Resenas[1].Comentario);
    }

    [Fact]
    public async Task PerfilIncluyeMarcaPlacaYSoloFotosDelVehiculoFirmadas()
    {
        await using var context = await ContextoConHistorial();
        var almacen = new AlmacenFalso();

        var perfil = (await Controlador(context, almacen).GetPerfil(1)).Value!;

        Assert.Equal(2, perfil.Vehiculos.Count);
        var moto = perfil.Vehiculos[0];
        Assert.Equal(("moto", "Yamaha", "NKD", "ABC12D"), (moto.Tipo, moto.Marca, moto.Modelo, moto.Placa));
        Assert.Equal(
            [("frontal", "firmada:vehiculos/1/a/fotoFrontal.jpg"),
             ("lateral", "firmada:vehiculos/1/a/fotoLateral.jpg")],
            moto.Fotos.Select(f => (f.Tipo, f.Url)));

        var bici = perfil.Vehiculos[1];
        Assert.Null(bici.Placa);
        Assert.Empty(bici.Fotos);

        // Placa, licencia y documentos nunca se firman.
        Assert.Equal(2, almacen.Firmadas.Count);
        Assert.DoesNotContain(almacen.Firmadas, r => r.Contains("Placa") || r.Contains("Licencia") || r.Contains("doc"));
        Assert.Equal(PerfilesController.VigenciaFotos, almacen.Vigencia);
    }

    [Theory]
    [InlineData(VerificacionVehiculo.Pendiente)]
    [InlineData(VerificacionVehiculo.Rechazado)]
    public async Task UnVehiculoSinAprobarNoSeMuestraNiSeFirmanSusFotos(string estado)
    {
        await using var context = await ContextoConHistorial();
        (await context.Vehiculos.FindAsync(5L))!.EstadoVerificacion = estado;
        await context.SaveChangesAsync();
        var almacen = new AlmacenFalso();

        var perfil = (await Controlador(context, almacen).GetPerfil(1)).Value!;

        var solo = Assert.Single(perfil.Vehiculos);
        Assert.Equal("bicicleta_electrica", solo.Tipo);
        Assert.Empty(almacen.Firmadas);
    }

    [Fact]
    public async Task SiElAlmacenFallaElPerfilSeDevuelveSinFotos()
    {
        await using var context = await ContextoConHistorial();

        var perfil = (await Controlador(context, new AlmacenFalso(fallar: true)).GetPerfil(1)).Value!;

        Assert.Equal("ABC12D", perfil.Vehiculos[0].Placa);
        Assert.All(perfil.Vehiculos, v => Assert.Empty(v.Fotos));
    }

    [Fact]
    public async Task PerfilCuentaViajesComoPasajeroYSinResenasNoTienePromedio()
    {
        await using var context = await ContextoConHistorial();

        var perfil = (await Controlador(context).GetPerfil(2)).Value!;

        Assert.Equal(2, perfil.ViajesComoPasajero);
        Assert.Equal(0, perfil.ViajesRealizados);
        Assert.Null(perfil.PromedioCalificacion);
        Assert.Null(perfil.FotoPerfil);
        Assert.Empty(perfil.Resenas);
        Assert.Empty(perfil.Vehiculos);
    }

    [Fact]
    public async Task EdadNoRegistradaSeDevuelveNula()
    {
        await using var context = NewContext();
        var usuario = NuevoUsuario(4, "Sol");
        usuario.Edad = 0;
        context.Usuarios.Add(usuario);
        await context.SaveChangesAsync();

        var perfil = (await Controlador(context).GetPerfil(4)).Value!;

        Assert.Null(perfil.Edad);
    }

    [Fact]
    public void PerfilPublicoNoExponeDatosPrivadosNiAutoresDeResenas()
    {
        var propiedades = typeof(PerfilPublicoDto).GetProperties().Select(p => p.Name)
            .Concat(typeof(ResenaPublicaDto).GetProperties().Select(p => p.Name))
            .Concat(typeof(VehiculoPublicoDto).GetProperties().Select(p => p.Name))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (var privada in new[]
        {
            "Cedula", "Correo", "Telefono", "Contrasena", "IdEvaluador", "IdReserva",
            "FotoPlaca", "FotoLicencia", "DocTecnomecanica", "DocSoat", "NumeroSerie",
        })
            Assert.DoesNotContain(privada, propiedades);
    }

    [Fact]
    public void UsuariosDefineFotoPerfilYDescripcionOpcionales()
    {
        // Columnas añadidas por las migraciones AgregarFotoPerfilUsuario y AgregarDescripcionUsuario.
        var propiedades = typeof(Usuarios).GetProperties().ToDictionary(p => p.Name);

        Assert.Equal(typeof(string), propiedades["FotoPerfil"].PropertyType);
        Assert.Equal(typeof(string), propiedades["Descripcion"].PropertyType);
    }

    [Fact]
    public async Task PerfilInexistenteDevuelve404()
    {
        await using var context = NewContext();

        var resultado = await Controlador(context).GetPerfil(99);

        Assert.IsType<NotFoundResult>(resultado.Result);
    }

    [Fact]
    public async Task RankingOrdenaPorCalificacionYPorViajesRealizados()
    {
        await using var context = await ContextoConHistorial();

        var ranking = (await Controlador(context).GetRanking()).Value!;

        // Solo Ana tiene calificaciones recibidas.
        var mejor = Assert.Single(ranking.MejorCalificados);
        Assert.Equal(1, mejor.IdUsuario);
        Assert.Equal(1, mejor.Posicion);
        Assert.Equal(4.5, mejor.PromedioCalificacion);
        Assert.Equal(2, mejor.TotalCalificaciones);

        // Ana: 2 como conductora; Luis: 2 como pasajero (desempata el promedio); Eva: 1 (la activa no cuenta).
        Assert.Equal([1, 2, 3], ranking.MasViajes.Select(r => r.IdUsuario));
        Assert.Equal([2, 2, 1], ranking.MasViajes.Select(r => r.ViajesRealizados));
        Assert.Equal([1, 2, 3], ranking.MasViajes.Select(r => r.Posicion));
        Assert.Null(ranking.MasViajes[1].PromedioCalificacion);
        Assert.Equal("Ana Pérez", ranking.MasViajes[0].Nombre);
    }
}
