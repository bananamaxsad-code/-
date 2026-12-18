// Одна и та же точка захвата для объёмной нити и облегчённой версии.
export function followPointer(schedule) {
  let targetX = 0
  let targetY = 0
  let held = false
  let lastTime = 0
  const pin = { x: 0, y: 0, strength: 0 }

  function move(event) {
    if (event.pointerType === 'touch') return
    targetX = event.clientX
    targetY = event.clientY
    if (!held && pin.strength < 0.01) {
      pin.x = targetX
      pin.y = targetY
    }
    held = true
    schedule?.()
  }
  function release() {
    held = false
    schedule?.()
  }
  function update(time) {
    const dt = Math.min(0.05, (time - lastTime) / 1000)
    lastTime = time
    // Экспоненциальное сглаживание сохраняет задержку при любой частоте кадров.
    const blend = 1 - Math.exp(-dt * 31)
    pin.x += (targetX - pin.x) * blend
    pin.y += (targetY - pin.y) * blend
    pin.strength += (Number(held) - pin.strength) * (1 - Math.exp(-dt * (held ? 22 : 6)))
    if (Math.abs(Number(held) - pin.strength) < 0.001) pin.strength = Number(held)
    if (Math.abs(targetX - pin.x) < 0.05) pin.x = targetX
    if (Math.abs(targetY - pin.y) < 0.05) pin.y = targetY
    if (pin.x !== targetX || pin.y !== targetY || pin.strength !== Number(held)) schedule?.()
    return pin
  }
  window.addEventListener('pointermove', move, { passive: true })
  document.documentElement.addEventListener('pointerleave', release)
  window.addEventListener('blur', release)
  return {
    update,
    dispose() {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', release)
      window.removeEventListener('blur', release)
    },
  }
}

// Точка захвата скользит по нити. Смещение плавно затухает к концам.
// Точки хранятся по четыре значения (x, y, z, длина дуги) в формате текстуры WebGL.
export function pullStrand(line, pin, along) {
  if (!pin?.strength) return
  const rings = line.length / 4 - 1
  const index = Math.min(0.94, Math.max(0.06, along)) * rings
  const start = Math.floor(index) * 4
  const fraction = index % 1
  const dx = pin.x - (line[start] + (line[start + 4] - line[start]) * fraction)
  const dy = pin.y - (line[start + 1] + (line[start + 5] - line[start + 1]) * fraction)
  for (let i = 0; i <= rings; i++) {
    const relative = (i - index) / rings
    const end = Math.min(1, Math.min(i, rings - i) / (rings * 0.06))
    const weight = pin.strength * end * end * (3 - 2 * end) * Math.exp(-relative * relative * 23)
    line[4 * i] += dx * weight
    line[4 * i + 1] += dy * weight
  }
}
