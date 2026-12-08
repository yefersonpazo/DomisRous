using Backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Data.Configurations;

public sealed class NotificacionConfiguration : IEntityTypeConfiguration<Notificacion>
{
    public void Configure(EntityTypeBuilder<Notificacion> entity)
    {
        entity.ToTable("notificacion", tabla =>
            tabla.HasCheckConstraint(
                "ck_notificacion_tipo",
                $"tipo IN ('{Notificacion.TipoReservaCancelada}', '{Notificacion.TipoViajeCancelado}')"));
        entity.HasKey(n => n.IdNotificacion);
        entity.Property(n => n.IdNotificacion).UseIdentityByDefaultColumn();
        entity.Property(n => n.Tipo).HasMaxLength(40).IsRequired();
        entity.Property(n => n.Origen).HasMaxLength(200);
        entity.Property(n => n.Destino).HasMaxLength(200);
        entity.Property(n => n.Leida).HasDefaultValue(false);

        // Al borrar el usuario se borran sus avisos.
        entity.HasOne(n => n.Usuario)
            .WithMany()
            .HasForeignKey(n => n.IdUsuario)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Cascade);

        // La consulta habitual: avisos sin leer de un usuario.
        entity.HasIndex(n => new { n.IdUsuario, n.Leida });
    }
}
