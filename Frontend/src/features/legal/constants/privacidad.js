// Texto de la Política de privacidad de DomisRous (Ley 1581 de 2012).
//
// PENDIENTE: borrador técnico; debe revisarlo un abogado antes de producción. El texto debe
// coincidir con lo que la plataforma hace de verdad: si cambias qué datos se guardan o con quién
// se comparten, actualízalo y sube VERSION_TERMINOS en terminos.js.

/**
 * Secciones de la política. Misma forma que SECCIONES_TERMINOS.
 * @type {Array<{id: string, titulo: string, parrafos?: string[], items?: string[]}>}
 */
export const SECCIONES_PRIVACIDAD = [
  {
    id: "responsable",
    titulo: "1. Quién es el responsable",
    parrafos: [
      "DomisRous es la responsable del tratamiento de los datos personales que se recogen en la plataforma. Esta política aplica a todas las personas que usan DomisRous, como clientes o como domiciliarios, y se rige por la Ley 1581 de 2012 y sus normas reglamentarias.",
    ],
  },
  {
    id: "datos-recogidos",
    titulo: "2. Qué datos recogemos",
    items: [
      "Datos de la cuenta: nombres, cédula, edad, ocupación, correo electrónico, teléfono y contraseña (esta se guarda cifrada).",
      "Cuenta de Google: si te registras con Google, el identificador de esa cuenta, tu correo y tu nombre.",
      "Foto de perfil, si la subes.",
      "Datos de los pedidos: qué se envía, barrios y direcciones de recogida y entrega, nombres y teléfonos de contacto, método de pago, estado del pedido y calificación.",
      "Datos del domiciliario y su vehículo: tipo, marca, modelo, placa, fotos del vehículo y documentos como la licencia de conducción, el SOAT y la revisión técnico-mecánica.",
      "Uso de la plataforma: mensajes, calificaciones y reportes.",
    ],
  },
  {
    id: "finalidades",
    titulo: "3. Para qué los usamos",
    items: [
      "Crear y proteger tu cuenta y permitirte iniciar sesión.",
      "Calcular la tarifa de un pedido y mostrarlo a los domiciliarios disponibles.",
      "Poner en contacto al cliente con el domiciliario que acepta su pedido y mostrarle el avance de la entrega.",
      "Verificar que los domiciliarios y sus vehículos cumplen los requisitos legales.",
      "Enviarte avisos del servicio, como un pedido aceptado, recogido o entregado, o un mensaje nuevo.",
      "Mejorar la plataforma, prevenir fraudes y atender reclamos.",
    ],
  },
  {
    id: "compartir",
    titulo: "4. Con quién los compartimos",
    items: [
      "Con el domiciliario que acepta tu pedido: las direcciones de recogida y entrega, los nombres y teléfonos de contacto que escribiste y las indicaciones del pedido. Antes de aceptarlo, los domiciliarios solo ven los barrios, el tipo de pedido y la tarifa.",
      "Con el cliente cuyo pedido llevas: tu nombre, foto, calificaciones recibidas (sin revelar quién las hizo) y los datos básicos de tu vehículo.",
      "Tu cédula, correo, edad y los documentos del vehículo no se muestran a otros usuarios.",
      "Con proveedores que alojan y operan la plataforma, que solo los tratan para prestarnos el servicio.",
      "Con autoridades, cuando la ley lo exija.",
      "No vendemos tus datos.",
    ],
  },
  {
    id: "conservacion",
    titulo: "5. Cuánto tiempo los conservamos y cómo los protegemos",
    items: [
      "Conservamos los datos mientras tu cuenta esté activa y durante el tiempo necesario para cumplir deberes legales o atender reclamos.",
      "Los documentos del vehículo se guardan en un almacenamiento privado; las contraseñas se almacenan cifradas y el acceso a la información está restringido por sesión.",
      "Ningún sistema es infalible. Si ocurre un incidente que afecte tus datos, actuaremos conforme a la ley.",
    ],
  },
  {
    id: "derechos",
    titulo: "6. Tus opciones de privacidad y derechos",
    parrafos: [
      "Como titular de tus datos puedes, en cualquier momento:",
    ],
    items: [
      "Conocer, actualizar y corregir tus datos. Parte de ellos puedes cambiarlos tú mismo desde Configuración.",
      "Pedir prueba de la autorización que diste y ser informado del uso que se les da.",
      "Revocar la autorización y pedir la supresión de tus datos, cuando no exista un deber legal o contractual de conservarlos.",
      "Presentar una queja ante la Superintendencia de Industria y Comercio si consideras que se vulneraron tus derechos.",
      "Para ejercer estos derechos escribe al correo de contacto de DomisRous; responderemos dentro de los plazos de la ley.",
    ],
  },
  {
    id: "cambios-privacidad",
    titulo: "7. Cambios a esta política",
    parrafos: [
      "Si cambiamos esta política de forma importante, lo avisaremos en la plataforma y, cuando la ley lo exija, pediremos de nuevo tu autorización.",
    ],
  },
];
