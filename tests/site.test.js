import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express from 'express'
import { siteConfig as site } from '../src/data/siteConfig.js'
import { calculate, getProduct, makeCsv, summary } from '../src/domain.js'
import { createLeads } from '../server/leads.js'
import { advanceThreadTip, createPointerTrail } from '../src/threadMotion.js'

test('Уникальные артикулы, прайс и доступность файлов', async () => {
  const { products, catalog, masks, documents } = site
  assert.equal(new Set(products.map((p) => p.sku)).size, products.length)
  assert.equal(makeCsv().split('\r\n').length, products.length + 1)
  assert.equal(Boolean(getProduct(masks.sku)), masks.enabled)
  for (const sku of site.hero.slides) assert.ok(getProduct(sku))
  for (const url of [
    catalog.imageUrl,
    catalog.catalogSprite,
    catalog.catalogGlove,
    catalog.heroGloveSmall,
    catalog.dotUrl,
    site.quality.image,
    site.entrance.poster,
    site.entrance.portraitPoster,
    documents.declaration.fileUrl,
    documents.certificate.fileUrl,
  ]) {
    if (url.startsWith('/')) await access('public' + url)
  }
})
test('Нить тянется от верхней точки, скругляет углы и хранит недавний путь', () => {
  const trail = createPointerTrail()
  const length = 160
  const anchor = { x: 45, y: -80 }
  trail.add(0, 0, length)
  assert.deepEqual([...trail.sample(length, anchor).slice(0, 2)], [45, -80])
  trail.add(100, 0, length)
  trail.add(100, 100, length)
  trail.add(100, 105, length)

  const resting = trail.sample(length, anchor).slice()
  assert.deepEqual([...resting.slice(0, 2)], [45, -80])
  assert.deepEqual([...resting.slice(-2)], [100, 105])
  assert.ok(resting.some((x, i) => i % 2 === 0 && x > 60 && x < 100 && resting[i + 1] > 0))
  assert.ok(resting.every((x, i) => i % 2 !== 0 || x >= 45))
  const bent = trail.sample(length, anchor, { x: 100, y: 95 })
  assert.deepEqual(bent.slice(0, 30), resting.slice(0, 30))
  assert.deepEqual([...bent.slice(-2)], [100, 95])

  trail.clear()
  assert.equal(trail.sample(length, anchor), null)
})
test('Свободный конец догоняет курсор с ограниченным отставанием и успокаивается', () => {
  const target = { x: 200, y: 180 }
  let head = advanceThreadTip({ x: 0, y: 0, vx: 0, vy: 0 }, target, 1 / 60)
  const lag = Math.hypot(head.x - target.x, head.y - target.y)
  assert.ok(lag > 0 && lag < 54)
  for (let i = 0; i < 45; i++) head = advanceThreadTip(head, target, 1 / 60)
  assert.deepEqual(head, { ...target, vx: 0, vy: 0 })
})
test('Расчёт объёма округляет упаковки вверх и меняет скидку на пороге', () => {
  const order = { ...site.calculator.defaults, quantity: 10000 }
  assert.deepEqual(
    calculate(order).map((row) => row[1]),
    ['5%', '450 кг', '34'],
  )
  assert.equal(calculate({ ...order, quantity: 9999 })[0][1], '3%')
  assert.ok(summary(order).includes('Точка'))
})
test('API проверяет согласие и параметры, сохраняет полную заявку', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'specnit-test-'))
  const app = express()
  app.use(createLeads({ LEADS_DIR: dir }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/lead'
  const lead = {
    name: 'Тест',
    phone: '+7 (000) 000-00-00',
    type: 'quote',
    email: '',
    comment: '',
    consent: true,
    items: [site.products[0].sku],
    order: { ...site.calculator.defaults, quantity: 10000 },
  }
  const submit = (patch) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...lead, ...patch }),
    })
  for (const patch of [
    { consent: false },
    { phone: '9' },
    { items: ['?'] },
    { order: { ...lead.order, quantity: 1 } },
    { email: '@' },
    { type: 'review' },
  ]) {
    assert.equal((await submit(patch)).status, 400)
  }
  assert.equal((await submit({})).status, 201)
  const files = await readdir(dir)
  assert.equal(files.length, 1)
  const saved = JSON.parse(await readFile(join(dir, files[0]), 'utf8'))
  assert.deepEqual(saved.items, lead.items)
  assert.equal(saved.details[1], summary(lead.order))
})
