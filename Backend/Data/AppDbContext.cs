using Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Usuarios> Usuarios { get; set; }
    public DbSet<Viaje> Viajes { get; set; }
    public DbSet<ReservaViaje> ReservasViaje => Set<ReservaViaje>();
    public DbSet<Ruta> Rutas { get; set; }
    public DbSet<Mensaje> Mensajes { get; set; }
    public DbSet<Vehiculo> Vehiculos => Set<Vehiculo>();
    public DbSet<Automovil> Automoviles => Set<Automovil>();
    public DbSet<Moto> Motos => Set<Moto>();
    public DbSet<BicicletaElectrica> BicicletasElectricas => Set<BicicletaElectrica>();
    public DbSet<TelefonoUsuario> TelefonosUsuario => Set<TelefonoUsuario>();
    public DbSet<Preferencia> Preferencias => Set<Preferencia>();
    public DbSet<Solicitud> Solicitudes => Set<Solicitud>();
    public DbSet<Calificacion> Calificaciones => Set<Calificacion>();
    public DbSet<IdentidadExterna> IdentidadesExternas => Set<IdentidadExterna>();
    public DbSet<Notificacion> Notificaciones => Set<Notificacion>();
    public DbSet<Reporte> Reportes => Set<Reporte>();
    public DbSet<ReporteEvidencia> ReporteEvidencias => Set<ReporteEvidencia>();
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
