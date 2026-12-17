import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { siteConfig as site } from '../data/siteConfig'

export function Brand() {
  return (
    <a className="brand inline-flex items-center" href="#home">
      <img src="/mark.svg" width="48" height="44" alt="" />
      {site.company.brand}
    </a>
  )
}
export function Button({
  children,
  variant = 'solid',
  className = '',
  icon: Icon = ArrowUpRight,
  ...props
}) {
  return (
    <button type="button" className={['btn', variant, className].join(' ')} {...props}>
      {children}
      {Icon && <Icon aria-hidden size={19} strokeWidth={1.8} />}
    </button>
  )
}
export function Eyebrow({ children }) {
  return (
    <div className="eyebrow flex items-center">
      <span aria-hidden />
      {children}
    </div>
  )
}
export function Heading({ data }) {
  return (
    <div className="section-title">
      <Eyebrow>{data.heading}</Eyebrow>
      <h2>{data.title}</h2>
    </div>
  )
}
export function Section({ id, children, className = '' }) {
  return (
    <section id={id} className={'section ' + className}>
      <motion.div
        className="wrap layer"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '90px' }}
        transition={{ duration: 0.44 }}
      >
        {children}
      </motion.div>
    </section>
  )
}
export function ProductImage({ product, hero = false }) {
  const c = site.catalog
  const coords = c.sprites[product.image]
  const style = { filter: 'brightness(' + (c.brightness[product.color] || 1) + ')' }
  if (coords)
    Object.assign(style, { left: -100 * coords[0] + '%', top: -100 * coords[1] + '%', width: '300%' })
  return (
    <div className="product-image">
      <img
        style={style}
        src={coords ? c.imageUrl : c.dotUrl}
        alt={product.name}
        loading={hero ? 'eager' : 'lazy'}
        draggable={false}
      />
    </div>
  )
}
