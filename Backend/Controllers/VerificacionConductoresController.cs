using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Verificación de conductores: un administrador revisa los documentos de cada vehículo
/// registrado y lo aprueba o rechaza. Hasta que se aprueba, su dueño no puede publicar
/// viajes ni aceptar solicitudes, y el vehículo no se muestra a nadie más.
/// Misma guarda que <see cref="AdministracionController"/>: <c>idAdmin</c> sale de la sesión
/// (proxy de Next.js) y el rol se comprueba en la base en cada llamada. Un administrador no
/// verifica sus propios vehículos.
/// </summary>
[Route("api/admin/vehiculos")]
[ApiController]
public class VerificacionConductoresController(
    AppDbContext context,
    IAlmacenArchivos almacen,
    ILogger<VerificacionConductoresController> logger) : ControllerBase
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

    // GET: api/admin/vehiculos?idAdmin=1&estado=pendiente&pagina=1
    [HttpGet]
    public async Task<ActionResult<VehiculoAdminListaDto>> GetVehiculos(
        [FromQuery] int idAdmin,
        [FromQuery] string? estado,
        [FromQuery] int pagina = 1,
        CancellationToken ct = default)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        if (estado is not null && !VerificacionVehiculo.Estados.Contains(estado))
            return Error(400, "Estado inválido.");
        pagina = Math.Max(1, pagina);

        // Un administrador no verifica sus propios vehículos.
        var ajenos = context.Vehiculos.AsNoTracking().Where(v => v.IdUsuario != idAdmin);

        var conteosCrudos = await ajenos.GroupBy(v => v.EstadoVerificacion)
            .Select(g => new { Estado = g.Key, Total = g.Count() })
            .ToListAsync(ct);
        var conteos = VerificacionVehiculo.Estados.ToDictionary(
            e => e, e => conteosCrudos.FirstOrDefault(c => c.Estado == e)?.Total ?? 0);

        var consulta = estado is null ? ajenos : ajenos.Where(v => v.EstadoVerificacion == estado);
        var total = await consulta.CountAsync(ct);

        // Los pendientes son una cola de trabajo: más antiguos primero. Los ya decididos, los
        // más recientes primero.
        consulta = estado is VerificacionVehiculo.Aprobado or VerificacionVehiculo.Rechazado
            ? consulta.OrderByDescending(v => v.IdVehiculo)
            : consulta.OrderBy(v => v.IdVehiculo);

        // TPT: se cargan las entidades (con su subtipo) para leer la placa.
        var vehiculos = await consulta
            .Include(v => v.Usuario).ThenInclude(u => u.Telefonos)
            .Skip((pagina - 1) * TamanoPagina).Take(TamanoPagina)
            .ToListAsync(ct);

        return new VehiculoAdminListaDto
        {
            Total = total,
            Pagina = pagina,
            TamanoPagina = TamanoPagina,
            Conteos = conteos,
            Vehiculos = vehiculos.Select(v => new VehiculoAdminResumenDto
            {
                IdVehiculo = v.IdVehiculo,
                Tipo = v.Tipo,
                Marca = v.Marca,
                Modelo = v.Modelo,
                Placa = Placa(v),
                EstadoVerificacion = v.EstadoVerificacion,
                FechaRegistro = v.FechaRegistro,
                FechaVerificacion = v.FechaVerificacion,
                Conductor = new ConductorAdminDto
                {
                    IdUsuario = v.IdUsuario,
                    Nombre = NombreCorto(v.Usuario),
                    Correo = v.Usuario.Correo,
                    Telefono = PrimerTelefono(v.Usuario),
                },
            }).ToList(),
        };
    }

    // GET: api/admin/vehiculos/5?idAdmin=1
    [HttpGet("{idVehiculo:long}")]
    public async Task<ActionResult<VehiculoAdminDetalleDto>> GetVehiculo(
        long idVehiculo, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;

        var vehiculo = await context.Vehiculos.AsNoTracking()
            .Include(v => v.Usuario).ThenInclude(u => u.Telefonos)
            .Include(v => v.Verificador)
            .FirstOrDefaultAsync(v => v.IdVehiculo == idVehiculo, ct);
        if (vehiculo is null) return Error(404, "El vehículo no existe.");
        if (vehiculo.IdUsuario == idAdmin)
            return Error(403, "No puedes verificar tu propio vehículo.");

        var u = vehiculo.Usuario;
        var detalle = new VehiculoAdminDetalleDto
        {
            IdVehiculo = vehiculo.IdVehiculo,
            Tipo = vehiculo.Tipo,
            Marca = vehiculo.Marca,
            Modelo = vehiculo.Modelo,
            Placa = Placa(vehiculo),
            Capacidad = vehiculo.Capacidad,
            EstadoVerificacion = vehiculo.EstadoVerificacion,
            FechaRegistro = vehiculo.FechaRegistro,
            FechaVerificacion = vehiculo.FechaVerificacion,
            NotaVerificacion = vehiculo.NotaVerificacion,
            Datos = DatosPropios(vehiculo).ToList(),
            Conductor = new ConductorAdminDetalleDto
            {
                IdUsuario = u.IdPersonas,
                Nombre = NombreCorto(u),
                NombreCompleto = string.Join(" ",
                    new[] { u.PrimerNombre, u.SegundoNombre, u.PrimerApellido, u.SegundoApellido }
                        .Where(n => !string.IsNullOrWhiteSpace(n))),
                Correo = u.Correo,
                Telefono = PrimerTelefono(u),
                Cedula = u.Cedula,
                Edad = u.Edad > 0 ? u.Edad : null,
                Ocupacion = u.ocupacion,
                FotoPerfil = u.FotoPerfil,
                MiembroDesde = u.fechaderegistro,
            },
            Verificador = vehiculo.Verificador is null
                ? null
                : new PersonaAdminDto { IdUsuario = vehiculo.Verificador.IdPersonas, Nombre = NombreCorto(vehiculo.Verificador) },
        };

        // Bucket privado: solo por URL firmada de 1 h. Si el almacén falla, el detalle se
        // entrega igual (sin enlaces) y la interfaz avisa que no se pueden ver ahora.
        var documentos = Documentos(vehiculo).ToList();
        IReadOnlyDictionary<string, string> firmadas = new Dictionary<string, string>();
        if (documentos.Count > 0)
        {
            try
            {
                firmadas = await almacen.UrlsFirmadasAsync(
                    documentos.Select(d => d.Ruta).Distinct().ToList(), VigenciaUrls, ct, DestinoArchivo.Documentos);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "No se pudieron firmar los documentos del vehículo {IdVehiculo}.", idVehiculo);
            }
        }
        detalle.Documentos = documentos.Select(d => new DocumentoVehiculoAdminDto
        {
            Clave = d.Clave,
            Etiqueta = d.Etiqueta,
            Formato = d.Ruta.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase) ? "pdf" : "imagen",
            Url = firmadas.GetValueOrDefault(d.Ruta),
        }).ToList();

        return detalle;
    }

    // PUT: api/admin/vehiculos/5/verificacion
    [HttpPut("{idVehiculo:long}/verificacion")]
    public async Task<ActionResult<VehiculoAdminDetalleDto>> PutVerificacion(
        long idVehiculo, VerificacionVehiculoUpdateDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (!VerificacionVehiculo.Estados.Contains(dto.Estado)) return Error(400, "Estado inválido.");
        var nota = string.IsNullOrWhiteSpace(dto.Nota) ? null : dto.Nota.Trim();
        if (nota is not null && nota.Length > VerificacionVehiculo.MaxNota)
            return Error(400, $"El mensaje no puede superar los {VerificacionVehiculo.MaxNota} caracteres.");
        if (dto.Estado == VerificacionVehiculo.Rechazado && nota is null)
            return Error(400, "Escribe el motivo del rechazo: el conductor lo verá para corregir su registro.");

        var vehiculo = await context.Vehiculos.FirstOrDefaultAsync(v => v.IdVehiculo == idVehiculo, ct);
        if (vehiculo is null) return Error(404, "El vehículo no existe.");
        if (vehiculo.IdUsuario == dto.IdAdmin)
            return Error(403, "No puedes verificar tu propio vehículo.");

        vehiculo.EstadoVerificacion = dto.Estado;
        // El mensaje es para el conductor y corresponde a esta decisión: no se arrastra el anterior.
        vehiculo.NotaVerificacion = nota;
        vehiculo.IdVerificador = dto.IdAdmin;
        vehiculo.FechaVerificacion = AhoraColombia();
        await context.SaveChangesAsync(ct);

        logger.LogInformation("El administrador {IdAdmin} marcó el vehículo {IdVehiculo} como {Estado}.",
            dto.IdAdmin, idVehiculo, dto.Estado);

        return await GetVehiculo(idVehiculo, dto.IdAdmin, ct);
    }

    private static string NombreCorto(Usuarios u) =>
        string.Join(" ", new[] { u.PrimerNombre, u.PrimerApellido }.Where(n => !string.IsNullOrWhiteSpace(n)));

    /// <summary>Primer celular registrado (el más antiguo), o null si no tiene.</summary>
    private static string? PrimerTelefono(Usuarios u) =>
        u.Telefonos.OrderBy(t => t.IdTelefono).Select(t => t.Telefono).FirstOrDefault();

    private static string? Placa(Vehiculo v) => v switch
    {
        Automovil a => a.Placa,
        Moto m => m.Placa,
        _ => null,
    };

    private static IEnumerable<DatoVehiculoAdminDto> DatosPropios(Vehiculo v)
    {
        static string SiNo(bool valor) => valor ? "Sí" : "No";
        switch (v)
        {
            case Automovil a:
                yield return new("Número de puertas", a.NumeroPuertas.ToString());
                break;
            case Moto m:
                yield return new("Modalidad", m.Modalidad);
                break;
            case BicicletaElectrica b:
                if (!string.IsNullOrWhiteSpace(b.NumeroSerie)) yield return new("Número de serie", b.NumeroSerie);
                if (b.VelocidadMaxima is { } velocidad) yield return new("Velocidad máxima", $"{velocidad} km/h");
                if (b.CapacidadPeso is { } peso) yield return new("Capacidad de peso", $"{peso} kg");
                yield return new("Lleva pasajero", SiNo(b.CapacidadVehicular));
                yield return new("Casco", SiNo(b.Casco));
                yield return new("Chaleco", SiNo(b.Chaleco));
                yield return new("Luces", SiNo(b.Luces));
                break;
        }
    }

    /// <summary>Todos los archivos del registro, en el orden en que se revisan.</summary>
    private static IEnumerable<(string Clave, string Etiqueta, string Ruta)> Documentos(Vehiculo v)
    {
        var lista = new List<(string, string, string?)>
        {
            ("fotoFrontal", "Foto frontal del vehículo", v.FotoFrontal),
            ("fotoLateral", "Foto lateral del vehículo", v.FotoLateral),
        };
        var (placa, licencia, soat, tecno) = v switch
        {
            Automovil a => (a.FotoPlaca, a.FotoLicencia, a.DocSoat, a.DocTecnomecanica),
            Moto m => (m.FotoPlaca, m.FotoLicencia, m.DocSoat, m.DocTecnomecanica),
            _ => (null, null, null, null),
        };
        lista.Add(("fotoPlaca", "Foto de la placa", placa));
        lista.Add(("fotoLicencia", "Licencia de conducción", licencia));
        lista.Add(("docSoat", "SOAT", soat));
        lista.Add(("docTecnomecanica", "Revisión técnico-mecánica", tecno));
        return lista
            .Where(d => !string.IsNullOrWhiteSpace(d.Item3))
            .Select(d => (d.Item1, d.Item2, d.Item3!));
    }
}
