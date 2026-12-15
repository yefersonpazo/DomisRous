using System.Text.Json;
using Backend.Controllers;
using Backend.Data;
using Backend.DTOs;
using Backend.Models;
using Backend.Services.Pedidos;
using Backend.TiempoReal;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Tests;

/// <summary>
/// Pedidos desde la app: el servidor calcula la tarifa, cada quien solo ve y cambia lo suyo,
/// solo reparte quien tiene un vehículo aprobado y la máquina de estados es la misma del frontend.
/// </summary>
public sealed class PedidosTests
{
    internal const int Cliente = 1;
    internal const int Domiciliario = 2;
    internal const int OtroDomiciliario = 3;
    internal const int SinVehiculo = 4;
    internal const int Admin = 9;

    internal static Usuarios NuevoUsuario(int id, bool admin = false) => new()
    {
        IdPersonas = id, Cedula = id.ToString(), PrimerNombre = $"Nombre{id}", SegundoNombre = "",
        PrimerApellido = $"Apellido{id}", SegundoApellido = "", Correo = $"{id}@x.co",
        Contrasena = "x", rol = "ambos", ocupacion = "Estudiante", EsAdministrador = admin
    };

    internal static Automovil Carro(long id, int idUsuario, string estado) => new()
    {
        IdVehiculo = id, IdUsuario = idUsuario, Tipo = "Moto", Marca = "Yamaha", Modelo = "FZ", Capacidad = 1,
        NumeroPuertas = 0, EstadoVerificacion = estado
    };

    internal static async Task<AppDbContext> Contexto()
    {
        var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        context.Usuarios.AddRange(NuevoUsuario(Cliente), NuevoUsuario(Domiciliario), NuevoUsuario(OtroDomiciliario),
            NuevoUsuario(SinVehiculo), NuevoUsuario(Admin, admin: true));
        context.Vehiculos.AddRange(
            Carro(1, Domiciliario, VerificacionVehiculo.Aprobado),
            Carro(2, OtroDomiciliario, VerificacionVehiculo.Aprobado),
            Carro(3, SinVehiculo, VerificacionVehiculo.Pendiente));
        await context.SaveChangesAsync();
        return context;
    }

    internal static BorradorPedido Borrador(string tipo = "paquete", string? valorCompra = null) => new()
    {
        Tipo = tipo,
        Descripcion = "  Caja con ropa  ",
        Tamano = "mediano",
        ValorCompra = valorCompra is null ? null : JsonDocument.Parse($"\"{valorCompra}\"").RootElement,
        Recogida = new PuntoBorrador { Barrio = "centro", Direccion = "Calle 16 # 12-40", Contacto = "Ana", Telefono = "+57 300 111 2233" },
        Entrega = new PuntoBorrador { Barrio = "GAITÁN", Direccion = "Carrera 9 # 20-33", Referencia = "Portón negro", Contacto = "Luis", Telefono = "3004445566" },
        Pago = "efectivo"
    };

    private static (PedidosController Controller, NotificadorDePrueba Notificador) Crear(AppDbContext context)
    {
        var notificador = new NotificadorDePrueba();
        return (new PedidosController(new ServicioPedidos(context, notificador, TimeProvider.System)), notificador);
    }

    private static int Estado(IActionResult? r) => r is ObjectResult o ? o.StatusCode ?? 200 : 200;

    private static async Task<PedidoDto> CrearPedido(PedidosController controller, BorradorPedido? borrador = null)
    {
        var creado = await controller.PostPedido(new PedidoCreateDto { IdUsuario = Cliente, Borrador = borrador ?? Borrador() }, default);
        return Assert.IsType<PedidoDto>(Assert.IsType<CreatedAtActionResult>(creado.Result).Value);
    }

    private static async Task Conectar(PedidosController controller, int id) =>
        await controller.PutDisponibilidad(new DisponibilidadUpdateDto { IdUsuario = id, Conectado = true }, default);

    [Fact]
    public void El_catalogo_del_servidor_es_el_mismo_del_frontend()
    {
        var raiz = AppContext.BaseDirectory;
        while (raiz is not null && !File.Exists(Path.Combine(raiz, "Backend.slnx"))) raiz = Path.GetDirectoryName(raiz);
        Assert.NotNull(raiz);
        var frontend = File.ReadAllText(Path.Combine(raiz, "Frontend", "public", "barrios-coordenadas.json"));
        var backend = File.ReadAllText(Path.Combine(raiz, "Backend", "Data", "Recursos", "barrios-coordenadas.json"));
        Assert.Equal(frontend.ReplaceLineEndings(), backend.ReplaceLineEndings());
        Assert.True(CatalogoBarrios.Instancia.Nombres.Count > 50);
    }

    [Fact]
    public void La_tarifa_coincide_con_la_del_frontend()
    {
        Assert.Equal((4000, 0, 4000), TarifaPedido.Calcular(0, "pequeno", false));
        var cerca = TarifaPedido.Calcular(2000, "pequeno", false).Envio;
        var lejos = TarifaPedido.Calcular(8000, "pequeno", false).Envio;
        Assert.True(lejos > cerca);
        Assert.Equal(0, lejos % 100);
        Assert.Equal(10200, lejos); // (3000 + 8 × 900) = 10200
        Assert.Equal(15300, TarifaPedido.Calcular(8000, "grande", false).Envio);
        var compra = TarifaPedido.Calcular(8000, "pequeno", true);
        Assert.Equal(compra.Envio + 1500, compra.Total);
        Assert.Equal("DR-1001", ReglasPedido.Codigo(1));
    }

    [Fact]
    public async Task El_cliente_crea_un_pedido_y_el_servidor_calcula_distancia_y_tarifa()
    {
        await using var context = await Contexto();
        var (controller, notificador) = Crear(context);

        var pedido = await CrearPedido(controller);

        Assert.Equal(ReglasPedido.Buscando, pedido.Estado);
        Assert.Equal("CENTRO", pedido.Recogida.Barrio);
        Assert.Equal("GAITAN", pedido.Entrega.Barrio);
        Assert.Equal("3001112233", pedido.Recogida.Telefono);
        Assert.Equal("Caja con ropa", pedido.Descripcion);
        var distancia = TarifaPedido.DistanciaEntreBarrios(CatalogoBarrios.Instancia, "CENTRO", "GAITAN");
        Assert.Equal(distancia, pedido.DistanciaMetros);
        Assert.Equal(TarifaPedido.Calcular(distancia, "mediano", false).Total, pedido.Tarifa.Total);
        Assert.Equal("Nombre1 Apellido1", pedido.Cliente.Nombre);
        Assert.Single(pedido.Historial);
        var evento = notificador.Unico<PedidoActualizadoEvento>();
        Assert.Equal(MotivoPedido.Creado, evento.Motivo);
    }

    [Theory]
    [InlineData("tipo")]
    [InlineData("barrio")]
    [InlineData("telefono")]
    [InlineData("mismo-lugar")]
    [InlineData("compra")]
    public async Task Un_borrador_invalido_no_se_guarda(string caso)
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        var b = Borrador();
        switch (caso)
        {
            case "tipo": b.Tipo = "armas"; break;
            case "barrio": b.Entrega!.Barrio = "BARRIO INVENTADO"; break;
            case "telefono": b.Recogida!.Telefono = "123"; break;
            case "mismo-lugar": b.Entrega!.Barrio = "CENTRO"; b.Entrega.Direccion = "calle 16 # 12-40"; break;
            case "compra": b.Tipo = "compra"; b.ValorCompra = JsonDocument.Parse("\"500\"").RootElement; break;
        }

        var resultado = await controller.PostPedido(new PedidoCreateDto { IdUsuario = Cliente, Borrador = b }, default);

        Assert.Equal(400, Estado(resultado.Result));
        Assert.Empty(context.Pedidos);
    }

    [Fact]
    public async Task Un_cliente_tiene_maximo_tres_pedidos_abiertos()
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        for (var i = 0; i < 3; i++) await CrearPedido(controller);

        var cuarto = await controller.PostPedido(new PedidoCreateDto { IdUsuario = Cliente, Borrador = Borrador() }, default);

        Assert.Equal(409, Estado(cuarto.Result));
    }

    [Fact]
    public async Task Solo_reparte_quien_tiene_vehiculo_aprobado_y_esta_conectado()
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        var pedido = await CrearPedido(controller);

        Assert.Equal(403, Estado((await controller.PutDisponibilidad(
            new DisponibilidadUpdateDto { IdUsuario = SinVehiculo, Conectado = true }, default)).Result));
        Assert.Equal(403, Estado((await controller.GetDisponibles(SinVehiculo, default)).Result));
        Assert.Equal(403, Estado((await controller.Aceptar(pedido.Id, new PedidoAccionDto { IdUsuario = SinVehiculo }, default)).Result));

        // Desconectado: no ve la lista ni acepta.
        Assert.Empty(Assert.IsType<List<PedidoDto>>((await controller.GetDisponibles(Domiciliario, default)).Value));
        Assert.Equal(409, Estado((await controller.Aceptar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Result));

        await Conectar(controller, Domiciliario);
        var disponibles = Assert.IsType<List<PedidoDto>>((await controller.GetDisponibles(Domiciliario, default)).Value);
        var visible = Assert.Single(disponibles);
        // Antes de aceptar no recibe los teléfonos de las personas.
        Assert.Equal("", visible.Recogida.Telefono);
        Assert.Equal("", visible.Entrega.Telefono);
        Assert.Null(visible.Cliente.IdUsuario);
    }

    [Fact]
    public async Task El_recorrido_completo_aceptar_recoger_entregar_y_calificar()
    {
        await using var context = await Contexto();
        var (controller, notificador) = Crear(context);
        var pedido = await CrearPedido(controller);
        await Conectar(controller, Domiciliario);

        var aceptado = (await controller.Aceptar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Value!;
        Assert.Equal(ReglasPedido.Asignado, aceptado.Estado);
        Assert.Equal("Nombre2 Apellido2", aceptado.Domiciliario!.Nombre);
        Assert.Equal("Moto · Yamaha FZ", aceptado.Domiciliario.Vehiculo);
        Assert.Equal("3001112233", aceptado.Recogida.Telefono);
        Assert.Null(aceptado.Domiciliario.Telefono);

        // El cliente no puede marcar pasos del domiciliario, ni otro domiciliario.
        Assert.Equal(403, Estado((await controller.Recoger(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente }, default)).Result));
        Assert.Equal(404, Estado((await controller.Recoger(pedido.Id, new PedidoAccionDto { IdUsuario = OtroDomiciliario }, default)).Result));
        // No entrega sin recoger.
        Assert.Equal(409, Estado((await controller.Entregar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Result));

        Assert.Equal(ReglasPedido.EnCamino, (await controller.Recoger(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Value!.Estado);
        // Recogido: el cliente ya no cancela.
        Assert.Equal(409, Estado((await controller.Cancelar(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente }, default)).Result));
        Assert.Equal(ReglasPedido.Entregado, (await controller.Entregar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Value!.Estado);

        Assert.Equal(403, Estado((await controller.Calificar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario, Estrellas = 5 }, default)).Result));
        Assert.Equal(400, Estado((await controller.Calificar(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente, Estrellas = 6 }, default)).Result));
        var calificado = (await controller.Calificar(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente, Estrellas = 4, Comentario = " Rápido " }, default)).Value!;
        Assert.Equal(4, calificado.Calificacion!.Estrellas);
        Assert.Equal("Rápido", calificado.Calificacion.Comentario);
        Assert.Equal(409, Estado((await controller.Calificar(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente, Estrellas = 3 }, default)).Result));

        var entregas = Assert.IsType<List<PedidoDto>>((await controller.GetEntregas(Domiciliario, default)).Value);
        Assert.Equal(4.0, Assert.Single(entregas).Domiciliario!.Calificacion);
        Assert.Equal(
            [ReglasPedido.Buscando, ReglasPedido.Asignado, ReglasPedido.EnCamino, ReglasPedido.Entregado],
            calificado.Historial.Select(h => h.Estado));
        // Cada paso avisó al cliente y al domiciliario (y a los administradores).
        Assert.All(notificador.Publicados.Skip(1), p => Assert.Contains(Cliente, p.Destinatarios));
        Assert.All(notificador.Publicados.Skip(1), p => Assert.Contains(Admin, p.Destinatarios));
    }

    [Fact]
    public async Task Un_domiciliario_lleva_un_pedido_a_la_vez_y_no_el_suyo()
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        var primero = await CrearPedido(controller);
        var segundo = await CrearPedido(controller);
        await Conectar(controller, Domiciliario);
        await Conectar(controller, OtroDomiciliario);

        await controller.Aceptar(primero.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default);
        Assert.Equal(409, Estado((await controller.Aceptar(segundo.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Result));
        // Ya tomado por otro.
        Assert.Equal(409, Estado((await controller.Aceptar(primero.Id, new PedidoAccionDto { IdUsuario = OtroDomiciliario }, default)).Result));

        // Su propio pedido no lo puede llevar.
        var propio = await controller.PostPedido(new PedidoCreateDto { IdUsuario = OtroDomiciliario, Borrador = Borrador() }, default);
        var idPropio = Assert.IsType<PedidoDto>(Assert.IsType<CreatedAtActionResult>(propio.Result).Value).Id;
        Assert.Equal(409, Estado((await controller.Aceptar(idPropio, new PedidoAccionDto { IdUsuario = OtroDomiciliario }, default)).Result));

        var activa = (await controller.GetActiva(Domiciliario, default)).Value!;
        Assert.Equal(primero.Id, activa.Pedido!.Id);
        Assert.Null((await controller.GetActiva(OtroDomiciliario, default)).Value!.Pedido);
    }

    [Fact]
    public async Task Liberar_devuelve_el_pedido_a_la_lista_y_cancelar_es_solo_del_cliente()
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        var pedido = await CrearPedido(controller);
        await Conectar(controller, Domiciliario);
        await controller.Aceptar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default);

        var liberado = (await controller.Liberar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Value!;
        Assert.Equal(ReglasPedido.Buscando, liberado.Estado);
        Assert.Null(liberado.Domiciliario);

        Assert.Equal(404, Estado((await controller.Cancelar(pedido.Id, new PedidoAccionDto { IdUsuario = Domiciliario }, default)).Result));
        var cancelado = (await controller.Cancelar(pedido.Id, new PedidoAccionDto { IdUsuario = Cliente, Motivo = "Ya no lo necesito" }, default)).Value!;
        Assert.Equal(ReglasPedido.Cancelado, cancelado.Estado);
        Assert.Equal("Ya no lo necesito", cancelado.MotivoCancelacion);
    }

    [Fact]
    public async Task Nadie_ve_pedidos_ajenos()
    {
        await using var context = await Contexto();
        var (controller, _) = Crear(context);
        var pedido = await CrearPedido(controller);

        Assert.Equal(404, Estado((await controller.GetPedido(pedido.Id, SinVehiculo, default)).Result));
        Assert.Empty(Assert.IsType<List<PedidoDto>>((await controller.GetMios(SinVehiculo, default)).Value));
        Assert.Single(Assert.IsType<List<PedidoDto>>((await controller.GetMios(Cliente, default)).Value));
        // Un domiciliario verificado lo ve mientras está disponible, sin teléfonos.
        var comoDomiciliario = (await controller.GetPedido(pedido.Id, Domiciliario, default)).Value!;
        Assert.Equal("", comoDomiciliario.Entrega.Telefono);
        Assert.Equal("3004445566", (await controller.GetPedido(pedido.Id, Cliente, default)).Value!.Entrega.Telefono);
    }
}
