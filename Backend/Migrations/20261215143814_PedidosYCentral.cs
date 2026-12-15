using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class PedidosYCentral : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "bitacora_central",
                columns: table => new
                {
                    id_bitacora = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    accion = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    detalle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    id_autor = table.Column<int>(type: "integer", nullable: true),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bitacora_central", x => x.id_bitacora);
                    table.ForeignKey(
                        name: "FK_bitacora_central_Usuarios_id_autor",
                        column: x => x.id_autor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "cliente_central",
                columns: table => new
                {
                    id_cliente = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    telefono = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    correo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    barrio = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    direccion = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    notas = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    bloqueado = table.Column<bool>(type: "boolean", nullable: false),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cliente_central", x => x.id_cliente);
                    table.CheckConstraint("ck_cliente_central_telefono", "telefono IS NULL OR telefono ~ '^3[0-9]{9}$'");
                });

            migrationBuilder.CreateTable(
                name: "comercio",
                columns: table => new
                {
                    id_comercio = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    categoria = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    telefono = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    correo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    contacto = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    barrio = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    direccion = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_comercio", x => x.id_comercio);
                });

            migrationBuilder.CreateTable(
                name: "cupon",
                columns: table => new
                {
                    id_cupon = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    valor = table.Column<int>(type: "integer", nullable: false),
                    minimo = table.Column<int>(type: "integer", nullable: true),
                    usos_maximos = table.Column<int>(type: "integer", nullable: true),
                    usos = table.Column<int>(type: "integer", nullable: false),
                    desde = table.Column<DateOnly>(type: "date", nullable: true),
                    hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_cupon", x => x.id_cupon);
                    table.CheckConstraint("ck_cupon_codigo", "codigo ~ '^[A-Z0-9]{4,20}$'");
                    table.CheckConstraint("ck_cupon_minimo", "minimo IS NULL OR minimo >= 0");
                    table.CheckConstraint("ck_cupon_tipo", "tipo IN ('porcentaje', 'valor', 'envio_gratis')");
                    table.CheckConstraint("ck_cupon_usos", "usos >= 0 AND (usos_maximos IS NULL OR usos_maximos >= 1)");
                    table.CheckConstraint("ck_cupon_valor", "(tipo = 'porcentaje' AND valor BETWEEN 1 AND 100) OR (tipo = 'valor' AND valor >= 500) OR (tipo = 'envio_gratis' AND valor = 0)");
                    table.CheckConstraint("ck_cupon_vigencia", "desde IS NULL OR hasta IS NULL OR hasta >= desde");
                });

            migrationBuilder.CreateTable(
                name: "disponibilidad_domiciliario",
                columns: table => new
                {
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    conectado = table.Column<bool>(type: "boolean", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_disponibilidad_domiciliario", x => x.id_usuario);
                    table.ForeignKey(
                        name: "FK_disponibilidad_domiciliario_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "repartidor",
                columns: table => new
                {
                    id_repartidor = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_usuario = table.Column<int>(type: "integer", nullable: true),
                    origen = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    primer_nombre = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    segundo_nombre = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    primer_apellido = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    segundo_apellido = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    cedula = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    edad = table.Column<short>(type: "smallint", nullable: true),
                    ocupacion = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    telefono = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    correo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    vehiculo_tipo = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    vehiculo_marca = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    vehiculo_modelo = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    vehiculo_placa = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    capacidad = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)1),
                    numero_puertas = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: true),
                    modalidad = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    numero_serie = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    zona = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    disponibilidad = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "desconectado"),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    verificado = table.Column<bool>(type: "boolean", nullable: false),
                    notas = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_repartidor", x => x.id_repartidor);
                    table.CheckConstraint("ck_repartidor_capacidad", "capacidad BETWEEN 1 AND 5");
                    table.CheckConstraint("ck_repartidor_cedula", "cedula IS NULL OR cedula ~ '^[0-9]{1,10}$'");
                    table.CheckConstraint("ck_repartidor_disponibilidad", "disponibilidad IN ('disponible', 'ocupado', 'descanso', 'desconectado')");
                    table.CheckConstraint("ck_repartidor_edad", "edad IS NULL OR edad BETWEEN 16 AND 99");
                    table.CheckConstraint("ck_repartidor_origen", "origen IN ('central', 'app')");
                    table.CheckConstraint("ck_repartidor_telefono", "telefono IS NULL OR telefono ~ '^3[0-9]{9}$'");
                    table.CheckConstraint("ck_repartidor_vehiculo", "vehiculo_tipo IS NULL OR vehiculo_tipo IN ('Automovil', 'Moto', 'Bicicleta electrica')");
                    table.ForeignKey(
                        name: "FK_repartidor_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "pedido",
                columns: table => new
                {
                    id_pedido = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    tamano = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    valor_compra = table.Column<int>(type: "integer", nullable: true),
                    recogida_barrio = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    recogida_direccion = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    recogida_referencia = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    recogida_contacto = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    recogida_telefono = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    entrega_barrio = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    entrega_direccion = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    entrega_referencia = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    entrega_contacto = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    entrega_telefono = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    notas = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: true),
                    metodo_pago = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    distancia_metros = table.Column<int>(type: "integer", nullable: false),
                    tarifa_envio = table.Column<int>(type: "integer", nullable: false),
                    recargo_compra = table.Column<int>(type: "integer", nullable: false),
                    tarifa_total = table.Column<int>(type: "integer", nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "buscando"),
                    origen = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    canal = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    id_cliente = table.Column<int>(type: "integer", nullable: true),
                    id_cliente_central = table.Column<long>(type: "bigint", nullable: true),
                    nombre_cliente = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    id_domiciliario = table.Column<int>(type: "integer", nullable: true),
                    id_repartidor = table.Column<long>(type: "bigint", nullable: true),
                    domiciliario_nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    domiciliario_vehiculo = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    motivo_cancelacion = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: true),
                    calificacion = table.Column<short>(type: "smallint", nullable: true),
                    comentario_calificacion = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    fecha_calificacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_pedido", x => x.id_pedido);
                    table.CheckConstraint("ck_pedido_calificacion", "calificacion IS NULL OR calificacion BETWEEN 1 AND 5");
                    table.CheckConstraint("ck_pedido_canal", "canal IN ('app', 'telefono', 'whatsapp', 'web')");
                    table.CheckConstraint("ck_pedido_cliente", "id_cliente IS NOT NULL OR origen = 'central'");
                    table.CheckConstraint("ck_pedido_distintos", "id_domiciliario IS NULL OR id_cliente IS NULL OR id_domiciliario <> id_cliente");
                    table.CheckConstraint("ck_pedido_estado", "estado IN ('buscando', 'asignado', 'en-camino', 'entregado', 'cancelado')");
                    table.CheckConstraint("ck_pedido_metodo_pago", "metodo_pago IN ('efectivo', 'transferencia')");
                    table.CheckConstraint("ck_pedido_origen", "origen IN ('app', 'central')");
                    table.CheckConstraint("ck_pedido_tamano", "tamano IN ('pequeno', 'mediano', 'grande')");
                    table.CheckConstraint("ck_pedido_tarifa", "distancia_metros >= 0 AND tarifa_envio > 0 AND recargo_compra >= 0 AND tarifa_total = tarifa_envio + recargo_compra");
                    table.CheckConstraint("ck_pedido_telefonos", "recogida_telefono ~ '^3[0-9]{9}$' AND entrega_telefono ~ '^3[0-9]{9}$'");
                    table.CheckConstraint("ck_pedido_tipo", "tipo IN ('paquete', 'documentos', 'compra', 'comida', 'llaves', 'otro')");
                    table.CheckConstraint("ck_pedido_valor_compra", "valor_compra IS NULL OR valor_compra BETWEEN 1000 AND 300000");
                    table.ForeignKey(
                        name: "FK_pedido_Usuarios_id_cliente",
                        column: x => x.id_cliente,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_pedido_Usuarios_id_domiciliario",
                        column: x => x.id_domiciliario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_pedido_cliente_central_id_cliente_central",
                        column: x => x.id_cliente_central,
                        principalTable: "cliente_central",
                        principalColumn: "id_cliente",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_pedido_repartidor_id_repartidor",
                        column: x => x.id_repartidor,
                        principalTable: "repartidor",
                        principalColumn: "id_repartidor",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "repartidor_documento",
                columns: table => new
                {
                    id_documento = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_repartidor = table.Column<long>(type: "bigint", nullable: false),
                    campo = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    ruta = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    content_type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    nombre_archivo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    fecha_carga = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_repartidor_documento", x => x.id_documento);
                    table.CheckConstraint("ck_repartidor_documento_campo", "campo IN ('foto_perfil', 'foto_frontal', 'foto_lateral', 'foto_placa', 'foto_licencia', 'doc_soat', 'doc_tecnomecanica')");
                    table.ForeignKey(
                        name: "FK_repartidor_documento_repartidor_id_repartidor",
                        column: x => x.id_repartidor,
                        principalTable: "repartidor",
                        principalColumn: "id_repartidor",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "notificacion_central",
                columns: table => new
                {
                    id_notificacion = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_pedido = table.Column<long>(type: "bigint", nullable: true),
                    destinatario = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    canal = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    mensaje = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    id_autor = table.Column<int>(type: "integer", nullable: true),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_notificacion_central", x => x.id_notificacion);
                    table.CheckConstraint("ck_notificacion_central_canal", "canal IN ('whatsapp', 'llamada', 'sms', 'correo')");
                    table.ForeignKey(
                        name: "FK_notificacion_central_Usuarios_id_autor",
                        column: x => x.id_autor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_notificacion_central_pedido_id_pedido",
                        column: x => x.id_pedido,
                        principalTable: "pedido",
                        principalColumn: "id_pedido",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "pedido_historial",
                columns: table => new
                {
                    id_historial = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_pedido = table.Column<long>(type: "bigint", nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    por_central = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_pedido_historial", x => x.id_historial);
                    table.CheckConstraint("ck_pedido_historial_estado", "estado IN ('buscando', 'asignado', 'en-camino', 'entregado', 'cancelado')");
                    table.ForeignKey(
                        name: "FK_pedido_historial_pedido_id_pedido",
                        column: x => x.id_pedido,
                        principalTable: "pedido",
                        principalColumn: "id_pedido",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "pedido_operacion",
                columns: table => new
                {
                    id_pedido = table.Column<long>(type: "bigint", nullable: false),
                    cliente_nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    cliente_telefono = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    cliente_correo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    id_comercio = table.Column<long>(type: "bigint", nullable: true),
                    productos = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    preparacion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    verificado_productos = table.Column<bool>(type: "boolean", nullable: false),
                    verificado_direccion = table.Column<bool>(type: "boolean", nullable: false),
                    verificado_pago = table.Column<bool>(type: "boolean", nullable: false),
                    confirmado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    metodo_pago = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    estado_pago = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "pendiente"),
                    referencia_pago = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    pago_actualizado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cupon = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    descuento = table.Column<int>(type: "integer", nullable: false),
                    liquidado = table.Column<bool>(type: "boolean", nullable: false),
                    liquidado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    entrega_verificada_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    satisfaccion = table.Column<short>(type: "smallint", nullable: true),
                    entrega_completa = table.Column<bool>(type: "boolean", nullable: true),
                    comentario_verificacion = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_pedido_operacion", x => x.id_pedido);
                    table.CheckConstraint("ck_pedido_operacion_descuento", "descuento >= 0");
                    table.CheckConstraint("ck_pedido_operacion_estado_pago", "estado_pago IN ('pendiente', 'pagado', 'fallido', 'reembolsado')");
                    table.CheckConstraint("ck_pedido_operacion_metodo", "metodo_pago IS NULL OR metodo_pago IN ('efectivo', 'transferencia', 'tarjeta', 'digital')");
                    table.CheckConstraint("ck_pedido_operacion_preparacion", "preparacion IS NULL OR preparacion IN ('por_confirmar', 'confirmado', 'preparando', 'listo')");
                    table.CheckConstraint("ck_pedido_operacion_satisfaccion", "satisfaccion IS NULL OR satisfaccion BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "FK_pedido_operacion_comercio_id_comercio",
                        column: x => x.id_comercio,
                        principalTable: "comercio",
                        principalColumn: "id_comercio",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_pedido_operacion_pedido_id_pedido",
                        column: x => x.id_pedido,
                        principalTable: "pedido",
                        principalColumn: "id_pedido",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "reclamo",
                columns: table => new
                {
                    id_reclamo = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_pedido = table.Column<long>(type: "bigint", nullable: true),
                    codigo_pedido = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    cliente_nombre = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    cliente_telefono = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    cliente_correo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    prioridad = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "abierto"),
                    compensacion = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha_resolucion = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reclamo", x => x.id_reclamo);
                    table.CheckConstraint("ck_reclamo_estado", "estado IN ('abierto', 'en_proceso', 'resuelto')");
                    table.CheckConstraint("ck_reclamo_prioridad", "prioridad IN ('alta', 'media', 'baja')");
                    table.CheckConstraint("ck_reclamo_tipo", "tipo IN ('retraso', 'error_pedido', 'producto_danado', 'cobro', 'conducta', 'otro')");
                    table.ForeignKey(
                        name: "FK_reclamo_pedido_id_pedido",
                        column: x => x.id_pedido,
                        principalTable: "pedido",
                        principalColumn: "id_pedido",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "reclamo_nota",
                columns: table => new
                {
                    id_nota = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_reclamo = table.Column<long>(type: "bigint", nullable: false),
                    texto = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    id_autor = table.Column<int>(type: "integer", nullable: true),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reclamo_nota", x => x.id_nota);
                    table.ForeignKey(
                        name: "FK_reclamo_nota_Usuarios_id_autor",
                        column: x => x.id_autor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_reclamo_nota_reclamo_id_reclamo",
                        column: x => x.id_reclamo,
                        principalTable: "reclamo",
                        principalColumn: "id_reclamo",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_bitacora_central_fecha",
                table: "bitacora_central",
                column: "fecha");

            migrationBuilder.CreateIndex(
                name: "IX_bitacora_central_id_autor",
                table: "bitacora_central",
                column: "id_autor");

            migrationBuilder.CreateIndex(
                name: "IX_cliente_central_telefono",
                table: "cliente_central",
                column: "telefono");

            migrationBuilder.CreateIndex(
                name: "IX_cupon_codigo",
                table: "cupon",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_disponibilidad_domiciliario_conectado",
                table: "disponibilidad_domiciliario",
                column: "conectado");

            migrationBuilder.CreateIndex(
                name: "IX_notificacion_central_fecha",
                table: "notificacion_central",
                column: "fecha");

            migrationBuilder.CreateIndex(
                name: "IX_notificacion_central_id_autor",
                table: "notificacion_central",
                column: "id_autor");

            migrationBuilder.CreateIndex(
                name: "IX_notificacion_central_id_pedido",
                table: "notificacion_central",
                column: "id_pedido");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_estado_fecha_creacion",
                table: "pedido",
                columns: new[] { "estado", "fecha_creacion" });

            migrationBuilder.CreateIndex(
                name: "IX_pedido_fecha_creacion",
                table: "pedido",
                column: "fecha_creacion");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_id_cliente_central",
                table: "pedido",
                column: "id_cliente_central");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_id_cliente_estado",
                table: "pedido",
                columns: new[] { "id_cliente", "estado" });

            migrationBuilder.CreateIndex(
                name: "IX_pedido_id_domiciliario_estado",
                table: "pedido",
                columns: new[] { "id_domiciliario", "estado" });

            migrationBuilder.CreateIndex(
                name: "IX_pedido_id_repartidor",
                table: "pedido",
                column: "id_repartidor");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_historial_id_pedido",
                table: "pedido_historial",
                column: "id_pedido");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_operacion_id_comercio",
                table: "pedido_operacion",
                column: "id_comercio");

            migrationBuilder.CreateIndex(
                name: "IX_reclamo_estado",
                table: "reclamo",
                column: "estado");

            migrationBuilder.CreateIndex(
                name: "IX_reclamo_id_pedido",
                table: "reclamo",
                column: "id_pedido");

            migrationBuilder.CreateIndex(
                name: "IX_reclamo_nota_id_autor",
                table: "reclamo_nota",
                column: "id_autor");

            migrationBuilder.CreateIndex(
                name: "IX_reclamo_nota_id_reclamo",
                table: "reclamo_nota",
                column: "id_reclamo");

            migrationBuilder.CreateIndex(
                name: "IX_repartidor_id_usuario",
                table: "repartidor",
                column: "id_usuario",
                unique: true,
                filter: "id_usuario IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_repartidor_documento_id_repartidor_campo",
                table: "repartidor_documento",
                columns: new[] { "id_repartidor", "campo" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "bitacora_central");

            migrationBuilder.DropTable(
                name: "cupon");

            migrationBuilder.DropTable(
                name: "disponibilidad_domiciliario");

            migrationBuilder.DropTable(
                name: "notificacion_central");

            migrationBuilder.DropTable(
                name: "pedido_historial");

            migrationBuilder.DropTable(
                name: "pedido_operacion");

            migrationBuilder.DropTable(
                name: "reclamo_nota");

            migrationBuilder.DropTable(
                name: "repartidor_documento");

            migrationBuilder.DropTable(
                name: "comercio");

            migrationBuilder.DropTable(
                name: "reclamo");

            migrationBuilder.DropTable(
                name: "pedido");

            migrationBuilder.DropTable(
                name: "cliente_central");

            migrationBuilder.DropTable(
                name: "repartidor");
        }
    }
}
