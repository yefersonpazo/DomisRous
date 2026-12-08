using Backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Data.Configurations;

public sealed class ReporteConfiguration : IEntityTypeConfiguration<Reporte>
{
    public void Configure(EntityTypeBuilder<Reporte> entity)
    {
        entity.ToTable("reporte", t =>
        {
            t.HasCheckConstraint("ck_reporte_estado", $"estado IN ({Lista(Reporte.Estados)})");
            t.HasCheckConstraint("ck_reporte_motivo", $"motivo IN ({Lista(MotivosReporte.Codigos)})");
            t.HasCheckConstraint("ck_reporte_rol",
                $"rol_reportado IN ('{Reporte.RolConductor}', '{Reporte.RolPasajero}')");
            t.HasCheckConstraint("ck_reporte_distintos", "id_reportador <> id_reportado");
        });
        entity.HasKey(r => r.IdReporte);
        entity.Property(r => r.IdReporte).UseIdentityByDefaultColumn();
        entity.Property(r => r.Estado).HasDefaultValue(Reporte.EstadoPendiente);

        // Restrict: un usuario con reportes no se borra sin que soporte decida qué hacer con ellos.
        entity.HasOne(r => r.Reportador)
            .WithMany()
            .HasForeignKey(r => r.IdReportador)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Restrict);
        entity.HasOne(r => r.Reportado)
            .WithMany()
            .HasForeignKey(r => r.IdReportado)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Restrict);

        // Un solo reporte por viaje y pareja reportador-reportado.
        entity.HasIndex(r => new { r.IdViaje, r.IdReportador, r.IdReportado }).IsUnique();
        entity.HasIndex(r => r.Estado);
        entity.HasIndex(r => r.IdReportado);

        entity.HasOne(r => r.Revisor)
            .WithMany()
            .HasForeignKey(r => r.IdRevisor)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
    }

    private static string Lista(IEnumerable<string> valores) =>
        string.Join(", ", valores.Select(v => $"'{v}'"));
}

public sealed class ReporteEvidenciaConfiguration : IEntityTypeConfiguration<ReporteEvidencia>
{
    public void Configure(EntityTypeBuilder<ReporteEvidencia> entity)
    {
        entity.ToTable("reporte_evidencia");
        entity.HasKey(e => e.IdEvidencia);
        entity.Property(e => e.IdEvidencia).UseIdentityByDefaultColumn();

        entity.HasOne(e => e.Reporte)
            .WithMany(r => r.Evidencias)
            .HasForeignKey(e => e.IdReporte)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
