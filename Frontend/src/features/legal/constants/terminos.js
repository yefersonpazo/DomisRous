// Texto de los Términos y Condiciones y del tratamiento de datos personales de Cozymov.
//
// PENDIENTE: este texto es un primer borrador técnico. Antes de producción debe revisarlo un
// abogado (o el consultorio jurídico de la universidad) y confirmar CORREO_CONTACTO como el
// canal oficial del responsable de los datos. Si el texto cambia de fondo, sube VERSION_TERMINOS.

/** Versión vigente; cámbiala cuando cambie el texto para poder pedir una nueva aceptación. */
export const VERSION_TERMINOS = "1.0";
/** Fecha de la versión vigente. */
export const FECHA_TERMINOS = "22 de noviembre de 2026";
/**
 * Nombre con el que se identifica al responsable de la plataforma.
 * PENDIENTE: si Cozymov está constituida como empresa, añade aquí razón social y NIT.
 */
export const RESPONSABLE = "Cozymov";
/** Correo del responsable para consultas y derechos de datos (vacío: no se muestra). */
export const CORREO_CONTACTO = "cozymovcorporation@gmail.com";

/**
 * Secciones del documento. Cada una tiene título y párrafos o viñetas.
 * @type {Array<{id: string, titulo: string, parrafos?: string[], items?: string[]}>}
 */
export const SECCIONES_TERMINOS = [
  {
    id: "objeto",
    titulo: "1. Qué es Cozymov",
    parrafos: [
      "Cozymov es una plataforma web que permite a miembros de la comunidad universitaria de la Universidad Popular del Cesar coordinar viajes compartidos: unos ofrecen cupos en su vehículo y otros buscan con quién desplazarse.",
      "Cozymov es una herramienta de contacto y coordinación. No presta el servicio de transporte, no es dueña de los vehículos, no emplea a los conductores y no es parte del acuerdo que hagan conductor y pasajero.",
    ],
  },
  {
    id: "uso",
    titulo: "2. Quién puede usarla",
    items: [
      "Personas con una cuenta propia, creada con datos verdaderos y, para el registro con Google, con un correo @unicesar.edu.co.",
      "Cada persona es responsable de mantener en secreto su contraseña y de lo que se haga desde su cuenta.",
      "Cozymov puede suspender cuentas que incumplan estos términos o que pongan en riesgo a otros usuarios.",
    ],
  },
  {
    id: "aportes",
    titulo: "3. Aportes por el viaje",
    parrafos: [
      "El valor que un conductor indica en un viaje es un aporte para compartir los gastos del trayecto (por ejemplo, combustible o peajes), o el «modo colaboración». No es una tarifa comercial.",
      "Cozymov no procesa pagos, no cobra comisión por los viajes y no interviene en lo que conductor y pasajero acuerden entre sí.",
    ],
  },
  {
    id: "conductores",
    titulo: "4. Obligaciones del conductor",
    items: [
      "Tener licencia de conducción vigente y apta para el tipo de vehículo, según la Ley 769 de 2002 (Código Nacional de Tránsito).",
      "Mantener vigentes el SOAT y la revisión técnico-mecánica y de emisiones contaminantes del vehículo, cuando la ley las exija.",
      "Registrar información y documentos verdaderos, completos y actualizados. Un documento vencido, ajeno o falso puede causar la suspensión de la cuenta, sin perjuicio de las responsabilidades legales del conductor.",
      "Conducir con prudencia y cumplir las normas de tránsito. El conductor responde por su vehículo y por el trayecto.",
      "No transportar más personas que la capacidad del vehículo registrado.",
    ],
  },
  {
    id: "pasajeros",
    titulo: "5. Obligaciones del pasajero",
    items: [
      "Reservar solo viajes que vaya a realizar y cancelar con tiempo si no puede asistir.",
      "Respetar al conductor, a los demás pasajeros y las normas de tránsito y de seguridad vial.",
      "Usar los mensajes solo para coordinar el viaje, sin acoso ni contenido ofensivo.",
    ],
  },
  {
    id: "contenido",
    titulo: "6. Contenido de los usuarios y conducta",
    parrafos: [
      "Los usuarios publican contenido en Cozymov: viajes, descripciones, fotos, mensajes y calificaciones. Cada usuario es responsable de lo que publica y declara que tiene derecho a hacerlo.",
    ],
    items: [
      "Está prohibido publicar contenido falso, ofensivo, discriminatorio, amenazante, sexual o que vulnere derechos de terceros, así como acosar, suplantar a otra persona o usar la plataforma con fines comerciales ajenos al viaje compartido.",
      "Las calificaciones deben reflejar una experiencia real. Cozymov puede retirar reseñas o mensajes que incumplan estos términos.",
      "Quien note una conducta indebida puede reportarla al correo de contacto; Cozymov revisará el caso y podrá retirar el contenido o suspender la cuenta.",
    ],
  },
  {
    id: "documentos",
    titulo: "7. Documentos del vehículo y del conductor",
    parrafos: [
      "Para ofrecer viajes, el conductor sube fotos o copias de documentos como la licencia de conducción, el SOAT, la revisión técnico-mecánica y la placa, además de fotos del vehículo. Se piden para verificar que el conductor y su vehículo cumplen los requisitos de la sección 4 y para dar confianza a los pasajeros.",
    ],
    items: [
      "Los documentos se guardan en un almacenamiento privado y solo los usa Cozymov para esa verificación. No se muestran a otros usuarios.",
      "Los pasajeros solo ven los datos básicos del vehículo (tipo, marca, modelo, capacidad y placa) y sus fotos frontal, lateral y de perfil, además de la foto y el resumen público del conductor.",
      "Subir los documentos es voluntario, pero sin ellos no se pueden ofrecer viajes.",
    ],
  },
  {
    id: "datos",
    titulo: "8. Política de privacidad y tratamiento de datos (Ley 1581 de 2012)",
    parrafos: [
      "Cozymov es responsable del tratamiento de los datos personales que recoge, de acuerdo con la Ley 1581 de 2012 y sus normas reglamentarias. La persona da su autorización de forma previa, expresa e informada marcando la casilla de datos personales, que es independiente de la aceptación de estos términos.",
    ],
    items: [
      "Datos que se recogen: nombres, cédula, edad, ocupación, correo, teléfono, foto de perfil, datos y documentos del vehículo, viajes, reservas, mensajes y calificaciones.",
      "Finalidades: crear y proteger la cuenta, mostrar viajes y perfiles públicos, permitir reservas y mensajes, verificar a los conductores, enviar avisos del servicio, mejorar la plataforma y atender reclamos.",
      "Los datos no se venden. Se comparten con otros usuarios solo lo necesario para el viaje (por ejemplo, el nombre y la foto del conductor), con proveedores de infraestructura que los alojan y cuando una autoridad lo exija legalmente.",
      "Las calificaciones que recibe un usuario se muestran sin revelar quién las hizo.",
      "Derechos del titular: conocer, actualizar y corregir sus datos, pedir prueba de la autorización, ser informado del uso que se les da, presentar quejas ante la Superintendencia de Industria y Comercio, revocar la autorización y pedir la supresión de sus datos cuando no exista un deber legal o contractual de conservarlos.",
      "Los datos se conservan mientras la cuenta esté activa y durante el tiempo necesario para cumplir deberes legales o atender reclamos.",
      "La Política de privacidad, con el detalle de qué datos se guardan, con quién se comparten y cómo ejercer tus derechos, está en la página «Política de privacidad».",
    ],
  },
  {
    id: "propiedad",
    titulo: "9. Propiedad intelectual",
    items: [
      "El nombre Cozymov, su logo, el diseño y el código de la plataforma son de sus creadores y no pueden copiarse ni usarse sin autorización.",
      "Cada usuario conserva los derechos sobre sus fotos y textos, y le da a Cozymov permiso para mostrarlos dentro de la plataforma con el único fin de prestar el servicio.",
    ],
  },
  {
    id: "suspension",
    titulo: "10. Suspensión y cancelación de la cuenta",
    items: [
      "Cozymov puede suspender o cerrar una cuenta que incumpla estos términos, tenga documentos falsos o vencidos, o ponga en riesgo a otros usuarios.",
      "Cada usuario puede dejar de usar la plataforma cuando quiera y pedir la supresión de su cuenta y sus datos, en los términos de la sección 8.",
      "Cancelar un viaje con reserva avisa a la otra parte; se espera hacerlo con tiempo y por una razón justificada.",
    ],
  },
  {
    id: "responsabilidad",
    titulo: "11. Alcance de la responsabilidad",
    items: [
      "Cozymov no garantiza que los viajes se realicen ni responde por la conducta de los usuarios, por el estado de los vehículos ni por accidentes o daños ocurridos durante un viaje.",
      "Cada usuario debe verificar la información del otro antes de viajar y puede reportar conductas indebidas.",
      "El SOAT y los demás seguros obligatorios son los que establece la ley; Cozymov no los reemplaza ni ofrece un seguro propio.",
      "Cozymov se esfuerza por que la plataforma esté disponible, pero no garantiza que funcione sin interrupciones ni errores.",
    ],
  },
  {
    id: "cambios",
    titulo: "12. Cambios y ley aplicable",
    parrafos: [
      "Cozymov puede actualizar estos términos. Cuando el cambio sea importante, se avisará en la plataforma y se podrá pedir una nueva aceptación. Seguir usando la plataforma después del aviso implica aceptar la nueva versión.",
      "Estos términos se rigen por las leyes de la República de Colombia.",
    ],
  },
];
