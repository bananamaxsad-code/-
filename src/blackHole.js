import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three'

// Траектории лучей в плоскости орбиты, в единицах радиуса Шварцшильда.
// u = 1/r, u'' = 3u²/2 − u. Для каждой точки экрана нужны только
// пересечения с диском. Готовим таблицу один раз для всех кадров.
const shadow = 1.5 * Math.sqrt(3)
const maxImpact = 14
function rayTable() {
  const width = 1536
  const height = 768
  const data = new Uint8Array(width * height * 2)
  const step = (3 * Math.PI) / height
  for (let x = 0; x < width; x++) {
    let speed = width / ((x + 0.5) * maxImpact)
    let u = speed * step * 0.5
    for (let y = 0; y < height; y++) {
      if (u <= 0) break
      u = Math.min(1, u)
      const value = Math.round(u * 65535)
      const pixel = (y * width + x) * 2
      data[pixel] = value >> 8
      data[pixel + 1] = value & 255
      speed += step * u * (1.5 * u - 1)
      u += speed * step
    }
  }
  const map = new DataTexture(data, width, height, RGFormat)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

// Текстура с фиксированным зерном сохраняет структуру плазмы при приближении.
function turbulence() {
  const size = 512
  const data = new Uint8Array(size * size * 4)
  let seed = 127
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const map = new DataTexture(data, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

const fragmentShader = `
uniform vec2 size;
uniform sampler2D orbits, grain;
uniform float time, impactLimit, shadowRadius;
const float pi = 3.14159265;

vec2 rotate(vec2 p, float angle) {
  float c=cos(angle), s=sin(angle);
  return mat2(c,s,-s,c)*p;
}

float stars(vec2 p, float density) {
  vec2 grid = p*density;
  vec4 seed = textureLod(grain,(floor(grid)+.5)/512.,0.);
  vec2 d = fract(grid)-mix(vec2(.13),vec2(.87),seed.xy);
  float spot = exp(-dot(d,d)*mix(1200.,52.,seed.w));
  return smoothstep(.89,1.,seed.z)*spot*(.38+1.4*pow(seed.w,4.));
}

float disk(float impact, float angle, vec2 direction) {
  vec2 packedU = texture(orbits,vec2(impact/impactLimit,angle/(3.*pi))).rg;
  float u = dot(packedU,vec2(256.,1.))/257.;
  float r = 1./max(u,.0001);
  if (r<2.8 || r>36.) return 0.;
  float azimuth = atan(cos(angle),direction.x*sin(angle));
  // Скорость вращения убывает с радиусом, оставляя вытянутые волокна.
  float a = azimuth/(2.*pi) - time*1.9*pow(r,-1.5);
  float radial = log(r);
  float swirl = 2.*pi*(a+.24*radial);
  vec2 orbit=vec2(cos(swirl),sin(swirl));
  float eddy = texture(grain,vec2(4.*orbit.x,16.*radial+orbit.y)/512.).r-.5;
  float band = radial + .019*eddy + .003*sin(4.*azimuth+15.*radial-time*1.4);
  vec2 uv = vec2(9.*orbit.y,113.*band+.43*orbit.x)/512.;
  vec3 gas = texture(grain,uv).rgb;
  vec3 fine = texture(grain,uv*3.+orbit*.07).rgb;
  float mist = texture(grain,uv*8.+orbit*.15).r;
  float folds = .61*eddy + .65*gas.g + .55*fine.r + .46*mist;
  float streaks = pow(max(.0,folds),3.) + .15;
  float emissive = smoothstep(2.85,3.8,r)*pow(3.8/r,4.35)*(1.-smoothstep(20.,36.,r));
  float blueShift = 1. - .44*direction.x*sqrt(3./r);
  return emissive*streaks*blueShift*blueShift;
}

void main() {
  vec2 p = (gl_FragCoord.xy-.5*size) / min(size.y*.284,size.x*.351);
  p = rotate(p,-.165-time*.021);
  float b = length(p);
  vec2 n = p/max(.0001,b);
  float tilt = .184+.022*sin(time*1.55);
  float theta = atan(sin(tilt),-n.y*cos(tilt));
  float impact = b*shadowRadius;
  float direct = disk(impact,theta,n);
  float echo = disk(impact,theta+pi,n);
  float photon = disk(impact,theta+2.*pi,n);
  float delta = abs(b-1.);
  float aa = max(fwidth(b),.001);
  float rim = exp(-delta/max(.004,aa))*1.6 + exp(-delta*48.)*.2;
  float halo = exp(-delta*12.)*.18 + exp(-delta*2.7)*.053;
  float diskGlow = exp(-abs(p.y+.17)*3.9)/(1.+b*b*.34);
  float outside = smoothstep(.96,1.10,b);
  vec2 sky = p*(1.-.52/max(1.,b*b));
  float dust = stars(sky,18.) + stars(sky,49.)*.65;
  vec2 cloudUV = sky*vec2(.005,.017);
  float cloud = texture(grain,cloudUV).g*.52+texture(grain,cloudUV*3.).b*.32+
      texture(grain,cloudUV*10.).g*.16;
  float skyLight = dust + .18*pow(cloud,4.);
  float haze = (halo+diskGlow*.52)*(.42+cloud)*(1.-.48*n.x);
  float corona = exp(-abs(b-1.42)*5.5)*.24*(.55+cloud)*(1.-.63*n.x);
  float diskLight = direct + echo*.81 + photon*.62;
  float light = diskLight*2.25 + rim/(1.+8.*direct) + corona*outside
      + haze*smoothstep(.78,1.,b) + skyLight*outside;
  vec3 tint = mix(vec3(.81,.87,.96),vec3(1.,.966,.90),smoothstep(.0,.95,light));
  vec3 color = 1.-exp(-light*tint);
  float dithering = textureLod(grain,gl_FragCoord.xy/512.,0.).b-.5;
  gl_FragColor = vec4(pow(color, vec3(.79)) + .019*dithering*smoothstep(.7,1.,b),1.);
}`

export function createBlackHole(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context })
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const scene = new Scene()
  const orbits = rayTable()
  const grain = turbulence()
  const size = new Vector2()
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        size: { value: size },
        time: { value: 0 },
        orbits: { value: orbits },
        grain: { value: grain },
        shadowRadius: { value: shadow },
        impactLimit: { value: maxImpact },
      },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader,
    }),
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  function resize(w, h) {
    renderer.setSize(w, h, false)
    renderer.getDrawingBufferSize(size)
  }
  function draw(seconds) {
    mesh.material.uniforms.time.value = seconds
    renderer.render(scene, camera)
  }
  function dispose() {
    mesh.geometry.dispose()
    mesh.material.dispose()
    orbits.dispose()
    grain.dispose()
    renderer.dispose()
  }
  return { resize, draw, dispose }
}
