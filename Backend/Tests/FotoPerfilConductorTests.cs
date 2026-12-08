using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Backend.Tests;

/// <summary>
/// Una sola foto de perfil (la del usuario): opcional para pasajeros, obligatoria
/// al registrar un vehículo, y copiada desde vehiculo.foto_perfil antes de quitar esa columna.
/// </summary>
public sealed class FotoPerfilConductorTests
{
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, (byte)'J', (byte)'F', (byte)'I', (byte)'F', 0, 1, 1, 2, 3];

    /// <summary>Almacén en memoria: guarda lo subido por (destino, ruta).</summary>
    private sealed class AlmacenMemoria : IAlmacenArchivos
    {
        public Dictionary<(DestinoArchivo, string), byte[]> Archivos { get; } = [];
        public bool FallarSubida { get; set; }

        public async Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            if (FallarSubida) throw new HttpRequestException("falla simulada");
            using var copia = new MemoryStream();
            await contenido.CopyToAsync(copia, cancellationToken);
            Archivos[(destino, ruta)] = copia.ToArray();
            return ruta;
        }

        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => $"https://publica.example/{destino}/{ruta}";
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => null;

        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) =>
            Task.FromResult(Archivos.GetValueOrDefault((destino, ruta)));

        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());

        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            foreach (var ruta in rutas) Archivos.Remove((destino, ruta));
            return Task.CompletedTask;
        }
    }

    private static AppDbContext NewContext() => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static Usuarios NuevoUsuario(int id, string? foto = null) => new()
    {
        IdPersonas = id, Cedula = $"200{id}", PrimerNombre = "Ana", SegundoNombre = "", PrimerApellido = "Pérez",
        SegundoApellido = "", Correo = $"{id}@unicesar.edu.co", Contrasena = "hash", rol = "ambos",
        ocupacion = "Estudiante", Edad = 20, FotoPerfil = foto,
    };

    private static IFormFile Imagen(string nombre) =>
        new FormFile(new MemoryStream(Jpeg), 0, Jpeg.Length, nombre, $"{nombre}.jpg");

    private static VehiculoCreateDto BicicletaDe(int idUsuario) => new()
    {
        IdUsuario = idUsuario, Tipo = "bicicleta_electrica", Marca = "Xiaomi", Modelo = "S1", Capacidad = 1,
        FotoFrontal = Imagen("FotoFrontal"), FotoLateral = Imagen("FotoLateral"),
        NumeroSerie = "SERIE-9", VelocidadMaxima = 25, CapacidadPeso = 100,
    };

    private static VehiculoRegistroService Registro(AppDbContext context, IAlmacenArchivos almacen) =>
        new(context, almacen, NullLogger<VehiculoRegistroService>.Instance);

    private static CopiaFotosPerfilVehiculo Copia(AppDbContext context, IAlmacenArchivos almacen) =>
        new(context, almacen, NullLogger<CopiaFotosPerfilVehiculo>.Instance);

    [Fact]
    public async Task RegistrarVehiculoSinFotoDePerfilSeRechazaSinSubirArchivos()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();

        var resultado = await Registro(context, almacen).RegistrarAsync(BicicletaDe(1), CancellationToken.None);

        Assert.Equal(EstadoRegistroVehiculo.Conflicto, resultado.Estado);
        Assert.Equal(VehiculoRegistroService.MensajeSinFotoPerfil, resultado.Mensaje);
        Assert.Empty(almacen.Archivos);
        Assert.Empty(context.Vehiculos);
    }

    [Fact]
    public async Task RegistrarVehiculoConFotoDePerfilSoloPideFotosFrontalYLateral()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1, "https://publica.example/Perfiles/perfiles/1/a.jpg"));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();

        var resultado = await Registro(context, almacen).RegistrarAsync(BicicletaDe(1), CancellationToken.None);

        Assert.Equal(EstadoRegistroVehiculo.Creado, resultado.Estado);
        Assert.Equal(2, almacen.Archivos.Count);
        Assert.All(almacen.Archivos.Keys, k => Assert.Equal(DestinoArchivo.Documentos, k.Item1));
    }

    [Fact]
    public async Task ElVehiculoRegistradoQuedaEnRevisionYNoSeEnviaOtroMientrasTanto()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1, "https://publica.example/Perfiles/perfiles/1/a.jpg"));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();

        var primero = await Registro(context, almacen).RegistrarAsync(BicicletaDe(1), CancellationToken.None);
        Assert.Equal(VerificacionVehiculo.Pendiente, primero.Vehiculo!.EstadoVerificacion);
        Assert.NotNull(primero.Vehiculo.FechaRegistro);
        Assert.Null(primero.Vehiculo.IdVerificador);

        var otro = BicicletaDe(1);
        otro.NumeroSerie = "SERIE-10";
        var segundo = await Registro(context, almacen).RegistrarAsync(otro, CancellationToken.None);

        Assert.Equal(EstadoRegistroVehiculo.Conflicto, segundo.Estado);
        Assert.Equal(VehiculoRegistroService.MensajeEnRevision, segundo.Mensaje);
        Assert.Single(context.Vehiculos);
        Assert.Equal(2, almacen.Archivos.Count);
    }

    [Fact]
    public async Task TrasUnRechazoSePuedeEnviarUnNuevoRegistro()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1, "https://publica.example/Perfiles/perfiles/1/a.jpg"));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();
        var primero = await Registro(context, almacen).RegistrarAsync(BicicletaDe(1), CancellationToken.None);
        primero.Vehiculo!.EstadoVerificacion = VerificacionVehiculo.Rechazado;
        await context.SaveChangesAsync();

        var otro = BicicletaDe(1);
        otro.NumeroSerie = "SERIE-10";
        var segundo = await Registro(context, almacen).RegistrarAsync(otro, CancellationToken.None);

        Assert.Equal(EstadoRegistroVehiculo.Creado, segundo.Estado);
        Assert.Equal(VerificacionVehiculo.Pendiente, segundo.Vehiculo!.EstadoVerificacion);
    }

    [Fact]
    public void VehiculoYaNoTieneFotoDePerfil()
    {
        Assert.Null(typeof(Vehiculo).GetProperty("FotoPerfil"));
        Assert.Null(typeof(VehiculoCreateDto).GetProperty("FotoPerfil"));
        Assert.Null(typeof(VehiculoResponseDto).GetProperty("FotoPerfil"));
    }

    [Fact]
    public async Task CopiaLaFotoDelVehiculoAlBucketPublicoComoFotoDelUsuario()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();
        almacen.Archivos[(DestinoArchivo.Documentos, "vehiculos/1/a/fotoPerfil.jpg")] = Jpeg;

        var resultado = await Copia(context, almacen).CopiarAsync(
            [new FotoPerfilPendiente { IdUsuario = 1, Ruta = "vehiculos/1/a/fotoPerfil.jpg" }], CancellationToken.None);

        Assert.Equal((1, 0), (resultado.Copiadas, resultado.Omitidas));
        Assert.Empty(resultado.Fallidas);
        var (destino, ruta) = Assert.Single(almacen.Archivos.Keys, k => k.Item1 == DestinoArchivo.Perfiles);
        Assert.StartsWith("perfiles/1/", ruta);
        Assert.EndsWith(".jpg", ruta);
        Assert.Equal(Jpeg, almacen.Archivos[(destino, ruta)]);
        // El original sigue en el bucket privado.
        Assert.True(almacen.Archivos.ContainsKey((DestinoArchivo.Documentos, "vehiculos/1/a/fotoPerfil.jpg")));
        var usuario = await context.Usuarios.AsNoTracking().SingleAsync();
        Assert.Equal($"https://publica.example/Perfiles/{ruta}", usuario.FotoPerfil);
    }

    [Fact]
    public async Task NoReemplazaLaFotoDeQuienYaTieneUna()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1, "https://publica.example/propia.jpg"));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();
        almacen.Archivos[(DestinoArchivo.Documentos, "v.jpg")] = Jpeg;

        var resultado = await Copia(context, almacen).CopiarAsync(
            [new FotoPerfilPendiente { IdUsuario = 1, Ruta = "v.jpg" }], CancellationToken.None);

        Assert.Equal((0, 1), (resultado.Copiadas, resultado.Omitidas));
        Assert.Equal("https://publica.example/propia.jpg", (await context.Usuarios.SingleAsync()).FotoPerfil);
        Assert.DoesNotContain(almacen.Archivos.Keys, k => k.Item1 == DestinoArchivo.Perfiles);
    }

    [Fact]
    public async Task ArchivoAusenteONoImagenSeReportaYNoDetieneALosDemas()
    {
        await using var context = NewContext();
        context.Usuarios.AddRange(NuevoUsuario(1), NuevoUsuario(2), NuevoUsuario(3));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria();
        almacen.Archivos[(DestinoArchivo.Documentos, "pdf.jpg")] = "%PDF-1.4 falso"u8.ToArray();
        almacen.Archivos[(DestinoArchivo.Documentos, "bien.jpg")] = Jpeg;

        var resultado = await Copia(context, almacen).CopiarAsync(
            [
                new FotoPerfilPendiente { IdUsuario = 1, Ruta = "no-existe.jpg" },
                new FotoPerfilPendiente { IdUsuario = 2, Ruta = "pdf.jpg" },
                new FotoPerfilPendiente { IdUsuario = 3, Ruta = "bien.jpg" },
            ],
            CancellationToken.None);

        Assert.Equal(1, resultado.Copiadas);
        Assert.Equal([1, 2], resultado.Fallidas);
        var fotos = await context.Usuarios.AsNoTracking().OrderBy(u => u.IdPersonas).Select(u => u.FotoPerfil).ToListAsync();
        Assert.Null(fotos[0]);
        Assert.Null(fotos[1]);
        Assert.NotNull(fotos[2]);
    }

    [Fact]
    public async Task SiLaSubidaFallaElUsuarioQuedaSinCambios()
    {
        await using var context = NewContext();
        context.Usuarios.Add(NuevoUsuario(1));
        await context.SaveChangesAsync();
        var almacen = new AlmacenMemoria { FallarSubida = true };
        almacen.Archivos[(DestinoArchivo.Documentos, "v.jpg")] = Jpeg;

        var resultado = await Copia(context, almacen).CopiarAsync(
            [new FotoPerfilPendiente { IdUsuario = 1, Ruta = "v.jpg" }], CancellationToken.None);

        Assert.Equal([1], resultado.Fallidas);
        Assert.Null((await context.Usuarios.AsNoTracking().SingleAsync()).FotoPerfil);
    }
}
