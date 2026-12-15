// Texto de los Términos y Condiciones y del tratamiento de datos personales de DomisRous.
//
// PENDIENTE: este texto es un primer borrador técnico. Antes de producción debe revisarlo un
// abogado (o el consultorio jurídico de la universidad) y fijar CORREO_CONTACTO como el canal
// oficial del responsable de los datos. Si el texto cambia de fondo, sube VERSION_TERMINOS.

/** Versión vigente; cámbiala cuando cambie el texto para poder pedir una nueva aceptación. */
export const VERSION_TERMINOS = "2.0";
/** Fecha de la versión vigente. */
export const FECHA_TERMINOS = "14 de diciembre de 2026";
/**
 * Nombre con el que se identifica al responsable de la plataforma.
 * PENDIENTE: si DomisRous se constituye como empresa, añade aquí razón social y NIT.
 */
export const RESPONSABLE = "DomisRous";
/**
 * Correo del responsable para consultas y derechos de datos (vacío: no se muestra).
 * PENDIENTE: crear el correo oficial de DomisRous y ponerlo aquí.
 */
export const CORREO_CONTACTO = "";

/**
 * Secciones del documento. Cada una tiene título y párrafos o viñetas.
 * @type {Array<{id: string, titulo: string, parrafos?: string[], items?: string[]}>}
 */
export const SECCIONES_TERMINOS = [
  {
    id: "objeto",
    titulo: "1. Qué es DomisRous",
    parrafos: [
      "DomisRous es una plataforma web de domicilios y mandados en Valledupar. Una persona (el cliente) pide que se recoja algo en un punto y se entregue en otro, y un domiciliario registrado acepta el pedido y lo lleva.",
      "DomisRous es una herramienta de contacto y coordinación. No es una empresa de mensajería, no es dueña de los vehículos y no emplea a los domiciliarios: cada domiciliario actúa por su cuenta y decide qué pedidos acepta.",
    ],
  },
  {
    id: "uso",
    titulo: "2. Quién puede usarla",
    items: [
      "Personas con una cuenta propia, creada con datos verdaderos y un correo electrónico propio.",
      "Cada persona es responsable de mantener en secreto su contraseña y de lo que se haga desde su cuenta.",
      "Una misma cuenta puede pedir domicilios y, si su registro de domiciliario está aprobado, también repartirlos.",
      "DomisRous puede suspender cuentas que incumplan estos términos o que pongan en riesgo a otros usuarios.",
    ],
  },
  {
    id: "tarifas",
    titulo: "3. Tarifas y pagos",
    parrafos: [
      "Antes de confirmar un pedido, la plataforma muestra una tarifa estimada según la distancia entre los barrios, el tamaño del paquete y si el domiciliario debe comprar algo. Es una referencia: el valor final es el que muestra el pedido al confirmarlo.",
      "El cliente paga el envío, y lo comprado cuando el pedido es una compra, directamente al domiciliario, en efectivo o por transferencia. DomisRous no procesa pagos, no guarda datos de tarjetas ni cuentas bancarias y no interviene en ese pago.",
    ],
  },
  {
    id: "pedidos",
    titulo: "4. Obligaciones del cliente",
    items: [
      "Describir con verdad lo que se envía, su tamaño y las direcciones de recogida y entrega, con un teléfono de contacto que funcione.",
      "Tener el pedido listo para recoger y una persona que lo reciba en la entrega.",
      "Pagar al domiciliario el valor acordado al recibir el pedido.",
      "No pedir el envío de objetos prohibidos (sección 6).",
      "Cancelar con tiempo y por una razón justificada si ya no necesita el domicilio.",
    ],
  },
  {
    id: "conductores",
    titulo: "5. Obligaciones del domiciliario",
    items: [
      "Tener licencia de conducción vigente y apta para el tipo de vehículo cuando reparta en moto o automóvil, según la Ley 769 de 2002 (Código Nacional de Tránsito).",
      "Mantener vigentes el SOAT y la revisión técnico-mecánica y de emisiones contaminantes del vehículo, cuando la ley las exija.",
      "Registrar información y documentos verdaderos, completos y actualizados. Un documento vencido, ajeno o falso puede causar la suspensión de la cuenta, sin perjuicio de las responsabilidades legales del domiciliario.",
      "Conducir con prudencia, cumplir las normas de tránsito y cuidar el pedido desde que lo recoge hasta que lo entrega.",
      "Aceptar solo los pedidos que pueda llevar con el vehículo registrado y no abrir ni alterar lo que transporta.",
      "Si no puede completar un pedido aceptado, liberarlo en la plataforma lo antes posible para que otro domiciliario lo tome.",
    ],
  },
  {
    id: "prohibidos",
    titulo: "6. Objetos prohibidos",
    parrafos: [
      "No se pueden pedir ni transportar por DomisRous:",
    ],
    items: [
      "Armas, municiones, explosivos o sustancias peligrosas o inflamables.",
      "Drogas o sustancias ilícitas, y medicamentos de control especial sin la fórmula correspondiente.",
      "Bebidas alcohólicas o tabaco para menores de edad.",
      "Animales vivos, dinero en efectivo en grandes cantidades, joyas o valores.",
      "Cualquier objeto robado, falsificado o cuyo envío esté prohibido por la ley.",
      "El domiciliario puede negarse a llevar un pedido que crea prohibido o peligroso.",
    ],
  },
  {
    id: "contenido",
    titulo: "7. Contenido de los usuarios y conducta",
    parrafos: [
      "Los usuarios publican contenido en DomisRous: pedidos, descripciones, fotos, mensajes y calificaciones. Cada usuario es responsable de lo que publica y declara que tiene derecho a hacerlo.",
    ],
    items: [
      "Está prohibido publicar contenido falso, ofensivo, discriminatorio, amenazante, sexual o que vulnere derechos de terceros, así como acosar o suplantar a otra persona.",
      "Los mensajes sirven para coordinar el pedido. Las calificaciones deben reflejar una experiencia real; DomisRous puede retirar reseñas o mensajes que incumplan estos términos.",
      "Quien note una conducta indebida puede reportarla desde la plataforma; DomisRous revisará el caso y podrá retirar el contenido o suspender la cuenta.",
    ],
  },
  {
    id: "documentos",
    titulo: "8. Documentos del domiciliario y de su vehículo",
    parrafos: [
      "Para repartir, el domiciliario sube fotos o copias de documentos como la licencia de conducción, el SOAT, la revisión técnico-mecánica y la placa, además de fotos del vehículo. Se piden para verificar que el domiciliario y su vehículo cumplen los requisitos de la sección 5 y para dar confianza a los clientes.",
    ],
    items: [
      "Los documentos se guardan en un almacenamiento privado y solo los usa DomisRous para esa verificación. No se muestran a otros usuarios.",
      "Los clientes solo ven los datos básicos del vehículo (tipo, marca, modelo y placa) y la foto, el nombre y las calificaciones del domiciliario que lleva su pedido.",
      "Subir los documentos es voluntario, pero sin ellos no se puede repartir.",
    ],
  },
  {
    id: "datos",
    titulo: "9. Política de privacidad y tratamiento de datos (Ley 1581 de 2012)",
    parrafos: [
      "DomisRous es responsable del tratamiento de los datos personales que recoge, de acuerdo con la Ley 1581 de 2012 y sus normas reglamentarias. La persona da su autorización de forma previa, expresa e informada marcando la casilla de datos personales, que es independiente de la aceptación de estos términos.",
    ],
    items: [
      "Datos que se recogen: nombres, cédula, edad, ocupación, correo, teléfono, foto de perfil, datos y documentos del vehículo, direcciones de recogida y entrega, pedidos, mensajes y calificaciones.",
      "Finalidades: crear y proteger la cuenta, mostrar a los domiciliarios los pedidos disponibles, poner en contacto al cliente con su domiciliario, verificar a los domiciliarios, enviar avisos del servicio, mejorar la plataforma y atender reclamos.",
      "Los datos no se venden. Se comparten con otros usuarios solo lo necesario para el pedido (por ejemplo, las direcciones y el teléfono de contacto con el domiciliario que lo acepta), con proveedores de infraestructura que los alojan y cuando una autoridad lo exija legalmente.",
      "Las calificaciones que recibe un usuario se muestran sin revelar quién las hizo.",
      "Derechos del titular: conocer, actualizar y corregir sus datos, pedir prueba de la autorización, ser informado del uso que se les da, presentar quejas ante la Superintendencia de Industria y Comercio, revocar la autorización y pedir la supresión de sus datos cuando no exista un deber legal o contractual de conservarlos.",
      "Los datos se conservan mientras la cuenta esté activa y durante el tiempo necesario para cumplir deberes legales o atender reclamos.",
      "La Política de privacidad, con el detalle de qué datos se guardan, con quién se comparten y cómo ejercer tus derechos, está en la página «Política de privacidad».",
    ],
  },
  {
    id: "propiedad",
    titulo: "10. Propiedad intelectual",
    items: [
      "El nombre DomisRous, su logo, el diseño y el código de la plataforma son de sus creadores y no pueden copiarse ni usarse sin autorización.",
      "Cada usuario conserva los derechos sobre sus fotos y textos, y le da a DomisRous permiso para mostrarlos dentro de la plataforma con el único fin de prestar el servicio.",
    ],
  },
  {
    id: "suspension",
    titulo: "11. Suspensión y cancelación de la cuenta",
    items: [
      "DomisRous puede suspender o cerrar una cuenta que incumpla estos términos, tenga documentos falsos o vencidos, pida o lleve objetos prohibidos o ponga en riesgo a otros usuarios.",
      "Cada usuario puede dejar de usar la plataforma cuando quiera y pedir la supresión de su cuenta y sus datos, en los términos de la sección 9.",
      "Cancelar o liberar un pedido avisa a la otra parte; se espera hacerlo con tiempo y por una razón justificada.",
    ],
  },
  {
    id: "responsabilidad",
    titulo: "12. Alcance de la responsabilidad",
    items: [
      "DomisRous no garantiza que siempre haya un domiciliario disponible ni responde por la conducta de los usuarios, por el estado de los vehículos, ni por pérdidas, daños o retrasos de un pedido, que se resuelven entre el cliente y el domiciliario.",
      "Cada usuario debe verificar la información del otro antes de entregar o recibir un pedido y puede reportar conductas indebidas.",
      "El SOAT y los demás seguros obligatorios son los que establece la ley; DomisRous no los reemplaza ni ofrece un seguro propio para los pedidos.",
      "DomisRous se esfuerza por que la plataforma esté disponible, pero no garantiza que funcione sin interrupciones ni errores.",
    ],
  },
  {
    id: "cambios",
    titulo: "13. Cambios y ley aplicable",
    parrafos: [
      "DomisRous puede actualizar estos términos. Cuando el cambio sea importante, se avisará en la plataforma y se podrá pedir una nueva aceptación. Seguir usando la plataforma después del aviso implica aceptar la nueva versión.",
      "Estos términos se rigen por las leyes de la República de Colombia.",
    ],
  },
];
