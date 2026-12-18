import { blooms, flowerArt, horizon, paintMeadow, randomSource } from './meadowArt'
import { advanceWave, clamp, pointerInfluence, scatter, stillField } from './flowerMotion'

function makeFlowers(width) {
  const random = randomSource(72913)
  const count = Math.round(Math.max(145, Math.min(440, width * 0.25)))
  // Place the foreground first, keeping a gap between nearby flower heads.
  const front = width < 768
    ? [[0.085, 0.86, 58], [0.91, 0.74, 64], [0.47, 0.96, 44]]
    : [[0.065, 0.918, 112], [0.237, 0.94, 54], [0.47, 0.9, 77], [0.692, 0.95, 61], [0.963, 0.81, 102]]
  const flowers = front.map(([x, y, size]) => ({ x, y, size, depth: 1 }))
  for (let i = count; i > 0; i--) {
    const depth = i / count
    const size = (4 + 39 * depth ** 3.4) * (0.52 + random() * 0.74)
    for (let attempt = 0; attempt < 6; attempt++) {
      const x = random()
      const y = horizon(x) + 0.015 + depth ** 1.8 * (0.923 - horizon(x)) + (random() - 0.5) * 0.12
      if (flowers.some(other => {
        const gap = (size + other.size) * 0.52
        return Math.abs(other.x - x) * Math.min(1360, width) < gap && Math.abs(other.y - y) * 790 < gap
      })) continue
      flowers.push({ x, y, depth, size })
      break
    }
  }
  flowers.reverse()

  return flowers.map((flower, i) => ({
    ...flower,
    page: random(),
    edge: Math.abs(flower.x * 2 - 1),
    angle: (random() - 0.5) * 0.76,
    variant: i % blooms.length,
    phase: random() * Math.PI * 2,
    speed: 0.72 + random() * 0.72,
    open: 0,
    impulse: 0,
    pushX: 0,
    pushY: 0,
  }))
}

function drawBloom(ctx, art, flower, size, time, scale) {
  const { variant, open, phase } = flower
  const half = -size / 2
  if (!open) {
    const pixels = size * scale
    const image = art.flowers[variant][pixels <= 15 ? 0 : pixels <= 48 ? 1 : 2]
    ctx.drawImage(image, half, half, size, size)
    return
  }

  // Draw exactly the same petals around the same origin as the intact bloom.
  // Each one follows its own arc and twists about its long axis in the breeze.
  ctx.save()
  ctx.translate(flower.pushX * 72 * open, flower.pushY * 72 * open)
  const parts = blooms[variant]
  for (let i = 0; i < parts.length; i++) {
    const [turn, breadth, length] = parts[i]
    const flutter = Math.sin(time * (2.5 + i * 0.34) + phase + i)
    const angle = turn + open * (flutter * 0.24 + (i - 2) * 0.11)
    const travel = open * (42 + size * 0.48 + 18 * Math.cos(phase + i * 3) + flutter * 7)
    ctx.save()
    ctx.translate(Math.sin(angle) * travel, -Math.cos(angle) * travel - 12 * open)
    ctx.rotate(turn + open * ((i % 2 ? 1 : -1) * 2.3 + flutter))
    ctx.scale(breadth * (1 - open * (0.35 + 0.3 * flutter)), length)
    const side = size + Math.max(0, 32 - size) * open
    ctx.drawImage(art.petal, -side / 2, -side / 2, side, side)
    ctx.restore()
  }
  ctx.restore()
  ctx.drawImage(art.center, half, half, size, size)
}

export function mountFlowerField(canvas) {
  const ctx = canvas.getContext('2d')
  const meadow = document.querySelector('.hero .meadow')
  const darkSections = [...document.querySelectorAll('main [data-dark], footer[data-dark]')]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let wave = stillField(window.scrollY)
  let blend
  let flowers = []
  let regions = []
  let art, scale, width, height, heroTop, heroHeight, pointer, frame, lastFrame
  let clock = 0

  function schedule() {
    if (!document.hidden) frame ??= requestAnimationFrame(draw)
  }

  function measure() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio, 2.5)
    const bounds = meadow.getBoundingClientRect()
    heroTop = bounds.top + window.scrollY
    regions = darkSections.map(section => {
      const { top, bottom } = section.getBoundingClientRect()
      return { top: top + window.scrollY, bottom: bottom + window.scrollY }
    })
    if (width !== w || scale !== ratio || heroHeight !== bounds.height) {
      paintMeadow(meadow, w, bounds.height, ratio)
      heroHeight = bounds.height
    }
    if (ratio !== scale) art = flowerArt(ratio)
    if (width !== w) flowers = makeFlowers(w)
    if (width !== w || height !== h || scale !== ratio) {
      scale = ratio
      width = w
      height = h
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
    }
    schedule()
  }

  function draw(time) {
    frame = undefined
    if (!width || document.hidden) return
    const moving = !reduced.matches && !document.body.classList.contains('entering')
    const dt = moving && lastFrame !== undefined ? Math.min(0.04, (time - lastFrame) / 1000) : 0
    lastFrame = time
    clock += dt
    const scroll = window.scrollY
    if (moving) advanceWave(wave, scroll, dt)
    else wave = stillField(scroll)

    const end = heroTop + heroHeight
    const target = clamp(scroll / end)
    if (blend === undefined || !moving) blend = target
    else blend += (target - blend) * (1 - Math.exp(-7 * dt))
    const spread = blend * blend * (3 - 2 * blend)
    const mobile = width < 768
    const factor = mobile ? 0.82 : Math.min(1.22, Math.max(0.76, width / 1360))
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    for (const flower of flowers) {
      const { x, y, depth, edge, phase } = flower
      const gust = Math.sin(clock * flower.speed + phase)
      const angle = wave.phase - x * 5.6 + depth * 3.3 + 0.2 * Math.sin(phase)
      const lift = wave.swell * Math.sin(angle)
      const wind = wave.swell * Math.cos(angle)
      const skyY = heroTop + heroHeight * y - blend * end * 0.56
      const px = width * x + gust * (1 + depth * 4) + wind * (9 + depth * 31)
      const py = skyY * (1 - spread) + height * flower.page * spread +
        Math.cos(clock * 0.95 + phase) * (0.55 + depth * 1.6) -
        (lift + wave.swell * 0.28) * Math.min(height, 1040) * (0.09 + depth * 0.17)
      const docY = scroll + py
      const hero = docY < end
      const dark = hero || regions.some(region => docY >= region.top && docY < region.bottom)
      const size = flower.size * factor * (1 - spread * 0.39) * (1 + lift * 0.15)
      const reach = (mobile ? 41 : 62) + size * 0.4
      const hit = moving && pointer && size > 5
        ? pointerInfluence(px, py, reach, pointer) : null
      if (hit || flower.open) scatter(flower, hit, dt)
      if (py < -160 || py > height + 160) continue

      let alpha = dark ? 0.17 + edge * 0.24 : 0.08 + edge * 0.14
      if (hero) {
        const copy = mobile ? clamp((y - 0.49) * 5) : clamp((x - 0.38) * 2.5) + clamp((y - 0.805) * 6)
        const caption = mobile
          ? ((x - 0.83) / 0.2) ** 2 + ((y - 0.85) / 0.065) ** 2
          : ((x - 0.875) / 0.1) ** 2 + ((y - 0.72) / 0.13) ** 2
        alpha = (0.44 + 0.48 * depth) * (0.24 + 0.76 * clamp(copy)) * (1 - 0.8 * Math.exp(-caption))
      }
      ctx.globalAlpha = clamp(alpha + flower.open * (dark ? 0.42 : 0.3))
      ctx.setTransform(scale, 0, 0, scale, px * scale, py * scale)
      const turn = flower.angle + gust * 0.08 + wind * 0.46
      if (hero && size > 11 && spread < 0.5) {
        const length = Math.min(size * 2.35, end - docY)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(-turn * length * 0.5, length * 0.45, -turn * length * 0.45 + gust * 4, length)
        ctx.lineWidth = size * 0.023
        ctx.strokeStyle = 'rgba(65,85,62,' + (0.8 * (1 - spread * 2)) + ')'
        ctx.stroke()
      }
      ctx.rotate(turn)
      drawBloom(ctx, art[Number(dark)], flower, size, clock, scale)
    }
    if (pointer) {
      pointer.prevX = pointer.x
      pointer.prevY = pointer.y
    }
    if (moving) schedule()
  }

  function move(event) {
    if (!event.isPrimary || reduced.matches) return
    const { clientX: x, clientY: y } = event
    pointer ??= { prevX: x, prevY: y }
    pointer.x = x
    pointer.y = y
  }

  function leave() {
    pointer = null
  }

  function release(event) {
    if (event.pointerType !== 'mouse') leave()
  }

  function reset() {
    cancelAnimationFrame(frame)
    frame = lastFrame = undefined
    blend = undefined
    wave = stillField(window.scrollY)
    leave()
    for (const flower of flowers) flower.open = flower.impulse = 0
    schedule()
  }

  const resize = new ResizeObserver(measure)
  resize.observe(canvas)
  resize.observe(meadow)
  resize.observe(document.querySelector('main'))
  resize.observe(document.querySelector('footer'))
  const entrance = new MutationObserver(reset)
  entrance.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  const controller = new AbortController()
  const options = { passive: true, signal: controller.signal }
  window.addEventListener('resize', measure, options)
  window.addEventListener('scroll', schedule, options)
  window.addEventListener('pointermove', move, options)
  window.addEventListener('pointerdown', move, options)
  window.addEventListener('pointerup', release, options)
  window.addEventListener('pointercancel', leave, options)
  document.documentElement.addEventListener('pointerleave', leave, options)
  window.addEventListener('blur', leave, options)
  document.addEventListener('visibilitychange', reset, options)
  reduced.addEventListener('change', reset, options)
  measure()

  return () => {
    resize.disconnect()
    entrance.disconnect()
    controller.abort()
    cancelAnimationFrame(frame)
  }
}
