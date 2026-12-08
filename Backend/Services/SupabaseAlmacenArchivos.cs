using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace Backend.Services;

/// <summary>
/// Guarda archivos en Supabase Storage mediante su API REST.
/// Configuración: Supabase:Url, Supabase:ServiceKey, Supabase:Storage:Bucket y Supabase:Storage:BucketPerfiles
/// (variables de entorno Supabase__Url, Supabase__ServiceKey, Supabase__Storage__Bucket, Supabase__Storage__BucketPerfiles).
/// </summary>
public sealed class SupabaseAlmacenArchivos(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<SupabaseAlmacenArchivos> logger) : IAlmacenArchivos
{
    private (string Url, string Llave, string Bucket) Config(DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var url = configuration["Supabase:Url"]?.TrimEnd('/');
        var llave = configuration["Supabase:ServiceKey"];
        var bucket = destino == DestinoArchivo.Perfiles
            ? configuration["Supabase:Storage:BucketPerfiles"]
            : configuration["Supabase:Storage:Bucket"];
        if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(llave) || string.IsNullOrWhiteSpace(bucket))
        {
            throw new AlmacenNoConfiguradoException();
        }
        return (url, llave, bucket);
    }

    public async Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var (url, llave, bucket) = Config(destino);
        using var solicitud = new HttpRequestMessage(
            HttpMethod.Post,
            $"{url}/storage/v1/object/{Uri.EscapeDataString(bucket)}/{EscaparRuta(ruta)}");
        solicitud.Headers.Authorization = new AuthenticationHeaderValue("Bearer", llave);
        solicitud.Headers.Add("apikey", llave);
        solicitud.Headers.Add("x-upsert", "false");
        solicitud.Content = new StreamContent(contenido);
        solicitud.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);

        using var respuesta = await httpClient.SendAsync(solicitud, cancellationToken);
        if (!respuesta.IsSuccessStatusCode)
        {
            var detalle = await respuesta.Content.ReadAsStringAsync(cancellationToken);
            logger.LogError("Supabase Storage rechazó la subida ({Status}): {Detalle}", (int)respuesta.StatusCode, detalle);
            throw new HttpRequestException($"No se pudo subir el archivo (HTTP {(int)respuesta.StatusCode}).");
        }
        return ruta;
    }

    // Solo es útil con un bucket público (el de perfiles); el de documentos es privado.
    public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var (url, _, bucket) = Config(destino);
        return $"{url}/storage/v1/object/public/{Uri.EscapeDataString(bucket)}/{EscaparRuta(ruta)}";
    }

    public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var prefijo = UrlPublica(string.Empty, destino);
        return url.StartsWith(prefijo, StringComparison.Ordinal) && url.Length > prefijo.Length
            ? string.Join('/', url[prefijo.Length..].Split('/').Select(Uri.UnescapeDataString))
            : null;
    }

    // POST /storage/v1/object/sign/{bucket} firma varias rutas en una sola llamada;
    // cada signedURL viene relativo a /storage/v1.
    public async Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(
        IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var resultado = new Dictionary<string, string>(StringComparer.Ordinal);
        if (rutas.Count == 0)
        {
            return resultado;
        }

        var (url, llave, bucket) = Config(destino);
        using var solicitud = new HttpRequestMessage(
            HttpMethod.Post,
            $"{url}/storage/v1/object/sign/{Uri.EscapeDataString(bucket)}");
        solicitud.Headers.Authorization = new AuthenticationHeaderValue("Bearer", llave);
        solicitud.Headers.Add("apikey", llave);
        solicitud.Content = new StringContent(
            JsonSerializer.Serialize(new { expiresIn = (int)vigencia.TotalSeconds, paths = rutas }),
            Encoding.UTF8,
            "application/json");

        using var respuesta = await httpClient.SendAsync(solicitud, cancellationToken);
        if (!respuesta.IsSuccessStatusCode)
        {
            logger.LogError("Supabase Storage no firmó {Cantidad} archivos ({Status}).", rutas.Count, (int)respuesta.StatusCode);
            return resultado;
        }

        await using var flujo = await respuesta.Content.ReadAsStreamAsync(cancellationToken);
        using var json = await JsonDocument.ParseAsync(flujo, cancellationToken: cancellationToken);
        if (json.RootElement.ValueKind != JsonValueKind.Array)
        {
            return resultado;
        }
        foreach (var item in json.RootElement.EnumerateArray())
        {
            if (item.TryGetProperty("path", out var ruta) && ruta.ValueKind == JsonValueKind.String
                && item.TryGetProperty("signedURL", out var firmada) && firmada.ValueKind == JsonValueKind.String
                && firmada.GetString() is { Length: > 0 } relativa)
            {
                resultado[ruta.GetString()!] = $"{url}/storage/v1{(relativa.StartsWith('/') ? "" : "/")}{relativa}";
            }
        }
        return resultado;
    }

    // GET /storage/v1/object/authenticated/{bucket}/{ruta}: con la llave de servicio
    // también lee el bucket privado.
    public async Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        var (url, llave, bucket) = Config(destino);
        using var solicitud = new HttpRequestMessage(
            HttpMethod.Get,
            $"{url}/storage/v1/object/authenticated/{Uri.EscapeDataString(bucket)}/{EscaparRuta(ruta)}");
        solicitud.Headers.Authorization = new AuthenticationHeaderValue("Bearer", llave);
        solicitud.Headers.Add("apikey", llave);

        using var respuesta = await httpClient.SendAsync(solicitud, cancellationToken);
        // Supabase responde 400 (no 404) cuando el objeto no existe.
        if (respuesta.StatusCode is System.Net.HttpStatusCode.NotFound or System.Net.HttpStatusCode.BadRequest)
        {
            return null;
        }
        if (!respuesta.IsSuccessStatusCode)
        {
            logger.LogError("Supabase Storage no entregó un archivo ({Status}).", (int)respuesta.StatusCode);
            throw new HttpRequestException($"No se pudo descargar el archivo (HTTP {(int)respuesta.StatusCode}).");
        }
        return await respuesta.Content.ReadAsByteArrayAsync(cancellationToken);
    }

    public async Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
    {
        if (rutas.Count == 0)
        {
            return;
        }

        var (url, llave, bucket) = Config(destino);
        using var solicitud = new HttpRequestMessage(
            HttpMethod.Delete,
            $"{url}/storage/v1/object/{Uri.EscapeDataString(bucket)}");
        solicitud.Headers.Authorization = new AuthenticationHeaderValue("Bearer", llave);
        solicitud.Headers.Add("apikey", llave);
        solicitud.Content = new StringContent(
            JsonSerializer.Serialize(new { prefixes = rutas }),
            Encoding.UTF8,
            "application/json");

        using var respuesta = await httpClient.SendAsync(solicitud, cancellationToken);
        if (!respuesta.IsSuccessStatusCode)
        {
            logger.LogError("No se pudieron eliminar {Cantidad} archivos de Supabase Storage ({Status}).", rutas.Count, (int)respuesta.StatusCode);
        }
    }

    private static string EscaparRuta(string ruta) =>
        string.Join('/', ruta.Split('/').Select(Uri.EscapeDataString));
}
