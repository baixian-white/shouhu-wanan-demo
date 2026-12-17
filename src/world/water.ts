import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { river, shore } from './layout'
import { Kit, type Contact } from './kit'

const shader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
    light: { value: 1 },
    mirror: { value: 1 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 mirrorUv;
    varying vec2 p;
    void main() {
      p=vec2(position.x,-position.y+28.);
      mirrorUv=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    uniform float time,light,mirror;
    uniform sampler2D tDiffuse;
    varying vec4 mirrorUv;
    varying vec2 p;
    float hash(vec2 p) {
      vec3 p3=fract(p.xyx*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main() {
      float u=p.x*.917-p.y*.398, v=p.y*.917+p.x*.398;
      float ripple=noise(vec2(u*1.25+time*.44,v*9.5-time*.6));
      float glint=noise(vec2(u*1.5,v*14.+ripple+time*.92));
      float bank=abs(p.y-28.+2.4*sin(p.x/19.)-1.4*cos(p.x/11.))/(7.7+.65*cos(p.x/8.));
      vec2 coord=mirrorUv.xy/max(mirrorUv.w,.01);
      coord+=vec2(ripple-.5,glint-.5)*vec2(.004,.018);
      vec3 reflection=texture2D(tDiffuse,coord).rgb;
      vec3 water=mix(vec3(.025,.322,.416),vec3(.045,.54,.526),clamp(pow(bank,2.),0.,1.));
      water*=.8+.23*noise(p*.2)+.13*ripple;
      water+=vec3(.105,.18,.2)*smoothstep(.85,1.,glint);
      water+=vec3(1.,.94,.72)*smoothstep(.915,.965,ripple)*smoothstep(.37,.9,glint);
      water*=mix(.96,.54,smoothstep(.88,1.,bank))*light;
      float bridgeDistance=abs(mod(p.x-15.+30.,60.)-30.);
      water*=.63+.37*smoothstep(1.9,4.1,bridgeDistance);
      gl_FragColor=vec4(mix(water,reflection*vec3(.52,.86,.94),mirror*(.13+.25*bank)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

export function waterfront(root: T.Group, kit: Kit, lite: boolean) {
  const water = new Reflector(new T.PlaneGeometry(440, 32), {
    shader,
    textureWidth: lite ? 2 : 768,
    textureHeight: lite ? 2 : 416,
    multisample: 0,
    clipBias: 0.0005,
  })
  water.rotateX(-Math.PI / 2)
  water.position.set(0, -0.97, 28)
  root.add(water)
  const uniforms = (water.material as T.ShaderMaterial).uniforms
  const reflect = water.onBeforeRender
  let last = -10
  water.onBeforeRender = function (...args) {
    if (lite) return
    const iso = args[2] instanceof T.OrthographicCamera
    uniforms.mirror.value = iso ? 0 : 1
    if (iso) return
    const now = uniforms.time.value
    if (now - last > 0.18) {
      reflect.apply(this, args)
      last = now
    }
  }
  uniforms.mirror.value = lite ? 0 : 1

  for (const sign of [-1, 1]) {
    const edge = (x: number) => river(x) + sign * shore(x)
    const strip = (inner: number, outer: number, h1: number, h2: number, color: number) => {
      const vertices: number[] = [],
        triangles: number[] = []
      for (let x = -222; x <= 222; x += 1.5) {
        const i = vertices.length / 3
        vertices.push(x, h1, edge(x) + sign * inner, x, h2, outer === 220 ? 220 * sign : edge(x) + sign * outer)
        if (i) triangles.push(i - 2, i - 1, i, i, i - 1, i + 1)
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geo.setIndex(triangles)
      geo.computeVertexNormals()
      const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
      mesh.receiveShadow = true
      root.add(mesh)
    }
    strip(0, 220, -0.16, -0.16, 0x93b86b)
    strip(0, 0, -1.25, -0.07, 0x9a9a88)
    strip(-0.07, 0.25, -0.068, -0.068, 0xf1e6c8)
    strip(0.25, 1.65, -0.08, -0.08, 0xdfc393)
    strip(1.65, 1.94, -0.07, -0.07, 0xf1e6c8)
    for (let x = -114; x < 114; x += 1.5) {
      if (Math.abs(Math.abs(x % 30) - 15) < 2.6) continue
      const z = edge(x) + sign * 0.16
      kit.box(x, 0.12, z, 0.07, 0.5, 0.07, 0x716c61)
      kit.beam([x, 0.33, z], [x + 1.5, 0.33, edge(x + 1.5) + sign * 0.16], 0.036, 0xcfc6af)
      if (!(x % 6)) kit.box(x, -0.62, z - sign * 0.18, 0.34, 0.96, 0.26, 0x888579)
    }
  }
  return {
    water,
    tick(t: number, night: boolean) {
      uniforms.time.value = t
      uniforms.light.value = night ? 0.135 : 1
    },
  }
}

export const deck = (z: number) => (z > 13 && z < 43 ? 1.28 * Math.sin((Math.PI * (z - 13)) / 30) ** 2 : 0)

export function bridge(kit: Kit, x: number, pools: Contact) {
  const warm = x !== 15
  const trim = warm ? 0xd95738 : 0xf5f2df
  const side = 2.45
  for (let i = 0; i < 30; i++) {
    const z = 13 + i
    const a = deck(z),
      b = deck(z + 1),
      y = (a + b) * 0.5
    const pitch = -Math.atan(b - a)
    kit.box(x, y - 0.245, z + 0.5, 5.32, 0.42, 1.05, 0xbbb8aa, 0, pitch)
    kit.box(x, y - 0.065, z + 0.5, 4.22, 0.12, 1.045, 0x7b8283, 0, pitch)
    if (i % 2 === 0) kit.box(x, y + 0.016, z + 0.5, 0.044, 0.024, 0.89, 0xffe5a1, 0, pitch)
    for (const s of [-1, 1]) {
      const xx = x + side * s
      kit.box(xx, y - 0.016, z + 0.5, 0.69, 0.14, 1.04, 0xf6e8cf, 0, pitch)
      kit.box(xx + s * 0.22, y + 0.35, z + 0.5, 0.087, 0.09, 1.025, trim, 0, pitch)
      kit.box(xx + s * 0.22, a + 0.18, z, 0.075, 0.34, 0.075, trim)
      if (!(i % 3)) {
        kit.shape(kit.lamp, xx + s * 0.22, a + 0.43, z, 0.17, 0.14, 0.17, 0xffebb2)
        pools.add(xx, a + 0.143, z, 3.85, 2.33)
      }
      if (i === 6 || i === 23) {
        kit.box(x + 1.7 * s, y - 1.21, z, 0.8, 2.25, 1.12, 0xdbd6c6)
        kit.box(x + 1.7 * s, y - 1.82, z, 1.1, 1, 1.5, 0xa49f95)
      }
    }
  }
  if (Math.abs(x) > 77) return
  for (const s of [-1, 1]) {
    const xx = x + side * s
    if (warm) {
      for (let i = 0; i < 22; i++) {
        const z = 17 + i,
          h = (n: number) => 0.26 + 4.6 * Math.sin((n * Math.PI) / 22)
        kit.beam([xx, h(i), z], [xx, h(i + 1), z + 1], 0.17, trim)
        if (i % 2 === 1) kit.beam([xx, deck(z), z], [xx, h(i), z], 0.045, 0xffebca)
      }
    } else {
      const offset = x > 0 ? 1 : -1
      const z = 28 + offset * 4.65
      const top = [x + 0.63 * s, 8.4, z + offset * 1.45]
      kit.beam([xx, deck(z) - 0.46, z], top, 0.24, trim)
      kit.beam([x + 2.28 * s, deck(z), z - 1.2 * offset], top, 0.135, trim)
      kit.shape(kit.lamp, top[0], 8.48, top[2], 0.23, 0.19, 0.23, 0xff7145)
      for (let i = 1; i <= 7; i++) {
        for (const sign of [-1, 1]) {
          const zz = z + offset * sign * (i * (sign > 0 ? 1.14 : 2.19))
          kit.beam(
            [xx, deck(zz) + 0.22, zz],
            [x + s * (1.49 - 0.12 * i), 5.15 + i * 0.445, z + offset * (0.75 + i * 0.095)],
            0.039,
            trim,
          )
        }
      }
    }
  }
}
