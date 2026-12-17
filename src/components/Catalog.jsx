import { useState } from 'react'
import { Check, ChevronDown, Plus, RotateCcw, Send } from 'lucide-react'
import { siteConfig as site } from '../data/siteConfig'
import { Button, Heading, Section, ProductImage } from './UI'
import { calculate, format, stock, price } from '../domain'
const { catalog: c, calculator: calc } = site
const options = {
  count: [c.thread, Object.fromEntries(c.threads.map((n) => [n, c.threadText(n)]))],
  coat: [c.coat, c.coatings],
  color: [c.color, c.colors],
}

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
function Product({ product: p, selected, toggle }) {
  return (
    <article className="card">
      <div className="photo">
        <span className="sku">{p.sku}</span>
        <span className={'stock ' + (p.stock ? 'available' : '')}>{stock(p)}</span>
        <ProductImage product={p} />
      </div>
      <div className="card-body">
        <h3>{p.name}</h3>
        <p className="specs">{p.specs.join(' · ')}</p>
        <p className="price">{price(p)}</p>
        <Button
          className="w-full"
          variant={selected ? 'solid' : 'frame'}
          aria-pressed={selected}
          icon={selected ? Check : Plus}
          onClick={() => toggle(p.sku)}
        >
          {selected ? c.selected : c.add}
        </Button>
      </div>
    </article>
  )
}
export function Catalog({ items, toggle, open }) {
  const [filter, setFilter] = useState({})
  const [limit, setLimit] = useState(c.pageSize)
  const results = site.products.filter((p) =>
    Object.entries(filter).every(([key, v]) => !v || p[key] === v),
  )
  function update(filters) {
    setFilter(filters)
    setLimit(c.pageSize)
  }
  return (
    <Section id="catalog">
      <div className="catalog-header">
        <Heading data={c} />
        <div className="tabs flex" role="group" aria-label={c.category}>
          {Object.entries({ '': c.all, ...c.categories }).map(([id, label]) => (
            <button
              key={id}
              aria-pressed={(filter.category || '') === id}
              onClick={() =>
                update(id === site.masks.id ? { category: id } : { ...filter, category: id })
              }
            >
              {label}
            </button>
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
      <div className="cards grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {results.slice(0, limit).map((p) => (
          <Product key={p.sku} product={p} selected={items.includes(p.sku)} toggle={toggle} />
        ))}
      </div>
      {!results.length && <div className="text-center py-14">{c.empty}</div>}
      {results.length > limit && (
        <Button
          variant="frame"
          icon={Plus}
          className="mx-auto mt-8"
          onClick={() => setLimit(limit + c.pageSize)}
        >
          {c.more}
        </Button>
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
