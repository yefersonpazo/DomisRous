using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

/// <summary>
/// Rol de administrador (moderación). La comprobación se hace contra la base en cada
/// petición, no contra la sesión: quitar el rol surte efecto de inmediato.
/// </summary>
public static class Administracion
{
    public static Task<bool> EsAdministradorAsync(AppDbContext db, int idUsuario, CancellationToken ct = default) =>
        idUsuario <= 0
            ? Task.FromResult(false)
            : db.Usuarios.AsNoTracking().AnyAsync(u => u.IdPersonas == idUsuario && u.EsAdministrador, ct);
}

/// <summary>
/// Concede o retira el rol desde la línea de comandos (única vía, a propósito: ninguna ruta
/// de la API puede darse a sí misma el rol). Se ejecuta con:
/// dotnet run --project Backend/Backend.csproj -- --hacer-administrador correo@dominio
/// dotnet run --project Backend/Backend.csproj -- --quitar-administrador correo@dominio
/// </summary>
public static class GestionAdministradores
{
    public const string ArgumentoConceder = "--hacer-administrador";
    public const string ArgumentoRetirar = "--quitar-administrador";

    public static bool Solicitado(string[] args) =>
        args.Contains(ArgumentoConceder) || args.Contains(ArgumentoRetirar);

    public static async Task<int> EjecutarAsync(IServiceProvider servicios, string[] args)
    {
        var conceder = args.Contains(ArgumentoConceder);
        var indice = Array.IndexOf(args, conceder ? ArgumentoConceder : ArgumentoRetirar);
        var correo = indice >= 0 && indice + 1 < args.Length ? args[indice + 1].Trim() : "";
        if (correo.Length == 0)
        {
            Console.Error.WriteLine("Indica el correo de la cuenta después del argumento.");
            return 2;
        }

        using var scope = servicios.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Correo.ToLower() == correo.ToLower());
        if (usuario is null)
        {
            Console.Error.WriteLine("No existe una cuenta con ese correo.");
            return 1;
        }

        usuario.EsAdministrador = conceder;
        await db.SaveChangesAsync();
        Console.WriteLine(conceder
            ? $"La cuenta {usuario.IdPersonas} ahora es administradora."
            : $"La cuenta {usuario.IdPersonas} ya no es administradora.");
        return 0;
    }
}
