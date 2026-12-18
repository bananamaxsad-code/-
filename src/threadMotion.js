// Форма дуги зависит только от положения крепления и указателя.
// Четвёртая координата хранит длину дуги для равномерной скрутки волокон.
export function traceThread(line, { anchor, x, y, header }) {
  const segments = line.length / 4 - 1
  const start = -6
  const drop = y - start
  const neck = Math.min((header * 0.78) / drop, 0.3)
  let length = 0
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const u = Math.max(0, (t - neck) / (1 - neck))
    const sweep = u * u * (1.7 - 0.7 * u)
    const j = i * 4
    line[j] = anchor + (x - anchor) * sweep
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
  let width, height, header, anchor, restX, restY, frame
  let pointer = null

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
  function draw() {
    frame = null
    const x = pointer ? Math.min(width, Math.max(0, pointer.clientX)) : restX
    const y = pointer ? Math.min(height, Math.max(0, pointer.clientY)) : restY
    traceThread(line, { anchor, x, y, header })
    renderer.draw(line, regions, !!pointer)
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
