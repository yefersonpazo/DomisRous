# Decisiones de negocio de DomisRous

Fecha: 2026-12-15

- El servicio público es para Valledupar y no requiere correo de Unicesar.
- El cliente paga al domiciliario en efectivo o por transferencia.
- La plataforma cobra al domiciliario una comisión de $500 por entrega.
- El saldo del domiciliario es prepago y debe tener al menos $500 para aceptar pedidos.
- La tarifa base es $4.000 hasta 2 km. Los demás tramos y el valor por kilómetros adicionales quedan pendientes de una definición de producto.
- No se cobran recargos por tamaño de pedido ni por compra.
- Los documentos del domiciliario los aprueba el super administrador o la administradora desde la central.
- Vehículos permitidos: moto, bicicleta eléctrica y carro. No se permite a pie.
- Las recargas se hacen con Wompi. La central también puede acreditar saldo cuando la recarga fue en efectivo.
- Mapas: Google Maps, con cuotas configuradas para evitar cargos.
- Avisos: push del navegador y enlaces de WhatsApp sin API. SMS y correo con Brevo quedan para una fase posterior a presupuesto disponible.
- Chats: uno por pedido entre cliente y domiciliario; la central puede escribir a cualquier usuario.
- La marca actual conserva el logo de la caja y cambia la animación de patineta por una moto.
- Los secretos viven solo en Vercel y Render. No se incluyen en GitHub.
- Cada cambio se desarrolla en una rama y se valida mediante CI y preview de Vercel antes de unirlo a Main.
