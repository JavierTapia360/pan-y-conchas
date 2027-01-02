# Administración privada

La ruta del panel se genera con 24 bytes aleatorios. En esta instalación su dirección local se conserva en `.env.admin-route`, fuera de Git. No aparece en navegación ni sitemap; `/admin` y `/admin/login` devuelven 404. La ruta discreta es complementaria: todas las API privadas requieren una sesión autenticada en el servidor.

## Acceso

La contraseña se valida mediante scrypt en el servidor. Solo se conserva su hash, nunca el texto original. La sesión dura cuatro horas: cookie HttpOnly/SameSite=Strict, Secure en HTTPS, identificador aleatorio almacenado únicamente como hash en Postgres. Las escrituras exigen origen propio y token CSRF. Hay un límite de diez intentos por IP cada quince minutos. Cerrar sesión revoca el identificador; cambiar el hash invalida las sesiones anteriores.

No se necesita publicar ni guardar la contraseña en Git. `.env.admin-local` contiene exclusivamente la conexión restringida del panel, el nombre interno del administrador y el hash. Está ignorado y tiene permisos de archivo 0600. En Netlify estas variables deben configurarse como privadas del servidor antes de desplegar; nunca con prefijo `NEXT_PUBLIC_`.

## Pedidos y envíos

El panel comienza en el entorno de pruebas, separado de producción. Las órdenes de prueba no deben enviarse. Permite buscar por folio, cliente, correo, producto o seguimiento; filtrar pago/preparación y consultar el detalle completo. Incluye destinatario, domicilio, departamento, teléfono, correo, productos, presentaciones, cantidades, contenido de promociones y totales en USD.

Los estados operativos son Por preparar, En preparación, Enviado, Entregado y Cancelado. Preparar/enviar/entregar exige pago confirmado; enviar/entregar también exige transportista y número de seguimiento. Se pueden registrar enlace HTTPS, notas internas y correcciones de entrega, conservando el domicilio original del pago. Cada cambio queda fechado en un historial. Las versiones evitan que dos sesiones sobrescriban cambios silenciosamente.

El botón de impresión prepara una hoja con el contenido y dirección del pedido seleccionado; no compra etiquetas ni envía mensajes. La exportación CSV contiene solo la página actual. Cancelar preparación no reembolsa el pago. El panel no puede marcar un pago como pagado, modificar sus importes ni borrar órdenes.

## Catálogo y promociones

En Promociones, elige el paquete, pulsa **Disponible** o **SOLD OUT** y después **Guardar promoción**. El estado se guarda en el backend para todos los visitantes y para el checkout. Estos botones controlan las existencias del paquete por separado de las variedades individuales: no reactivan sus ventas sueltas. **Promoción activa** permite pausar el paquete y **Mostrar en la tienda** controla su visibilidad. Cada tarjeta del selector muestra el estado guardado; los cambios pendientes se indican en el formulario hasta guardarlos.

Los controles existentes permiten editar nombre, descripciones ES/EN, destacado/oculto, orden, precios en USD, stock por presentación y galería. Las promociones y el paquete Test Run tienen selección independiente, arte, textos, precio y visibilidad. Los formularios muestran los cambios pendientes, bloquean acciones durante una subida/guardado y piden confirmación antes de descartar. Los importes admiten centavos y coma decimal. Los cambios se guardan en Postgres y se comparten con el escaparate y la cotización del checkout. No se alteraron los precios por instalar este panel. Los videos originales permanecen en sus rutas. El editor permite comprobar su reproducción sin cambiar el archivo asignado.

Las fotos se pueden elegir de la biblioteca existente, usar URL HTTPS o subir PNG/JPG/WebP de hasta 4 MB. Se validan tipo y firma del archivo. Su URL es pública para que el escaparate pueda mostrarla; el archivo se guarda en la galería/promoción al guardar el formulario. Los videos continúan como archivos originales de `public/assets`, sin subirlos a la base de datos. WAX conserva su sección de próxima disponibilidad.

Mensajes y métricas siguen siendo datos locales del navegador y se identifican como tales. No se convierten en mensajes entrantes del servidor con esta actualización.

## Infraestructura y pruebas

LUPESO tiene una unidad y cobra $300 USD más $17 USD de envío, una sola vez por pedido. En las promociones con límite, el backend reserva las unidades al preparar el checkout bajo un bloqueo transaccional; una venta confirmada consume su unidad y una sesión vencida la libera. Los checkouts limitados vencen aproximadamente a los 31 minutos y el webhook confirma su liberación. Los reintentos del mismo pedido reutilizan su reserva. Cambiar las existencias en el admin repone esa cantidad y vence primero los enlaces de pago pendientes anteriores. Los demás paquetes conservan su control manual de Disponible / SOLD OUT.

La migración `202612010001_admin_orders.sql` crea sesiones, límites, preparación/historial y catálogo/fotos en el esquema privado `cuates_commerce`, con RLS y sin acceso anónimo. `scripts/provision-admin.mjs` aprovisiona una sola vez el rol restringido y el hash: requiere `DATABASE_URL` del propietario y `ADMIN_BOOTSTRAP_PASSWORD` en el entorno del proceso. Se niega a sobrescribir una instalación existente. El rol del panel solo lee órdenes/pagos y escribe sus tablas operativas; el rol de checkout solo lee el catálogo público, sin acceso a sesiones.

Para desarrollar, `npm run dev` y `npm run dev:functions` se ejecutan en terminales separadas. El segundo carga únicamente `.env.orders-runtime` y `.env.admin-local`. Para las pruebas transaccionales: `ADMIN_DB_INTEGRATION=true node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/admin.integration.test.ts`. Sus datos y permisos temporales se revierten al finalizar. Las pruebas del checkout usan el rol restringido y `CUATES_DB_INTEGRATION=true`.

Esta actualización queda local: no implica commit, push ni despliegue. Los cobros permanecen en pruebas.

Test Run contiene cuatro porciones de 3.5 g (White Gummies, Bubblegum Gelato, Zkittlez y Cereal Milk): 14 g por $65 USD, con envío gratis. Usa las cuatro fotos existentes. Su detalle y el historial de órdenes conservan la presentación `sample3_5g`. Su disponibilidad se controla como paquete independiente. Las promociones que todavía usan inventario de componentes comprueban sus existencias antes del pago hasta que el administrador elija Disponible o SOLD OUT. No se descuenta inventario automáticamente. Los costos y ganancias de la tabla son internos y no se publican.

## Código de acceso a la tienda

Aplica `supabase/migrations/202612310001_storefront_access.sql` con el rol de migración antes de publicar la protección. Para un entorno nuevo, el script de aprovisionamiento del admin ya incluye esta migración.

Abre el panel con su contraseña y entra en **Código de acceso**. Desde ahí puedes escribir de 4 a 32 dígitos o generar el código. Los visitantes con una sesión previa vuelven a la pantalla de acceso al cambiarlo. Si la tienda aún no tiene un código, el catálogo queda cerrado hasta activarlo.

Para publicar la tabla mayorista nueva, aplica también `supabase/migrations/202612310002_wholesale_prices.sql`. Actualiza solo los precios de pedido de las siete fichas de la tabla y deja las existencias y el contenido de cada ficha tal como están.
