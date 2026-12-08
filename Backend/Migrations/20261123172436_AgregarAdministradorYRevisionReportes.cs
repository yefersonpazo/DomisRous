using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class AgregarAdministradorYRevisionReportes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "es_administrador",
                table: "Usuarios",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "id_revisor",
                table: "reporte",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nota_revision",
                table: "reporte",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_reporte_id_revisor",
                table: "reporte",
                column: "id_revisor");

            migrationBuilder.AddForeignKey(
                name: "FK_reporte_Usuarios_id_revisor",
                table: "reporte",
                column: "id_revisor",
                principalTable: "Usuarios",
                principalColumn: "IdPersonas",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_reporte_Usuarios_id_revisor",
                table: "reporte");

            migrationBuilder.DropIndex(
                name: "IX_reporte_id_revisor",
                table: "reporte");

            migrationBuilder.DropColumn(
                name: "es_administrador",
                table: "Usuarios");

            migrationBuilder.DropColumn(
                name: "id_revisor",
                table: "reporte");

            migrationBuilder.DropColumn(
                name: "nota_revision",
                table: "reporte");
        }
    }
}
