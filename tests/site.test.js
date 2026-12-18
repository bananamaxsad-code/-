import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express from 'express'
import { siteConfig as site } from '../src/data/siteConfig.js'
import { calculate, getProduct, makeCsv, summary } from '../src/domain.js'
import { createLeads } from '../server/leads.js'
import { curlThread } from '../src/threadMotion.js'

test('Уникальные артикулы, прайс и доступность файлов', async () => {
  const { products, catalog, masks, documents } = site
  assert.equal(new Set(products.map((p) => p.sku)).size, products.length)
  assert.equal(makeCsv().split('\r\n').length, products.length + 1)
  assert.equal(Boolean(getProduct(masks.sku)), masks.enabled)
  for (const sku of site.hero.slides) assert.ok(getProduct(sku))
  for (const url of [
    catalog.imageUrl,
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
test('Нить начинается у курсора, имеет конечную длину и завивается при прокрутке', () => {
  for (const segments of [96, 168]) {
    const line = new Float32Array((segments + 1) * 4)
    const trail = {
      x: 840,
      y: 430,
      phase: 0,
      speed: 0.4,
      strength: 1,
      directions: new Float32Array(16),
    }
    curlThread(line, trail, 250)
    assert.deepEqual([...line.slice(0, 2)], [trail.x, trail.y])
    assert.ok(line.every(Number.isFinite))
    assert.ok(line.at(-1) > 160 && line.at(-1) < 280)
    const end = line.slice(-4, -2)
    trail.phase += 1
    curlThread(line, trail, 250)
    assert.deepEqual([...line.slice(0, 2)], [trail.x, trail.y])
    assert.notDeepEqual(line.slice(-4, -2), end)
    trail.strength = 0
    curlThread(line, trail, 250)
    assert.equal(line.at(-1), 0)
  }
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
