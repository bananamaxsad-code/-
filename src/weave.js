import {
  CatmullRomCurve3,
  DataTexture,
  FloatType,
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

// Каждое кольцо трубы следует за осью нити. Разворачиваем его поперёк
// касательной, чтобы нить не сплющивалась даже при резком изгибе.
const vertexShader = `
uniform sampler2D line;
uniform float radius, feed;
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
  textile = vec2((center.w + feed)/radius,angle);
  float twist = textile.x*1.62+angle*3.;
  float relief = .96+.079*cos(twist)-.021*cos(2.*twist);
  float taper = 1.-.55*smoothstep(.96,1.,uv.x);
  vec3 p = center.xyz + radius*relief*side*taper;
  screenPoint=p.xy;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

const fragmentShader = `
uniform vec2 bands[4];
uniform float strength;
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
  for(int i=0;i<4;i++) {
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
  vec3 charcoal=vec3(.035+light*.59);
  vec3 lit=vec3(.052)+light*vec3(1.33,1.36,1.4);
  float alpha = mix(.48,.88,dark) * strength;
  gl_FragColor=vec4(mix(charcoal,lit,dark),alpha);
}`

const rings = 320

export function weave(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 0, 1, 0.1, 2000)
  camera.position.z = 700
  const line = new Float32Array((rings + 1) * 4)
  const texture = new DataTexture(line, rings + 1, 1, RGBAFormat, FloatType)
  const uniforms = {
    line: { value: texture },
    radius: { value: 6 },
    strength: { value: 0 },
    feed: { value: 0 },
    bands: { value: Array.from({ length: 4 }, () => new Vector2()) },
  }
  // Меняется ось трубки в текстуре, сама сетка создаётся один раз.
  const axis = new CatmullRomCurve3([new Vector3(), new Vector3(1, 0, 0), new Vector3(2, 0, 0)])
  const geometry = new TubeGeometry(axis, rings, 1, 18, false)
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  scene.add(mesh)

  function resize(width, height) {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
    camera.right = width
    camera.bottom = height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    uniforms.radius.value = Math.min(5, Math.max(3.2, width * 0.0031))
  }

  function draw(points, regions, scroll, active) {
    regions.forEach((section, index) => {
      const bounds = section.getBoundingClientRect()
      uniforms.bands.value[index].set(bounds.top, bounds.bottom)
    })
    line.set(points)
    texture.needsUpdate = true
    uniforms.strength.value = active ? 1 : 0.68
    uniforms.feed.value = scroll * 0.24
    renderer.render(scene, camera)
  }

  function dispose() {
    geometry.dispose()
    texture.dispose()
    material.dispose()
    renderer.dispose()
  }
  return { segments: rings, resize, draw, dispose }
}
