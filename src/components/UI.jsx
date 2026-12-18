import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { siteConfig as site } from '../data/siteConfig'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export function usePrefersReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia(reducedMotionQuery).matches)
  useEffect(() => {
    const query = matchMedia(reducedMotionQuery)
    const update = () => setReducedMotion(query.matches)
    query.addEventListener('change', update)
    update()
    return () => query.removeEventListener('change', update)
  }, [])
  return reducedMotion
}

export function Brand() {
  return (
    <a className="brand inline-flex items-center" href="#home">
      <img src="/mark.svg" width="48" height="44" alt="" />
      {site.company.brand}
    </a>
  )
}
export function RippleButton({ children, className = '', onClick, ...props }) {
  const ripple = useRef(null)

  function handleClick(event) {
    if (!matchMedia(reducedMotionQuery).matches) {
      const wave = ripple.current
      const { left, top, width, height } = wave.parentElement.getBoundingClientRect()
      const x = event.detail ? Math.max(0, Math.min(width, event.clientX - left)) : width / 2
      const y = event.detail ? Math.max(0, Math.min(height, event.clientY - top)) : height / 2
      const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

      wave.getAnimations().forEach((animation) => animation.cancel())
      Object.assign(wave.style, {
        left: `${x - radius}px`,
        top: `${y - radius}px`,
        width: `${radius * 2}px`,
        height: `${radius * 2}px`,
      })
      wave.animate(
        [
          { transform: 'scale(0)', opacity: 0.34 },
          { transform: 'scale(1)', opacity: 0 },
        ],
        { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      )
    }
    onClick?.(event)
  }

  return (
    <button type="button" className={`ripple-button ${className}`} onClick={handleClick} {...props}>
      {children}
      <span className="button-ripple" aria-hidden="true">
        <span ref={ripple} />
      </span>
    </button>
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
    <RippleButton className={['btn', variant, className].join(' ')} {...props}>
      {children}
      {Icon && <Icon aria-hidden size={19} strokeWidth={1.8} />}
    </RippleButton>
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
