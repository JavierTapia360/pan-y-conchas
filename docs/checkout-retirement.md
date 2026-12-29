# Retirada del checkout público

La web ya no crea nuevas sesiones de Stripe: `create-checkout` responde 410 `checkout_disabled` y `checkout-config` devuelve `ready: false`. El carrito público no solicita datos de entrega ni redirige a un pago. Las promociones no aparecen en el inicio, el catálogo ni los anuncios; sus URL directas muestran que el paquete no está disponible.

Los datos históricos, las herramientas privadas y los endpoints de conciliación de pagos anteriores se conservan. Esta retirada no elimina credenciales externas, no cierra la cuenta de Stripe, no reembolsa pagos y no cancela por sí sola enlaces de pago creados anteriormente.

No se ha incorporado un canal de pedidos por Telegram ni se ha actualizado la tabla comercial.
