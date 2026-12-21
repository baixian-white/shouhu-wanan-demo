import * as T from 'three'
import { Contact, Kit } from './kit'
import { plots, type SiteId } from './layout'
import { buildLandmark } from './landmarks'
import { districts } from './districts'
import { traffic } from './traffic'
import { waterfront } from './water'
import { dispatch } from './dispatch'

type NightLight = { material: T.MeshLambertMaterial; tint: number }
const paneColors = new Set([0x398d92, 0x3c929a, 0x36889a, 0x317d89, 0x3fa5ac])

// Batch by both geometry and lighting circuit so only the glazing lights up after dark.
function batch(group: T.Group, lights: NightLight[], campus = false) {
  type Part = T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
  const bins = new Map<string, { parts: Part[]; tint: number }>()
  for (const child of group.children) {
    if (child instanceof T.Group) batch(child, lights, campus)
    if (!(child instanceof T.Mesh) || child.material.map || child instanceof T.InstancedMesh) continue
    const c = child.material.color.getHex()
    const warm = campus && c === 0x233f49 && child.scale.y > 0.8
    const tint = warm
      ? 0xe9a24c
      : c === 0xe9ad4b
        ? 0xe6a142
        : paneColors.has(c)
          ? 0x277580
          : c === 0x79bfbb
            ? 0x68afa5
            : 0x171918
    const key = `${child.geometry.uuid}-${tint}`
    const bin = bins.get(key) ?? { parts: [], tint }
    bin.parts.push(child)
    bins.set(key, bin)
  }
  for (const { parts, tint } of bins.values()) {
    if (parts.length < 2) {
      if (tint !== 0x171918) {
        parts[0].material = parts[0].material.clone()
        lights.push({ material: parts[0].material, tint })
      }
      continue
    }
    const material = new T.MeshLambertMaterial()
    const mesh = new T.InstancedMesh(parts[0].geometry, material, parts.length)
    mesh.castShadow = mesh.receiveShadow = true
    parts.forEach((part, i) => {
      part.updateMatrix()
      mesh.setMatrixAt(i, part.matrix)
      mesh.setColorAt(i, part.material.color)
      group.remove(part)
    })
    lights.push({ material, tint })
    group.add(mesh)
  }
}

export function createCity(lite: boolean) {
  const root = new T.Group()
  const kit = new Kit()
  const shadow = new Contact()
  const lights: NightLight[] = []
  const circuits = new Map<SiteId,NightLight[]>()
  const pools = new Contact()
  const { water, tick } = waterfront(root, kit, lite)
  districts(root, kit, shadow, pools, lite)
  const sites = plots.map((p) => {
    const node = buildLandmark(p.id)
    const start=lights.length
    batch(node, lights, p.id === 'university')
    circuits.set(p.id,lights.slice(start))
    for (let i = -2; i <= 2; i++) pools.add(p.x + i * 4.08, 0.173, p.z + 7.58, 6.34, 5.75)
    node.position.set(p.x, 0, p.z)
    node.userData.site = p.id
    root.add(node)
    return node
  })
  kit.finish(root)
  shadow.finish(root)
  const lanterns = pools.finish(root)
  lanterns.material.color.setHex(0xffae53)
  lanterns.material.blending = T.AdditiveBlending
  lanterns.material.opacity = 0.52
  const move = traffic(root, lite)
  const respond = dispatch(root)
  const roof = sites[0].getObjectByName('roof')!
  let lastNight: boolean | undefined
  return {
    root,
    sites,
    roof,
    water,
    update(t: number, night: boolean, sunsetTime?: number) {
      move(t, night)
      respond(t)
      tick(t, night)
      if (sunsetTime !== undefined) {
        const on=(start:number,length=1.6)=>T.MathUtils.smoothstep(sunsetTime,start,start+length)
        const starts={civic:8,hospital:10,ev:12,university:13.5,ai:14,security:16}
        for(const [id,lamps] of circuits){
          const power=on(starts[id])
          for(const {material,tint} of lamps){
            const warm=(id==='hospital'||id==='ev')&&tint===0x277580
            material.emissive.setHex(warm?0xf4a851:tint).multiplyScalar(power)
          }
        }
        kit.tint.emissiveIntensity=1.65*on(13.4,2.8)
        lanterns.visible=true
        lanterns.material.opacity=0.55*on(9,4)
        lastNight=undefined
      } else if (lastNight !== night) {
        lanterns.material.opacity=0.52
        lastNight = night
        kit.tint.emissiveIntensity = night ? 1.43 : 0
        lanterns.visible = night
        lights.forEach(({ material, tint }) => material.emissive.setHex(night ? tint : 0))
      }
    },
  }
}
