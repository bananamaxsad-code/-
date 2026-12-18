const tau = 2 * Math.PI
const clamp = (n) => Math.min(1, Math.max(0, n))
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Указатель задаёт начало нити. Поворот передаётся по ней с задержкой,
// поэтому хвост плавно обходит угол при смене направления.
export function followPointer(schedule) {
  const trail = {
    x: 0,
    y: 0,
    strength: 0,
    speed: 0,
    phase: 0,
    directions: new Float32Array(16),
  }
  let lastX, lastY, lastScroll, lastTime
  let active = false
  let visibleUntil = 0
  let targetAngle = 0
  let touching = false

  function wake() {
    visibleUntil = performance.now() + (touching ? 520 : 1200)
    schedule()
  }

  function move(x, y, touch) {
    touching = touch
    if (!active) {
      lastX = x
      lastY = y
      lastTime = performance.now() - 16
      lastScroll = scrollY
      targetAngle = x < innerWidth / 2 ? 0.75 : 2.4
      trail.directions.fill(targetAngle)
      active = true
    }
    trail.x = x
    trail.y = y
    wake()
  }
  function pointer(event) {
    if (event.pointerType !== 'touch') move(event.clientX, event.clientY, false)
  }
  function touch(event) {
    const finger = event.touches[0]
    if (finger) move(finger.clientX, finger.clientY, true)
  }
  function scroll() {
    if (active) wake()
  }
  function release(event) {
    if (event.pointerType === 'touch') return
    active = false
    visibleUntil = 0
    schedule()
  }
  function update(now) {
    if (!active && !trail.strength) return null
    const dt = Math.max(0.001, Math.min(0.05, (now - lastTime) / 1000))
    lastTime = now
    const dx = trail.x - lastX
    const dy = trail.y - lastY + (scrollY - lastScroll) * (touching ? 0.42 : 1)
    lastX = trail.x
    lastY = trail.y
    lastScroll = scrollY

    const distance = Math.hypot(dx, dy)
    if (distance > 0.4) {
      const angle = Math.atan2(-dy, -dx)
      targetAngle += turn(angle - targetAngle) * Math.min(1, distance / 7)
    }
    const headings = trail.directions
    headings[0] += turn(targetAngle - headings[0]) * (1 - Math.exp(-dt * 42))
    const blend = 1 - Math.exp(-dt * 56)
    for (let i = 1; i < headings.length; i++) {
      headings[i] += turn(headings[i - 1] - headings[i]) * blend
    }

    trail.speed += (clamp(distance / (dt * 970)) - trail.speed) * (1 - Math.exp(-dt * 9))
    trail.phase += Math.min(0.38, distance * 0.011) + dt * 0.7
    const growing = now < visibleUntil
    trail.strength += (Number(growing) - trail.strength) * (1 - Math.exp(-dt * (growing ? 16 : 9)))
    if (!growing && trail.strength < 0.016) {
      trail.strength = 0
      if (touching) active = false
      return null
    }
    schedule()
    return trail
  }

  const handlers = { pointermove: pointer, touchstart: touch, touchmove: touch, scroll, blur: release }
  for (const [type, handler] of Object.entries(handlers)) {
    window.addEventListener(type, handler, { passive: true })
  }
  document.documentElement.addEventListener('pointerleave', release)
  return {
    update,
    dispose() {
      for (const [type, handler] of Object.entries(handlers)) window.removeEventListener(type, handler)
      document.documentElement.removeEventListener('pointerleave', release)
    },
  }
}

// Участки равной длины дают равномерную скрутку даже на петле.
// В каждой точке храним x, y, глубину и расстояние от курсора.
export function curlThread(line, trail, size) {
  const { x, y, strength, directions, speed, phase } = trail
  const segments = line.length / 4 - 1
  const length = size * (0.53 + 0.57 * speed) * Math.sqrt(strength)
  const step = length / segments
  line[0] = x
  line[1] = y
  line[2] = line[3] = 0
  for (let i = 1; i <= segments; i++) {
    const t = (i - 0.5) / segments
    const index = t * (directions.length - 1)
    const k = Math.floor(index)
    const direction = directions[k] + turn(directions[k + 1] - directions[k]) * (index - k)
    const loop = clamp((t - 0.23 - 0.12 * speed - 0.06 * Math.sin(phase)) / 0.69)
    const wave = 0.55 * Math.sin(8 * t - phase)
    const angle = direction + wave + tau * (1 - 0.5 * speed) * loop * loop * (3 - 2 * loop)
    const j = 4 * i
    line[j] = line[j - 4] + step * Math.cos(angle)
    line[j + 1] = line[j - 3] + step * Math.sin(angle)
    line[j + 2] = -t * 26
    line[j + 3] = step * i
  }
}
