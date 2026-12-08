using Backend.Models;
using Backend.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Data.Configurations;

public sealed class VehiculoConfiguration : IEntityTypeConfiguration<Vehiculo>
{
    public void Configure(EntityTypeBuilder<Vehiculo> entity)
    {
        entity.UseTptMappingStrategy();
        entity.ToTable("vehiculo", table =>
        {
            table.HasCheckConstraint("ck_vehiculo_tipo", TiposVehiculo.SqlCheck);
            table.HasCheckConstraint(
                "ck_vehiculo_estado_verificacion",
                $"estado_verificacion IN ({string.Join(", ", VerificacionVehiculo.Estados.Select(e => $"'{e}'"))})");
        });
        entity.HasKey(v => v.IdVehiculo);

        entity.Property(v => v.IdVehiculo).HasColumnName("id_vehiculo");
        entity.Property(v => v.IdUsuario).HasColumnName("id_usuario");
        entity.Property(v => v.Tipo).HasColumnName("tipo").HasMaxLength(30).IsRequired();
        entity.Property(v => v.Marca).HasColumnName("marca").HasMaxLength(100).IsRequired(false);
        entity.Property(v => v.Modelo).HasColumnName("modelo").HasMaxLength(50).IsRequired();
        entity.Property(v => v.Capacidad).HasColumnName("capacidad");
        entity.Property(v => v.FotoFrontal).HasColumnName("foto_frontal").HasMaxLength(500);
        entity.Property(v => v.FotoLateral).HasColumnName("foto_lateral").HasMaxLength(500);

        entity.HasOne(v => v.Usuario)
            .WithMany(u => u.Vehiculos)
            .HasForeignKey(v => v.IdUsuario)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Restrict);

        entity.Property(v => v.EstadoVerificacion).HasColumnName("estado_verificacion").HasMaxLength(20)
            .IsRequired().HasDefaultValue(VerificacionVehiculo.Pendiente);
        entity.Property(v => v.NotaVerificacion).HasColumnName("nota_verificacion")
            .HasMaxLength(VerificacionVehiculo.MaxNota);
        entity.Property(v => v.IdVerificador).HasColumnName("id_verificador");
        entity.Property(v => v.FechaVerificacion).HasColumnName("fecha_verificacion");
        entity.Property(v => v.FechaRegistro).HasColumnName("fecha_registro");
        // La cola de revisión filtra por estado.
        entity.HasIndex(v => v.EstadoVerificacion);

        // Si se borra el administrador, la verificación se conserva sin revisor.
        entity.HasOne(v => v.Verificador)
            .WithMany()
            .HasForeignKey(v => v.IdVerificador)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
