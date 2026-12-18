import {
  CatmullRomCurve3,
  DataTexture,
  FloatType,
  MathUtils,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { followPointer, pullStrand } from './threadMotion'

// Каждое кольцо трубы следует за осью нити. Разворачиваем его поперёк
// касательной, чтобы нить не сплющивалась даже при резком изгибе.
const vertexShader = `
uniform sampler2D line;
uniform float radius;
varying vec2 textile;
varying vec3 side;
varying vec2 screenPoint;
void main() {
  int last = textureSize(line,0).x - 1;
  int i = int(uv.x*float(last)+.5);
  vec4 center = texelFetch(line,ivec2(i,0),0);
  vec3 prev = texelFetch(line,ivec2(max(0,i-1),0),0).xyz;
  vec3 next = texelFetch(line,ivec2(min(i+1,last),0),0).xyz;
  vec3 axis = normalize(next-prev);
  vec3 across = normalize(vec3(axis.y,-axis.x,0.));
  float angle = uv.y*6.2831853;
  side = across*sin(angle)+cross(across,axis)*cos(angle);
  textile = vec2(center.w/radius,angle);
  float twist = textile.x*1.62+angle*3.;
  float relief = .96+.079*cos(twist)-.021*cos(2.*twist);
  vec3 p = center.xyz + radius*relief*side;
  screenPoint=p.xy;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

const fragmentShader = `
uniform vec2 bands[3], cursor;
uniform float hold, page, secondary, width;
varying vec2 textile;
varying vec3 side;
varying vec2 screenPoint;
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
void main() {
  float dark=0.;
  for(int i=0;i<3;i++) {
    dark=max(dark,step(bands[i].x,screenPoint.y)*step(screenPoint.y,bands[i].y));
  }
  float along=textile.x;
  float around=textile.y;
  float helix=along*1.62+around*3.;
  float seam=pow(.5-.5*cos(helix),3.);
  float fibers=around+.54*along+.08*sin(helix)+.013*sin(6.*along+around*9.);
  float fluff=hash(floor(vec2(along*16.,fibers*53.)));
  float rib=.5+.5*sin(31.*fibers+.57*sin(16.*fibers));
  float grain=mix(1.,rib,.24*(1.-smoothstep(2.,5.,fwidth(31.*fibers))));
  vec3 N=normalize(vec3(side.xy,abs(side.z)) + vec3(.14,-.26,.08)*sin(helix)+.115*(fluff-.5));
  vec3 key=normalize(vec3(-.28,-.83,.57));
  float diffuse=max(0.,dot(N,key));
  float silk=pow(max(0.,dot(N,normalize(vec3(.27,-.58,.8)))),14.);
  float edge=pow(1.-abs(N.z),2.)*(.43+.57*diffuse);
  float light=(.067+.22*diffuse+.21*silk+.55*edge)*(1.-.68*seam)*grain*(.72+fluff*.6);
  vec3 charcoal=vec3(.04+light*.31);
  vec3 lit=vec3(.012)+light*vec3(.94,.968,1.);
  float margin=min(screenPoint.x,width-screenPoint.x);
  float pull=hold*(1.-secondary)*(1.-smoothstep(20.,165.,distance(screenPoint,cursor)));
  float alpha=mix(.92,.17,smoothstep(16.,85.,margin));
  alpha=mix(alpha*page, .94-.16*secondary,dark);
  gl_FragColor=vec4(mix(charcoal,lit,dark),max(alpha,pull*.94));
}`

const paths = [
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
const edgePath = [
  [-0.07, 1.2],
  [0.03, 0.86],
  [-0.04, 0.56],
  [0.02, 0.18],
  [-0.1, -0.2],
]
const rings = 384

function createStrand(path, secondary, box, uniforms) {
  const { width, height } = box
  const curve = new CatmullRomCurve3(
    path.map(([x, y, z]) => new Vector3(x * width, box.top + y * box.heroHeight, z)),
  )
  const edgeCurve = new CatmullRomCurve3(
    edgePath.map(([x, y]) => new Vector3((secondary ? 1 - x : x) * width, y * height, 0)),
  )
  const rest = curve.getSpacedPoints(rings)
  const edge = edgeCurve.getSpacedPoints(rings)
  const radius = Math.min(15, width * 0.0089) * (secondary ? 0.7 : 1)
  const line = new Float32Array((rings + 1) * 4)
  const texture = new DataTexture(line, rings + 1, 1, RGBAFormat, FloatType)
  const material = new ShaderMaterial({
    uniforms: {
      ...uniforms,
      line: { value: texture },
      secondary: { value: secondary },
      radius: { value: radius },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(new TubeGeometry(curve, rings, radius, 24, false), material)
  mesh.frustumCulled = false

  function update(shift, page, time, pin) {
    material.uniforms.radius.value = radius * (1 - 0.32 * page)
    for (let i = 0; i <= rings; i++) {
      const t = i / rings
      const base = rest[i],
        side = edge[i]
      line[4 * i] =
        MathUtils.lerp(base.x, side.x, page) +
        width * 0.043 * page * Math.sin(shift * 0.003 + secondary * 3 + t * 4)
      line[4 * i + 1] = MathUtils.lerp(base.y - shift, side.y, page) + Math.sin(time * 0.48 + t * 8) * 7
      line[4 * i + 2] = base.z * (1 - page)
    }
    if (!secondary && pin.strength) {
      const along = MathUtils.lerp((pin.x / width + 0.08) / 1.15, (1.2 - pin.y / height) / 1.4, page)
      pullStrand(line, pin, along)
    }
    // Частота скрутки зависит от длины дуги, а не от числа сегментов.
    for (let j = 4; j < line.length; j += 4) {
      line[j + 3] =
        line[j - 1] +
        Math.hypot(line[j] - line[j - 4], line[j + 1] - line[j - 3], line[j + 2] - line[j - 2])
    }
    texture.needsUpdate = true
  }
  function dispose() {
    mesh.geometry.dispose()
    texture.dispose()
    material.dispose()
  }
  return { mesh, update, dispose }
}

export function weave(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 0, 1, 0.1, 2000)
  camera.position.z = 700
  const hero = document.querySelector('.hero')
  const regions = [...document.querySelectorAll('[data-dark]')]
  const pointer = followPointer()
  const uniforms = {
    bands: { value: regions.map(() => new Vector2()) },
    cursor: { value: new Vector2() },
    hold: { value: 0 },
    page: { value: 0 },
    width: { value: innerWidth },
  }
  let strands = []
  let frame,
    shift = scrollY,
    last = 0
  let ratio = Math.min(1.5, devicePixelRatio),
    slowFrames = 0
  function updateBands() {
    regions.forEach((r, i) => {
      // Во время заставки корень страницы движется в перспективе.
      const top = r.offsetTop - scrollY
      uniforms.bands.value[i].set(top, top + r.offsetHeight)
    })
  }
  function rebuild() {
    renderer.setPixelRatio(ratio)
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    renderer.setSize(width, height, false)
    camera.right = uniforms.width.value = width
    camera.bottom = height
    camera.updateProjectionMatrix()
    scene.clear()
    strands.forEach((s) => s.dispose())
    const box = { width, height, top: hero.offsetTop, heroHeight: hero.offsetHeight }
    strands = paths.map((path, index) => createStrand(path, index, box, uniforms))
    strands.forEach((s) => scene.add(s.mesh))
    updateBands()
  }
  function paint(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (
      !strands.length ||
      (document.body.classList.contains('entering') &&
        getComputedStyle(document.getElementById('root')).opacity === '0')
    ) {
      frame = requestAnimationFrame(paint)
      return
    }
    slowFrames = dt > 0.023 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
    if (slowFrames > 28 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio - 0.25)
      slowFrames = 0
      renderer.setPixelRatio(ratio)
    }
    shift += (scrollY - shift) * (1 - Math.exp(-dt * 9))
    const page = MathUtils.smoothstep(shift, innerHeight * 0.04, innerHeight * 0.77)
    const pin = pointer.update(now)
    uniforms.page.value = page
    uniforms.cursor.value.set(pin.x, pin.y)
    uniforms.hold.value = pin.strength
    for (const strand of strands) strand.update(shift, page, now / 1000, pin)
    renderer.render(scene, camera)
    frame = requestAnimationFrame(paint)
  }
  frame = requestAnimationFrame(paint)
  const observer = new ResizeObserver(updateBands)
  observer.observe(document.body)
  const sizeObserver = new ResizeObserver(rebuild)
  sizeObserver.observe(canvas)
  sizeObserver.observe(hero)
  window.addEventListener('scroll', updateBands, { passive: true })
  return () => {
    observer.disconnect()
    pointer.dispose()
    sizeObserver.disconnect()
    window.removeEventListener('scroll', updateBands)
    cancelAnimationFrame(frame)
    strands.forEach((s) => s.dispose())
    renderer.dispose()
  }
}
