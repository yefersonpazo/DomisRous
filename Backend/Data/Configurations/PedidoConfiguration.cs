using Backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Data.Configurations;

// Pedidos y tablas de la central. Las reglas que valida el servidor se repiten como CHECK para
// que ni un error de programación ni un acceso directo a la base guarden datos imposibles.

internal static class ListaSql
{
    public static string De(IEnumerable<string> valores) => string.Join(", ", valores.Select(v => $"'{v}'"));
}

public sealed class PedidoConfiguration : IEntityTypeConfiguration<Pedido>
{
    public void Configure(EntityTypeBuilder<Pedido> entity)
    {
        entity.ToTable("pedido", t =>
        {
            t.HasCheckConstraint("ck_pedido_estado", $"estado IN ({ListaSql.De(ReglasPedido.Estados)})");
            t.HasCheckConstraint("ck_pedido_tipo", $"tipo IN ({ListaSql.De(ReglasPedido.Tipos)})");
            t.HasCheckConstraint("ck_pedido_tamano", $"tamano IN ({ListaSql.De(ReglasPedido.Tamanos)})");
            t.HasCheckConstraint("ck_pedido_metodo_pago", $"metodo_pago IN ({ListaSql.De(ReglasPedido.MetodosPago)})");
            t.HasCheckConstraint("ck_pedido_origen", $"origen IN ({ListaSql.De(ReglasPedido.Origenes)})");
            t.HasCheckConstraint("ck_pedido_canal", $"canal IN ({ListaSql.De(ReglasPedido.Canales)})");
            t.HasCheckConstraint("ck_pedido_valor_compra",
                $"valor_compra IS NULL OR valor_compra BETWEEN {ReglasPedido.CompraMinima} AND {ReglasPedido.CompraMaxima}");
            t.HasCheckConstraint("ck_pedido_tarifa",
                "distancia_metros >= 0 AND tarifa_envio > 0 AND recargo_compra >= 0 AND tarifa_total = tarifa_envio + recargo_compra");
            t.HasCheckConstraint("ck_pedido_calificacion", "calificacion IS NULL OR calificacion BETWEEN 1 AND 5");
            t.HasCheckConstraint("ck_pedido_telefonos", "recogida_telefono ~ '^3[0-9]{9}$' AND entrega_telefono ~ '^3[0-9]{9}$'");
            // Un usuario no lleva su propio pedido.
            t.HasCheckConstraint("ck_pedido_distintos", "id_domiciliario IS NULL OR id_cliente IS NULL OR id_domiciliario <> id_cliente");
            // Quien pide: o un usuario de la app, o la central.
            t.HasCheckConstraint("ck_pedido_cliente", "id_cliente IS NOT NULL OR origen = 'central'");
        });
        entity.HasKey(p => p.IdPedido);
        entity.Property(p => p.IdPedido).UseIdentityByDefaultColumn();
        entity.Property(p => p.Estado).HasDefaultValue(ReglasPedido.Buscando);

        // Restrict: una cuenta con pedidos no se borra sin decidir qué pasa con su historial.
        entity.HasOne(p => p.Cliente)
            .WithMany()
            .HasForeignKey(p => p.IdCliente)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Restrict);
        entity.HasOne(p => p.Domiciliario)
            .WithMany()
            .HasForeignKey(p => p.IdDomiciliario)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Restrict);
        // La agenda y el equipo de la central se pueden depurar: el pedido conserva las copias.
        entity.HasOne(p => p.ClienteCentral)
            .WithMany()
            .HasForeignKey(p => p.IdClienteCentral)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasOne(p => p.Repartidor)
            .WithMany()
            .HasForeignKey(p => p.IdRepartidor)
            .OnDelete(DeleteBehavior.SetNull);

        entity.HasIndex(p => new { p.IdCliente, p.Estado });
        entity.HasIndex(p => new { p.IdDomiciliario, p.Estado });
        entity.HasIndex(p => p.IdRepartidor);
        entity.HasIndex(p => new { p.Estado, p.FechaCreacion });
        entity.HasIndex(p => p.FechaCreacion);
    }
}

public sealed class PedidoHistorialConfiguration : IEntityTypeConfiguration<PedidoHistorial>
{
    public void Configure(EntityTypeBuilder<PedidoHistorial> entity)
    {
        entity.ToTable("pedido_historial", t =>
            t.HasCheckConstraint("ck_pedido_historial_estado", $"estado IN ({ListaSql.De(ReglasPedido.Estados)})"));
        entity.HasKey(h => h.IdHistorial);
        entity.Property(h => h.IdHistorial).UseIdentityByDefaultColumn();
        entity.HasOne(h => h.Pedido)
            .WithMany(p => p.Historial)
            .HasForeignKey(h => h.IdPedido)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasIndex(h => h.IdPedido);
    }
}

public sealed class PedidoOperacionConfiguration : IEntityTypeConfiguration<PedidoOperacion>
{
    public void Configure(EntityTypeBuilder<PedidoOperacion> entity)
    {
        entity.ToTable("pedido_operacion", t =>
        {
            t.HasCheckConstraint("ck_pedido_operacion_preparacion",
                $"preparacion IS NULL OR preparacion IN ({ListaSql.De(ReglasCentral.Preparaciones)})");
            t.HasCheckConstraint("ck_pedido_operacion_metodo",
                $"metodo_pago IS NULL OR metodo_pago IN ({ListaSql.De(ReglasCentral.MetodosPago)})");
            t.HasCheckConstraint("ck_pedido_operacion_estado_pago",
                $"estado_pago IN ({ListaSql.De(ReglasCentral.EstadosPago)})");
            t.HasCheckConstraint("ck_pedido_operacion_descuento", "descuento >= 0");
            t.HasCheckConstraint("ck_pedido_operacion_satisfaccion", "satisfaccion IS NULL OR satisfaccion BETWEEN 1 AND 5");
        });
        entity.HasKey(o => o.IdPedido);
        entity.Property(o => o.IdPedido).ValueGeneratedNever();
        entity.Property(o => o.EstadoPago).HasDefaultValue(ReglasCentral.PagoPendiente);
        entity.HasOne(o => o.Pedido)
            .WithOne(p => p.Operacion)
            .HasForeignKey<PedidoOperacion>(o => o.IdPedido)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne(o => o.Comercio)
            .WithMany()
            .HasForeignKey(o => o.IdComercio)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasIndex(o => o.IdComercio);
    }
}

public sealed class DisponibilidadDomiciliarioConfiguration : IEntityTypeConfiguration<DisponibilidadDomiciliario>
{
    public void Configure(EntityTypeBuilder<DisponibilidadDomiciliario> entity)
    {
        entity.ToTable("disponibilidad_domiciliario");
        entity.HasKey(d => d.IdUsuario);
        entity.Property(d => d.IdUsuario).ValueGeneratedNever();
        entity.HasOne(d => d.Usuario)
            .WithOne()
            .HasForeignKey<DisponibilidadDomiciliario>(d => d.IdUsuario)
            .HasPrincipalKey<Usuarios>(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasIndex(d => d.Conectado);
    }
}

public sealed class RepartidorConfiguration : IEntityTypeConfiguration<Repartidor>
{
    public void Configure(EntityTypeBuilder<Repartidor> entity)
    {
        entity.ToTable("repartidor", t =>
        {
            t.HasCheckConstraint("ck_repartidor_origen",
                $"origen IN ('{ReglasCentral.OrigenCentral}', '{ReglasCentral.OrigenApp}')");
            t.HasCheckConstraint("ck_repartidor_disponibilidad",
                $"disponibilidad IN ({ListaSql.De(ReglasCentral.Disponibilidades)})");
            t.HasCheckConstraint("ck_repartidor_capacidad", "capacidad BETWEEN 1 AND 5");
            t.HasCheckConstraint("ck_repartidor_edad", "edad IS NULL OR edad BETWEEN 16 AND 99");
            t.HasCheckConstraint("ck_repartidor_telefono", "telefono IS NULL OR telefono ~ '^3[0-9]{9}$'");
            t.HasCheckConstraint("ck_repartidor_cedula", "cedula IS NULL OR cedula ~ '^[0-9]{1,10}$'");
            t.HasCheckConstraint("ck_repartidor_vehiculo",
                $"vehiculo_tipo IS NULL OR vehiculo_tipo IN ({ListaSql.De(ReglasCentral.TiposVehiculo)})");
        });
        entity.HasKey(r => r.IdRepartidor);
        entity.Property(r => r.IdRepartidor).UseIdentityByDefaultColumn();
        entity.Property(r => r.Disponibilidad).HasDefaultValue(ReglasCentral.Desconectado);
        entity.Property(r => r.Capacidad).HasDefaultValue((short)1);

        entity.HasOne(r => r.Usuario)
            .WithMany()
            .HasForeignKey(r => r.IdUsuario)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
        // Un domiciliario de la app aparece una sola vez en el equipo.
        entity.HasIndex(r => r.IdUsuario).IsUnique().HasFilter("id_usuario IS NOT NULL");
    }
}

public sealed class RepartidorDocumentoConfiguration : IEntityTypeConfiguration<RepartidorDocumento>
{
    public void Configure(EntityTypeBuilder<RepartidorDocumento> entity)
    {
        entity.ToTable("repartidor_documento", t =>
            t.HasCheckConstraint("ck_repartidor_documento_campo",
                $"campo IN ({ListaSql.De(ReglasCentral.CamposDocumento)})"));
        entity.HasKey(d => d.IdDocumento);
        entity.Property(d => d.IdDocumento).UseIdentityByDefaultColumn();
        entity.HasOne(d => d.Repartidor)
            .WithMany(r => r.Documentos)
            .HasForeignKey(d => d.IdRepartidor)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasIndex(d => new { d.IdRepartidor, d.Campo }).IsUnique();
    }
}

public sealed class ClienteCentralConfiguration : IEntityTypeConfiguration<ClienteCentral>
{
    public void Configure(EntityTypeBuilder<ClienteCentral> entity)
    {
        entity.ToTable("cliente_central", t =>
            t.HasCheckConstraint("ck_cliente_central_telefono", "telefono IS NULL OR telefono ~ '^3[0-9]{9}$'"));
        entity.HasKey(c => c.IdCliente);
        entity.Property(c => c.IdCliente).UseIdentityByDefaultColumn();
        entity.HasIndex(c => c.Telefono);
    }
}

public sealed class ComercioConfiguration : IEntityTypeConfiguration<Comercio>
{
    public void Configure(EntityTypeBuilder<Comercio> entity)
    {
        entity.ToTable("comercio");
        entity.HasKey(c => c.IdComercio);
        entity.Property(c => c.IdComercio).UseIdentityByDefaultColumn();
    }
}

public sealed class CuponConfiguration : IEntityTypeConfiguration<Cupon>
{
    public void Configure(EntityTypeBuilder<Cupon> entity)
    {
        entity.ToTable("cupon", t =>
        {
            t.HasCheckConstraint("ck_cupon_tipo", $"tipo IN ({ListaSql.De(ReglasCentral.TiposCupon)})");
            t.HasCheckConstraint("ck_cupon_codigo", "codigo ~ '^[A-Z0-9]{4,20}$'");
            t.HasCheckConstraint("ck_cupon_valor",
                "(tipo = 'porcentaje' AND valor BETWEEN 1 AND 100) OR (tipo = 'valor' AND valor >= 500) OR (tipo = 'envio_gratis' AND valor = 0)");
            t.HasCheckConstraint("ck_cupon_usos", "usos >= 0 AND (usos_maximos IS NULL OR usos_maximos >= 1)");
            t.HasCheckConstraint("ck_cupon_minimo", "minimo IS NULL OR minimo >= 0");
            t.HasCheckConstraint("ck_cupon_vigencia", "desde IS NULL OR hasta IS NULL OR hasta >= desde");
        });
        entity.HasKey(c => c.IdCupon);
        entity.Property(c => c.IdCupon).UseIdentityByDefaultColumn();
        entity.HasIndex(c => c.Codigo).IsUnique();
    }
}

public sealed class ReclamoConfiguration : IEntityTypeConfiguration<Reclamo>
{
    public void Configure(EntityTypeBuilder<Reclamo> entity)
    {
        entity.ToTable("reclamo", t =>
        {
            t.HasCheckConstraint("ck_reclamo_tipo", $"tipo IN ({ListaSql.De(ReglasCentral.TiposReclamo)})");
            t.HasCheckConstraint("ck_reclamo_prioridad", $"prioridad IN ({ListaSql.De(ReglasCentral.Prioridades)})");
            t.HasCheckConstraint("ck_reclamo_estado", $"estado IN ({ListaSql.De(ReglasCentral.EstadosReclamo)})");
        });
        entity.HasKey(r => r.IdReclamo);
        entity.Property(r => r.IdReclamo).UseIdentityByDefaultColumn();
        entity.Property(r => r.Estado).HasDefaultValue(ReglasCentral.ReclamoAbierto);
        entity.HasOne(r => r.Pedido)
            .WithMany()
            .HasForeignKey(r => r.IdPedido)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasIndex(r => r.Estado);
        entity.HasIndex(r => r.IdPedido);
    }
}

public sealed class ReclamoNotaConfiguration : IEntityTypeConfiguration<ReclamoNota>
{
    public void Configure(EntityTypeBuilder<ReclamoNota> entity)
    {
        entity.ToTable("reclamo_nota");
        entity.HasKey(n => n.IdNota);
        entity.Property(n => n.IdNota).UseIdentityByDefaultColumn();
        entity.HasOne(n => n.Reclamo)
            .WithMany(r => r.Notas)
            .HasForeignKey(n => n.IdReclamo)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne(n => n.Autor)
            .WithMany()
            .HasForeignKey(n => n.IdAutor)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class NotificacionCentralConfiguration : IEntityTypeConfiguration<NotificacionCentral>
{
    public void Configure(EntityTypeBuilder<NotificacionCentral> entity)
    {
        entity.ToTable("notificacion_central", t =>
            t.HasCheckConstraint("ck_notificacion_central_canal",
                $"canal IN ({ListaSql.De(ReglasCentral.CanalesContacto)})"));
        entity.HasKey(n => n.IdNotificacion);
        entity.Property(n => n.IdNotificacion).UseIdentityByDefaultColumn();
        entity.HasOne(n => n.Pedido)
            .WithMany()
            .HasForeignKey(n => n.IdPedido)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasOne(n => n.Autor)
            .WithMany()
            .HasForeignKey(n => n.IdAutor)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasIndex(n => n.Fecha);
    }
}

public sealed class BitacoraCentralConfiguration : IEntityTypeConfiguration<BitacoraCentral>
{
    public void Configure(EntityTypeBuilder<BitacoraCentral> entity)
    {
        entity.ToTable("bitacora_central");
        entity.HasKey(b => b.IdBitacora);
        entity.Property(b => b.IdBitacora).UseIdentityByDefaultColumn();
        entity.HasOne(b => b.Autor)
            .WithMany()
            .HasForeignKey(b => b.IdAutor)
            .HasPrincipalKey(u => u.IdPersonas)
            .OnDelete(DeleteBehavior.SetNull);
        entity.HasIndex(b => b.Fecha);
    }
}
