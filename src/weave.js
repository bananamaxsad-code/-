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
import { edgePath, heroPaths, trailSegments } from './threadMotion'

// Каждое кольцо трубы следует за осью нити. Разворачиваем его поперёк
// касательной, чтобы нить не сплющивалась даже при резком изгибе.
const vertexShader = `
uniform sampler2D line;
uniform float radius, tracking;
varying vec2 textile;
varying vec3 side;
varying vec2 screenPoint;
void main() {
  int last = textureSize(line,0).x - 1;
  int i = int(uv.x*float(last)+.5);
  vec4 center = texelFetch(line,ivec2(i,0),0);
  vec3 prev = texelFetch(line,ivec2(max(0,i-1),0),0).xyz;
  vec3 next = texelFetch(line,ivec2(min(i+1,last),0),0).xyz;
  vec3 tangent = next-prev;
  if (length(tangent.xy) < .001) tangent = next-center.xyz;
  if (length(tangent.xy) < .001) tangent = center.xyz-prev;
  vec3 axis = normalize(tangent);
  vec3 across = normalize(vec3(axis.y,-axis.x,0.));
  float angle = uv.y*6.2831853;
  side = across*sin(angle)+cross(across,axis)*cos(angle);
  textile = vec2(center.w/radius,angle);
  float twist = textile.x*1.62+angle*3.;
  float relief = .96+.098*cos(twist)-.025*cos(2.*twist);
  float remaining = texelFetch(line,ivec2(last,0),0).w - center.w;
  float roundness = 1.-clamp(remaining/radius,0.,1.);
  float cap = sqrt(max(.01,1.-roundness*roundness));
  vec3 p = center.xyz + radius*relief*mix(1.,cap,tracking)*side;
  screenPoint=p.xy;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

const fragmentShader = `
uniform vec2 bands[3];
uniform float page, secondary, width, tracking;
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
  float ply=.5+.5*cos(11.*fibers+.32*sin(helix));
  float grain=mix(1.,rib,.34*(1.-smoothstep(2.,5.,fwidth(31.*fibers))));
  grain*=mix(.88,1.08,ply);
  vec3 N=normalize(vec3(side.xy,abs(side.z)) + vec3(.14,-.26,.08)*sin(helix)+.115*(fluff-.5));
  vec3 key=normalize(vec3(-.28,-.83,.57));
  float diffuse=max(0.,dot(N,key));
  float silk=pow(max(0.,dot(N,normalize(vec3(.27,-.58,.8)))),14.);
  float edge=pow(1.-abs(N.z),2.)*(.43+.57*diffuse);
  float light=(.072+.25*diffuse+.24*silk+.55*edge)*(1.-.72*seam)*grain*(.72+fluff*.6);
  vec3 charcoal=vec3(.04+light*.31);
  vec3 lit=vec3(.012)+light*vec3(.94,.968,1.);
  float margin=min(screenPoint.x,width-screenPoint.x);
  float alpha=mix(.92,.17,smoothstep(16.,85.,margin));
  alpha=mix(max(alpha*page, .43*tracking), .94-.16*secondary,dark);
  gl_FragColor=vec4(mix(charcoal,lit,dark),alpha);
}`

const rings = trailSegments

function createStrand(path, secondary, box, uniforms) {
  const { width, height } = box
  const curve = new CatmullRomCurve3(
    path.map(([x, y, z]) => new Vector3(x * width, box.heroTop + y * box.heroHeight, z)),
  )
  const edgeCurve = new CatmullRomCurve3(
    edgePath.map(([x, y]) => new Vector3((secondary ? 1 - x : x) * width, y * height, 0)),
  )
  const rest = curve.getSpacedPoints(rings)
  const edge = edgeCurve.getSpacedPoints(rings)
  const radius = secondary ? Math.min(15, width * 0.0089) * 0.7 : Math.min(22, width * 0.012)
  const line = new Float32Array((rings + 1) * 4)
  const texture = new DataTexture(line, rings + 1, 1, RGBAFormat, FloatType)
  const material = new ShaderMaterial({
    uniforms: {
      ...uniforms,
      line: { value: texture },
      secondary: { value: secondary },
      radius: { value: radius },
      tracking: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(new TubeGeometry(curve, rings, radius, secondary ? 24 : 32, false), material)
  mesh.frustumCulled = false

  function update(shift, page, trail) {
    const following = !secondary && trail
    material.uniforms.radius.value = radius * (1 - 0.32 * page)
    material.uniforms.tracking.value = following ? 1 : 0
    for (let i = 0; i <= rings; i++) {
      if (following) {
        line[4 * i] = trail[2 * i]
        line[4 * i + 1] = trail[2 * i + 1]
        line[4 * i + 2] = 0
        continue
      }
      const t = i / rings
      const base = rest[i],
        side = edge[i]
      line[4 * i] =
        MathUtils.lerp(base.x, side.x, page) +
        width * 0.043 * page * Math.sin(shift * 0.003 + secondary * 3 + t * 4)
      line[4 * i + 1] = MathUtils.lerp(base.y - shift, side.y, page)
      line[4 * i + 2] = base.z * (1 - page)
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
  const uniforms = {
    bands: { value: Array.from({ length: 3 }, () => new Vector2()) },
    page: { value: 0 },
    width: { value: 1 },
  }
  let strands = []

  function resize(box) {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
    renderer.setSize(box.width, box.height, false)
    camera.right = uniforms.width.value = box.width
    camera.bottom = box.height
    camera.updateProjectionMatrix()
    scene.clear()
    strands.forEach((strand) => strand.dispose())
    strands = heroPaths.map((path, index) => createStrand(path, index, box, uniforms))
    strands.forEach((strand) => scene.add(strand.mesh))
  }

  function draw(shift, page, regions, trail) {
    regions.forEach((region, index) => {
      const box = region.getBoundingClientRect()
      uniforms.bands.value[index].set(box.top, box.bottom)
    })
    uniforms.page.value = page
    for (const strand of strands) strand.update(shift, page, trail)
    renderer.render(scene, camera)
  }

  function dispose() {
    strands.forEach((strand) => strand.dispose())
    renderer.dispose()
  }
  return { resize, draw, dispose }
}
