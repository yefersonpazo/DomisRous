using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services;
using Backend.Services.Pedidos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using static Backend.Tests.PedidosTests;

namespace Backend.Tests;

/// <summary>
/// Central de domicilios: solo administradores, el servidor decide tarifas y descuentos, todo
/// queda en la bitácora y los repartidores de la central pueden ser usuarios de la app.
/// </summary>
public sealed class CentralTests
{
    private sealed class AlmacenFalso : IAlmacenArchivos
    {
        public List<string> Subidas { get; } = [];
        public List<string> Eliminadas { get; } = [];

        public Task<string> SubirAsync(string ruta, Stream contenido, string contentType, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            Assert.Equal(DestinoArchivo.Documentos, destino);
            Subidas.Add(ruta);
            return Task.FromResult(ruta);
        }

        public Task EliminarAsync(IReadOnlyCollection<string> rutas, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos)
        {
            Eliminadas.AddRange(rutas);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyDictionary<string, string>> UrlsFirmadasAsync(IReadOnlyCollection<string> rutas, TimeSpan vigencia, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(rutas.ToDictionary(r => r, r => $"https://firmada/{r}"));

        public string UrlPublica(string ruta, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public string? RutaDesdeUrl(string url, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
        public Task<byte[]?> DescargarAsync(string ruta, CancellationToken cancellationToken, DestinoArchivo destino = DestinoArchivo.Documentos) => throw new NotSupportedException();
    }

    private static (CentralController Central, PedidosController App, AlmacenFalso Almacen) Crear(AppDbContext context)
    {
        var servicio = new ServicioPedidos(context, new NotificadorDePrueba(), TimeProvider.System);
        var almacen = new AlmacenFalso();
        return (new CentralController(servicio, almacen, NullLogger<CentralController>.Instance), new PedidosController(servicio), almacen);
    }

    private static int Estado(IActionResult? r) => r is ObjectResult o ? o.StatusCode ?? 200 : 200;

    private static T Valor<T>(ActionResult<T> r) where T : class =>
        r.Value ?? Assert.IsType<T>(Assert.IsAssignableFrom<ObjectResult>(r.Result).Value);

    private static RegistrarPedidoCentralDto Registro(int idAdmin = Admin) => new()
    {
        IdAdmin = idAdmin,
        Borrador = Borrador(),
        Canal = "whatsapp",
        Cliente = new ContactoEntradaDto { Nombre = "Camila Quintero", Telefono = "300 111 2233", Correo = "camila@example.com" },
        GuardarCliente = true,
        Productos = "2 arepas",
        Verificado = new VerificacionPedidoDto { Productos = true, Direccion = true, Pago = true },
        MetodoPago = "digital"
    };

    [Fact]
    public async Task Quien_no_es_administrador_no_entra_a_ninguna_ruta()
    {
        await using var context = await Contexto();
        var (central, _, _) = Crear(context);

        Assert.Equal(403, Estado((await central.GetEstado(Cliente, default)).Result));
        Assert.Equal(403, Estado((await central.GetPedidos(Cliente, default)).Result));
        Assert.Equal(403, Estado((await central.PostPedido(Registro(Cliente), default)).Result));
        Assert.Equal(403, Estado((await central.PostCupon(new CuponEntradaDto { IdAdmin = Cliente, Codigo = "HOLA", Tipo = "valor", Valor = 1000 }, default)).Result));
        Assert.Equal(403, Estado(await central.DeleteCliente(1, Cliente, default)));
        Assert.Equal(403, Estado(await central.PostBitacora(new BitacoraEntradaDto { IdAdmin = 0, Accion = "x" }, default)));
        Assert.Empty(context.Pedidos);
        Assert.Empty(context.BitacoraCentral);
    }

    [Fact]
    public async Task Registrar_un_pedido_guarda_cliente_operacion_y_bitacora_con_descuento_del_servidor()
    {
        await using var context = await Contexto();
        var (central, _, _) = Crear(context);
        var cupon = Valor(await central.PostCupon(new CuponEntradaDto { IdAdmin = Admin, Codigo = " envío gratis ", Tipo = "envio_gratis", UsosMaximos = 1 }, default));
        Assert.Equal("ENVOGRATIS", cupon.Codigo);

        var registro = Registro();
        registro.Cupon = "envogratis";
        var pedido = Valor(await central.PostPedido(registro, default));

        Assert.Equal(ReglasPedido.OrigenCentral, pedido.Origen);
        Assert.Equal("whatsapp", pedido.Canal);
        Assert.Equal("efectivo", pedido.Pago);
        Assert.NotNull(pedido.Cliente.IdClienteCentral);
        Assert.True(pedido.Historial[0].PorCentral);

        var estado = Valor(await central.GetEstado(Admin, default));
        var cliente = Assert.Single(estado.Clientes);
        Assert.Equal("3001112233", cliente.Telefono);
        Assert.Equal("GAITAN", cliente.Barrio);
        var operacion = estado.Operaciones[pedido.Id.ToString()];
        Assert.Equal(pedido.Tarifa.Total, operacion.Descuento);
        Assert.Equal("digital", operacion.MetodoPago);
        Assert.NotNull(operacion.ConfirmadoEn);
        Assert.Equal(1, Assert.Single(estado.Cupones).Usos);
        Assert.Contains(estado.Bitacora, b => b.Accion.StartsWith("Pedido DR-") && b.Autor == "Nombre9 Apellido9");

        // El cupón ya se usó su única vez.
        var otro = Registro();
        otro.Cupon = "ENVOGRATIS";
        Assert.Equal(400, Estado((await central.PostPedido(otro, default)).Result));
    }

    [Fact]
    public async Task La_central_asigna_reasigna_y_cancela_incluso_en_camino()
    {
        await using var context = await Contexto();
        var (central, app, _) = Crear(context);
        var pedido = Valor(await central.PostPedido(Registro(), default));
        var manual = Valor(await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, PrimerNombre = "Andrés", Telefono = "3109998877" }, default));
        var deLaApp = Valor(await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, IdUsuarioApp = Domiciliario, PrimerNombre = "Nombre2" }, default));
        Assert.Equal(409, Estado((await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, IdUsuarioApp = SinVehiculo }, default)).Result));

        // Los pedidos de la central no aparecen en la lista de la app: los asigna la central.
        await app.PutDisponibilidad(new DisponibilidadUpdateDto { IdUsuario = Domiciliario, Conectado = true }, default);
        Assert.Empty(Assert.IsType<List<PedidoDto>>((await app.GetDisponibles(Domiciliario, default)).Value));

        var asignado = Valor(await central.Asignar(pedido.Id, new AsignarPedidoDto { IdAdmin = Admin, IdRepartidor = manual.Id }, default));
        Assert.Equal(ReglasPedido.Asignado, asignado.Estado);
        Assert.Equal("3109998877", asignado.Domiciliario!.Telefono);
        Assert.Equal(409, Estado((await central.Asignar(pedido.Id, new AsignarPedidoDto { IdAdmin = Admin, IdRepartidor = manual.Id }, default)).Result));

        // Reasignar a un domiciliario de la app: le aparece como su entrega en curso.
        var reasignado = Valor(await central.Asignar(pedido.Id, new AsignarPedidoDto { IdAdmin = Admin, IdRepartidor = deLaApp.Id }, default));
        Assert.Equal(Domiciliario, reasignado.Domiciliario!.IdUsuario);
        Assert.Equal(pedido.Id, (await app.GetActiva(Domiciliario, default)).Value!.Pedido!.Id);
        Assert.Equal(
            [ReglasPedido.Buscando, ReglasPedido.Asignado, ReglasPedido.Buscando, ReglasPedido.Asignado],
            reasignado.Historial.Select(h => h.Estado));

        Assert.Equal(400, Estado((await central.Accion(pedido.Id, new AccionCentralDto { IdAdmin = Admin, Accion = "aceptar" }, default)).Result));
        Valor(await central.Accion(pedido.Id, new AccionCentralDto { IdAdmin = Admin, Accion = "recoger" }, default));
        var cancelado = Valor(await central.Accion(pedido.Id, new AccionCentralDto { IdAdmin = Admin, Accion = "cancelar", Motivo = "El cliente no estaba" }, default));
        Assert.Equal(ReglasPedido.Cancelado, cancelado.Estado);
        Assert.All(cancelado.Historial.Skip(1), h => Assert.True(h.PorCentral));
    }

    [Fact]
    public async Task La_operacion_guarda_pago_liquidacion_y_verificacion_con_fechas_del_servidor()
    {
        await using var context = await Contexto();
        var (central, _, _) = Crear(context);
        var pedido = Valor(await central.PostPedido(Registro(), default));
        var repartidor = Valor(await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, PrimerNombre = "Ana" }, default));

        Assert.Equal(409, Estado((await central.PutOperacion(pedido.Id, new OperacionUpdateDto { IdAdmin = Admin, Liquidar = true }, default)).Result));
        Assert.Equal(400, Estado((await central.PutOperacion(pedido.Id, new OperacionUpdateDto { IdAdmin = Admin, EstadoPago = "regalado" }, default)).Result));

        await central.Asignar(pedido.Id, new AsignarPedidoDto { IdAdmin = Admin, IdRepartidor = repartidor.Id }, default);
        await central.Accion(pedido.Id, new AccionCentralDto { IdAdmin = Admin, Accion = "recoger" }, default);
        await central.Accion(pedido.Id, new AccionCentralDto { IdAdmin = Admin, Accion = "entregar" }, default);

        var pagada = Valor(await central.PutOperacion(pedido.Id, new OperacionUpdateDto { IdAdmin = Admin, Liquidar = true, Accion = "Efectivo liquidado" }, default));
        Assert.True(pagada.Liquidado);
        Assert.Equal("pagado", pagada.EstadoPago);
        Assert.Equal("efectivo", pagada.MetodoPago);
        var verificada = Valor(await central.PutOperacion(pedido.Id, new OperacionUpdateDto
        {
            IdAdmin = Admin, EntregaVerificada = new EntregaVerificadaEntradaDto { Satisfaccion = 5, Completo = true, Comentario = "Todo bien" }
        }, default));
        Assert.Equal(5, verificada.EntregaVerificada!.Satisfaccion);
        Assert.Contains(Valor(await central.GetEstado(Admin, default)).Bitacora, b => b.Accion == "Efectivo liquidado");
    }

    [Fact]
    public async Task Validaciones_de_repartidores_clientes_y_cupones()
    {
        await using var context = await Contexto();
        var (central, _, _) = Crear(context);

        // Todo opcional, pero con formato.
        Assert.Equal(201, Estado((await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin }, default)).Result));
        Assert.Equal(400, Estado((await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, Telefono = "123" }, default)).Result));
        Assert.Equal(400, Estado((await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, Edad = 12 }, default)).Result));
        Assert.Equal(400, Estado((await central.PostRepartidor(new RepartidorEntradaDto
        {
            IdAdmin = Admin, Vehiculo = new VehiculoRepartidorEntradaDto { Capacidad = 9 }
        }, default)).Result));

        Assert.Equal(400, Estado((await central.PostCliente(new ClienteCentralEntradaDto { IdAdmin = Admin }, default)).Result));
        Assert.Equal(400, Estado((await central.PostCliente(new ClienteCentralEntradaDto { IdAdmin = Admin, Nombre = "Ana", Correo = "no" }, default)).Result));

        Assert.Equal(400, Estado((await central.PostCupon(new CuponEntradaDto { IdAdmin = Admin, Codigo = "AB", Tipo = "valor", Valor = 1000 }, default)).Result));
        Assert.Equal(400, Estado((await central.PostCupon(new CuponEntradaDto { IdAdmin = Admin, Codigo = "MITAD", Tipo = "porcentaje", Valor = 150 }, default)).Result));
        Assert.Equal(201, Estado((await central.PostCupon(new CuponEntradaDto { IdAdmin = Admin, Codigo = "MITAD", Tipo = "porcentaje", Valor = 50 }, default)).Result));
        Assert.Equal(409, Estado((await central.PostCupon(new CuponEntradaDto { IdAdmin = Admin, Codigo = "mitad", Tipo = "valor", Valor = 900 }, default)).Result));
    }

    [Fact]
    public void Los_cupones_aplican_las_mismas_reglas_que_el_frontend()
    {
        var hoy = new DateOnly(2026, 12, 14);
        var baseCupon = new Cupon { Activo = true, Tipo = "porcentaje", Valor = 50 };
        Assert.Equal((true, 2500, null), CentralController.AplicarCupon(baseCupon, 5000, hoy));
        Assert.Equal(5000, CentralController.AplicarCupon(new Cupon { Activo = true, Tipo = "valor", Valor = 9000 }, 5000, hoy).Descuento);
        Assert.Contains("venció", CentralController.AplicarCupon(new Cupon { Activo = true, Tipo = "valor", Valor = 900, Hasta = new DateOnly(2026, 12, 13) }, 5000, hoy).Error);
        Assert.Contains("vigente", CentralController.AplicarCupon(new Cupon { Activo = true, Tipo = "valor", Valor = 900, Desde = new DateOnly(2026, 12, 15) }, 5000, hoy).Error);
        Assert.Contains("todas las veces", CentralController.AplicarCupon(new Cupon { Activo = true, Tipo = "valor", Valor = 900, UsosMaximos = 2, Usos = 2 }, 5000, hoy).Error);
        Assert.Contains("desde", CentralController.AplicarCupon(new Cupon { Activo = true, Tipo = "valor", Valor = 900, Minimo = 6000 }, 5000, hoy).Error);
        Assert.Equal("ENVOGRATIS2", CentralController.NormalizarCodigo(" envío-gratis 2 "));
    }

    [Fact]
    public async Task Reclamos_notificaciones_y_eliminar_conservan_los_pedidos()
    {
        await using var context = await Contexto();
        var (central, _, _) = Crear(context);
        var pedido = Valor(await central.PostPedido(Registro(), default));

        var reclamo = Valor(await central.PostReclamo(new ReclamoEntradaDto
        {
            IdAdmin = Admin, PedidoId = pedido.Id, Tipo = "retraso", Descripcion = "Llegó una hora tarde",
            Cliente = new ContactoEntradaDto { Nombre = "Camila" }
        }, default));
        Assert.Equal(pedido.Codigo, reclamo.CodigoPedido);
        var resuelto = Valor(await central.PutReclamo(reclamo.Id, new ReclamoUpdateDto { IdAdmin = Admin, Estado = "resuelto", Nota = "Se le devolvió el envío" }, default));
        Assert.NotNull(resuelto.ResueltoEn);
        Assert.Single(resuelto.Notas);

        Assert.Equal(400, Estado((await central.PostNotificacion(new NotificacionEntradaDto { IdAdmin = Admin, Destinatario = "Cliente", Canal = "paloma" }, default)).Result));
        Valor(await central.PostNotificacion(new NotificacionEntradaDto { IdAdmin = Admin, PedidoId = pedido.Id, Destinatario = "Cliente: Camila", Canal = "whatsapp", Mensaje = "Hola" }, default));

        var idCliente = pedido.Cliente.IdClienteCentral!.Value;
        Assert.Equal(204, (await central.DeleteCliente(idCliente, Admin, default) as StatusCodeResult)!.StatusCode);
        var pedidos = Valor(await central.GetPedidos(Admin, default));
        Assert.Equal("Camila Quintero", Assert.Single(pedidos).Cliente.Nombre);
        var estado = Valor(await central.GetEstado(Admin, default));
        Assert.Empty(estado.Clientes);
        Assert.Single(estado.Notificaciones);
    }

    [Fact]
    public async Task Documentos_de_repartidores_van_al_bucket_privado_y_se_reemplazan()
    {
        await using var context = await Contexto();
        var (central, _, almacen) = Crear(context);
        var repartidor = Valor(await central.PostRepartidor(new RepartidorEntradaDto { IdAdmin = Admin, PrimerNombre = "Ana" }, default));
        byte[] jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1];
        Microsoft.AspNetCore.Http.FormFile Archivo(byte[] bytes, string nombre) =>
            new(new MemoryStream(bytes), 0, bytes.Length, "archivo", nombre);

        Assert.Equal(400, Estado((await central.PostDocumento(repartidor.Id, new DocumentoRepartidorEntradaDto
        {
            IdAdmin = Admin, Campo = "doc_soat", Archivo = Archivo(jpeg, "soat.jpg")
        }, default)).Result));
        Assert.Equal(400, Estado((await central.PostDocumento(repartidor.Id, new DocumentoRepartidorEntradaDto
        {
            IdAdmin = Admin, Campo = "otra_cosa", Archivo = Archivo(jpeg, "x.jpg")
        }, default)).Result));

        await central.PostDocumento(repartidor.Id, new DocumentoRepartidorEntradaDto { IdAdmin = Admin, Campo = "foto_perfil", Archivo = Archivo(jpeg, "uno.jpg") }, default);
        await central.PostDocumento(repartidor.Id, new DocumentoRepartidorEntradaDto { IdAdmin = Admin, Campo = "foto_perfil", Archivo = Archivo(jpeg, "dos.jpg") }, default);

        Assert.Equal(2, almacen.Subidas.Count);
        Assert.Equal([almacen.Subidas[0]], almacen.Eliminadas);
        var documento = Assert.Single(Valor(await central.GetDocumentos(repartidor.Id, Admin, default)));
        Assert.Equal("dos.jpg", documento.Nombre);
        Assert.StartsWith("https://firmada/central/repartidores/", documento.Url);
        Assert.Equal(403, Estado((await central.GetDocumentos(repartidor.Id, Cliente, default)).Result));

        await central.DeleteRepartidor(repartidor.Id, Admin, default);
        Assert.Contains(almacen.Subidas[1], almacen.Eliminadas);
        Assert.Empty(context.RepartidorDocumentos);
    }
}
