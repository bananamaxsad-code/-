// Ось идёт строго сверху вниз. Влияние изгиба равно нулю у крепления и у курсора.
// Четвёртая координата хранит длину дуги для равномерной скрутки волокон.
export function traceThread(line, { anchor, x, y, header, scroll, drift, amplitude }) {
  const segments = line.length / 4 - 1
  const start = -6
  const drop = y - start
  const neck = Math.min((header * 0.78) / drop, 0.3)
  const bend = Math.min(amplitude, drop * 0.065) * Math.sin(scroll / 235 - 1.25) + drift
  let length = 0
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const u = Math.max(0, (t - neck) / (1 - neck))
    const sweep = u * u * (1.85 - 0.85 * u)
    const j = i * 4
    line[j] = anchor + (x - anchor) * sweep + bend * 16 * u * u * (1 - u) * (1 - u)
    line[j + 1] = start + drop * t
    if (i) length += Math.hypot(line[j] - line[j - 4], line[j + 1] - line[j - 3])
    line[j + 3] = length
  }
}

// Ввод, привязка и вычисление изгиба общие для WebGL и Canvas 2D.
export function trackThread(container, renderer) {
  const line = new Float32Array((renderer.segments + 1) * 4)
  const bar = document.querySelector('header')
  const navigation = bar.querySelector('.desktop-nav')
  const actions = bar.querySelector('.header-actions')
  const regions = [bar, ...document.querySelectorAll('[data-dark]')]
  let width, height, header, anchor, restX, restY, frame, lastTime
  let pointer = null
  let x, y, lag

  function schedule() {
    frame ??= requestAnimationFrame(draw)
  }
  function measure() {
    width = container.clientWidth
    height = container.clientHeight
    header = bar.offsetHeight
    const navEnd = navigation.getBoundingClientRect().right
    const gap = (navEnd + actions.getBoundingClientRect().left) / 2
    anchor = navEnd ? gap : width - Math.max(7, width * 0.02)
    restX = navEnd ? width * 0.56 : anchor
    restY = Math.min(height * 0.72, header + document.querySelector('.hero').offsetHeight * 0.79)
    renderer.resize(width, height)
    schedule()
  }
  function move(event) {
    if (event.pointerType === 'touch') return
    pointer = { clientX: event.clientX, clientY: event.clientY }
    schedule()
  }
  function touch(event) {
    pointer = event.touches[0] ?? null
    schedule()
  }
  function release(event) {
    if (event.pointerType === 'touch') return
    pointer = null
    schedule()
  }
  function draw(now) {
    frame = null
    const dt = Math.min(0.05, (now - (lastTime ?? now - 16)) / 1000)
    lastTime = now
    const targetX = pointer ? Math.min(width, Math.max(0, pointer.clientX)) : restX
    const targetY = pointer ? Math.min(height, Math.max(0, pointer.clientY)) : restY
    // Конец точно совпадает с курсором. Только середина нити слегка отстаёт.
    const blend = pointer ? 1 : 1 - Math.exp(-dt * 14)
    x = x == null ? targetX : x + (targetX - x) * blend
    y = y == null ? targetY : y + (targetY - y) * blend
    lag = lag == null ? x : lag + (x - lag) * (1 - Math.exp(-dt * 19))
    const scroll = window.scrollY
    const drift = Math.min(24, Math.max(-24, (lag - x) * 0.13)) * Math.min(1, y / 200)
    // У правого края оставляем нить в свободном поле, пока нет касания.
    const amplitude = Math.min(38, (width - anchor) * 0.55 + Math.abs(x - anchor) * 0.1)
    traceThread(line, { anchor, x, y, header, scroll, drift, amplitude })
    renderer.draw(line, regions, scroll, !!pointer)
    if (Math.abs(x - targetX) + Math.abs(y - targetY) + Math.abs(lag - x) > 0.2) schedule()
  }

  const events = {
    pointermove: move,
    pointerdown: move,
    touchstart: touch,
    touchmove: touch,
    touchend: touch,
    touchcancel: touch,
    blur: release,
    scroll: schedule,
  }
  for (const [name, handler] of Object.entries(events))
    window.addEventListener(name, handler, { passive: true })
  document.documentElement.addEventListener('pointerleave', release)
  const observer = new ResizeObserver(measure)
  observer.observe(container)
  observer.observe(bar)
  observer.observe(navigation)
  observer.observe(actions)
  observer.observe(document.querySelector('.hero'))
  measure()
  return () => {
    observer.disconnect()
    for (const [name, handler] of Object.entries(events)) window.removeEventListener(name, handler)
    document.documentElement.removeEventListener('pointerleave', release)
    cancelAnimationFrame(frame)
    renderer.dispose?.()
  }
}
