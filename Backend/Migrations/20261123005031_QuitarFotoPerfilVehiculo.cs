using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <summary>
    /// Deja una sola foto de perfil: la del usuario (Usuarios.foto_perfil). Antes de
    /// borrar vehiculo.foto_perfil hay que copiarla al usuario con
    /// <c>dotnet run --project Backend/Backend.csproj -- --copiar-fotos-perfil</c>
    /// (los archivos están en otro bucket, algo que SQL no puede hacer). Si
    /// queda alguna sin copiar, la migración falla y no borra nada.
    /// </summary>
    public partial class QuitarFotoPerfilVehiculo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Misma condición que CopiaFotosPerfilVehiculo: usuarios sin foto propia cuyo
            // vehículo sí la tiene.
            migrationBuilder.Sql("""
                DO $$
                DECLARE pendientes integer;
                BEGIN
                    SELECT count(DISTINCT v.id_usuario) INTO pendientes
                    FROM vehiculo v
                    JOIN "Usuarios" u ON u."IdPersonas" = v.id_usuario
                    WHERE (u.foto_perfil IS NULL OR btrim(u.foto_perfil) = '')
                      AND v.foto_perfil IS NOT NULL AND btrim(v.foto_perfil) <> '';
                    IF pendientes > 0 THEN
                        RAISE EXCEPTION 'Hay % usuarios con la foto de perfil solo en su vehículo. Ejecuta antes: dotnet run --project Backend/Backend.csproj -- --copiar-fotos-perfil', pendientes;
                    END IF;
                END $$;
                """);

            migrationBuilder.DropColumn(
                name: "foto_perfil",
                table: "vehiculo");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "foto_perfil",
                table: "vehiculo",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }
    }
}
