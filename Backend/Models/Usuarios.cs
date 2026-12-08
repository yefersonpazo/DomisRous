using Microsoft.EntityFrameworkCore.Metadata.Internal;
using System.ComponentModel.DataAnnotations;

namespace Backend.Models
{
    public class Usuarios
    {
        [Key]
        public int IdPersonas { get; set; }
        public string Cedula { get; set; }
        public string PrimerNombre { get; set; }
        public string SegundoNombre { get; set; }
        public string PrimerApellido { get; set; }
        public string SegundoApellido { get; set; }
        public int Edad { get; set; }
        public string Correo { get; set; }
        public string Contrasena { get; set; }
        public string rol { get; set; }
        public string ocupacion { get; set; }

        /// <summary>URL pública de la foto de perfil (columna text); null si no tiene.</summary>
        public string? FotoPerfil { get; set; }

        /// <summary>Descripción breve del perfil (máx. 160 caracteres); null si no tiene.</summary>
        public string? Descripcion { get; set; }

        /// <summary>
        /// Puede moderar (reportes y, más adelante, comprobantes de conductores). Es independiente de
        /// <see cref="rol"/>, que solo describe cómo viaja. Solo se concede con el comando
        /// --hacer-administrador; ninguna ruta de la API lo modifica.
        /// </summary>
        public bool EsAdministrador { get; set; }
        public DateTime fechaderegistro { get; set; } = DateTime.UtcNow;

        public ICollection<Vehiculo> Vehiculos { get; set; } = new List<Vehiculo>();
        public ICollection<Viaje> Viajes { get; set; } = new List<Viaje>();
        public ICollection<TelefonoUsuario> Telefonos { get; set; } = new List<TelefonoUsuario>();
        public Preferencia? Preferencia { get; set; }
        public ICollection<Solicitud> Solicitudes { get; set; } = new List<Solicitud>();
        public ICollection<Calificacion> CalificacionesEmitidas { get; set; } = new List<Calificacion>();
        public ICollection<Calificacion> CalificacionesRecibidas { get; set; } = new List<Calificacion>();

    }
}
