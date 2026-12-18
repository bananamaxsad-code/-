export const clamp = value => Math.max(0, Math.min(1, value))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export function stillField(scroll) {
  return { scroll, velocity: 0, phase: 0, swell: 0 }
}

// Integrate a speed-limited wave separately from page position. A large wheel
// step or an anchor jump must never skip a crest in a single frame.
export function advanceWave(state, target, dt) {
  const delta = target - state.scroll
  state.scroll += delta * ease(7, dt)
  const speed = Math.tanh(delta / 185)
  state.velocity += (speed - state.velocity) * ease(10, dt)
  state.phase += state.velocity * dt * 4.8
  const energy = Math.abs(state.velocity)
  state.swell += (energy - state.swell) * ease(energy > state.swell ? 8 : 2.8, dt)
}

// Test the whole path since the last frame, including fast pointer sweeps.
export function pointerInfluence(x, y, radius, pointer) {
  const dx = pointer.x - pointer.prevX
  const dy = pointer.y - pointer.prevY
  const u = x - pointer.prevX
  const v = y - pointer.prevY
  const t = clamp((u * dx + v * dy) / (dx * dx + dy * dy || 1))
  const pushX = (u - t * dx) / radius
  const pushY = (v - t * dy) / radius
  const force = 1 - pushX ** 2 - pushY ** 2
  if (force > 0) return { pushX, pushY, force }
}

export function scatter(flower, hit, dt) {
  const force = hit?.force ?? 0
  if (hit) {
    const weight = flower.open ? ease(16, dt) : 1
    flower.pushX += (hit.pushX - flower.pushX) * weight
    flower.pushY += (hit.pushY - flower.pushY) * weight
  }
  // A brief impulse also registers when the pointer crosses in just one frame.
  flower.impulse = Math.max(force, flower.impulse * Math.exp(-dt * 4))
  const rate = flower.impulse > flower.open ? 14 : 3.8
  flower.open += (flower.impulse - flower.open) * ease(rate, dt)
  if (flower.open < 0.001 && !force) flower.open = flower.impulse = 0
}
