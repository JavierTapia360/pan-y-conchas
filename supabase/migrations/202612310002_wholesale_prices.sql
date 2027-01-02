begin;
update cuates_commerce.catalog_settings
set value = jsonb_set(value, '{orderPrices}', '{"piece":112500,"hp":56250,"qp":28125}'::jsonb),
    version = version + 1,
    updated_at = now()
where key in (
  'product:jelly-donut',
  'product:skittles',
  'product:white-gummies',
  'product:bubble-gum',
  'product:black-candy-crush',
  'product:toad-venom',
  'product:candy-gumbo'
)
and value->'orderPrices' is distinct from '{"piece":112500,"hp":56250,"qp":28125}'::jsonb;
commit;
