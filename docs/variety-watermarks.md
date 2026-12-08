# Logotipos sobre las fotografías

Las 27 fotografías originales de las siete variedades se conservan. `ProductPhoto` coloca el logo transparente de cada variedad en la esquina superior derecha de la propia fotografía, con un ancho del 24 %, margen del 3 % y un máximo de 170 px. La colocación se comparte en tarjetas, galerías, ampliación, carrito y fotografías de promociones. Las láminas de logo se conservan en los archivos originales, pero no se incluyen en la galería pública.

SNOWBALL usa el nuevo logo facilitado por el usuario; mantiene el identificador `mac-1` para conservar enlaces, inventario y pedidos históricos. Los archivos de video no se modifican. Las miniaturas de video usan una fotografía.

## Archivos finales

`public/assets/flower/logos/` contiene:

- `snowball-transparent.webp`
- `zkittlez-transparent.webp`
- `jelly-donut-transparent.webp`
- `frosted-fuel-transparent.webp`
- `bubble-gum-transparent.webp`
- `cereal-milk-transparent.webp`
- `white-gummies-transparent.webp`

Los recortes se prepararon con la herramienta integrada de generación y edición de imágenes, en modo de edición y con transparencia solicitada. Los PNG originales generados se conservan en el directorio de imágenes de Codex. Las versiones del proyecto son WebP con alfa, encuadradas dentro de 512 × 512 px para evitar descargar los PNG grandes como pequeñas marcas.

## Prompt utilizado

Se usó una llamada independiente por logo, con la imagen original de esa variedad como objetivo de edición y `transparent_background=true`:

> Use case: background-extraction. Edit target: the supplied existing [variety] logo artwork. Extract ONLY its complete central logo as a clean transparent PNG for a small corner watermark. Remove the entire rectangular background, all background texture, detached paint splatters, and any background shadow. Preserve the existing lettering EXACTLY as drawn (including the original spelling), colors, outlines, attached decoration and illustrated identity; do not redesign, restyle or add text. Keep small blue shine accents and icicles attached to Snowball or Frosted Fuel; keep the hat and all attached art for Bubble Gum. Crop canvas closely around the full isolated logo with a small consistent transparent margin, no clipped edges, no white or black rectangle, no checkerboard painted into the pixels. Real transparent alpha outside the artwork, and inside all open gaps between its letters. This output is a reusable logo asset, not a finished product photo.

## Carteles de promoción y descuentos

Los carteles `public/assets/promotion/super-oz-promocion-20-off.png` y `super-qp-promocion-13-off.png` se editaron con la herramienta integrada de imágenes, a partir de sus originales, para añadir únicamente un sello navideño de descuento en una esquina: `20% OFF` y `13% OFF`. Los precios finales continúan siendo $191.99 y $560.00 USD; el porcentaje es información de la oferta y no se vuelve a restar en el checkout.

Prompt aplicado por separado a cada cartel: “Use case: precise-object-edit. Add exactly one small dark Christmas red discount tag with a thin cream/gold edge in the upper-left starry-sky corner, at most 18% of the image width, reading [20% OFF / 13% OFF]. Preserve the original square poster, all lettering, prices, quantities, variety logos, Santa, bags and FREE SHIPPING. Do not cover those elements, change the price or add any other text.”
