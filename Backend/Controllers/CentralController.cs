using System.Globalization;
using System.Text.RegularExpressions;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Backend.Services.Pedidos;
using Backend.TiempoReal;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Central de domicilios. Cada ruta exige que <c>idAdmin</c> sea administrador, verificado en la
/// base en cada llamada (como <see cref="AdministracionController"/>). En el frontend, además, solo
/// llega aquí quien está en CENTRAL_SUPERADMINS y abrió la central con contraseña y código TOTP;
/// el proxy de Next.js toma <c>idAdmin</c> de la sesión, nunca del navegador. Todo lo que cambia
/// queda en la bitácora con quién lo hizo.
/// </summary>
[Route("api/central")]
[ApiController]
public partial class CentralController(
    ServicioPedidos servicio,
    IAlmacenArchivos almacen,
    ILogger<CentralController> logger) : ControllerBase
{
    /// <summary>Días de pedidos cerrados que ve la central (los abiertos se ven siempre).</summary>
    public const int DiasDePedidos = 35;
    private const int MaxPedidos = 3000;
    private const int MaxBitacora = 500;
    private const int MaxNotificaciones = 300;
    private static readonly TimeSpan VigenciaUrls = TimeSpan.FromHours(1);

    private Backend.Data.AppDbContext Db => servicio.Db;

    private static ObjectResult Error(int estado, string mensaje) =>
        new(new { error = mensaje }) { StatusCode = estado };

    private async Task<ObjectResult?> DenegarSiNoEsAdmin(int idAdmin, CancellationToken ct) =>
        await Administracion.EsAdministradorAsync(Db, idAdmin, ct)
            ? null
            : Error(403, "No tienes permiso para esta sección.");

    private static string Texto(string? valor, int maximo) =>
        ServicioPedidos.Recortar((valor ?? string.Empty).Trim(), maximo);

    private static string? Opcional(string? valor, int maximo) => Texto(valor, maximo) is { Length: > 0 } t ? t : null;

    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]+$")]
    private static partial Regex CorreoRegex();

    private static bool CorreoValido(string? correo) => CorreoRegex().IsMatch(correo ?? string.Empty);

    /// <summary>Celular de 10 dígitos (sin +57) o null; <paramref name="valido"/> es false si vino mal escrito.</summary>
    private static string? Celular(string? valor, out bool valido)
    {
        var texto = Texto(valor, 30);
        valido = true;
        if (texto.Length == 0) return null;
        if (!ValidadorPedido.EsCelular(texto))
        {
            valido = false;
            return null;
        }
        return ValidadorPedido.NormalizarTelefono(texto);
    }

    private void Anotar(int idAdmin, string accion, string? detalle) =>
        Db.BitacoraCentral.Add(new BitacoraCentral
        {
            Accion = Texto(accion, 80),
            Detalle = Opcional(detalle, 300),
            IdAutor = idAdmin,
            Fecha = servicio.Ahora()
        });

    // ═════════ Estado y pedidos ═════════

    // GET api/central/estado?idAdmin=1
    [HttpGet("estado")]
    public async Task<ActionResult<EstadoCentralDto>> GetEstado([FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var desde = servicio.Ahora().AddDays(-DiasDePedidos);

        var repartidores = await Db.Repartidores.AsNoTracking().Include(r => r.Documentos)
            .OrderBy(r => r.FechaCreacion).ThenBy(r => r.IdRepartidor).ToListAsync(ct);
        var calificaciones = await servicio.CalificacionesRepartidoresAsync(repartidores.Select(r => r.IdRepartidor), ct);
        var porUsuario = await servicio.CalificacionesUsuariosAsync(
            repartidores.Where(r => r.IdUsuario != null).Select(r => r.IdUsuario!.Value), ct);

        var operaciones = await Db.PedidosOperacion.AsNoTracking()
            .Where(o => ReglasPedido.EstadosActivos.Contains(o.Pedido.Estado) || o.Pedido.FechaCreacion >= desde)
            .ToListAsync(ct);

        var bitacora = await Db.BitacoraCentral.AsNoTracking()
            .OrderByDescending(b => b.Fecha).ThenByDescending(b => b.IdBitacora).Take(MaxBitacora)
            .Select(b => new { Entrada = b, Autor = b.Autor == null ? null : b.Autor.PrimerNombre + " " + b.Autor.PrimerApellido })
            .ToListAsync(ct);
        var notificaciones = await Db.NotificacionesCentral.AsNoTracking()
            .OrderByDescending(n => n.Fecha).ThenByDescending(n => n.IdNotificacion).Take(MaxNotificaciones)
            .ToListAsync(ct);

        return new EstadoCentralDto
        {
            Repartidores = repartidores.Select(r => RepartidorADto(r,
                calificaciones.TryGetValue(r.IdRepartidor, out var c) ? c
                : r.IdUsuario is { } u && porUsuario.TryGetValue(u, out var cu) ? cu : null)).ToList(),
            Clientes = (await Db.ClientesCentral.AsNoTracking().OrderBy(c => c.Nombre).ToListAsync(ct)).Select(ClienteADto).ToList(),
            Comercios = (await Db.Comercios.AsNoTracking().OrderBy(c => c.Nombre).ToListAsync(ct)).Select(ComercioADto).ToList(),
            Cupones = (await Db.Cupones.AsNoTracking().OrderBy(c => c.FechaCreacion).ToListAsync(ct)).Select(CuponADto).ToList(),
            Operaciones = operaciones.ToDictionary(o => o.IdPedido.ToString(CultureInfo.InvariantCulture), OperacionADto),
            Reclamos = (await Db.Reclamos.AsNoTracking().Include(r => r.Notas)
                    .OrderBy(r => r.FechaCreacion).ThenBy(r => r.IdReclamo).ToListAsync(ct))
                .Select(ReclamoADto).ToList(),
            Notificaciones = notificaciones.AsEnumerable().Reverse().Select(n => new NotificacionCentralDto
            {
                Id = n.IdNotificacion,
                PedidoId = n.IdPedido,
                Destinatario = n.Destinatario,
                Canal = n.Canal,
                Mensaje = n.Mensaje ?? string.Empty,
                Fecha = ServicioPedidos.Ms(n.Fecha)
            }).ToList(),
            Bitacora = bitacora.AsEnumerable().Reverse().Select(b => new BitacoraDto
            {
                Id = b.Entrada.IdBitacora,
                Accion = b.Entrada.Accion,
                Detalle = b.Entrada.Detalle ?? string.Empty,
                Autor = b.Autor?.Trim() ?? string.Empty,
                Fecha = ServicioPedidos.Ms(b.Entrada.Fecha)
            }).ToList()
        };
    }

    // GET api/central/pedidos?idAdmin=1 — abiertos y de los últimos días, del más reciente al más antiguo.
    [HttpGet("pedidos")]
    public async Task<ActionResult<List<PedidoDto>>> GetPedidos([FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var desde = servicio.Ahora().AddDays(-DiasDePedidos);
        var pedidos = await Db.Pedidos.AsNoTracking().Include(p => p.Historial)
            .Where(p => ReglasPedido.EstadosActivos.Contains(p.Estado) || p.FechaCreacion >= desde)
            .OrderByDescending(p => p.FechaCreacion).ThenByDescending(p => p.IdPedido)
            .Take(MaxPedidos)
            .ToListAsync(ct);
        return await PedidosCentralADtoAsync(pedidos, ct);
    }

    /// <summary>Pedidos con el teléfono de quien los lleva (del equipo o de su cuenta).</summary>
    private async Task<List<PedidoDto>> PedidosCentralADtoAsync(IReadOnlyCollection<Pedido> pedidos, CancellationToken ct)
    {
        var idsRepartidor = pedidos.Where(p => p.IdRepartidor != null).Select(p => p.IdRepartidor!.Value).Distinct().ToList();
        var idsUsuario = pedidos.Where(p => p.IdDomiciliario != null).Select(p => p.IdDomiciliario!.Value).Distinct().ToList();
        var deRepartidor = idsRepartidor.Count == 0 ? [] : await Db.Repartidores.AsNoTracking()
            .Where(r => idsRepartidor.Contains(r.IdRepartidor) && r.Telefono != null)
            .ToDictionaryAsync(r => r.IdRepartidor, r => r.Telefono, ct);
        var deUsuario = idsUsuario.Count == 0 ? [] : (await Db.TelefonosUsuario.AsNoTracking()
                .Where(t => idsUsuario.Contains(t.IdUsuario))
                .OrderBy(t => t.IdTelefono)
                .Select(t => new { t.IdUsuario, t.Telefono })
                .ToListAsync(ct))
            .GroupBy(t => t.IdUsuario).ToDictionary(g => g.Key, g => g.First().Telefono);

        var telefonos = pedidos.ToDictionary(p => p.IdPedido, p =>
            p.IdRepartidor is { } r && deRepartidor.TryGetValue(r, out var tr) ? tr
            : p.IdDomiciliario is { } u && deUsuario.TryGetValue(u, out var tu) ? tu
            : null);
        return await servicio.ADtoAsync(pedidos, VistaPedido.Central, ct, telefonos);
    }

    private async Task<PedidoDto> PedidoCentralAsync(Pedido pedido, CancellationToken ct) =>
        (await PedidosCentralADtoAsync([pedido], ct))[0];

    // POST api/central/pedidos — pedido que llega por llamada, WhatsApp o la web.
    [HttpPost("pedidos")]
    public async Task<ActionResult<PedidoDto>> PostPedido(RegistrarPedidoCentralDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;

        var canal = dto.Canal ?? "telefono";
        if (!ReglasPedido.Canales.Contains(canal) || canal == "app") return Error(400, "Elige por dónde llegó el pedido.");
        var metodo = dto.MetodoPago ?? dto.Borrador?.Pago ?? "efectivo";
        if (!ReglasCentral.MetodosPago.Contains(metodo)) return Error(400, "Elige la forma de pago.");

        var nombreCliente = Texto(dto.Cliente?.Nombre, 80);
        if (nombreCliente.Length < 2) return Error(400, "Escribe el nombre del cliente.");
        var telefonoCliente = Celular(dto.Cliente?.Telefono, out var telefonoValido);
        if (telefonoCliente is null || !telefonoValido) return Error(400, "Celular del cliente: 10 dígitos que empiecen por 3.");
        var correoCliente = Texto(dto.Cliente?.Correo, 120);
        if (correoCliente.Length > 0 && !CorreoValido(correoCliente)) return Error(400, "El correo del cliente no es válido.");
        var productos = Texto(dto.Productos, 1000);

        var (pedido, error) = ValidadorPedido.Construir(dto.Borrador, CatalogoBarrios.Instancia, servicio.Ahora());
        if (pedido is null) return Error(400, error!);

        ClienteCentral? cliente = null;
        if (dto.Cliente?.Id is { } idCliente)
        {
            cliente = await Db.ClientesCentral.FirstOrDefaultAsync(c => c.IdCliente == idCliente, ct);
            if (cliente is null) return Error(404, "Ese cliente ya no existe: recarga la lista.");
        }
        if (cliente?.Bloqueado == true) return Error(409, "Este cliente está bloqueado en la central.");

        Comercio? comercio = null;
        if (dto.ComercioId is { } idComercio)
        {
            comercio = await Db.Comercios.FirstOrDefaultAsync(c => c.IdComercio == idComercio, ct);
            if (comercio is null) return Error(404, "Ese comercio ya no existe: recarga la lista.");
        }

        // El descuento lo decide el servidor con el cupón vigente, no el navegador.
        Cupon? cupon = null;
        var descuento = 0;
        var codigoCupon = NormalizarCodigo(dto.Cupon);
        if (codigoCupon.Length > 0)
        {
            cupon = await Db.Cupones.FirstOrDefaultAsync(c => c.Codigo == codigoCupon, ct);
            var (valido, valor, errorCupon) = AplicarCupon(cupon, pedido.TarifaTotal, HoyColombia());
            if (!valido) return Error(400, errorCupon!);
            descuento = valor;
        }

        var ahora = servicio.Ahora();
        if (cliente is null && dto.GuardarCliente)
        {
            cliente = new ClienteCentral
            {
                Nombre = nombreCliente,
                Telefono = telefonoCliente,
                Correo = Opcional(correoCliente, 120),
                Barrio = pedido.EntregaBarrio,
                Direccion = pedido.EntregaDireccion,
                FechaCreacion = ahora,
                FechaActualizacion = ahora
            };
            Db.ClientesCentral.Add(cliente);
            Anotar(dto.IdAdmin, "Cliente creado", nombreCliente);
        }

        var verificado = dto.Verificado ?? new VerificacionPedidoDto();
        pedido.Origen = ReglasPedido.OrigenCentral;
        pedido.Canal = canal;
        pedido.ClienteCentral = cliente;
        pedido.NombreCliente = nombreCliente;
        pedido.Historial.Add(new PedidoHistorial { Estado = ReglasPedido.Buscando, Fecha = ahora, PorCentral = true });
        pedido.Operacion = new PedidoOperacion
        {
            ClienteNombre = nombreCliente,
            ClienteTelefono = telefonoCliente,
            ClienteCorreo = Opcional(correoCliente, 120),
            IdComercio = comercio?.IdComercio,
            Productos = productos.Length > 0 ? productos : null,
            Preparacion = comercio is null ? null : "por_confirmar",
            VerificadoProductos = verificado.Productos,
            VerificadoDireccion = verificado.Direccion,
            VerificadoPago = verificado.Pago,
            ConfirmadoEn = verificado is { Productos: true, Direccion: true, Pago: true } ? ahora : null,
            MetodoPago = metodo,
            EstadoPago = ReglasCentral.PagoPendiente,
            Cupon = cupon?.Codigo,
            Descuento = descuento,
            FechaActualizacion = ahora
        };
        if (cupon is not null)
        {
            cupon.Usos += 1;
            cupon.FechaActualizacion = ahora;
        }
        Db.Pedidos.Add(pedido);
        await Db.SaveChangesAsync(ct);

        Anotar(dto.IdAdmin, $"Pedido {ReglasPedido.Codigo(pedido.IdPedido)} registrado", $"Canal: {canal}");
        await Db.SaveChangesAsync(ct);
        await servicio.NotificarAsync(pedido, MotivoPedido.Creado, dto.IdAdmin, tocaDisponibles: false, ct);
        return StatusCode(201, await PedidoCentralAsync(pedido, ct));
    }

    // POST api/central/pedidos/5/asignar {idAdmin, idRepartidor} — asigna o reasigna.
    [HttpPost("pedidos/{idPedido:long}/asignar")]
    public async Task<ActionResult<PedidoDto>> Asignar(long idPedido, AsignarPedidoDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var pedido = await servicio.BuscarAsync(idPedido, ct);
        if (pedido is null) return Error(404, "No encontramos ese pedido.");
        var repartidor = await Db.Repartidores.AsNoTracking().FirstOrDefaultAsync(r => r.IdRepartidor == dto.IdRepartidor, ct);
        if (repartidor is null) return Error(404, "Ese repartidor ya no existe: recarga la lista.");
        if (!repartidor.Activo) return Error(409, "Ese repartidor está inactivo.");
        if (repartidor.IdUsuario is { } idUsuario && idUsuario == pedido.IdCliente)
            return Error(409, "El repartidor no puede ser quien pidió el domicilio.");
        if (pedido.IdRepartidor == repartidor.IdRepartidor && pedido.Estado == ReglasPedido.Asignado)
            return Error(409, "Ese repartidor ya tiene este pedido.");

        var domiciliarioAnterior = pedido.IdDomiciliario;
        var estadoAnterior = pedido.Estado;
        if (pedido.Estado == ReglasPedido.Asignado)
        {
            // Reasignación: primero se libera, como lo haría el repartidor anterior.
            ServicioPedidos.QuitarDomiciliario(pedido);
            servicio.CambiarEstado(pedido, ReglasPedido.Buscando, porCentral: true);
        }
        if (ReglasPedido.EstadoTrasAccion(pedido.Estado, ReglasPedido.Aceptar) is not { } destino)
            return Error(409, ReglasPedido.MensajeNoPermitida(pedido.Estado, ReglasPedido.Aceptar));

        pedido.IdRepartidor = repartidor.IdRepartidor;
        // Si el repartidor tiene cuenta en la app, el pedido le aparece como su entrega en curso.
        pedido.IdDomiciliario = repartidor.IdUsuario;
        pedido.DomiciliarioNombre = ServicioPedidos.Recortar(ServicioPedidos.NombreDe(repartidor), 80);
        pedido.DomiciliarioVehiculo = ServicioPedidos.DescripcionVehiculo(
            repartidor.VehiculoTipo, repartidor.VehiculoMarca, repartidor.VehiculoModelo);
        servicio.CambiarEstado(pedido, destino, porCentral: true);
        Anotar(dto.IdAdmin, "Repartidor asignado", $"{ReglasPedido.Codigo(pedido.IdPedido)} → {pedido.DomiciliarioNombre}");
        try
        {
            await Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Error(409, "El pedido cambió mientras tanto. Vuelve a intentarlo.");
        }
        await servicio.NotificarAsync(pedido, MotivoPedido.Asignado, dto.IdAdmin,
            tocaDisponibles: estadoAnterior == ReglasPedido.Buscando, ct, domiciliarioAnterior);
        return await PedidoCentralAsync(pedido, ct);
    }

    // POST api/central/pedidos/5/accion {idAdmin, accion, motivo} — lo que las partes le reportan a la central.
    [HttpPost("pedidos/{idPedido:long}/accion")]
    public async Task<ActionResult<PedidoDto>> Accion(long idPedido, AccionCentralDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var accion = dto.Accion ?? string.Empty;
        if (accion is not (ReglasPedido.Recoger or ReglasPedido.Entregar or ReglasPedido.Liberar or ReglasPedido.Cancelar))
            return Error(400, "Acción no permitida.");
        var motivo = Texto(dto.Motivo, ReglasPedido.MaxNotas);

        var pedido = await servicio.BuscarAsync(idPedido, ct);
        if (pedido is null) return Error(404, "No encontramos ese pedido.");
        var destino = ReglasPedido.EstadoTrasAccion(pedido.Estado, accion, porCentral: true);
        if (destino is null) return Error(409, ReglasPedido.MensajeNoPermitida(pedido.Estado, accion));

        var estadoAnterior = pedido.Estado;
        var domiciliarioAnterior = pedido.IdDomiciliario;
        if (accion == ReglasPedido.Liberar) ServicioPedidos.QuitarDomiciliario(pedido);
        if (accion == ReglasPedido.Cancelar) pedido.MotivoCancelacion = motivo.Length > 0 ? motivo : null;
        servicio.CambiarEstado(pedido, destino, porCentral: true);
        var textoAccion = accion switch
        {
            ReglasPedido.Recoger => "Pedido marcado como recogido",
            ReglasPedido.Entregar => "Pedido marcado como entregado",
            ReglasPedido.Liberar => "Repartidor retirado del pedido",
            _ => "Pedido cancelado"
        };
        Anotar(dto.IdAdmin, textoAccion, $"{ReglasPedido.Codigo(pedido.IdPedido)}{(motivo.Length > 0 ? $": {motivo}" : "")}");
        try
        {
            await Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Error(409, "El pedido cambió mientras tanto. Vuelve a intentarlo.");
        }
        var motivoEvento = accion switch
        {
            ReglasPedido.Recoger => MotivoPedido.Recogido,
            ReglasPedido.Entregar => MotivoPedido.Entregado,
            ReglasPedido.Liberar => MotivoPedido.Liberado,
            _ => MotivoPedido.Cancelado
        };
        await servicio.NotificarAsync(pedido, motivoEvento, dto.IdAdmin,
            estadoAnterior == ReglasPedido.Buscando || destino == ReglasPedido.Buscando, ct, domiciliarioAnterior);
        return await PedidoCentralAsync(pedido, ct);
    }

    // PUT api/central/pedidos/5/operacion — verificación, preparación, pago, liquidación, entrega verificada.
    [HttpPut("pedidos/{idPedido:long}/operacion")]
    public async Task<ActionResult<OperacionDto>> PutOperacion(long idPedido, OperacionUpdateDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var pedido = await Db.Pedidos.Include(p => p.Operacion).FirstOrDefaultAsync(p => p.IdPedido == idPedido, ct);
        if (pedido is null) return Error(404, "No encontramos ese pedido.");

        if (dto.Preparacion is not null && !ReglasCentral.Preparaciones.Contains(dto.Preparacion))
            return Error(400, "Estado de preparación no válido.");
        if (dto.MetodoPago is not null && !ReglasCentral.MetodosPago.Contains(dto.MetodoPago))
            return Error(400, "Forma de pago no válida.");
        if (dto.EstadoPago is not null && !ReglasCentral.EstadosPago.Contains(dto.EstadoPago))
            return Error(400, "Estado de pago no válido.");
        if (dto.EntregaVerificada is { } verificacion)
        {
            if (pedido.Estado != ReglasPedido.Entregado) return Error(409, "Solo se verifican pedidos entregados.");
            if (verificacion.Satisfaccion is < 1 or > 5) return Error(400, "La satisfacción va de 1 a 5.");
        }
        if (dto.Liquidar == true && pedido.Estado != ReglasPedido.Entregado)
            return Error(409, "Solo se liquida el efectivo de pedidos entregados.");

        var ahora = servicio.Ahora();
        var operacion = pedido.Operacion;
        if (operacion is null)
        {
            // Pedidos de la app: la central guarda sus datos la primera vez que los toca.
            operacion = new PedidoOperacion { IdPedido = pedido.IdPedido, MetodoPago = pedido.MetodoPago, EstadoPago = ReglasCentral.PagoPendiente };
            Db.PedidosOperacion.Add(operacion);
        }

        if (dto.Verificado is { } v)
        {
            operacion.VerificadoProductos = v.Productos;
            operacion.VerificadoDireccion = v.Direccion;
            operacion.VerificadoPago = v.Pago;
        }
        if (dto.Confirmar is { } confirmar) operacion.ConfirmadoEn = confirmar ? ahora : null;
        if (dto.Preparacion is not null) operacion.Preparacion = dto.Preparacion;
        if (dto.MetodoPago is not null || dto.EstadoPago is not null || dto.ReferenciaPago is not null)
        {
            if (dto.MetodoPago is not null) operacion.MetodoPago = dto.MetodoPago;
            if (dto.EstadoPago is not null) operacion.EstadoPago = dto.EstadoPago;
            if (dto.ReferenciaPago is not null) operacion.ReferenciaPago = Opcional(dto.ReferenciaPago, 80);
            operacion.PagoActualizadoEn = ahora;
        }
        if (dto.Liquidar == true)
        {
            operacion.Liquidado = true;
            operacion.LiquidadoEn = ahora;
            operacion.EstadoPago = ReglasCentral.PagoPagado;
            operacion.MetodoPago = "efectivo";
            operacion.PagoActualizadoEn = ahora;
        }
        if (dto.EntregaVerificada is { } entrega)
        {
            operacion.EntregaVerificadaEn = ahora;
            operacion.Satisfaccion = (short)entrega.Satisfaccion;
            operacion.EntregaCompleta = entrega.Completo;
            operacion.ComentarioVerificacion = Opcional(entrega.Comentario, 300);
        }
        operacion.FechaActualizacion = ahora;
        Anotar(dto.IdAdmin, Texto(dto.Accion, 80) is { Length: > 0 } a ? a : "Pedido actualizado", ReglasPedido.Codigo(pedido.IdPedido));
        await Db.SaveChangesAsync(ct);
        return OperacionADto(operacion);
    }

    // ═════════ Repartidores ═════════

    // POST api/central/repartidores
    [HttpPost("repartidores")]
    public async Task<ActionResult<RepartidorDto>> PostRepartidor(RepartidorEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var repartidor = new Repartidor { FechaCreacion = servicio.Ahora(), Origen = ReglasCentral.OrigenCentral };
        if (dto.IdUsuarioApp is { } idUsuario)
        {
            if (!await servicio.PuedeRepartirAsync(idUsuario, ct))
                return Error(409, "Ese usuario no tiene un vehículo verificado en la app.");
            if (await Db.Repartidores.AnyAsync(r => r.IdUsuario == idUsuario, ct))
                return Error(409, "Ese domiciliario ya está en el equipo de la central.");
            repartidor.IdUsuario = idUsuario;
            repartidor.Origen = ReglasCentral.OrigenApp;
        }
        if (AplicarRepartidor(repartidor, dto) is { } error) return Error(400, error);
        Db.Repartidores.Add(repartidor);
        Anotar(dto.IdAdmin, "Repartidor creado", ServicioPedidos.NombreDe(repartidor));
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, RepartidorADto(repartidor, null));
    }

    // PUT api/central/repartidores/5
    [HttpPut("repartidores/{idRepartidor:long}")]
    public async Task<ActionResult<RepartidorDto>> PutRepartidor(long idRepartidor, RepartidorEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var repartidor = await Db.Repartidores.Include(r => r.Documentos).FirstOrDefaultAsync(r => r.IdRepartidor == idRepartidor, ct);
        if (repartidor is null) return Error(404, "Ya no existe: recarga la lista.");
        if (AplicarRepartidor(repartidor, dto) is { } error) return Error(400, error);
        Anotar(dto.IdAdmin, "Repartidor editado", ServicioPedidos.NombreDe(repartidor));
        await Db.SaveChangesAsync(ct);
        return RepartidorADto(repartidor, null);
    }

    // PUT api/central/repartidores/5/disponibilidad {idAdmin, estado}
    [HttpPut("repartidores/{idRepartidor:long}/disponibilidad")]
    public async Task<ActionResult<RepartidorDto>> PutDisponibilidadRepartidor(
        long idRepartidor, DisponibilidadRepartidorDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (!ReglasCentral.Disponibilidades.Contains(dto.Estado)) return Error(400, "Disponibilidad no válida.");
        var repartidor = await Db.Repartidores.Include(r => r.Documentos).FirstOrDefaultAsync(r => r.IdRepartidor == idRepartidor, ct);
        if (repartidor is null) return Error(404, "Ese repartidor ya no existe.");
        repartidor.Disponibilidad = dto.Estado!;
        repartidor.FechaActualizacion = servicio.Ahora();
        Anotar(dto.IdAdmin, "Disponibilidad de repartidor", $"{ServicioPedidos.NombreDe(repartidor)} → {dto.Estado}");
        await Db.SaveChangesAsync(ct);
        return RepartidorADto(repartidor, null);
    }

    // DELETE api/central/repartidores/5?idAdmin=1 — sus pedidos se conservan con su nombre.
    [HttpDelete("repartidores/{idRepartidor:long}")]
    public async Task<IActionResult> DeleteRepartidor(long idRepartidor, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var repartidor = await Db.Repartidores.Include(r => r.Documentos).FirstOrDefaultAsync(r => r.IdRepartidor == idRepartidor, ct);
        if (repartidor is null) return NoContent();
        var rutas = repartidor.Documentos.Select(d => d.Ruta).ToList();
        foreach (var pedido in await Db.Pedidos.Where(p => p.IdRepartidor == idRepartidor).ToListAsync(ct)) pedido.IdRepartidor = null;
        Db.Repartidores.Remove(repartidor);
        Anotar(idAdmin, "Repartidor eliminado", ServicioPedidos.NombreDe(repartidor));
        await Db.SaveChangesAsync(ct);
        await EliminarArchivosAsync(rutas);
        return NoContent();
    }

    // GET api/central/repartidores/5/documentos?idAdmin=1 — con URL firmada de 1 hora.
    [HttpGet("repartidores/{idRepartidor:long}/documentos")]
    public async Task<ActionResult<List<DocumentoRepartidorDto>>> GetDocumentos(long idRepartidor, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var documentos = await Db.RepartidorDocumentos.AsNoTracking()
            .Where(d => d.IdRepartidor == idRepartidor).OrderBy(d => d.Campo).ToListAsync(ct);
        IReadOnlyDictionary<string, string> firmadas = new Dictionary<string, string>();
        if (documentos.Count > 0)
        {
            try
            {
                firmadas = await almacen.UrlsFirmadasAsync(documentos.Select(d => d.Ruta).ToList(), VigenciaUrls, ct);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "No se pudieron firmar los documentos del repartidor {IdRepartidor}.", idRepartidor);
            }
        }
        return documentos.Select(d => new DocumentoRepartidorDto
        {
            Campo = d.Campo,
            Nombre = d.NombreArchivo ?? d.Campo,
            ContentType = d.ContentType,
            Url = firmadas.TryGetValue(d.Ruta, out var url) ? url : null,
            CargadoEn = ServicioPedidos.Ms(d.FechaCarga)
        }).ToList();
    }

    // POST api/central/repartidores/5/documentos (multipart: idAdmin, campo, archivo) — reemplaza el anterior.
    [HttpPost("repartidores/{idRepartidor:long}/documentos")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ValidadorArchivos.MaxBytes + 64 * 1024)]
    public async Task<ActionResult<DocumentoRepartidorDto>> PostDocumento(
        long idRepartidor, [FromForm] DocumentoRepartidorEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (!ReglasCentral.CamposDocumento.Contains(dto.Campo)) return Error(400, "Documento no válido.");
        if (dto.Archivo is null) return Error(400, "Adjunta el archivo.");
        var repartidor = await Db.Repartidores.FirstOrDefaultAsync(r => r.IdRepartidor == idRepartidor, ct);
        if (repartidor is null) return Error(404, "Ese repartidor ya no existe.");

        string? motivo = null;
        var clase = ReglasCentral.CamposDocumentoPdf.Contains(dto.Campo) ? ClaseArchivo.Pdf : ClaseArchivo.Imagen;
        var info = await ValidadorArchivos.ValidarAsync(dto.Archivo, clase, ct, m => motivo = m);
        if (info is null) return Error(400, motivo ?? "El archivo no es válido.");

        var ruta = $"central/repartidores/{idRepartidor}/{dto.Campo}-{Guid.NewGuid():N}.{info.Extension}";
        try
        {
            await using var flujo = dto.Archivo.OpenReadStream();
            await almacen.SubirAsync(ruta, flujo, info.ContentType, ct);
        }
        catch (AlmacenNoConfiguradoException)
        {
            return Error(503, "El almacenamiento de archivos no está configurado.");
        }

        var anterior = await Db.RepartidorDocumentos.FirstOrDefaultAsync(d => d.IdRepartidor == idRepartidor && d.Campo == dto.Campo, ct);
        var rutaAnterior = anterior?.Ruta;
        var documento = anterior ?? new RepartidorDocumento { IdRepartidor = idRepartidor, Campo = dto.Campo! };
        if (anterior is null) Db.RepartidorDocumentos.Add(documento);
        documento.Ruta = ruta;
        documento.ContentType = info.ContentType;
        documento.NombreArchivo = Opcional(Path.GetFileName(dto.Archivo.FileName), 120);
        documento.FechaCarga = servicio.Ahora();
        Anotar(dto.IdAdmin, "Documento de repartidor cargado", $"{ServicioPedidos.NombreDe(repartidor)}: {dto.Campo}");
        try
        {
            await Db.SaveChangesAsync(ct);
        }
        catch
        {
            await EliminarArchivosAsync([ruta]);
            throw;
        }
        if (rutaAnterior is not null) await EliminarArchivosAsync([rutaAnterior]);

        return StatusCode(201, new DocumentoRepartidorDto
        {
            Campo = documento.Campo,
            Nombre = documento.NombreArchivo ?? documento.Campo,
            ContentType = documento.ContentType,
            CargadoEn = ServicioPedidos.Ms(documento.FechaCarga)
        });
    }

    // DELETE api/central/repartidores/5/documentos/doc_soat?idAdmin=1
    [HttpDelete("repartidores/{idRepartidor:long}/documentos/{campo}")]
    public async Task<IActionResult> DeleteDocumento(long idRepartidor, string campo, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var documento = await Db.RepartidorDocumentos.FirstOrDefaultAsync(d => d.IdRepartidor == idRepartidor && d.Campo == campo, ct);
        if (documento is null) return NoContent();
        Db.RepartidorDocumentos.Remove(documento);
        Anotar(idAdmin, "Documento de repartidor eliminado", $"#{idRepartidor}: {campo}");
        await Db.SaveChangesAsync(ct);
        await EliminarArchivosAsync([documento.Ruta]);
        return NoContent();
    }

    private async Task EliminarArchivosAsync(IReadOnlyCollection<string> rutas)
    {
        if (rutas.Count == 0) return;
        try
        {
            await almacen.EliminarAsync(rutas, CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "No se pudieron borrar {Cantidad} archivos de la central.", rutas.Count);
        }
    }

    /// <summary>Copia los datos validados al repartidor, o devuelve el primer error.</summary>
    private string? AplicarRepartidor(Repartidor r, RepartidorEntradaDto dto)
    {
        var telefono = Celular(dto.Telefono, out var telefonoValido);
        if (!telefonoValido) return "Celular de 10 dígitos que empiece por 3.";
        var correo = Texto(dto.Correo, 120);
        if (correo.Length > 0 && !CorreoValido(correo)) return "Correo no válido.";
        var cedula = Texto(dto.Cedula, 20);
        if (cedula.Length > 0 && !Regex.IsMatch(cedula, @"^\d{1,10}$")) return "Cédula: solo números, máximo 10 dígitos.";
        if (dto.Edad is { } edad && edad is < 16 or > 99) return "La edad va entre 16 y 99 años.";
        var v = dto.Vehiculo ?? new VehiculoRepartidorEntradaDto();
        if (v.Capacidad is { } capacidad && capacidad is < 1 or > 5) return "La capacidad va de 1 a 5 pedidos.";
        var tipo = Texto(v.Tipo, 30);
        if (tipo.Length > 0 && !ReglasCentral.TiposVehiculo.Contains(tipo)) return "Tipo de vehículo no válido.";
        var estado = dto.Estado ?? r.Disponibilidad;
        if (!ReglasCentral.Disponibilidades.Contains(estado)) return "Disponibilidad no válida.";

        r.PrimerNombre = Opcional(dto.PrimerNombre, 50);
        r.SegundoNombre = Opcional(dto.SegundoNombre, 50);
        r.PrimerApellido = Opcional(dto.PrimerApellido, 50);
        r.SegundoApellido = Opcional(dto.SegundoApellido, 50);
        r.Cedula = cedula.Length > 0 ? cedula : null;
        r.Edad = dto.Edad is { } e ? (short)e : null;
        r.Ocupacion = Opcional(dto.Ocupacion, 50);
        r.Telefono = telefono;
        r.Correo = correo.Length > 0 ? correo : null;
        r.VehiculoTipo = tipo.Length > 0 ? tipo : null;
        r.VehiculoMarca = Opcional(v.Marca, 50);
        r.VehiculoModelo = Opcional(v.Modelo, 50);
        r.VehiculoPlaca = Opcional(v.Placa, 10)?.ToUpperInvariant();
        r.Capacidad = (short)(v.Capacidad ?? 1);
        r.NumeroPuertas = Opcional(v.NumeroPuertas, 2);
        r.Modalidad = Opcional(v.Modalidad, 40);
        r.NumeroSerie = Opcional(v.NumeroSerie, 60);
        r.Zona = Opcional(dto.Zona, 80);
        r.Disponibilidad = estado;
        r.Activo = dto.Activo ?? true;
        r.Verificado = dto.Verificado ?? false;
        r.Notas = Opcional(dto.Notas, 500);
        r.FechaActualizacion = servicio.Ahora();
        return null;
    }

    // ═════════ Clientes y comercios ═════════

    [HttpPost("clientes")]
    public Task<ActionResult<ClienteCentralDto>> PostCliente(ClienteCentralEntradaDto dto, CancellationToken ct) =>
        GuardarClienteAsync(null, dto, ct);

    [HttpPut("clientes/{idCliente:long}")]
    public Task<ActionResult<ClienteCentralDto>> PutCliente(long idCliente, ClienteCentralEntradaDto dto, CancellationToken ct) =>
        GuardarClienteAsync(idCliente, dto, ct);

    private async Task<ActionResult<ClienteCentralDto>> GuardarClienteAsync(long? id, ClienteCentralEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var nombre = Texto(dto.Nombre, 80);
        if (nombre.Length == 0) return Error(400, "Escribe el nombre del cliente.");
        var telefono = Celular(dto.Telefono, out var valido);
        if (!valido) return Error(400, "Celular de 10 dígitos que empiece por 3.");
        var correo = Texto(dto.Correo, 120);
        if (correo.Length > 0 && !CorreoValido(correo)) return Error(400, "Correo no válido.");

        var ahora = servicio.Ahora();
        ClienteCentral? cliente;
        if (id is { } existente)
        {
            cliente = await Db.ClientesCentral.FirstOrDefaultAsync(c => c.IdCliente == existente, ct);
            if (cliente is null) return Error(404, "Ya no existe: recarga la lista.");
        }
        else
        {
            cliente = new ClienteCentral { FechaCreacion = ahora };
            Db.ClientesCentral.Add(cliente);
        }
        cliente.Nombre = nombre;
        cliente.Telefono = telefono;
        cliente.Correo = correo.Length > 0 ? correo : null;
        cliente.Barrio = Opcional(dto.Barrio, 80);
        cliente.Direccion = Opcional(dto.Direccion, 120);
        cliente.Notas = Opcional(dto.Notas, 300);
        cliente.Bloqueado = dto.Bloqueado;
        cliente.FechaActualizacion = ahora;
        Anotar(dto.IdAdmin, id is null ? "Cliente creado" : "Cliente editado", nombre);
        await Db.SaveChangesAsync(ct);
        return id is null ? StatusCode(201, ClienteADto(cliente)) : ClienteADto(cliente);
    }

    [HttpDelete("clientes/{idCliente:long}")]
    public async Task<IActionResult> DeleteCliente(long idCliente, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var cliente = await Db.ClientesCentral.FirstOrDefaultAsync(c => c.IdCliente == idCliente, ct);
        if (cliente is null) return NoContent();
        // Sus pedidos se conservan con el nombre copiado.
        foreach (var pedido in await Db.Pedidos.Where(p => p.IdClienteCentral == idCliente).ToListAsync(ct)) pedido.IdClienteCentral = null;
        Db.ClientesCentral.Remove(cliente);
        Anotar(idAdmin, "Cliente eliminado", cliente.Nombre);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("comercios")]
    public Task<ActionResult<ComercioDto>> PostComercio(ComercioEntradaDto dto, CancellationToken ct) =>
        GuardarComercioAsync(null, dto, ct);

    [HttpPut("comercios/{idComercio:long}")]
    public Task<ActionResult<ComercioDto>> PutComercio(long idComercio, ComercioEntradaDto dto, CancellationToken ct) =>
        GuardarComercioAsync(idComercio, dto, ct);

    private async Task<ActionResult<ComercioDto>> GuardarComercioAsync(long? id, ComercioEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var nombre = Texto(dto.Nombre, 80);
        if (nombre.Length == 0) return Error(400, "Escribe el nombre del comercio.");
        var correo = Texto(dto.Correo, 120);
        if (correo.Length > 0 && !CorreoValido(correo)) return Error(400, "Correo no válido.");
        var telefono = Regex.Replace(Texto(dto.Telefono, 30), @"[^\d+\s-]", "");

        var ahora = servicio.Ahora();
        Comercio? comercio;
        if (id is { } existente)
        {
            comercio = await Db.Comercios.FirstOrDefaultAsync(c => c.IdComercio == existente, ct);
            if (comercio is null) return Error(404, "Ya no existe: recarga la lista.");
        }
        else
        {
            comercio = new Comercio { FechaCreacion = ahora };
            Db.Comercios.Add(comercio);
        }
        comercio.Nombre = nombre;
        comercio.Categoria = Opcional(dto.Categoria, 40);
        comercio.Telefono = telefono.Length > 0 ? telefono : null;
        comercio.Correo = correo.Length > 0 ? correo : null;
        comercio.Contacto = Opcional(dto.Contacto, 60);
        comercio.Barrio = Opcional(dto.Barrio, 80);
        comercio.Direccion = Opcional(dto.Direccion, 120);
        comercio.Activo = dto.Activo ?? true;
        comercio.FechaActualizacion = ahora;
        Anotar(dto.IdAdmin, id is null ? "Comercio creado" : "Comercio editado", nombre);
        await Db.SaveChangesAsync(ct);
        return id is null ? StatusCode(201, ComercioADto(comercio)) : ComercioADto(comercio);
    }

    [HttpDelete("comercios/{idComercio:long}")]
    public async Task<IActionResult> DeleteComercio(long idComercio, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var comercio = await Db.Comercios.FirstOrDefaultAsync(c => c.IdComercio == idComercio, ct);
        if (comercio is null) return NoContent();
        foreach (var op in await Db.PedidosOperacion.Where(o => o.IdComercio == idComercio).ToListAsync(ct)) op.IdComercio = null;
        Db.Comercios.Remove(comercio);
        Anotar(idAdmin, "Comercio eliminado", comercio.Nombre);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ═════════ Cupones ═════════

    [HttpPost("cupones")]
    public Task<ActionResult<CuponDto>> PostCupon(CuponEntradaDto dto, CancellationToken ct) => GuardarCuponAsync(null, dto, ct);

    [HttpPut("cupones/{idCupon:long}")]
    public Task<ActionResult<CuponDto>> PutCupon(long idCupon, CuponEntradaDto dto, CancellationToken ct) => GuardarCuponAsync(idCupon, dto, ct);

    private async Task<ActionResult<CuponDto>> GuardarCuponAsync(long? id, CuponEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var codigo = NormalizarCodigo(dto.Codigo);
        if (codigo.Length < 4) return Error(400, "El código necesita al menos 4 letras o números.");
        if (!ReglasCentral.TiposCupon.Contains(dto.Tipo)) return Error(400, "Elige el tipo de descuento.");
        var valor = dto.Tipo == ReglasCentral.CuponEnvioGratis ? 0 : dto.Valor ?? 0;
        if (dto.Tipo == ReglasCentral.CuponPorcentaje && valor is < 1 or > 100) return Error(400, "El porcentaje va entre 1 y 100 %.");
        if (dto.Tipo == ReglasCentral.CuponValor && valor < 500) return Error(400, "El valor mínimo del descuento es $500.");
        if (dto.UsosMaximos is < 1) return Error(400, "Usos máximos: un número entero (o vacío para ilimitado).");
        if (dto.Minimo is < 0) return Error(400, "El mínimo no puede ser negativo.");
        if (!LeerFecha(dto.Desde, out var desde) || !LeerFecha(dto.Hasta, out var hasta)) return Error(400, "Fecha no válida.");
        if (desde is not null && hasta is not null && hasta < desde) return Error(400, "La fecha final debe ser después del inicio.");
        if (await Db.Cupones.AnyAsync(c => c.Codigo == codigo && c.IdCupon != (id ?? 0), ct))
            return Error(409, "Ya existe un cupón con ese código.");

        var ahora = servicio.Ahora();
        Cupon? cupon;
        if (id is { } existente)
        {
            cupon = await Db.Cupones.FirstOrDefaultAsync(c => c.IdCupon == existente, ct);
            if (cupon is null) return Error(404, "Ya no existe: recarga la lista.");
        }
        else
        {
            cupon = new Cupon { FechaCreacion = ahora };
            Db.Cupones.Add(cupon);
        }
        cupon.Codigo = codigo;
        cupon.Descripcion = Opcional(dto.Descripcion, 120);
        cupon.Tipo = dto.Tipo!;
        cupon.Valor = valor;
        cupon.Minimo = dto.Minimo;
        cupon.UsosMaximos = dto.UsosMaximos;
        cupon.Desde = desde;
        cupon.Hasta = hasta;
        cupon.Activo = dto.Activo ?? true;
        cupon.FechaActualizacion = ahora;
        Anotar(dto.IdAdmin, id is null ? "Cupón creado" : "Cupón editado", codigo);
        await Db.SaveChangesAsync(ct);
        return id is null ? StatusCode(201, CuponADto(cupon)) : CuponADto(cupon);
    }

    [HttpDelete("cupones/{idCupon:long}")]
    public async Task<IActionResult> DeleteCupon(long idCupon, [FromQuery] int idAdmin, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(idAdmin, ct) is { } denegado) return denegado;
        var cupon = await Db.Cupones.FirstOrDefaultAsync(c => c.IdCupon == idCupon, ct);
        if (cupon is null) return NoContent();
        Db.Cupones.Remove(cupon);
        Anotar(idAdmin, "Cupón eliminado", cupon.Codigo);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static bool LeerFecha(string? texto, out DateOnly? fecha)
    {
        fecha = null;
        if (string.IsNullOrWhiteSpace(texto)) return true;
        if (!DateOnly.TryParseExact(texto.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var valor)) return false;
        fecha = valor;
        return true;
    }

    /// <summary>Mayúsculas, solo letras y números, máximo 20 (como normalizarCodigo en el frontend).</summary>
    public static string NormalizarCodigo(string? codigo)
    {
        var limpio = new string((codigo ?? string.Empty).ToUpperInvariant().Where(c => c is >= 'A' and <= 'Z' or >= '0' and <= '9').ToArray());
        return limpio.Length > 20 ? limpio[..20] : limpio;
    }

    /// <summary>Hoy en Colombia (UTC−5, sin horario de verano): define la vigencia de los cupones.</summary>
    private DateOnly HoyColombia() => DateOnly.FromDateTime(servicio.Ahora().AddHours(-5));

    /// <summary>Descuento de un cupón sobre el servicio. Mismas reglas que aplicarCupon en el frontend.</summary>
    public static (bool Valido, int Descuento, string? Error) AplicarCupon(Cupon? cupon, int envio, DateOnly hoy)
    {
        if (cupon is null) return (false, 0, "El cupón no existe.");
        if (!cupon.Activo) return (false, 0, "El cupón está desactivado.");
        if (cupon.Desde is { } desde && hoy < desde) return (false, 0, "El cupón todavía no está vigente.");
        if (cupon.Hasta is { } hasta && hoy > hasta) return (false, 0, "El cupón ya venció.");
        if (cupon.UsosMaximos is { } maximo && cupon.Usos >= maximo) return (false, 0, "El cupón ya se usó todas las veces.");
        var baseServicio = Math.Max(0, envio);
        if (cupon.Minimo is { } minimo && minimo > 0 && baseServicio < minimo)
            return (false, 0, $"Aplica para servicios desde ${minimo.ToString("N0", CultureInfo.GetCultureInfo("es-CO"))}.");
        var descuento = cupon.Tipo switch
        {
            ReglasCentral.CuponPorcentaje => (int)(Math.Round(baseServicio * cupon.Valor / 100.0 / 100.0, MidpointRounding.AwayFromZero) * 100),
            ReglasCentral.CuponValor => cupon.Valor,
            ReglasCentral.CuponEnvioGratis => baseServicio,
            _ => 0
        };
        return (true, Math.Min(baseServicio, Math.Max(0, descuento)), null);
    }

    // ═════════ Reclamos, notificaciones y bitácora ═════════

    [HttpPost("reclamos")]
    public async Task<ActionResult<ReclamoDto>> PostReclamo(ReclamoEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        var descripcion = Texto(dto.Descripcion, 1000);
        if (descripcion.Length < 5) return Error(400, "Describe el reclamo.");
        if (!ReglasCentral.TiposReclamo.Contains(dto.Tipo)) return Error(400, "Elige el tipo de reclamo.");
        var prioridad = dto.Prioridad ?? "media";
        if (!ReglasCentral.Prioridades.Contains(prioridad)) return Error(400, "Prioridad no válida.");
        if (dto.PedidoId is { } idPedido && !await Db.Pedidos.AnyAsync(p => p.IdPedido == idPedido, ct))
            return Error(404, "No encontramos ese pedido.");

        var reclamo = new Reclamo
        {
            IdPedido = dto.PedidoId,
            CodigoPedido = dto.PedidoId is { } id ? ReglasPedido.Codigo(id) : Opcional(dto.CodigoPedido, 20),
            ClienteNombre = Opcional(dto.Cliente?.Nombre, 80),
            ClienteTelefono = Opcional(dto.Cliente?.Telefono, 30),
            ClienteCorreo = Opcional(dto.Cliente?.Correo, 120),
            Tipo = dto.Tipo!,
            Prioridad = prioridad,
            Descripcion = descripcion,
            Estado = ReglasCentral.ReclamoAbierto,
            FechaCreacion = servicio.Ahora()
        };
        Db.Reclamos.Add(reclamo);
        Anotar(dto.IdAdmin, "Reclamo registrado", reclamo.CodigoPedido);
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, ReclamoADto(reclamo));
    }

    [HttpPut("reclamos/{idReclamo:long}")]
    public async Task<ActionResult<ReclamoDto>> PutReclamo(long idReclamo, ReclamoUpdateDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (dto.Estado is not null && !ReglasCentral.EstadosReclamo.Contains(dto.Estado)) return Error(400, "Estado no válido.");
        if (dto.Prioridad is not null && !ReglasCentral.Prioridades.Contains(dto.Prioridad)) return Error(400, "Prioridad no válida.");
        var reclamo = await Db.Reclamos.Include(r => r.Notas).FirstOrDefaultAsync(r => r.IdReclamo == idReclamo, ct);
        if (reclamo is null) return Error(404, "Ese reclamo ya no existe.");

        var ahora = servicio.Ahora();
        if (dto.Estado is not null)
        {
            reclamo.Estado = dto.Estado;
            reclamo.FechaResolucion = dto.Estado == ReglasCentral.ReclamoResuelto ? ahora : null;
        }
        if (dto.Prioridad is not null) reclamo.Prioridad = dto.Prioridad;
        if (dto.Compensacion is not null) reclamo.Compensacion = Opcional(dto.Compensacion, 200);
        if (Opcional(dto.Nota, 500) is { } nota)
            reclamo.Notas.Add(new ReclamoNota { Texto = nota, IdAutor = dto.IdAdmin, Fecha = ahora });
        Anotar(dto.IdAdmin, "Reclamo actualizado", $"#{idReclamo}{(dto.Estado is null ? "" : $" → {dto.Estado}")}");
        await Db.SaveChangesAsync(ct);
        return ReclamoADto(reclamo);
    }

    [HttpPost("notificaciones")]
    public async Task<ActionResult<NotificacionCentralDto>> PostNotificacion(NotificacionEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (!ReglasCentral.CanalesContacto.Contains(dto.Canal)) return Error(400, "Canal no válido.");
        var destinatario = Texto(dto.Destinatario, 80);
        if (destinatario.Length == 0) return Error(400, "Falta el destinatario.");
        if (dto.PedidoId is { } idPedido && !await Db.Pedidos.AnyAsync(p => p.IdPedido == idPedido, ct))
            return Error(404, "No encontramos ese pedido.");

        var notificacion = new NotificacionCentral
        {
            IdPedido = dto.PedidoId,
            Destinatario = destinatario,
            Canal = dto.Canal!,
            Mensaje = Opcional(dto.Mensaje, 1000),
            IdAutor = dto.IdAdmin,
            Fecha = servicio.Ahora()
        };
        Db.NotificacionesCentral.Add(notificacion);
        Anotar(dto.IdAdmin, "Notificación enviada", $"{dto.Canal} a {ServicioPedidos.Recortar(destinatario, 60)}");
        await Db.SaveChangesAsync(ct);
        return StatusCode(201, new NotificacionCentralDto
        {
            Id = notificacion.IdNotificacion,
            PedidoId = notificacion.IdPedido,
            Destinatario = notificacion.Destinatario,
            Canal = notificacion.Canal,
            Mensaje = notificacion.Mensaje ?? string.Empty,
            Fecha = ServicioPedidos.Ms(notificacion.Fecha)
        });
    }

    // POST api/central/bitacora — acciones hechas en la interfaz (ruta agrupada, liquidación…).
    [HttpPost("bitacora")]
    public async Task<IActionResult> PostBitacora(BitacoraEntradaDto dto, CancellationToken ct)
    {
        if (await DenegarSiNoEsAdmin(dto.IdAdmin, ct) is { } denegado) return denegado;
        if (Texto(dto.Accion, 80).Length == 0) return Error(400, "Falta la acción.");
        Anotar(dto.IdAdmin, dto.Accion!, dto.Detalle);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ═════════ Conversión a DTO ═════════

    private static RepartidorDto RepartidorADto(Repartidor r, double? calificacion) => new()
    {
        Id = r.IdRepartidor,
        Origen = r.Origen,
        IdUsuarioApp = r.IdUsuario,
        PrimerNombre = r.PrimerNombre ?? string.Empty,
        SegundoNombre = r.SegundoNombre ?? string.Empty,
        PrimerApellido = r.PrimerApellido ?? string.Empty,
        SegundoApellido = r.SegundoApellido ?? string.Empty,
        Cedula = r.Cedula ?? string.Empty,
        Edad = r.Edad,
        Ocupacion = r.Ocupacion ?? string.Empty,
        Telefono = r.Telefono ?? string.Empty,
        Correo = r.Correo ?? string.Empty,
        Vehiculo = new VehiculoRepartidorDto
        {
            Tipo = r.VehiculoTipo ?? string.Empty,
            Marca = r.VehiculoMarca ?? string.Empty,
            Modelo = r.VehiculoModelo ?? string.Empty,
            Placa = r.VehiculoPlaca ?? string.Empty,
            Capacidad = r.Capacidad,
            NumeroPuertas = r.NumeroPuertas ?? string.Empty,
            Modalidad = r.Modalidad ?? string.Empty,
            NumeroSerie = r.NumeroSerie ?? string.Empty
        },
        Documentos = r.Documentos.ToDictionary(d => d.Campo, d => d.NombreArchivo ?? d.Campo),
        Zona = r.Zona ?? string.Empty,
        Estado = r.Disponibilidad,
        Activo = r.Activo,
        Verificado = r.Verificado,
        Notas = r.Notas ?? string.Empty,
        Calificacion = calificacion,
        CreadoEn = ServicioPedidos.Ms(r.FechaCreacion)
    };

    private static ClienteCentralDto ClienteADto(ClienteCentral c) => new()
    {
        Id = c.IdCliente,
        Nombre = c.Nombre,
        Telefono = c.Telefono ?? string.Empty,
        Correo = c.Correo ?? string.Empty,
        Barrio = c.Barrio ?? string.Empty,
        Direccion = c.Direccion ?? string.Empty,
        Notas = c.Notas ?? string.Empty,
        Bloqueado = c.Bloqueado,
        CreadoEn = ServicioPedidos.Ms(c.FechaCreacion)
    };

    private static ComercioDto ComercioADto(Comercio c) => new()
    {
        Id = c.IdComercio,
        Nombre = c.Nombre,
        Categoria = c.Categoria ?? string.Empty,
        Telefono = c.Telefono ?? string.Empty,
        Correo = c.Correo ?? string.Empty,
        Contacto = c.Contacto ?? string.Empty,
        Barrio = c.Barrio ?? string.Empty,
        Direccion = c.Direccion ?? string.Empty,
        Activo = c.Activo,
        CreadoEn = ServicioPedidos.Ms(c.FechaCreacion)
    };

    private static CuponDto CuponADto(Cupon c) => new()
    {
        Id = c.IdCupon,
        Codigo = c.Codigo,
        Descripcion = c.Descripcion ?? string.Empty,
        Tipo = c.Tipo,
        Valor = c.Valor,
        Minimo = c.Minimo,
        UsosMaximos = c.UsosMaximos,
        Usos = c.Usos,
        Desde = c.Desde?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? string.Empty,
        Hasta = c.Hasta?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? string.Empty,
        Activo = c.Activo,
        CreadoEn = ServicioPedidos.Ms(c.FechaCreacion)
    };

    private static OperacionDto OperacionADto(PedidoOperacion o) => new()
    {
        Cliente = o.ClienteNombre is null && o.ClienteTelefono is null
            ? null
            : new ContactoDto { Nombre = o.ClienteNombre ?? string.Empty, Telefono = o.ClienteTelefono ?? string.Empty, Correo = o.ClienteCorreo ?? string.Empty },
        ComercioId = o.IdComercio,
        Productos = o.Productos ?? string.Empty,
        Preparacion = o.Preparacion,
        Verificado = new VerificacionPedidoDto { Productos = o.VerificadoProductos, Direccion = o.VerificadoDireccion, Pago = o.VerificadoPago },
        ConfirmadoEn = o.ConfirmadoEn is { } c ? ServicioPedidos.Ms(c) : null,
        MetodoPago = o.MetodoPago,
        EstadoPago = o.EstadoPago,
        ReferenciaPago = o.ReferenciaPago ?? string.Empty,
        PagoActualizadoEn = o.PagoActualizadoEn is { } p ? ServicioPedidos.Ms(p) : null,
        Cupon = o.Cupon,
        Descuento = o.Descuento,
        Liquidado = o.Liquidado,
        LiquidadoEn = o.LiquidadoEn is { } l ? ServicioPedidos.Ms(l) : null,
        EntregaVerificada = o.EntregaVerificadaEn is { } e
            ? new EntregaVerificadaDto
            {
                Fecha = ServicioPedidos.Ms(e),
                Satisfaccion = o.Satisfaccion ?? 0,
                Completo = o.EntregaCompleta ?? false,
                Comentario = o.ComentarioVerificacion ?? string.Empty
            }
            : null,
        ActualizadoEn = ServicioPedidos.Ms(o.FechaActualizacion)
    };

    private static ReclamoDto ReclamoADto(Reclamo r) => new()
    {
        Id = r.IdReclamo,
        PedidoId = r.IdPedido,
        CodigoPedido = r.CodigoPedido ?? string.Empty,
        Cliente = new ContactoDto { Nombre = r.ClienteNombre ?? string.Empty, Telefono = r.ClienteTelefono ?? string.Empty, Correo = r.ClienteCorreo ?? string.Empty },
        Tipo = r.Tipo,
        Prioridad = r.Prioridad,
        Descripcion = r.Descripcion,
        Estado = r.Estado,
        Notas = r.Notas.OrderBy(n => n.Fecha).ThenBy(n => n.IdNota)
            .Select(n => new NotaReclamoDto { Texto = n.Texto, Fecha = ServicioPedidos.Ms(n.Fecha) }).ToList(),
        Compensacion = r.Compensacion ?? string.Empty,
        CreadoEn = ServicioPedidos.Ms(r.FechaCreacion),
        ResueltoEn = r.FechaResolucion is { } f ? ServicioPedidos.Ms(f) : null
    };
}
