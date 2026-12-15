using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Backend.Models;

namespace Backend.Services.Pedidos;

/// <summary>
/// Barrios de Valledupar con sus coordenadas. Es el mismo archivo que usa el frontend
/// (Frontend/public/barrios-coordenadas.json): el servidor no confía en la distancia ni en la
/// tarifa que calcula el navegador, las vuelve a calcular con este catálogo.
/// </summary>
public sealed class CatalogoBarrios
{
    private readonly Dictionary<string, (string Nombre, double Lat, double Lng)> porClave = new();

    public static CatalogoBarrios Instancia { get; } = Cargar();

    public IReadOnlyCollection<string> Nombres => porClave.Values.Select(v => v.Nombre).ToList();

    public CatalogoBarrios(IReadOnlyDictionary<string, double[]> datos)
    {
        foreach (var (nombre, coordenada) in datos)
        {
            if (coordenada is not { Length: >= 2 } || !double.IsFinite(coordenada[0]) || !double.IsFinite(coordenada[1]))
                continue;
            var limpio = Regex.Replace(nombre, @"\s+", " ").Trim();
            porClave[Clave(limpio)] = (limpio, coordenada[0], coordenada[1]);
        }
    }

    private static CatalogoBarrios Cargar()
    {
        using var flujo = typeof(CatalogoBarrios).Assembly.GetManifestResourceStream("Backend.barrios-coordenadas.json")
            ?? throw new InvalidOperationException("Falta el recurso barrios-coordenadas.json.");
        var datos = JsonSerializer.Deserialize<Dictionary<string, double[]>>(flujo)
            ?? throw new InvalidOperationException("El catálogo de barrios está vacío.");
        return new CatalogoBarrios(datos);
    }

    /// <summary>Clave sin mayúsculas, tildes ni espacios repetidos (como claveBarrio en el frontend).</summary>
    public static string Clave(string? nombre)
    {
        var descompuesto = (nombre ?? string.Empty).Normalize(NormalizationForm.FormD);
        var sinTildes = new StringBuilder(descompuesto.Length);
        foreach (var c in descompuesto)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) sinTildes.Append(c);
        }
        return Regex.Replace(sinTildes.ToString().ToLowerInvariant(), @"\s+", " ").Trim();
    }

    /// <summary>Nombre oficial del barrio (como está en el catálogo), o null si no existe.</summary>
    public string? Nombre(string? barrio) =>
        porClave.TryGetValue(Clave(barrio), out var valor) ? valor.Nombre : null;

    public (double Lat, double Lng)? Coordenada(string? barrio) =>
        porClave.TryGetValue(Clave(barrio), out var valor) ? (valor.Lat, valor.Lng) : null;
}

/// <summary>Distancia y tarifa de un mandado. Mismo cálculo que src/features/pedidos/dominio/tarifa.js.</summary>
public static class TarifaPedido
{
    public const int Base = 3000;
    public const int PorKm = 900;
    public const int Minima = 4000;
    public const int RecargoCompra = 1500;
    public const int Redondeo = 100;
    public const double FactorCalles = 1.3;

    /// <summary>Distancia supuesta cuando un barrio no tiene coordenadas.</summary>
    public const int DistanciaPorDefecto = 3000;

    /// <summary>Dentro del mismo barrio el trayecto igual cuesta algo.</summary>
    public const int DistanciaMinima = 600;

    public static double FactorTamano(string tamano) => tamano switch
    {
        "mediano" => 1.2,
        "grande" => 1.5,
        _ => 1
    };

    /// <summary>Distancia de Haversine en metros.</summary>
    public static double MetrosEntre((double Lat, double Lng) a, (double Lat, double Lng) b)
    {
        const double radio = 6371000;
        static double Rad(double grados) => grados * Math.PI / 180;
        var dLat = Rad(b.Lat - a.Lat);
        var dLng = Rad(b.Lng - a.Lng);
        var h = Math.Pow(Math.Sin(dLat / 2), 2) +
                Math.Cos(Rad(a.Lat)) * Math.Cos(Rad(b.Lat)) * Math.Pow(Math.Sin(dLng / 2), 2);
        return 2 * radio * Math.Asin(Math.Sqrt(h));
    }

    /// <summary>Metros por calles entre dos barrios del catálogo.</summary>
    public static int DistanciaEntreBarrios(CatalogoBarrios catalogo, string recogida, string entrega)
    {
        var a = catalogo.Coordenada(recogida);
        var b = catalogo.Coordenada(entrega);
        if (a is null || b is null) return DistanciaPorDefecto;
        var porCalles = (int)Math.Round(MetrosEntre(a.Value, b.Value) * FactorCalles, MidpointRounding.AwayFromZero);
        return Math.Max(DistanciaMinima, porCalles);
    }

    public static (int Envio, int Recargo, int Total) Calcular(int distanciaMetros, string tamano, bool esCompra)
    {
        var km = Math.Max(0, distanciaMetros) / 1000.0;
        var bruto = (Base + km * PorKm) * FactorTamano(tamano);
        var envio = Math.Max(Minima, (int)(Math.Ceiling(bruto / Redondeo) * Redondeo));
        var recargo = esCompra ? RecargoCompra : 0;
        return (envio, recargo, envio + recargo);
    }
}

/// <summary>Un punto (recogida o entrega) tal como llega del formulario.</summary>
public sealed class PuntoBorrador
{
    public string? Barrio { get; set; }
    public string? Direccion { get; set; }
    public string? Referencia { get; set; }
    public string? Contacto { get; set; }
    public string? Telefono { get; set; }
}

/// <summary>Borrador de pedido (el mismo objeto que arma el formulario de la app).</summary>
public sealed class BorradorPedido
{
    public string? Tipo { get; set; }
    public string? Descripcion { get; set; }
    public string? Tamano { get; set; }
    /// <summary>Texto o número: el formulario lo envía como texto.</summary>
    public JsonElement? ValorCompra { get; set; }
    public PuntoBorrador? Recogida { get; set; }
    public PuntoBorrador? Entrega { get; set; }
    public string? Pago { get; set; }
    public string? Notas { get; set; }
}

/// <summary>Valida un borrador y construye el pedido (mismas reglas que validarBorrador en el frontend).</summary>
public static class ValidadorPedido
{
    private static readonly Regex Celular = new(@"^3\d{9}$", RegexOptions.Compiled);

    public static string Texto(string? valor) => valor?.Trim() ?? string.Empty;

    /// <summary>Deja solo dígitos y quita el indicativo +57.</summary>
    public static string NormalizarTelefono(string? valor)
    {
        var digitos = new string((valor ?? string.Empty).Where(char.IsAsciiDigit).ToArray());
        return digitos.Length == 12 && digitos.StartsWith("57", StringComparison.Ordinal) ? digitos[2..] : digitos;
    }

    public static bool EsCelular(string? valor) => Celular.IsMatch(NormalizarTelefono(valor));

    private static int? Entero(JsonElement? valor)
    {
        if (valor is not { } v) return null;
        if (v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n)) return n;
        if (v.ValueKind == JsonValueKind.String && int.TryParse(v.GetString(), NumberStyles.None, CultureInfo.InvariantCulture, out var t)) return t;
        return null;
    }

    private static string? ValidarPunto(PuntoBorrador? punto, CatalogoBarrios catalogo)
    {
        if (catalogo.Nombre(punto?.Barrio) is null) return "Elige un barrio de la lista.";
        var direccion = Texto(punto?.Direccion);
        if (direccion.Length < 5) return "Escribe la dirección (calle, carrera, número).";
        if (direccion.Length > ReglasPedido.MaxDireccion) return $"La dirección admite máximo {ReglasPedido.MaxDireccion} caracteres.";
        if (Texto(punto?.Referencia).Length > ReglasPedido.MaxReferencia) return $"La referencia admite máximo {ReglasPedido.MaxReferencia} caracteres.";
        var contacto = Texto(punto?.Contacto);
        if (contacto.Length < 2) return "¿A quién busca el domiciliario?";
        if (contacto.Length > ReglasPedido.MaxContacto) return $"El contacto admite máximo {ReglasPedido.MaxContacto} caracteres.";
        if (!EsCelular(punto?.Telefono)) return "Celular de 10 dígitos que empiece por 3.";
        return null;
    }

    /// <summary>
    /// Crea el pedido a partir del borrador, o devuelve el primer error. La distancia y la tarifa
    /// las calcula el servidor; el pedido queda «buscando», sin cliente ni historial.
    /// </summary>
    public static (Pedido? Pedido, string? Error) Construir(BorradorPedido? b, CatalogoBarrios catalogo, DateTime ahora)
    {
        if (b is null) return (null, "Los datos del pedido no son válidos.");
        if (!ReglasPedido.Tipos.Contains(b.Tipo)) return (null, "Elige qué vamos a llevar.");
        var descripcion = Texto(b.Descripcion);
        if (descripcion.Length < 3) return (null, "Cuéntanos qué es, en pocas palabras.");
        if (descripcion.Length > ReglasPedido.MaxDescripcion) return (null, $"La descripción admite máximo {ReglasPedido.MaxDescripcion} caracteres.");
        if (!ReglasPedido.Tamanos.Contains(b.Tamano)) return (null, "Elige un tamaño.");

        var esCompra = b.Tipo == "compra";
        int? valorCompra = null;
        if (esCompra)
        {
            valorCompra = Entero(b.ValorCompra);
            if (valorCompra is null || valorCompra < ReglasPedido.CompraMinima)
                return (null, "Escribe cuánto cuesta, aproximadamente (mínimo $1.000).");
            if (valorCompra > ReglasPedido.CompraMaxima) return (null, "Por seguridad, las compras van hasta $300.000.");
        }

        if (ValidarPunto(b.Recogida, catalogo) is { } errorRecogida) return (null, $"Recogida: {errorRecogida}");
        if (ValidarPunto(b.Entrega, catalogo) is { } errorEntrega) return (null, $"Entrega: {errorEntrega}");
        var barrioRecogida = catalogo.Nombre(b.Recogida!.Barrio)!;
        var barrioEntrega = catalogo.Nombre(b.Entrega!.Barrio)!;
        if (barrioRecogida == barrioEntrega &&
            string.Equals(Texto(b.Recogida.Direccion), Texto(b.Entrega.Direccion), StringComparison.OrdinalIgnoreCase))
            return (null, "La entrega no puede ser en el mismo lugar de la recogida.");

        if (!ReglasPedido.MetodosPago.Contains(b.Pago)) return (null, "Elige cómo vas a pagar.");
        var notas = Texto(b.Notas);
        if (notas.Length > ReglasPedido.MaxNotas) return (null, $"Las notas admiten máximo {ReglasPedido.MaxNotas} caracteres.");

        var distancia = TarifaPedido.DistanciaEntreBarrios(catalogo, barrioRecogida, barrioEntrega);
        var (envio, recargo, total) = TarifaPedido.Calcular(distancia, b.Tamano!, esCompra);
        static string? Opcional(string texto) => texto.Length == 0 ? null : texto;

        return (new Pedido
        {
            Tipo = b.Tipo!,
            Descripcion = descripcion,
            Tamano = b.Tamano!,
            ValorCompra = valorCompra,
            RecogidaBarrio = barrioRecogida,
            RecogidaDireccion = Texto(b.Recogida.Direccion),
            RecogidaReferencia = Opcional(Texto(b.Recogida.Referencia)),
            RecogidaContacto = Texto(b.Recogida.Contacto),
            RecogidaTelefono = NormalizarTelefono(b.Recogida.Telefono),
            EntregaBarrio = barrioEntrega,
            EntregaDireccion = Texto(b.Entrega.Direccion),
            EntregaReferencia = Opcional(Texto(b.Entrega.Referencia)),
            EntregaContacto = Texto(b.Entrega.Contacto),
            EntregaTelefono = NormalizarTelefono(b.Entrega.Telefono),
            Notas = Opcional(notas),
            MetodoPago = b.Pago!,
            DistanciaMetros = distancia,
            TarifaEnvio = envio,
            RecargoCompra = recargo,
            TarifaTotal = total,
            Estado = ReglasPedido.Buscando,
            FechaCreacion = ahora,
            FechaActualizacion = ahora
        }, null);
    }
}
