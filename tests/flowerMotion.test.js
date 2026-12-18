import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceWave, pointerInfluence, scatter, stillField } from '../src/flowerMotion.js'

test('Быстрый взмах между кадрами задевает цветы по пути и раздвигает лепестки', () => {
  const path = { prevX: 0, prevY: 100, x: 1000, y: 100 }
  const above = pointerInfluence(500, 80, 60, path)
  const below = pointerInfluence(500, 120, 60, path)
  assert.ok(above.pushY < 0 && below.pushY > 0)
  assert.equal(above.pushX, 0)
  assert.equal(above.force, below.force)
  assert.equal(pointerInfluence(500, 180, 60, path), undefined)
  assert.equal(pointerInfluence(1090, 100, 60, path), undefined)
})

test('Лепестки расходятся и мягко возвращаются при разной частоте кадров', () => {
  const hit = pointerInfluence(12, 12, 50, { x: 12, y: 12, prevX: 12, prevY: 12 })
  for (const fps of [30, 60, 120, 180]) {
    const flower = { open: 0, impulse: 0 }
    for (let i = 0; i < fps / 2; i++) scatter(flower, hit, 1 / fps)
    assert.ok(flower.open > 0.99)
    for (let i = 0; i < fps; i++) scatter(flower, null, 1 / fps)
    assert.ok(flower.open > 0.05 && flower.open < 0.15)
    for (let i = 0; i < 2 * fps; i++) scatter(flower, null, 1 / fps)
    assert.equal(flower.open, 0)
  }
})

test('Скачок к якорю не обрывает волну, обратная прокрутка меняет её направление', () => {
  const wave = stillField(0)
  advanceWave(wave, 5000, 1 / 60)
  assert.ok(wave.phase < 0.02 && wave.swell < 0.03)
  for (let i = 0; i < 30; i++) advanceWave(wave, 5000, 1 / 60)
  assert.ok(wave.velocity > 0.5 && wave.swell > 0.5)
  for (let i = 0; i < 30; i++) advanceWave(wave, 0, 1 / 60)
  assert.ok(wave.velocity < -0.5)
  for (let i = 0; i < 240; i++) advanceWave(wave, 0, 1 / 60)
  assert.ok(wave.swell < 0.001 && wave.scroll < 0.001)
})
