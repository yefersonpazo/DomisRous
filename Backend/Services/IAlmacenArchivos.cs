namespace Backend.Services;

/// <summary>Bucket de destino: documentos privados del vehículo o fotos de perfil (bucket público).</summary>
public enum DestinoArchivo
{
    Documentos,
    Perfiles
}

/// <summary>
/// Almacén de archivos del vehículo y de perfil. La base de datos guarda la ruta (documentos) o la URL pública (perfiles).
/// </summary>
public interface IAlmacenArchivos
{
    /// <summary>Sube el contenido y devuelve la ruta con la que quedó guardado.</summary>
    Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos);

    /// <summary>URL pública con la que se puede mostrar un archivo ya subido.</summary>
    string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos);

    /// <summary>Ruta de almacén de una URL generada por <see cref="UrlPublica"/>, o null si no lo es.</summary>
    string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos);

    /// <summary>
    /// URLs firmadas temporales para mostrar archivos de un bucket privado. Devuelve
    /// ruta -> URL; las rutas que no se pudieron firmar no aparecen.
    /// </summary>
    Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos);

    /// <summary>Contenido de un archivo ya subido, o null si no existe.</summary>
    Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos);

    /// <summary>Elimina rutas ya subidas. No lanza si alguna no existe.</summary>
    Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos);
}

public sealed class AlmacenNoConfiguradoException : Exception
{
    public AlmacenNoConfiguradoException()
        : base("El almacenamiento de archivos no está configurado.")
    {
    }
}
