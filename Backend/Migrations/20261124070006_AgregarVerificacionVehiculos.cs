using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class AgregarVerificacionVehiculos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "estado_verificacion",
                table: "vehiculo",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "pendiente");

            migrationBuilder.AddColumn<DateTime>(
                name: "fecha_registro",
                table: "vehiculo",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "fecha_verificacion",
                table: "vehiculo",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "id_verificador",
                table: "vehiculo",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nota_verificacion",
                table: "vehiculo",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            // Los vehículos registrados antes de existir la verificación quedan aprobados para no
            // dejar sin conducir (ni ocultar los viajes publicados de) quienes ya conducían. Un
            // administrador puede revisarlos en la pestaña «Aprobados» y retirarles el acceso.
            // Los vehículos nuevos usan el valor por defecto: pendiente.
            migrationBuilder.Sql(
                "UPDATE vehiculo SET estado_verificacion = 'aprobado', " +
                "nota_verificacion = 'Aprobado automáticamente: registrado antes de la verificación de conductores.';");

            migrationBuilder.CreateIndex(
                name: "IX_vehiculo_estado_verificacion",
                table: "vehiculo",
                column: "estado_verificacion");

            migrationBuilder.CreateIndex(
                name: "IX_vehiculo_id_verificador",
                table: "vehiculo",
                column: "id_verificador");

            migrationBuilder.AddCheckConstraint(
                name: "ck_vehiculo_estado_verificacion",
                table: "vehiculo",
                sql: "estado_verificacion IN ('pendiente', 'aprobado', 'rechazado')");

            migrationBuilder.AddForeignKey(
                name: "FK_vehiculo_Usuarios_id_verificador",
                table: "vehiculo",
                column: "id_verificador",
                principalTable: "Usuarios",
                principalColumn: "IdPersonas",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_vehiculo_Usuarios_id_verificador",
                table: "vehiculo");

            migrationBuilder.DropIndex(
                name: "IX_vehiculo_estado_verificacion",
                table: "vehiculo");

            migrationBuilder.DropIndex(
                name: "IX_vehiculo_id_verificador",
                table: "vehiculo");

            migrationBuilder.DropCheckConstraint(
                name: "ck_vehiculo_estado_verificacion",
                table: "vehiculo");

            migrationBuilder.DropColumn(
                name: "estado_verificacion",
                table: "vehiculo");

            migrationBuilder.DropColumn(
                name: "fecha_registro",
                table: "vehiculo");

            migrationBuilder.DropColumn(
                name: "fecha_verificacion",
                table: "vehiculo");

            migrationBuilder.DropColumn(
                name: "id_verificador",
                table: "vehiculo");

            migrationBuilder.DropColumn(
                name: "nota_verificacion",
                table: "vehiculo");
        }
    }
}
