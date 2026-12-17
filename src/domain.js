import { siteConfig as site } from './data/siteConfig.js'

const { catalog, calculator: calc, forms, products } = site
export const format = (n) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n)
export const serial = (n) => String(n).padStart(2, '0')
export const tel = (phone) => 'tel:' + phone.replace(/[^\d+]/g, '')
export const stock = (product) => (product.stock ? catalog.stock : catalog.order)
export const price = (product) =>
  product.price == null
    ? catalog.ask
    : format(product.price) +
      ' ' +
      (product.category === site.masks.id ? catalog.maskUnit : catalog.unit)
export const productLine = (product) => [product.sku, product.name, ...product.specs].join(' · ')
export const getProduct = (sku) => products.find((product) => product.sku === sku)
export function makeCsv() {
  const rows = [
    catalog.columns,
    ...products.map((p) => [p.sku, p.name, p.specs.join(', '), stock(p), price(p)]),
  ]
  return (
    '\uFEFF' +
    rows.map((row) => row.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(';')).join('\r\n')
  )
}
export function calculate({ quantity, count, coat }) {
  const discount = calc.rates.filter(([threshold]) => quantity >= threshold).at(-1)?.[1] ?? 0
  const kg = ((calc.grams[count] + calc.coatGrams[coat]) * quantity) / 1000
  const packs = Math.ceil(quantity / calc.packSizes[count])
  return [
    [calc.discount, discount + '%'],
    [calc.weight, format(kg) + ' ' + calc.kg],
    [calc.pack, format(packs)],
  ]
}
export function summary(order) {
  return [
    catalog.threadText(order.count),
    catalog.coatingText(order.coat),
    catalog.colors[order.color],
    format(order.quantity) + ' ' + calc.pairs,
    ...calculate(order).map((row) => row.join(' ')),
  ].join(' · ')
}
export function errorsFor({ type, name, phone, email, comment, consent }) {
  const errors = {}
  if (name.trim().length < 2 || name.length > forms.limits.name) errors.name = forms.errors.name
  if (!/^[+\d\s()-]+$/.test(phone) || !/^[78]\d{10}$/.test(phone.replace(/\D/g, '')))
    errors.phone = forms.errors.phone
  if ((email || type === 'document') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    errors.email = forms.errors.email
  if ((type === 'review' && !comment.trim()) || comment.length > forms.limits.comment)
    errors.comment = forms.errors.comment
  if (!consent) errors.consent = forms.errors.consent
  return errors
}
