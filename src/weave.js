import {
  Scene,
  Vector2,
  Vector3,
  CatmullRomCurve3,
  TubeGeometry,
  Mesh,
  OrthographicCamera,
  ShaderMaterial,
  WebGLRenderer,
} from 'three'

// Строим трубы один раз при изменении размеров. Натяжение и рельеф
// трёх скрученных прядей рассчитывает GPU без теневых карт.
const vertexShader = `
uniform vec2 cursor;
uniform vec2 viewport;
uniform float shift, lengthPx, drift, radius, kind;
attribute vec3 scrollPosition;
attribute vec3 scrollNormal;
varying vec2 thread;
varying vec3 side;
varying float distanceToEdge;
void main() {
  float page=smoothstep(.04,.77,shift/viewport.y);
  vec3 p=mix(position,scrollPosition,page);
  side=mix(normal,scrollNormal,page);
  thread=vec2(uv.x*lengthPx/radius, uv.y*6.283185);
  float phase=thread.x*1.35+thread.y*3.;
  p += side*radius*(.07*cos(phase)-.02*cos(phase*2.));
  p.y-=shift*(1.-page);
  p.x+=viewport.x*.043*sin(shift*.003+kind*3.+uv.x*4.)*page;
  vec2 delta=cursor-p.xy;
  p.xy+=delta*exp(-dot(delta,delta)/125000.)*.19;
  p.y+=sin(drift+uv.x*8.)*8.;
  distanceToEdge=min(p.x,viewport.x-p.x);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader = `
uniform vec2 bands[3];
uniform float height,kind,shift;
varying vec2 thread;
varying vec3 side;
varying float distanceToEdge;
float noise(vec2 p){return fract(sin(dot(p,vec2(41.38,70.23)))*1234.123);}
void main(){
  float y=height-gl_FragCoord.y;
  float dark=0.;
  for(int i=0;i<3;i++) dark=max(dark,step(bands[i].x,y)*step(y,bands[i].y));
  float phase=thread.x*1.35+thread.y*3.;
  float twist=.5+.5*cos(phase);
  float fiber=noise(floor(vec2(thread.x*2.,(thread.y+thread.x*.39)*30.)));
  vec3 N=normalize(vec3(side.xy,abs(side.z))+vec3(.16,-.28,.04)*sin(phase)+(.14*fiber-.07));
  float diffuse=max(0.,dot(N,normalize(vec3(-.25,-.82,.52))));
  float sheen=pow(max(0.,dot(N,normalize(vec3(.15,-.6,.8)))),13.);
  float rim=pow(1.-abs(N.z),2.)*(.25+.75*diffuse);
  float light=(.05+.19*diffuse+.19*sheen+.45*rim)*(.29+.71*twist)*(.57+fiber*.78);
  vec3 color=mix(vec3(.045)+vec3(light*.23),vec3(light)+vec3(.012),dark);
  float edge=smoothstep(16.,74.,distanceToEdge);
  float opacity=mix(.93,.07,edge)*(1.-dark)*smoothstep(35.,380.,shift)+dark*(.95-kind*.14);
  gl_FragColor=vec4(color,opacity);
}`
export function weave(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 0, 1, 0.1, 2000)
  camera.position.z = 700
  const hero = document.querySelector('.hero')
  const regions = [...document.querySelectorAll('[data-dark]')]
  const target = new Vector2(innerWidth * 0.67, innerHeight * 0.55)
  const cursor = target.clone()
  const bands = regions.map(() => new Vector2())
  const paths = [
    [
      [-0.08, 0.69, 15],
      [0.08, 0.982, 0],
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
  let frame,
    drift = 0,
    shift = scrollY,
    last = 0
  let ratio = Math.min(1.5, devicePixelRatio),
    slowFrames = 0
  function rebuild() {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.right = w
    camera.bottom = h
    camera.updateProjectionMatrix()
    const box = hero.getBoundingClientRect()
    clear()
    paths.forEach((path, kind) => {
      const points = path.map(([x, y, z]) => new Vector3(x * w, box.top + scrollY + y * box.height, z))
      const curve = new CatmullRomCurve3(points)
      const radius = Math.min(13, w * 0.0078) * (kind ? 0.7 : 1)
      const tube = new TubeGeometry(curve, 550, radius, 18, false)
      const edgeCurve = new CatmullRomCurve3(
        [
          [-0.1, -0.2],
          [0.02, 0.18],
          [-0.04, 0.56],
          [0.03, 0.86],
          [-0.07, 1.2],
        ].map(([x, y]) => new Vector3((kind ? 1 - x : x) * w, h * y, 0)),
      )
      const edge = new TubeGeometry(edgeCurve, 550, radius * 0.65, 18, false)
      tube.setAttribute('scrollPosition', edge.attributes.position)
      tube.setAttribute('scrollNormal', edge.attributes.normal)
      const mesh = new Mesh(
        tube,
        new ShaderMaterial({
          uniforms: {
            viewport: { value: new Vector2(w, h) },
            cursor: { value: cursor },
            drift: { value: 0 },
            lengthPx: { value: curve.getLength() },
            kind: { value: kind },
            shift: { value: 0 },
            radius: { value: radius },
            bands: { value: bands },
            height: { value: canvas.height },
          },
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
        }),
      )
      mesh.frustumCulled = false
      scene.add(mesh)
    })
    updateBands()
  }
  function clear() {
    for (const obj of scene.children) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    scene.clear()
  }
  function updateBands() {
    regions.forEach((r, i) => {
      const box = r.getBoundingClientRect()
      bands[i].set(box.top, box.bottom).multiplyScalar(renderer.getPixelRatio())
    })
  }
  function onMouse(e) {
    target.set(e.clientX, e.clientY)
  }
  function paint(now) {
    // Уменьшаем разрешение только при длительной просадке частоты кадров.
    slowFrames = now - last > 23 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
    if (slowFrames > 28 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio - 0.25)
      slowFrames = 0
      renderer.setPixelRatio(ratio)
      for (const obj of scene.children) obj.material.uniforms.height.value = canvas.height
      updateBands()
    }
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    drift += dt * 0.48
    cursor.lerp(target, 1 - Math.exp(-dt * 5))
    shift += (scrollY - shift) * (1 - Math.exp(-dt * 7))
    for (const obj of scene.children) {
      obj.material.uniforms.drift.value = drift
      obj.material.uniforms.shift.value = shift
    }
    renderer.render(scene, camera)
    frame = requestAnimationFrame(paint)
  }
  rebuild()
  frame = requestAnimationFrame(paint)
  const observer = new ResizeObserver(updateBands)
  observer.observe(document.body)
  window.addEventListener('resize', rebuild)
  window.addEventListener('pointermove', onMouse)
  window.addEventListener('scroll', updateBands, { passive: true })
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', rebuild)
    window.removeEventListener('scroll', updateBands)
    window.removeEventListener('pointermove', onMouse)
    cancelAnimationFrame(frame)
    clear()
    renderer.dispose()
  }
}
