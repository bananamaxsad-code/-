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

// Небольшой локальный изгиб зависит только от текущих координат курсора.
export function bendWeight(dx, dy) {
  const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (180 * 180))
  return 0.22 * falloff * falloff
}

export function watchThreads(container, renderer, reduced) {
  const hero = document.querySelector('.hero')
  const regions = [...document.querySelectorAll('[data-dark]')]
  let frame
  let pointer = null
  let height

  function schedule() {
    frame ??= requestAnimationFrame(draw)
  }
  function measure() {
    height = container.clientHeight
    const width = container.clientWidth
    if (!width || !height) return
    renderer.resize({
      width,
      height,
      heroTop: hero.getBoundingClientRect().top + scrollY,
      heroHeight: hero.offsetHeight,
    })
    schedule()
  }
  function move(event) {
    if (event.pointerType === 'touch') return
    pointer = { x: event.clientX, y: event.clientY }
    schedule()
  }
  function release() {
    pointer = null
    schedule()
  }
  function draw() {
    frame = null
    const shift = scrollY
    const t = Math.max(0, Math.min(1, (shift / height - 0.04) / 0.73))
    const page = reduced ? 0 : t * t * (3 - 2 * t)
    renderer.draw(shift, page, regions, pointer)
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
