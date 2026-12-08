using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

/// <summary>Foto de perfil de un vehículo por copiar: la del primer vehículo del usuario.</summary>
public sealed class FotoPerfilPendiente
{
    public int IdUsuario { get; init; }
    public string Ruta { get; init; } = string.Empty;
}

/// <param name="Fallidas">Usuarios cuya foto no se pudo copiar (archivo ausente, inválido o error del almacén).</param>
public sealed record ResultadoCopiaFotosPerfil(int Copiadas, int Omitidas, IReadOnlyList<int> Fallidas);

/// <summary>
/// Paso único previo a la migración QuitarFotoPerfilVehiculo. Copia la foto
/// vehiculo.foto_perfil (bucket privado de documentos) a Usuarios.foto_perfil
/// (bucket público de perfiles) de cada usuario que todavía no tiene foto propia,
/// para que haya una sola foto de perfil. No borra los archivos originales.
/// Se ejecuta con: dotnet run --project Backend/Backend.csproj -- --copiar-fotos-perfil
/// </summary>
public sealed class CopiaFotosPerfilVehiculo(
    AppDbContext db,
    IAlmacenArchivos almacen,
    ILogger<CopiaFotosPerfilVehiculo> logger)
{
    public const string Argumento = "--copiar-fotos-perfil";

    // La migración QuitarFotoPerfilVehiculo se niega a borrar la columna mientras
    // esta consulta devuelva filas.
    private const string SqlPendientes = """
        SELECT DISTINCT ON (v.id_usuario) v.id_usuario AS "IdUsuario", v.foto_perfil AS "Ruta"
        FROM vehiculo v
        JOIN "Usuarios" u ON u."IdPersonas" = v.id_usuario
        WHERE (u.foto_perfil IS NULL OR btrim(u.foto_perfil) = '')
          AND v.foto_perfil IS NOT NULL AND btrim(v.foto_perfil) <> ''
        ORDER BY v.id_usuario, v.id_vehiculo
        """;

    private const string SqlColumnaExiste = """
        SELECT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = current_schema()
              AND table_name = 'vehiculo' AND column_name = 'foto_perfil') AS "Value"
        """;

    /// <summary>
    /// Fotos por copiar, o null si la columna ya se eliminó. Solo PostgreSQL:
    /// la columna ya no forma parte del modelo de EF.
    /// </summary>
    public async Task<IReadOnlyList<FotoPerfilPendiente>?> PendientesAsync(CancellationToken cancellationToken)
    {
        var existe = await db.Database.SqlQueryRaw<bool>(SqlColumnaExiste).SingleAsync(cancellationToken);
        if (!existe)
        {
            return null;
        }
        return await db.Database.SqlQueryRaw<FotoPerfilPendiente>(SqlPendientes).ToListAsync(cancellationToken);
    }

    /// <summary>
    /// Copia cada foto y la guarda como foto de perfil del usuario, de una en una:
    /// un fallo no detiene a las demás. Omite a quien ya tenga foto propia.
    /// </summary>
    public async Task<ResultadoCopiaFotosPerfil> CopiarAsync(
        IReadOnlyList<FotoPerfilPendiente> pendientes, CancellationToken cancellationToken)
    {
        var copiadas = 0;
        var omitidas = 0;
        var fallidas = new List<int>();

        foreach (var pendiente in pendientes)
        {
            string? rutaNueva = null;
            try
            {
                var usuario = await db.Usuarios.FindAsync([pendiente.IdUsuario], cancellationToken);
                if (usuario is null || !string.IsNullOrWhiteSpace(usuario.FotoPerfil))
                {
                    omitidas++;
                    continue;
                }

                var contenido = await almacen.DescargarAsync(pendiente.Ruta, cancellationToken);
                var info = contenido is null ? null : ValidadorArchivos.Detectar(contenido);
                if (contenido is null || info is null || info.ContentType == "application/pdf")
                {
                    logger.LogWarning(
                        "La foto del vehículo del usuario {IdUsuario} no existe en el almacén o no es una imagen.",
                        pendiente.IdUsuario);
                    fallidas.Add(pendiente.IdUsuario);
                    continue;
                }

                rutaNueva = $"perfiles/{pendiente.IdUsuario}/{Guid.NewGuid():N}.{info.Extension}";
                using (var flujo = new MemoryStream(contenido, writable: false))
                {
                    await almacen.SubirAsync(rutaNueva, flujo, info.ContentType, cancellationToken, DestinoArchivo.Perfiles);
                }
                usuario.FotoPerfil = almacen.UrlPublica(rutaNueva, DestinoArchivo.Perfiles);
                await db.SaveChangesAsync(cancellationToken);
                copiadas++;
            }
            catch (Exception ex) when (ex is not (OperationCanceledException or AlmacenNoConfiguradoException))
            {
                logger.LogError(ex, "No se pudo copiar la foto de perfil del usuario {IdUsuario}.", pendiente.IdUsuario);
                fallidas.Add(pendiente.IdUsuario);
                // Que el cambio sin guardar no se cuele en el SaveChanges del siguiente usuario.
                db.ChangeTracker.Clear();
                await EliminarSubidaAsync(rutaNueva);
            }
        }

        return new ResultadoCopiaFotosPerfil(copiadas, omitidas, fallidas);
    }

    private async Task EliminarSubidaAsync(string? ruta)
    {
        if (ruta is null)
        {
            return;
        }
        try
        {
            await almacen.EliminarAsync([ruta], CancellationToken.None, DestinoArchivo.Perfiles);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "No se pudo borrar la copia huérfana {Ruta}.", ruta);
        }
    }

    /// <summary>Punto de entrada del comando. Devuelve el código de salida del proceso.</summary>
    public static async Task<int> EjecutarAsync(IServiceProvider servicios, CancellationToken cancellationToken = default)
    {
        using var scope = servicios.CreateScope();
        var copia = scope.ServiceProvider.GetRequiredService<CopiaFotosPerfilVehiculo>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<CopiaFotosPerfilVehiculo>>();

        var pendientes = await copia.PendientesAsync(cancellationToken);
        if (pendientes is null)
        {
            logger.LogInformation("La columna vehiculo.foto_perfil ya no existe: no hay fotos por copiar.");
            return 0;
        }

        var resultado = await copia.CopiarAsync(pendientes, cancellationToken);
        logger.LogInformation(
            "Fotos de perfil copiadas desde el vehículo: {Copiadas}; omitidas (el usuario ya tenía foto): {Omitidas}; fallidas: {Fallidas}.",
            resultado.Copiadas, resultado.Omitidas, resultado.Fallidas.Count);
        if (resultado.Fallidas.Count > 0)
        {
            logger.LogWarning(
                "No se copiaron las fotos de los usuarios {Usuarios}. Vuelve a ejecutar el comando; si el archivo ya no existe, "
                + "pon vehiculo.foto_perfil en NULL para esos usuarios antes de aplicar la migración QuitarFotoPerfilVehiculo.",
                string.Join(", ", resultado.Fallidas));
            return 1;
        }
        return 0;
    }
}
