// Координаты относительно первого экрана. Последнее число задаёт глубину.
export const heroPaths = [
  [
    [-0.08, 0.69, 15],
    [0.08, 0.969, 0],
    [0.28, 0.918, 30],
    [0.458, 0.96, 65],
    [0.635, 0.79, 0],
    [0.79, 0.36, -30],
    [1.07, 0.11, 0],
  ],
  [
    [0.39, -0.15, 0],
    [0.525, 0.08, 0],
    [0.558, 0.37, -15],
    [0.688, 0.31, -60],
    [0.885, 0.56, 5],
    [1.05, 0.35, 0],
  ],
]

export const edgePath = [
  [-0.07, 1.2],
  [0.03, 0.86],
  [-0.04, 0.56],
  [0.02, 0.18],
  [-0.1, -0.2],
]

export const trailSegments = 384
const pointSpacing = 12
const tipReach = 148

function between(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

export function advanceThreadTip(head, target, elapsed) {
  const stiffness = 24
  const decay = Math.exp(-stiffness * elapsed)
  const limit = Math.min(1, 54 / Math.hypot(head.x - target.x, head.y - target.y))
  const dx = (head.x - target.x) * limit
  const dy = (head.y - target.y) * limit
  const ax = head.vx + stiffness * dx
  const ay = head.vy + stiffness * dy
  const x = (dx + ax * elapsed) * decay
  const y = (dy + ay * elapsed) * decay
  const vx = (head.vx - stiffness * ax * elapsed) * decay
  const vy = (head.vy - stiffness * ay * elapsed) * decay

  if (Math.hypot(x, y) < 0.15 && Math.hypot(vx, vy) < 2) {
    return { x: target.x, y: target.y, vx: 0, vy: 0 }
  }
  return { x: target.x + x, y: target.y + y, vx, vy }
}

export function createPointerTrail() {
  const history = []
  const samples = new Float32Array((trailSegments + 1) * 2)
  let tip

  function add(x, y, limit) {
    const last = history.at(-1)
    const step = last ? Math.hypot(x - last.x, y - last.y) : 0
    tip = { x, y, distance: (last?.distance ?? 0) + step }
    if (!last || step >= pointSpacing) history.push(tip)

    const cutoff = tip.distance - limit
    while (history.length > 1 && history[1].distance <= cutoff) history.shift()
  }

  function sample(limit, anchor, head = tip) {
    if (!tip) return null
    const [oldest, next] = history
    const start = Math.max(oldest.distance, tip.distance - limit)
    const tail = start > oldest.distance && next
      ? between(oldest, next, (start - oldest.distance) / (next.distance - oldest.distance))
      : oldest
    const stem = { x: anchor.x, y: anchor.y + Math.min(158, (tail.y - anchor.y) * 0.55) }
    const points = [anchor, stem, tail, ...history.slice(1)]
    if (tip.distance > history.at(-1).distance) points.push(tip)

    // Скругляем повороты квадратичными кривыми и расставляем кольца по длине дуги.
    const curve = [{ ...anchor, distance: 0 }]
    function append(point) {
      const last = curve.at(-1)
      const distance = Math.hypot(point.x - last.x, point.y - last.y)
      if (distance > 0) curve.push({ ...point, distance: last.distance + distance })
    }
    for (let i = 1; i < points.length - 1; i++) {
      const [a, corner, b] = [points[i - 1], points[i], points[i + 1]]
      const enter = between(corner, a, Math.min(0.5, 42 / Math.hypot(a.x - corner.x, a.y - corner.y)))
      const exit = between(corner, b, Math.min(0.5, 42 / Math.hypot(b.x - corner.x, b.y - corner.y)))
      append(enter)
      for (let j = 1; j <= 6; j++) {
        const t = j / 6
        append(between(between(enter, corner, t), between(corner, exit, t), t))
      }
    }
    append(tip)

    const length = curve.at(-1).distance
    if (!length) return null
    const influence = Math.min(tipReach, length * 0.55)
    let interval = 1
    for (let i = 0; i <= trailSegments; i++) {
      const distance = (i / trailSegments) * length
      while (curve[interval].distance < distance) interval++
      const a = curve[interval - 1]
      const b = curve[interval]
      const t = (distance - a.distance) / (b.distance - a.distance)
      const u = Math.max(0, 1 - (length - distance) / influence)
      const flex = u * u * (3 - 2 * u)
      samples[2 * i] = a.x + (b.x - a.x) * t + (head.x - tip.x) * flex
      samples[2 * i + 1] = a.y + (b.y - a.y) * t + (head.y - tip.y) * flex
    }
    return samples
  }

  function clear() {
    history.length = 0
    tip = undefined
  }

  return { add, sample, clear }
}

export function watchThreads(container, renderer, reduced) {
  const hero = document.querySelector('.hero')
  const regions = [...document.querySelectorAll('[data-dark]')]
  let frame
  const trail = createPointerTrail()
  let height, trailLength, anchor, target, head, previousFrame

  function schedule() {
    frame ??= requestAnimationFrame(draw)
  }
  function measure() {
    height = container.clientHeight
    const width = container.clientWidth
    if (!width || !height) return
    trailLength = Math.min(2600, height * 2.45, width * 3.4)
    anchor = { x: width * 0.49, y: -24 }
    release()
    renderer.resize({
      width,
      height,
      heroTop: hero.getBoundingClientRect().top + scrollY,
      heroHeight: hero.offsetHeight,
    })
    schedule()
  }
  function move(event) {
    if (event.pointerType === 'touch' || !trailLength) return
    for (const point of event.getCoalescedEvents?.() ?? []) {
      trail.add(point.clientX, point.clientY, trailLength)
    }
    trail.add(event.clientX, event.clientY, trailLength)
    target = { x: event.clientX, y: event.clientY }
    head ??= { ...target, vx: 0, vy: 0 }
    schedule()
  }
  function release() {
    trail.clear()
    target = head = previousFrame = undefined
    schedule()
  }
  function draw(time) {
    frame = null
    let following
    if (target) {
      const seconds = previousFrame === undefined ? 1 / 60 : (time - previousFrame) / 1000
      head = advanceThreadTip(head, target, Math.min(seconds, 0.05))
      following = trail.sample(trailLength, anchor, head)
      previousFrame = undefined
      if (head.x !== target.x || head.y !== target.y || head.vx || head.vy) {
        previousFrame = time
        schedule()
      }
    }
    const shift = scrollY
    const t = Math.max(0, Math.min(1, (shift / height - 0.04) / 0.73))
    const page = reduced ? 0 : t * t * (3 - 2 * t)
    renderer.draw(shift, page, regions, following)
  }

  window.addEventListener('scroll', schedule, { passive: true })
  if (!reduced) {
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('blur', release)
    document.documentElement.addEventListener('pointerleave', release)
  }
  const observer = new ResizeObserver(measure)
  observer.observe(container)
  observer.observe(hero)
  measure()
  return () => {
    observer.disconnect()
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('blur', release)
    document.documentElement.removeEventListener('pointerleave', release)
    cancelAnimationFrame(frame)
    renderer.dispose?.()
  }
}
