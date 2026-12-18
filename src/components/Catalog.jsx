import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useIsPresent } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Plus, RotateCcw, Send } from 'lucide-react'
import { siteConfig as site } from '../data/siteConfig'
import { Button, Heading, Section, ProductImage, RippleButton, usePrefersReducedMotion } from './UI'
import { calculate, format, stock, price } from '../domain'
const { catalog: c, calculator: calc } = site
const options = {
  count: [c.thread, Object.fromEntries(c.threads.map((n) => [n, c.threadText(n)]))],
  coat: [c.coat, c.coatings],
  color: [c.color, c.colors],
}
const stackLayers = [
  { y: '0%', scale: 1, rotate: 0 },
  { y: '-5%', scale: 0.9, rotate: -1.6 },
  { y: '-8%', scale: 0.81, rotate: 1.6 },
]
const shuffleDuration = 0.34

function Choices({ value, onChange, optional = false, disabled = false }) {
  return (
    <div className="choices">
      {Object.entries(options).map(([key, [label, items]]) => (
        <label className="field" key={key}>
          {label}
          <span className="relative block">
            <select
              disabled={disabled}
              value={value[key] ?? ''}
              onChange={(event) => {
                const v = event.target.value
                onChange({ ...value, [key]: key === 'count' && v ? Number(v) : v })
              }}
            >
              {optional && <option value="">{c.allOptions}</option>}
              {Object.entries(items).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </span>
        </label>
      ))}
    </div>
  )
}
function Product({ product: p, layer, selected, toggle, reducedMotion }) {
  const isPresent = useIsPresent()
  const active = layer === 0 && isPresent
  const pose = stackLayers[layer]
  const duration = reducedMotion ? 0 : shuffleDuration

  return (
    <motion.article
      className="card"
      data-layer={layer}
      aria-hidden={!active}
      style={{ zIndex: stackLayers.length - layer }}
      initial={reducedMotion ? false : { ...pose, opacity: 0 }}
      animate={{ ...pose, opacity: 1 }}
      exit={
        reducedMotion || layer > 0
          ? { opacity: 0 }
          : { y: '52%', scale: 0.94, rotate: 5, opacity: 0, zIndex: 4 }
      }
      transition={{ duration, ease: [0.2, 0.75, 0.28, 1], zIndex: { duration: 0 } }}
    >
      <div className="photo">
        <span className="sku">{p.sku}</span>
        <span className={'stock ' + (p.stock ? 'available' : '')}>{stock(p)}</span>
        <ProductImage product={p} />
      </div>
      <div className="card-body">
        <h4>{p.name}</h4>
        <p className="specs">{p.specs.join(' · ')}</p>
        <p className="price">{price(p)}</p>
        <Button
          className="w-full"
          variant={selected ? 'solid' : 'frame'}
          aria-pressed={selected}
          tabIndex={active ? undefined : -1}
          icon={selected ? Check : Plus}
          onClick={() => toggle(p.sku)}
        >
          {selected ? c.selected : c.add}
        </Button>
      </div>
    </motion.article>
  )
}

function ProductDeck({ products, items, toggle }) {
  const [position, setPosition] = useState(0)
  const nextShuffle = useRef(0)
  const indexList = useRef(null)
  const reducedMotion = usePrefersReducedMotion()
  const count = products.length
  const multiple = count > 1
  const indexAt = (offset) => ((offset % count) + count) % count
  const activeIndex = indexAt(position)
  const activeProduct = products[activeIndex]

  useEffect(() => {
    const list = indexList.current
    const row = list?.children[activeIndex]
    if (!row) return

    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight
    }
  }, [activeIndex])

  function move(offset) {
    if (offset === 0 || (!reducedMotion && performance.now() < nextShuffle.current)) return
    nextShuffle.current = performance.now() + shuffleDuration * 1000
    setPosition((previous) => previous + offset)
  }

  return (
    <div className={`catalog-browser${multiple ? ' with-index' : ''}`}>
      <div className="catalog-deck">
        <div className="catalog-stack">
          <AnimatePresence initial={false}>
            {stackLayers.slice(0, count).map((_, layer) => {
              const product = products[indexAt(position + layer)]
              return (
                <Product
                  key={position + layer}
                  product={product}
                  layer={layer}
                  selected={items.includes(product.sku)}
                  toggle={toggle}
                  reducedMotion={reducedMotion}
                />
              )
            })}
          </AnimatePresence>
          {multiple && (
            <RippleButton
              className="catalog-photo-action"
              aria-label={c.advanceCard}
              tabIndex={-1}
              onClick={() => move(1)}
            />
          )}
        </div>
        {multiple && (
          <div className="catalog-controls" role="group" aria-label={c.models}>
            <Button
              variant="frame"
              icon={ArrowLeft}
              aria-label={c.previousModel}
              onClick={() => move(-1)}
            />
            <span className="catalog-position" aria-live="polite" aria-atomic="true">
              <span className="sr-only">{activeProduct.name}, {activeProduct.sku}, </span>
              {activeIndex + 1} / {count}
            </span>
            <Button
              variant="frame"
              icon={ArrowRight}
              aria-label={c.nextModel}
              onClick={() => move(1)}
            />
          </div>
        )}
      </div>
      {multiple && (
        <div className="catalog-index">
          <h4>{c.models}</h4>
          <ul className="model-list" ref={indexList}>
            {products.map((product, index) => (
              <li key={product.sku}>
                <RippleButton
                  className="model-option"
                  aria-current={index === activeIndex ? 'true' : undefined}
                  onClick={() => move(index - activeIndex)}
                >
                  <span>
                    <strong>{product.name}</strong>
                    <small>{product.specs.join(' · ')}</small>
                  </span>
                  <code>{product.sku}</code>
                </RippleButton>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function Catalog({ items, toggle, open }) {
  const [filter, update] = useState({})
  const results = site.products.filter((p) =>
    Object.entries(filter).every(([key, v]) => !v || p[key] === v),
  )
  const groups = [
    ...c.threads.map((count) => ({
      id: count,
      title: c.threadText(count),
      products: results.filter((product) => product.count === count),
    })),
    {
      id: site.masks.id,
      title: site.masks.label,
      products: results.filter((product) => product.category === site.masks.id),
    },
  ]
  return (
    <Section id="catalog">
      <div className="catalog-header">
        <Heading data={c} />
        <div className="tabs flex" role="group" aria-label={c.category}>
          {Object.entries({ '': c.all, ...c.categories }).map(([id, label]) => (
            <RippleButton
              key={id}
              aria-pressed={(filter.category || '') === id}
              onClick={() =>
                update(id === site.masks.id ? { category: id } : { ...filter, category: id })
              }
            >
              {label}
            </RippleButton>
          ))}
        </div>
      </div>
      <div className="filters">
        <Choices
          value={filter}
          onChange={update}
          optional
          disabled={filter.category === site.masks.id}
        />
        <div className="flex items-center justify-between gap-5">
          <span aria-live="polite">
            {c.found} · {results.length}
          </span>
          <button className="flex gap-2 items-center" onClick={() => update({})}>
            <RotateCcw size={15} />
            {c.reset}
          </button>
        </div>
      </div>
      {!!items.length && (
        <div className="selection-bar">
          <span>
            {site.forms.selected} · {items.length}
          </span>
          <Button onClick={() => open('quote')}>{site.actions.openQuote}</Button>
        </div>
      )}
      {results.length ? (
        <div className="catalog-groups">
          {groups.filter(({ products }) => products.length).map(({ id, title, products }) => (
            <section key={id} aria-labelledby={`catalog-group-${id}`}>
              <h3 id={`catalog-group-${id}`}>{title}</h3>
              <ProductDeck
                key={products.map((product) => product.sku).join(',')}
                products={products}
                items={items}
                toggle={toggle}
              />
            </section>
          ))}
        </div>
      ) : (
        <div className="text-center py-14">{c.empty}</div>
      )}
    </Section>
  )
}

export function Calculator({ send }) {
  const [choice, setChoice] = useState(calc.defaults)
  const [raw, setRaw] = useState(calc.initial)
  const quantity = Math.min(calc.max, Math.max(calc.min, Math.round(Number(raw) || 0)))
  const order = { ...choice, quantity }
  return (
    <Section id="calculator" className="calculator">
      <Heading data={calc} />
      <div className="calc-grid">
        <div className="calc-input">
          <Choices value={choice} onChange={setChoice} />
          <label className="quantity flex justify-between items-center">
            {calc.amount}
            <input
              type="number"
              inputMode="numeric"
              min={calc.min}
              max={calc.max}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onBlur={() => setRaw(quantity)}
            />
          </label>
          <input
            aria-label={calc.amount}
            className="slider"
            type="range"
            min={calc.min}
            max={calc.max}
            step={calc.step}
            value={quantity}
            onChange={(e) => setRaw(e.target.value)}
          />
          <div className="range-labels flex justify-between">
            <span>{format(calc.min)}</span>
            <span>{format(calc.max)}</span>
          </div>
        </div>
        <div className="estimate" aria-live="polite">
          <EyebrowResult order={order} />
          <p>{calc.note}</p>
          <Button
            variant="light"
            className="w-full"
            icon={Send}
            onClick={() => {
              setRaw(quantity)
              send(order)
            }}
          >
            {calc.action}
          </Button>
        </div>
      </div>
    </Section>
  )
}
function EyebrowResult({ order }) {
  return (
    <>
      <h3>{calc.estimate}</h3>
      <div className="flex justify-between gap-2">
        {calculate(order).map(([text, value]) => (
          <div key={text}>
            <small>{text}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <small>
        {calc.packSizes[order.count]} {calc.perPack}
      </small>
    </>
  )
}
