using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class AgregarReportes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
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
                    fecha_actualizacion = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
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
                name: "IX_reporte_id_viaje_id_reportador_id_reportado",
                table: "reporte",
                columns: new[] { "id_viaje", "id_reportador", "id_reportado" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_reporte_evidencia_id_reporte",
                table: "reporte_evidencia",
                column: "id_reporte");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reporte_evidencia");

            migrationBuilder.DropTable(
                name: "reporte");
        }
    }
}
