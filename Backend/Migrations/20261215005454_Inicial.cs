using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ruta",
                columns: table => new
                {
                    id_ruta = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    origen = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    destino = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    lat_origen = table.Column<decimal>(type: "numeric(9,6)", nullable: false),
                    lon_origen = table.Column<decimal>(type: "numeric(9,6)", nullable: false),
                    lat_destino = table.Column<decimal>(type: "numeric(9,6)", nullable: false),
                    lon_destino = table.Column<decimal>(type: "numeric(9,6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ruta", x => x.id_ruta);
                });

            migrationBuilder.CreateTable(
                name: "Usuarios",
                columns: table => new
                {
                    IdPersonas = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Cedula = table.Column<string>(type: "text", nullable: false),
                    PrimerNombre = table.Column<string>(type: "text", nullable: false),
                    SegundoNombre = table.Column<string>(type: "text", nullable: false),
                    PrimerApellido = table.Column<string>(type: "text", nullable: false),
                    SegundoApellido = table.Column<string>(type: "text", nullable: false),
                    Edad = table.Column<int>(type: "integer", nullable: false),
                    Correo = table.Column<string>(type: "text", nullable: false),
                    Contrasena = table.Column<string>(type: "text", nullable: false),
                    rol = table.Column<string>(type: "text", nullable: false),
                    ocupacion = table.Column<string>(type: "text", nullable: false),
                    foto_perfil = table.Column<string>(type: "text", nullable: true),
                    descripcion = table.Column<string>(type: "text", nullable: true),
                    es_administrador = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    fechaderegistro = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Usuarios", x => x.IdPersonas);
                });

            migrationBuilder.CreateTable(
                name: "identidad_externa",
                columns: table => new
                {
                    id_identidad = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    proveedor = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    sub = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    fecha_vinculacion = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_identidad_externa", x => x.id_identidad);
                    table.ForeignKey(
                        name: "FK_identidad_externa_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Mensajes",
                columns: table => new
                {
                    IdMensaje = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    IdEmisor = table.Column<int>(type: "integer", nullable: false),
                    IdReceptor = table.Column<int>(type: "integer", nullable: false),
                    Contenido = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    FechaHora = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Leido = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Mensajes", x => x.IdMensaje);
                    table.ForeignKey(
                        name: "FK_Mensajes_Usuarios_IdEmisor",
                        column: x => x.IdEmisor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Mensajes_Usuarios_IdReceptor",
                        column: x => x.IdReceptor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "notificacion",
                columns: table => new
                {
                    id_notificacion = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    tipo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    id_viaje = table.Column<long>(type: "bigint", nullable: true),
                    id_actor = table.Column<int>(type: "integer", nullable: true),
                    origen = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    destino = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    fecha = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    leida = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_notificacion", x => x.id_notificacion);
                    table.CheckConstraint("ck_notificacion_tipo", "tipo IN ('reserva-cancelada', 'viaje-cancelado')");
                    table.ForeignKey(
                        name: "FK_notificacion_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "preferencia",
                columns: table => new
                {
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    prioridad_costo = table.Column<short>(type: "smallint", nullable: true),
                    prioridad_tiempo = table.Column<short>(type: "smallint", nullable: true),
                    preferir_compartir = table.Column<bool>(type: "boolean", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_preferencia", x => x.id_usuario);
                    table.ForeignKey(
                        name: "FK_preferencia_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "reporte",
                columns: table => new
                {
                    id_reporte = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_viaje = table.Column<long>(type: "bigint", nullable: false),
                    id_reportador = table.Column<int>(type: "integer", nullable: false),
                    id_reportado = table.Column<int>(type: "integer", nullable: false),
                    rol_reportado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    motivo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "pendiente"),
                    origen = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    destino = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    fecha_viaje = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    fecha_creacion = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    id_revisor = table.Column<int>(type: "integer", nullable: true),
                    nota_revision = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reporte", x => x.id_reporte);
                    table.CheckConstraint("ck_reporte_distintos", "id_reportador <> id_reportado");
                    table.CheckConstraint("ck_reporte_estado", "estado IN ('pendiente', 'en_revision', 'resuelto', 'rechazado', 'archivado')");
                    table.CheckConstraint("ck_reporte_motivo", "motivo IN ('irrespetuoso', 'acoso', 'conduccion-imprudente', 'incumple-condiciones', 'dano-vehiculo', 'no-asistio', 'cancelacion-reiterada', 'informacion-falsa', 'sustancias', 'otro')");
                    table.CheckConstraint("ck_reporte_rol", "rol_reportado IN ('conductor', 'pasajero')");
                    table.ForeignKey(
                        name: "FK_reporte_Usuarios_id_reportado",
                        column: x => x.id_reportado,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_reporte_Usuarios_id_reportador",
                        column: x => x.id_reportador,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_reporte_Usuarios_id_revisor",
                        column: x => x.id_revisor,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "telefono_usuario",
                columns: table => new
                {
                    id_telefono = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    telefono = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_telefono_usuario", x => x.id_telefono);
                    table.ForeignKey(
                        name: "FK_telefono_usuario_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vehiculo",
                columns: table => new
                {
                    id_vehiculo = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    marca = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    tipo = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    modelo = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    capacidad = table.Column<int>(type: "integer", nullable: false),
                    foto_frontal = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    foto_lateral = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    estado_verificacion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "pendiente"),
                    nota_verificacion = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    id_verificador = table.Column<int>(type: "integer", nullable: true),
                    fecha_verificacion = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    fecha_registro = table.Column<DateTime>(type: "timestamp without time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehiculo", x => x.id_vehiculo);
                    table.CheckConstraint("ck_vehiculo_estado_verificacion", "estado_verificacion IN ('pendiente', 'aprobado', 'rechazado')");
                    table.CheckConstraint("ck_vehiculo_tipo", "tipo IN ('automovil', 'moto', 'bicicleta_electrica')");
                    table.ForeignKey(
                        name: "FK_vehiculo_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vehiculo_Usuarios_id_verificador",
                        column: x => x.id_verificador,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "viaje",
                columns: table => new
                {
                    id_viaje = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    IdUsuario = table.Column<int>(type: "integer", nullable: false),
                    id_ruta = table.Column<long>(type: "bigint", nullable: true),
                    origen = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    destino = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    punto_encuentro = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    informacion_adicional = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    fecha_hora_salida = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    costo = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                    cupos_disponibles = table.Column<int>(type: "integer", nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_viaje", x => x.id_viaje);
                    table.ForeignKey(
                        name: "FK_viaje_Usuarios_IdUsuario",
                        column: x => x.IdUsuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_viaje_ruta_id_ruta",
                        column: x => x.id_ruta,
                        principalTable: "ruta",
                        principalColumn: "id_ruta",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "reporte_evidencia",
                columns: table => new
                {
                    id_evidencia = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_reporte = table.Column<long>(type: "bigint", nullable: false),
                    ruta = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    content_type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reporte_evidencia", x => x.id_evidencia);
                    table.ForeignKey(
                        name: "FK_reporte_evidencia_reporte_id_reporte",
                        column: x => x.id_reporte,
                        principalTable: "reporte",
                        principalColumn: "id_reporte",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "automovil",
                columns: table => new
                {
                    id_vehiculo = table.Column<long>(type: "bigint", nullable: false),
                    numero_puertas = table.Column<short>(type: "smallint", nullable: false),
                    placa = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    foto_placa = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    foto_licencia = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    doc_tecnomecanica = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    doc_soat = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_automovil", x => x.id_vehiculo);
                    table.CheckConstraint("ck_automovil_numero_puertas", "numero_puertas IN (2, 3, 4, 5)");
                    table.ForeignKey(
                        name: "FK_automovil_vehiculo_id_vehiculo",
                        column: x => x.id_vehiculo,
                        principalTable: "vehiculo",
                        principalColumn: "id_vehiculo",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "bicicleta_electrica",
                columns: table => new
                {
                    id_vehiculo = table.Column<long>(type: "bigint", nullable: false),
                    numero_serie = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    velocidad_maxima = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    capacidad_peso = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    capacidad_vehicular = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    casco = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    chaleco = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    luces = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bicicleta_electrica", x => x.id_vehiculo);
                    table.CheckConstraint("ck_bicicleta_electrica_capacidad_peso", "capacidad_peso > 0");
                    table.CheckConstraint("ck_bicicleta_electrica_velocidad_maxima", "velocidad_maxima > 0");
                    table.ForeignKey(
                        name: "FK_bicicleta_electrica_vehiculo_id_vehiculo",
                        column: x => x.id_vehiculo,
                        principalTable: "vehiculo",
                        principalColumn: "id_vehiculo",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "moto",
                columns: table => new
                {
                    id_vehiculo = table.Column<long>(type: "bigint", nullable: false),
                    modalidad = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    placa = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    foto_placa = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    foto_licencia = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    doc_tecnomecanica = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    doc_soat = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_moto", x => x.id_vehiculo);
                    table.ForeignKey(
                        name: "FK_moto_vehiculo_id_vehiculo",
                        column: x => x.id_vehiculo,
                        principalTable: "vehiculo",
                        principalColumn: "id_vehiculo",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "reserva_viaje",
                columns: table => new
                {
                    id_reserva = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_viaje = table.Column<long>(type: "bigint", nullable: false),
                    id_pasajero = table.Column<int>(type: "integer", nullable: false),
                    fecha_reserva = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reserva_viaje", x => x.id_reserva);
                    table.ForeignKey(
                        name: "FK_reserva_viaje_Usuarios_id_pasajero",
                        column: x => x.id_pasajero,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_reserva_viaje_viaje_id_viaje",
                        column: x => x.id_viaje,
                        principalTable: "viaje",
                        principalColumn: "id_viaje",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "solicitud",
                columns: table => new
                {
                    id_solicitud = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_usuario = table.Column<int>(type: "integer", nullable: false),
                    id_ruta = table.Column<long>(type: "bigint", nullable: false),
                    fecha_hora = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    hora_limite = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    presupuesto = table.Column<decimal>(type: "numeric(10,2)", nullable: true),
                    compartir = table.Column<bool>(type: "boolean", nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "pendiente"),
                    id_viaje = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_solicitud", x => x.id_solicitud);
                    table.ForeignKey(
                        name: "FK_solicitud_Usuarios_id_usuario",
                        column: x => x.id_usuario,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_solicitud_ruta_id_ruta",
                        column: x => x.id_ruta,
                        principalTable: "ruta",
                        principalColumn: "id_ruta",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_solicitud_viaje_id_viaje",
                        column: x => x.id_viaje,
                        principalTable: "viaje",
                        principalColumn: "id_viaje",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "calificacion",
                columns: table => new
                {
                    id_calificacion = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    id_reserva = table.Column<long>(type: "bigint", nullable: false),
                    id_evaluador = table.Column<int>(type: "integer", nullable: false),
                    id_evaluado = table.Column<int>(type: "integer", nullable: false),
                    puntuacion = table.Column<short>(type: "smallint", nullable: false),
                    comentario = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_calificacion", x => x.id_calificacion);
                    table.CheckConstraint("CK_calificacion_puntuacion", "\"puntuacion\" BETWEEN 1 AND 5");
                    table.ForeignKey(
                        name: "FK_calificacion_Usuarios_id_evaluado",
                        column: x => x.id_evaluado,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_calificacion_Usuarios_id_evaluador",
                        column: x => x.id_evaluador,
                        principalTable: "Usuarios",
                        principalColumn: "IdPersonas",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_calificacion_reserva_viaje_id_reserva",
                        column: x => x.id_reserva,
                        principalTable: "reserva_viaje",
                        principalColumn: "id_reserva",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_bicicleta_electrica_numero_serie",
                table: "bicicleta_electrica",
                column: "numero_serie",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_calificacion_id_evaluado",
                table: "calificacion",
                column: "id_evaluado");

            migrationBuilder.CreateIndex(
                name: "IX_calificacion_id_evaluador",
                table: "calificacion",
                column: "id_evaluador");

            migrationBuilder.CreateIndex(
                name: "IX_calificacion_id_reserva",
                table: "calificacion",
                column: "id_reserva");

            migrationBuilder.CreateIndex(
                name: "IX_identidad_externa_id_usuario",
                table: "identidad_externa",
                column: "id_usuario");

            migrationBuilder.CreateIndex(
                name: "IX_identidad_externa_proveedor_sub",
                table: "identidad_externa",
                columns: new[] { "proveedor", "sub" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Mensajes_IdEmisor",
                table: "Mensajes",
                column: "IdEmisor");

            migrationBuilder.CreateIndex(
                name: "IX_Mensajes_IdReceptor",
                table: "Mensajes",
                column: "IdReceptor");

            migrationBuilder.CreateIndex(
                name: "IX_notificacion_id_usuario_leida",
                table: "notificacion",
                columns: new[] { "id_usuario", "leida" });

            migrationBuilder.CreateIndex(
                name: "IX_reporte_estado",
                table: "reporte",
                column: "estado");

            migrationBuilder.CreateIndex(
                name: "IX_reporte_id_reportado",
                table: "reporte",
                column: "id_reportado");

            migrationBuilder.CreateIndex(
                name: "IX_reporte_id_reportador",
                table: "reporte",
                column: "id_reportador");

            migrationBuilder.CreateIndex(
                name: "IX_reporte_id_revisor",
                table: "reporte",
                column: "id_revisor");

            migrationBuilder.CreateIndex(
                name: "IX_reporte_id_viaje_id_reportador_id_reportado",
                table: "reporte",
                columns: new[] { "id_viaje", "id_reportador", "id_reportado" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_reporte_evidencia_id_reporte",
                table: "reporte_evidencia",
                column: "id_reporte");

            migrationBuilder.CreateIndex(
                name: "IX_reserva_viaje_id_pasajero_estado",
                table: "reserva_viaje",
                columns: new[] { "id_pasajero", "estado" },
                unique: true,
                filter: "\"estado\" = 'activa'");

            migrationBuilder.CreateIndex(
                name: "IX_reserva_viaje_id_viaje_id_pasajero",
                table: "reserva_viaje",
                columns: new[] { "id_viaje", "id_pasajero" },
                unique: true,
                filter: "\"estado\" = 'activa'");

            migrationBuilder.CreateIndex(
                name: "IX_solicitud_estado",
                table: "solicitud",
                column: "estado");

            migrationBuilder.CreateIndex(
                name: "IX_solicitud_id_ruta",
                table: "solicitud",
                column: "id_ruta");

            migrationBuilder.CreateIndex(
                name: "IX_solicitud_id_usuario",
                table: "solicitud",
                column: "id_usuario");

            migrationBuilder.CreateIndex(
                name: "IX_solicitud_id_viaje",
                table: "solicitud",
                column: "id_viaje");

            migrationBuilder.CreateIndex(
                name: "IX_telefono_usuario_id_usuario_telefono",
                table: "telefono_usuario",
                columns: new[] { "id_usuario", "telefono" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_vehiculo_estado_verificacion",
                table: "vehiculo",
                column: "estado_verificacion");

            migrationBuilder.CreateIndex(
                name: "IX_vehiculo_id_usuario",
                table: "vehiculo",
                column: "id_usuario");

            migrationBuilder.CreateIndex(
                name: "IX_vehiculo_id_verificador",
                table: "vehiculo",
                column: "id_verificador");

            migrationBuilder.CreateIndex(
                name: "IX_viaje_id_ruta",
                table: "viaje",
                column: "id_ruta");

            migrationBuilder.CreateIndex(
                name: "IX_viaje_IdUsuario",
                table: "viaje",
                column: "IdUsuario");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "automovil");

            migrationBuilder.DropTable(
                name: "bicicleta_electrica");

            migrationBuilder.DropTable(
                name: "calificacion");

            migrationBuilder.DropTable(
                name: "identidad_externa");

            migrationBuilder.DropTable(
                name: "Mensajes");

            migrationBuilder.DropTable(
                name: "moto");

            migrationBuilder.DropTable(
                name: "notificacion");

            migrationBuilder.DropTable(
                name: "preferencia");

            migrationBuilder.DropTable(
                name: "reporte_evidencia");

            migrationBuilder.DropTable(
                name: "solicitud");

            migrationBuilder.DropTable(
                name: "telefono_usuario");

            migrationBuilder.DropTable(
                name: "reserva_viaje");

            migrationBuilder.DropTable(
                name: "vehiculo");

            migrationBuilder.DropTable(
                name: "reporte");

            migrationBuilder.DropTable(
                name: "viaje");

            migrationBuilder.DropTable(
                name: "Usuarios");

            migrationBuilder.DropTable(
                name: "ruta");
        }
    }
}
