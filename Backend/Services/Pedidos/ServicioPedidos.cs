using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.TiempoReal;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services.Pedidos;

/// <summary>Qué parte del pedido puede ver quien lo consulta.</summary>
public enum VistaPedido
{
    /// <summary>El cliente que lo pidió o el domiciliario que lo lleva.</summary>
    Parte,
    /// <summary>Un domiciliario que todavía no lo acepta: sin teléfonos de contacto.</summary>
    Disponible,
    /// <summary>La central: todo, incluidos los teléfonos y las cuentas.</summary>
    Central
}

/// <summary>
/// Lógica común de los pedidos para la app (<c>PedidosController</c>) y la central
/// (<c>CentralController</c>): transiciones con historial, datos del domiciliario, avisos en
/// tiempo real y la forma en que se devuelve un pedido.
/// </summary>
public sealed class ServicioPedidos(AppDbContext db, INotificadorTiempoReal notificador, TimeProvider reloj)
{
    public AppDbContext Db => db;

    public DateTime Ahora() => reloj.GetUtcNow().UtcDateTime;

    public static long Ms(DateTime fecha) =>
        new DateTimeOffset(DateTime.SpecifyKind(fecha, DateTimeKind.Utc)).ToUnixTimeMilliseconds();

    /// <summary>Pedido con su historial, o null.</summary>
    public Task<Pedido?> BuscarAsync(long idPedido, CancellationToken ct) =>
        db.Pedidos.Include(p => p.Historial).FirstOrDefaultAsync(p => p.IdPedido == idPedido, ct);

    /// <summary>Solo reparte quien tiene un vehículo aprobado por un administrador.</summary>
    public Task<bool> PuedeRepartirAsync(int idUsuario, CancellationToken ct) =>
        db.Vehiculos.AsNoTracking().AnyAsync(
            v => v.IdUsuario == idUsuario && v.EstadoVerificacion == VerificacionVehiculo.Aprobado, ct);

    public async Task<bool> ConectadoAsync(int idUsuario, CancellationToken ct) =>
        await db.DisponibilidadesDomiciliario.AsNoTracking()
            .Where(d => d.IdUsuario == idUsuario).Select(d => d.Conectado).FirstOrDefaultAsync(ct);

    public static string NombreDe(Usuarios u) =>
        string.Join(" ", new[] { u.PrimerNombre, u.PrimerApellido }.Where(n => !string.IsNullOrWhiteSpace(n))).Trim();

    public static string NombreDe(Repartidor r)
    {
        var nombre = string.Join(" ", new[] { r.PrimerNombre, r.PrimerApellido }.Where(n => !string.IsNullOrWhiteSpace(n))).Trim();
        return nombre.Length > 0 ? nombre : "Repartidor sin nombre";
    }

    /// <summary>«Moto · Yamaha FZ», como lo muestra la app.</summary>
    public static string DescripcionVehiculo(string? tipo, string? marca, string? modelo)
    {
        var tipoLegible = tipo switch
        {
            "Automovil" => "Carro",
            "Bicicleta electrica" => "Bicicleta eléctrica",
            null or "" => "",
            _ => tipo
        };
        var marcaModelo = string.Join(" ", new[] { marca, modelo }.Where(v => !string.IsNullOrWhiteSpace(v)));
        var texto = string.Join(" · ", new[] { tipoLegible, marcaModelo }.Where(v => !string.IsNullOrWhiteSpace(v)));
        return texto.Length > 0 ? Recortar(texto, 80) : "Moto";
    }

    public static string Recortar(string texto, int maximo) => texto.Length <= maximo ? texto : texto[..maximo];

    /// <summary>Vehículo aprobado del usuario, descrito para el pedido.</summary>
    public async Task<string> VehiculoDeAsync(int idUsuario, CancellationToken ct)
    {
        var vehiculo = await db.Vehiculos.AsNoTracking()
            .Where(v => v.IdUsuario == idUsuario && v.EstadoVerificacion == VerificacionVehiculo.Aprobado)
            .OrderByDescending(v => v.IdVehiculo)
            .Select(v => new { v.Tipo, v.Marca, v.Modelo })
            .FirstOrDefaultAsync(ct);
        return vehiculo is null ? "Moto" : DescripcionVehiculo(vehiculo.Tipo, vehiculo.Marca, vehiculo.Modelo);
    }

    /// <summary>Cambia el estado y deja constancia en el historial.</summary>
    public void CambiarEstado(Pedido pedido, string destino, bool porCentral)
    {
        var ahora = Ahora();
        pedido.Estado = destino;
        pedido.FechaActualizacion = ahora;
        pedido.Historial.Add(new PedidoHistorial { Estado = destino, Fecha = ahora, PorCentral = porCentral });
    }

    public static void QuitarDomiciliario(Pedido pedido)
    {
        pedido.IdDomiciliario = null;
        pedido.IdRepartidor = null;
        pedido.DomiciliarioNombre = null;
        pedido.DomiciliarioVehiculo = null;
    }

    /// <summary>
    /// Avisa por tiempo real. Lo reciben el cliente y quien lo lleva (y quien lo llevaba), los
    /// administradores (la central) y, si el pedido entra o sale de la lista de disponibles, los
    /// domiciliarios conectados. El evento solo lleva el id: cada uno vuelve a consultar por HTTP.
    /// </summary>
    public async Task NotificarAsync(
        Pedido pedido, string motivo, int? idActor, bool tocaDisponibles, CancellationToken ct, params int?[] otros)
    {
        var destinatarios = new List<int>();
        if (pedido.IdCliente is { } cliente) destinatarios.Add(cliente);
        if (pedido.IdDomiciliario is { } domiciliario) destinatarios.Add(domiciliario);
        destinatarios.AddRange(otros.Where(o => o is not null).Select(o => o!.Value));
        try
        {
            destinatarios.AddRange(await db.Usuarios.AsNoTracking()
                .Where(u => u.EsAdministrador).Select(u => u.IdPersonas).ToListAsync(ct));
            if (tocaDisponibles)
            {
                destinatarios.AddRange(await db.DisponibilidadesDomiciliario.AsNoTracking()
                    .Where(d => d.Conectado).Select(d => d.IdUsuario).ToListAsync(ct));
            }
        }
        catch (OperationCanceledException)
        {
            // El pedido ya quedó guardado: los demás se pondrán al día con su consulta periódica.
        }
        notificador.PublicarPedidoActualizado(
            new PedidoActualizadoEvento(VersionEventos.Actual, motivo, pedido.IdPedido, idActor), destinatarios);
    }

    /// <summary>Promedio de estrellas recibidas por cada usuario (como domiciliario).</summary>
    public async Task<Dictionary<int, double>> CalificacionesUsuariosAsync(IEnumerable<int> ids, CancellationToken ct)
    {
        var lista = ids.Distinct().ToList();
        if (lista.Count == 0) return [];
        var filas = await db.Pedidos.AsNoTracking()
            .Where(p => p.IdDomiciliario != null && lista.Contains(p.IdDomiciliario.Value) && p.Calificacion != null)
            .GroupBy(p => p.IdDomiciliario!.Value)
            .Select(g => new { Id = g.Key, Promedio = g.Average(p => (double)p.Calificacion!.Value) })
            .ToListAsync(ct);
        return filas.ToDictionary(f => f.Id, f => Math.Round(f.Promedio, 1));
    }

    /// <summary>Promedio de estrellas de los pedidos que llevó cada repartidor de la central.</summary>
    public async Task<Dictionary<long, double>> CalificacionesRepartidoresAsync(IEnumerable<long> ids, CancellationToken ct)
    {
        var lista = ids.Distinct().ToList();
        if (lista.Count == 0) return [];
        var filas = await db.Pedidos.AsNoTracking()
            .Where(p => p.IdRepartidor != null && lista.Contains(p.IdRepartidor.Value) && p.Calificacion != null)
            .GroupBy(p => p.IdRepartidor!.Value)
            .Select(g => new { Id = g.Key, Promedio = g.Average(p => (double)p.Calificacion!.Value) })
            .ToListAsync(ct);
        return filas.ToDictionary(f => f.Id, f => Math.Round(f.Promedio, 1));
    }

    /// <summary>Convierte pedidos en DTO, con la calificación de quien los lleva.</summary>
    public async Task<List<PedidoDto>> ADtoAsync(
        IReadOnlyCollection<Pedido> pedidos, VistaPedido vista, CancellationToken ct,
        IReadOnlyDictionary<long, string?>? telefonos = null)
    {
        var porUsuario = await CalificacionesUsuariosAsync(
            pedidos.Where(p => p.IdDomiciliario != null).Select(p => p.IdDomiciliario!.Value), ct);
        var porRepartidor = vista == VistaPedido.Central
            ? await CalificacionesRepartidoresAsync(pedidos.Where(p => p.IdRepartidor != null).Select(p => p.IdRepartidor!.Value), ct)
            : [];
        return pedidos.Select(p =>
        {
            double? calificacion = p.IdDomiciliario is { } u && porUsuario.TryGetValue(u, out var cu) ? cu
                : p.IdRepartidor is { } r && porRepartidor.TryGetValue(r, out var cr) ? cr
                : null;
            return ADto(p, vista, calificacion, telefonos?.GetValueOrDefault(p.IdPedido));
        }).ToList();
    }

    public static PedidoDto ADto(Pedido p, VistaPedido vista, double? calificacionDomiciliario = null, string? telefonoDomiciliario = null)
    {
        var central = vista == VistaPedido.Central;
        var oculto = vista == VistaPedido.Disponible;
        PuntoPedidoDto Punto(string barrio, string direccion, string? referencia, string contacto, string telefono) => new()
        {
            Barrio = barrio,
            Direccion = direccion,
            Referencia = referencia ?? string.Empty,
            Contacto = contacto,
            // Quien aún no acepta el pedido no recibe los teléfonos de las personas.
            Telefono = oculto ? string.Empty : telefono
        };

        var tieneDomiciliario = p.IdDomiciliario is not null || p.IdRepartidor is not null || p.DomiciliarioNombre is not null;
        return new PedidoDto
        {
            Id = p.IdPedido,
            Codigo = ReglasPedido.Codigo(p.IdPedido),
            Tipo = p.Tipo,
            Descripcion = p.Descripcion,
            Tamano = p.Tamano,
            Compra = p.ValorCompra is { } valor ? new CompraPedidoDto { ValorEstimado = valor } : null,
            Recogida = Punto(p.RecogidaBarrio, p.RecogidaDireccion, p.RecogidaReferencia, p.RecogidaContacto, p.RecogidaTelefono),
            Entrega = Punto(p.EntregaBarrio, p.EntregaDireccion, p.EntregaReferencia, p.EntregaContacto, p.EntregaTelefono),
            Notas = p.Notas ?? string.Empty,
            Pago = p.MetodoPago,
            DistanciaMetros = p.DistanciaMetros,
            Tarifa = new TarifaPedidoDto { Envio = p.TarifaEnvio, RecargoCompra = p.RecargoCompra, Total = p.TarifaTotal },
            Estado = p.Estado,
            Historial = p.Historial.OrderBy(h => h.Fecha).ThenBy(h => h.IdHistorial)
                .Select(h => new HistorialPedidoDto { Estado = h.Estado, Fecha = Ms(h.Fecha), PorCentral = h.PorCentral })
                .ToList(),
            Cliente = new ClientePedidoDto
            {
                IdUsuario = oculto ? null : p.IdCliente,
                IdClienteCentral = central ? p.IdClienteCentral : null,
                Nombre = p.NombreCliente
            },
            Domiciliario = tieneDomiciliario
                ? new DomiciliarioPedidoDto
                {
                    IdUsuario = p.IdDomiciliario,
                    IdRepartidor = central ? p.IdRepartidor : null,
                    Nombre = p.DomiciliarioNombre ?? "Domiciliario",
                    Vehiculo = p.DomiciliarioVehiculo ?? "Moto",
                    Calificacion = calificacionDomiciliario,
                    Telefono = central ? telefonoDomiciliario : null
                }
                : null,
            Calificacion = p.Calificacion is { } estrellas
                ? new CalificacionPedidoDto
                {
                    Estrellas = estrellas,
                    Comentario = p.ComentarioCalificacion ?? string.Empty,
                    Fecha = Ms(p.FechaCalificacion ?? p.FechaActualizacion)
                }
                : null,
            MotivoCancelacion = p.MotivoCancelacion,
            Origen = p.Origen,
            Canal = p.Canal,
            CreadoEn = Ms(p.FechaCreacion),
            ActualizadoEn = Ms(p.FechaActualizacion)
        };
    }
}
