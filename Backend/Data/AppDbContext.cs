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

    // Domicilios.
    public DbSet<Pedido> Pedidos => Set<Pedido>();
    public DbSet<PedidoHistorial> PedidosHistorial => Set<PedidoHistorial>();
    public DbSet<PedidoOperacion> PedidosOperacion => Set<PedidoOperacion>();
    public DbSet<DisponibilidadDomiciliario> DisponibilidadesDomiciliario => Set<DisponibilidadDomiciliario>();

    // Central de domicilios.
    public DbSet<Repartidor> Repartidores => Set<Repartidor>();
    public DbSet<RepartidorDocumento> RepartidorDocumentos => Set<RepartidorDocumento>();
    public DbSet<ClienteCentral> ClientesCentral => Set<ClienteCentral>();
    public DbSet<Comercio> Comercios => Set<Comercio>();
    public DbSet<Cupon> Cupones => Set<Cupon>();
    public DbSet<Reclamo> Reclamos => Set<Reclamo>();
    public DbSet<ReclamoNota> ReclamoNotas => Set<ReclamoNota>();
    public DbSet<NotificacionCentral> NotificacionesCentral => Set<NotificacionCentral>();
    public DbSet<BitacoraCentral> BitacoraCentral => Set<BitacoraCentral>();
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
