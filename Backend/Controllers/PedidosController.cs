using Backend.DTOs;
using Backend.Models;
using Backend.Services.Pedidos;
using Backend.TiempoReal;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Pedidos de domicilio desde la app. Como el resto de la API, exige X-Internal-Api-Key: solo el
/// servidor de Next.js llega aquí, y es él quien pone <c>idUsuario</c> con el usuario de la sesión
/// (nunca lo toma del navegador). Cada ruta comprueba además que ese usuario tenga que ver con el
/// pedido: el cliente con lo suyo, el domiciliario con lo que lleva o con lo que está disponible.
/// </summary>
[Route("api/pedidos")]
[ApiController]
public class PedidosController(ServicioPedidos servicio) : ControllerBase
{
    private const int MaxMios = 100;
    private const int MaxDisponibles = 50;
    private const int MaxEntregas = 1000;

    private static ObjectResult Error(int estado, string mensaje) =>
        new(new { error = mensaje }) { StatusCode = estado };

    private const string MensajeNoReparte =
        "Para repartir necesitas un vehículo verificado. Regístralo en «Configuración > Tu vehículo».";

    private async Task<Usuarios?> UsuarioAsync(int idUsuario, CancellationToken ct) =>
        idUsuario <= 0 ? null : await servicio.Db.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.IdPersonas == idUsuario, ct);

    // ───────── Cliente ─────────

    // GET api/pedidos/mios?idUsuario=5
    [HttpGet("mios")]
    public async Task<ActionResult<List<PedidoDto>>> GetMios([FromQuery] int idUsuario, CancellationToken ct)
    {
        if (await UsuarioAsync(idUsuario, ct) is null) return Error(404, "El usuario no existe.");
        var pedidos = await servicio.Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .Where(p => p.IdCliente == idUsuario)
            .OrderByDescending(p => p.FechaCreacion).ThenByDescending(p => p.IdPedido)
            .Take(MaxMios)
            .ToListAsync(ct);
        return await servicio.ADtoAsync(pedidos, VistaPedido.Parte, ct);
    }

    // GET api/pedidos/5?idUsuario=7 — lo ve el cliente, quien lo lleva, o un domiciliario si está disponible.
    [HttpGet("{idPedido:long}")]
    public async Task<ActionResult<PedidoDto>> GetPedido(long idPedido, [FromQuery] int idUsuario, CancellationToken ct)
    {
        var pedido = await servicio.Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .FirstOrDefaultAsync(p => p.IdPedido == idPedido, ct);
        if (pedido is null || idUsuario <= 0) return Error(404, "No encontramos ese pedido.");

        VistaPedido vista;
        if (pedido.IdCliente == idUsuario || pedido.IdDomiciliario == idUsuario) vista = VistaPedido.Parte;
        else if (pedido.Estado == ReglasPedido.Buscando && await servicio.PuedeRepartirAsync(idUsuario, ct)) vista = VistaPedido.Disponible;
        // Mismo 404 que si no existiera: no se revela qué pedidos hay.
        else return Error(404, "No encontramos ese pedido.");

        return (await servicio.ADtoAsync([pedido], vista, ct))[0];
    }

    // POST api/pedidos {idUsuario, borrador}
    [HttpPost]
    public async Task<ActionResult<PedidoDto>> PostPedido(PedidoCreateDto dto, CancellationToken ct)
    {
        var usuario = await UsuarioAsync(dto.IdUsuario, ct);
        if (usuario is null) return Error(404, "El usuario no existe.");

        var (pedido, error) = ValidadorPedido.Construir(dto.Borrador, CatalogoBarrios.Instancia, servicio.Ahora());
        if (pedido is null) return Error(400, error!);

        var abiertos = await servicio.Db.Pedidos.CountAsync(
            p => p.IdCliente == usuario.IdPersonas && ReglasPedido.EstadosActivos.Contains(p.Estado), ct);
        if (abiertos >= ReglasPedido.MaxActivosPorCliente)
            return Error(409, "Tienes 3 pedidos en curso. Espera a que se entregue alguno.");

        pedido.IdCliente = usuario.IdPersonas;
        pedido.NombreCliente = ServicioPedidos.Recortar(ServicioPedidos.NombreDe(usuario) is { Length: > 0 } n ? n : "Cliente", 80);
        pedido.Origen = ReglasPedido.OrigenApp;
        pedido.Canal = "app";
        pedido.Historial.Add(new PedidoHistorial { Estado = ReglasPedido.Buscando, Fecha = pedido.FechaCreacion });
        servicio.Db.Pedidos.Add(pedido);
        await servicio.Db.SaveChangesAsync(ct);

        await servicio.NotificarAsync(pedido, MotivoPedido.Creado, usuario.IdPersonas, tocaDisponibles: true, ct);
        var respuesta = (await servicio.ADtoAsync([pedido], VistaPedido.Parte, ct))[0];
        return CreatedAtAction(nameof(GetPedido), new { idPedido = pedido.IdPedido, idUsuario = usuario.IdPersonas }, respuesta);
    }

    // POST api/pedidos/5/cancelar {idUsuario, motivo}
    [HttpPost("{idPedido:long}/cancelar")]
    public async Task<ActionResult<PedidoDto>> Cancelar(long idPedido, PedidoAccionDto dto, CancellationToken ct)
    {
        var motivo = ValidadorPedido.Texto(dto.Motivo);
        if (motivo.Length > ReglasPedido.MaxNotas) return Error(400, $"El motivo admite máximo {ReglasPedido.MaxNotas} caracteres.");
        return await AplicarAsync(idPedido, dto.IdUsuario, ReglasPedido.Cancelar, ct, pedido =>
        {
            if (pedido.IdCliente != dto.IdUsuario) return Error(403, "Solo quien pidió el domicilio puede cancelarlo.");
            pedido.MotivoCancelacion = motivo.Length > 0 ? motivo : null;
            return null;
        });
    }

    // POST api/pedidos/5/calificar {idUsuario, estrellas, comentario}
    [HttpPost("{idPedido:long}/calificar")]
    public async Task<ActionResult<PedidoDto>> Calificar(long idPedido, PedidoAccionDto dto, CancellationToken ct)
    {
        var pedido = await servicio.BuscarAsync(idPedido, ct);
        if (pedido is null || (pedido.IdCliente != dto.IdUsuario && pedido.IdDomiciliario != dto.IdUsuario))
            return Error(404, "No encontramos ese pedido.");
        if (pedido.IdCliente != dto.IdUsuario) return Error(403, "Solo quien pidió el domicilio puede calificarlo.");
        if (pedido.Estado != ReglasPedido.Entregado) return Error(409, "Solo se califican pedidos entregados.");
        if (pedido.Calificacion is not null) return Error(409, "Ya calificaste este pedido.");
        if (dto.Estrellas is not (>= 1 and <= 5)) return Error(400, "Elige de 1 a 5 estrellas.");
        var comentario = ValidadorPedido.Texto(dto.Comentario);
        if (comentario.Length > ReglasPedido.MaxComentario)
            return Error(400, $"El comentario admite máximo {ReglasPedido.MaxComentario} caracteres.");

        var ahora = servicio.Ahora();
        pedido.Calificacion = (short)dto.Estrellas.Value;
        pedido.ComentarioCalificacion = comentario.Length > 0 ? comentario : null;
        pedido.FechaCalificacion = ahora;
        pedido.FechaActualizacion = ahora;
        await servicio.Db.SaveChangesAsync(ct);
        await servicio.NotificarAsync(pedido, MotivoPedido.Calificado, dto.IdUsuario, tocaDisponibles: false, ct);
        return (await servicio.ADtoAsync([pedido], VistaPedido.Parte, ct))[0];
    }

    // ───────── Domiciliario ─────────

    // GET api/pedidos/disponibilidad?idUsuario=5
    [HttpGet("disponibilidad")]
    public async Task<ActionResult<DisponibilidadDomiciliarioDto>> GetDisponibilidad([FromQuery] int idUsuario, CancellationToken ct)
    {
        if (await UsuarioAsync(idUsuario, ct) is null) return Error(404, "El usuario no existe.");
        var puede = await servicio.PuedeRepartirAsync(idUsuario, ct);
        return new DisponibilidadDomiciliarioDto { PuedeRepartir = puede, Conectado = puede && await servicio.ConectadoAsync(idUsuario, ct) };
    }

    // PUT api/pedidos/disponibilidad {idUsuario, conectado}
    [HttpPut("disponibilidad")]
    public async Task<ActionResult<DisponibilidadDomiciliarioDto>> PutDisponibilidad(DisponibilidadUpdateDto dto, CancellationToken ct)
    {
        if (await UsuarioAsync(dto.IdUsuario, ct) is null) return Error(404, "El usuario no existe.");
        var puede = await servicio.PuedeRepartirAsync(dto.IdUsuario, ct);
        if (dto.Conectado && !puede) return Error(403, MensajeNoReparte);

        var registro = await servicio.Db.DisponibilidadesDomiciliario.FirstOrDefaultAsync(d => d.IdUsuario == dto.IdUsuario, ct);
        if (registro is null)
        {
            registro = new DisponibilidadDomiciliario { IdUsuario = dto.IdUsuario };
            servicio.Db.DisponibilidadesDomiciliario.Add(registro);
        }
        registro.Conectado = dto.Conectado;
        registro.FechaActualizacion = servicio.Ahora();
        await servicio.Db.SaveChangesAsync(ct);
        return new DisponibilidadDomiciliarioDto { Conectado = dto.Conectado, PuedeRepartir = puede };
    }

    // GET api/pedidos/disponibles?idUsuario=5 — pedidos que puede aceptar (si está conectado).
    [HttpGet("disponibles")]
    public async Task<ActionResult<List<PedidoDto>>> GetDisponibles([FromQuery] int idUsuario, CancellationToken ct)
    {
        if (await UsuarioAsync(idUsuario, ct) is null) return Error(404, "El usuario no existe.");
        if (!await servicio.PuedeRepartirAsync(idUsuario, ct)) return Error(403, MensajeNoReparte);
        if (!await servicio.ConectadoAsync(idUsuario, ct)) return new List<PedidoDto>();

        // Los que registró la central los asigna la central.
        var pedidos = await servicio.Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .Where(p => p.Estado == ReglasPedido.Buscando && p.Origen == ReglasPedido.OrigenApp && p.IdCliente != idUsuario)
            .OrderByDescending(p => p.FechaCreacion).ThenByDescending(p => p.IdPedido)
            .Take(MaxDisponibles)
            .ToListAsync(ct);
        return await servicio.ADtoAsync(pedidos, VistaPedido.Disponible, ct);
    }

    // GET api/pedidos/activa?idUsuario=5
    [HttpGet("activa")]
    public async Task<ActionResult<EntregaActivaDto>> GetActiva([FromQuery] int idUsuario, CancellationToken ct)
    {
        if (idUsuario <= 0) return Error(404, "El usuario no existe.");
        var pedido = await servicio.Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .Where(p => p.IdDomiciliario == idUsuario && ReglasPedido.EstadosActivos.Contains(p.Estado))
            .OrderBy(p => p.FechaActualizacion)
            .FirstOrDefaultAsync(ct);
        return new EntregaActivaDto
        {
            Pedido = pedido is null ? null : (await servicio.ADtoAsync([pedido], VistaPedido.Parte, ct))[0]
        };
    }

    // GET api/pedidos/entregas?idUsuario=5 — entregas completadas (ganancias).
    [HttpGet("entregas")]
    public async Task<ActionResult<List<PedidoDto>>> GetEntregas([FromQuery] int idUsuario, CancellationToken ct)
    {
        if (idUsuario <= 0) return Error(404, "El usuario no existe.");
        var pedidos = await servicio.Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .Where(p => p.IdDomiciliario == idUsuario && p.Estado == ReglasPedido.Entregado)
            .OrderByDescending(p => p.FechaActualizacion)
            .Take(MaxEntregas)
            .ToListAsync(ct);
        return await servicio.ADtoAsync(pedidos, VistaPedido.Parte, ct);
    }

    // POST api/pedidos/5/aceptar {idUsuario}
    [HttpPost("{idPedido:long}/aceptar")]
    public async Task<ActionResult<PedidoDto>> Aceptar(long idPedido, PedidoAccionDto dto, CancellationToken ct)
    {
        var usuario = await UsuarioAsync(dto.IdUsuario, ct);
        if (usuario is null) return Error(404, "El usuario no existe.");
        if (!await servicio.PuedeRepartirAsync(usuario.IdPersonas, ct)) return Error(403, MensajeNoReparte);
        if (!await servicio.ConectadoAsync(usuario.IdPersonas, ct)) return Error(409, "Conéctate para aceptar pedidos.");
        if (await servicio.Db.Pedidos.AnyAsync(
                p => p.IdDomiciliario == usuario.IdPersonas && ReglasPedido.EstadosActivos.Contains(p.Estado), ct))
            return Error(409, "Termina tu entrega actual antes de aceptar otra.");

        var vehiculo = await servicio.VehiculoDeAsync(usuario.IdPersonas, ct);
        var idRepartidor = await servicio.Db.Repartidores.AsNoTracking()
            .Where(r => r.IdUsuario == usuario.IdPersonas).Select(r => (long?)r.IdRepartidor).FirstOrDefaultAsync(ct);

        return await AplicarAsync(idPedido, usuario.IdPersonas, ReglasPedido.Aceptar, ct, pedido =>
        {
            if (pedido.IdCliente == usuario.IdPersonas) return Error(409, "No puedes llevar tu propio pedido.");
            if (pedido.Origen != ReglasPedido.OrigenApp) return Error(404, "No encontramos ese pedido. Puede que ya no esté disponible.");
            pedido.IdDomiciliario = usuario.IdPersonas;
            pedido.IdRepartidor = idRepartidor;
            pedido.DomiciliarioNombre = ServicioPedidos.Recortar(ServicioPedidos.NombreDe(usuario) is { Length: > 0 } n ? n : "Domiciliario", 80);
            pedido.DomiciliarioVehiculo = vehiculo;
            return null;
        }, buscandoEsVisible: true);
    }

    // POST api/pedidos/5/recoger {idUsuario}
    [HttpPost("{idPedido:long}/recoger")]
    public Task<ActionResult<PedidoDto>> Recoger(long idPedido, PedidoAccionDto dto, CancellationToken ct) =>
        AplicarComoDomiciliarioAsync(idPedido, dto.IdUsuario, ReglasPedido.Recoger, ct);

    // POST api/pedidos/5/entregar {idUsuario}
    [HttpPost("{idPedido:long}/entregar")]
    public Task<ActionResult<PedidoDto>> Entregar(long idPedido, PedidoAccionDto dto, CancellationToken ct) =>
        AplicarComoDomiciliarioAsync(idPedido, dto.IdUsuario, ReglasPedido.Entregar, ct);

    // POST api/pedidos/5/liberar {idUsuario} — suelta un pedido que aún no recoge.
    [HttpPost("{idPedido:long}/liberar")]
    public Task<ActionResult<PedidoDto>> Liberar(long idPedido, PedidoAccionDto dto, CancellationToken ct) =>
        AplicarComoDomiciliarioAsync(idPedido, dto.IdUsuario, ReglasPedido.Liberar, ct);

    private Task<ActionResult<PedidoDto>> AplicarComoDomiciliarioAsync(long idPedido, int idUsuario, string accion, CancellationToken ct) =>
        AplicarAsync(idPedido, idUsuario, accion, ct, pedido =>
        {
            if (pedido.IdDomiciliario != idUsuario) return Error(403, "Este pedido lo lleva otro domiciliario.");
            if (accion == ReglasPedido.Liberar) ServicioPedidos.QuitarDomiciliario(pedido);
            return null;
        });

    /// <summary>
    /// Carga el pedido, comprueba que la acción se permita en su estado, aplica <paramref name="preparar"/>
    /// (que puede rechazar) y guarda. Si otra persona lo cambió al mismo tiempo, responde 409.
    /// </summary>
    private async Task<ActionResult<PedidoDto>> AplicarAsync(
        long idPedido, int idUsuario, string accion, CancellationToken ct, Func<Pedido, ObjectResult?> preparar,
        bool buscandoEsVisible = false)
    {
        var pedido = await servicio.BuscarAsync(idPedido, ct);
        // Quien no es parte del pedido recibe 404, salvo un domiciliario que acepta uno disponible.
        var esParte = pedido is not null && (pedido.IdCliente == idUsuario || pedido.IdDomiciliario == idUsuario);
        if (pedido is null || idUsuario <= 0 || (!esParte && !buscandoEsVisible))
            return Error(404, "No encontramos ese pedido. Puede que ya no esté disponible.");

        var estadoAnterior = pedido.Estado;
        var domiciliarioAnterior = pedido.IdDomiciliario;
        var destino = ReglasPedido.EstadoTrasAccion(pedido.Estado, accion);
        if (destino is null) return Error(409, ReglasPedido.MensajeNoPermitida(pedido.Estado, accion));
        if (preparar(pedido) is { } rechazo) return rechazo;

        servicio.CambiarEstado(pedido, destino, porCentral: false);
        try
        {
            await servicio.Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Error(409, accion == ReglasPedido.Aceptar
                ? "Otro domiciliario ya tomó este pedido."
                : "El pedido cambió mientras tanto. Vuelve a intentarlo.");
        }

        var motivo = accion switch
        {
            ReglasPedido.Aceptar => MotivoPedido.Aceptado,
            ReglasPedido.Recoger => MotivoPedido.Recogido,
            ReglasPedido.Entregar => MotivoPedido.Entregado,
            ReglasPedido.Liberar => MotivoPedido.Liberado,
            _ => MotivoPedido.Cancelado
        };
        var tocaDisponibles = estadoAnterior == ReglasPedido.Buscando || destino == ReglasPedido.Buscando;
        await servicio.NotificarAsync(pedido, motivo, idUsuario, tocaDisponibles, ct, domiciliarioAnterior);
        return (await servicio.ADtoAsync([pedido], VistaPedido.Parte, ct))[0];
    }
}
