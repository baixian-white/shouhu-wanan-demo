import * as T from 'three'
import { Kit } from './kit.ts'
import { plots } from './layout.ts'

export type Link = 'alert' | 'online' | 'offline' | 'hidden'

export function dispatch(city: T.Group) {
  const civic = plots.find(p => p.id === 'civic')!
  const hospital = plots.find(p => p.id === 'hospital')!
  const path = new T.QuadraticBezierCurve3(
    new T.Vector3(civic.x + 6.2, 6.6, civic.z),
    new T.Vector3(18, 22, -12),
    new T.Vector3(hospital.x - 5.4, 8.1, hospital.z + 2),
  )
  const line = new T.MeshBasicMaterial({ transparent: true, opacity: 0.86, depthWrite: false })
  const link = new T.Mesh(new T.TubeGeometry(path, 40, 0.18, 6, false), line)
  link.name = 'medical-link'
  city.add(link)
  const parcels = [0, 1, 2].map(() => {
    const parcel = new T.Mesh(new T.BoxGeometry(0.65, 0.65, 1.24), new T.MeshBasicMaterial({ color: 0xfff6d2 }))
    link.add(parcel)
    return parcel
  })
  const ambulance = new T.Group()
  ambulance.name = 'ambulance'
  const k = new Kit()
  const white = 0xfffbef, red = 0xd83d32, glass = 0x306577
  k.box(0, 0.51, 0, 2.9, 0.72, 1.07, white)
  k.box(-0.39, 1.04, 0, 2.12, 0.78, 1.07, white)
  k.box(0.92, 0.93, 0, 0.67, 0.68, 1.04, glass)
  k.box(0.88, 1.26, 0, 0.79, 0.09, 1.1, white)
  k.box(0.62, 1.43, 0, 0.29, 0.19, 0.82, 0x159ddd)
  for (const side of [-1, 1]) {
    k.box(0, 0.58, side * 0.54, 2.91, 0.18, 0.03, red)
    k.box(-0.38, 1.04, side * 0.54, 0.18, 0.57, 0.04, red)
    k.box(-0.38, 1.04, side * 0.54, 0.58, 0.18, 0.04, red)
    k.box(1.46, 0.52, side * 0.36, 0.05, 0.13, 0.19, 0xffdc74)
    for (const x of [-0.95, 0.92]) k.shape(k.rod, x, 0.22, side * 0.51, 0.24, 0.15, 0.24, 0x25313e, 0, Math.PI / 2)
  }
  k.finish(ambulance)
  city.add(ambulance)
  const beacon = new T.Mesh(new T.BoxGeometry(0.26, 0.09, 0.42), new T.MeshBasicMaterial())
  beacon.position.set(0.6, 1.55, 0)
  ambulance.add(beacon)
  const tangent = new T.Vector3()
  return (t: number, status: Link) => {
    link.visible = status !== 'hidden'
    line.color.setHex(status === 'online' ? 0x00ba89 : status === 'offline' ? 0x727c83 : 0xf16a30)
    line.opacity = status === 'alert' ? 0.77 + 0.2 * Math.sin(t * 3) : 0.93
    parcels.forEach((parcel, i) => {
      parcel.visible = status !== 'offline'
      const u = (t * 0.28 + i / parcels.length) % 1
      path.getPoint(u, parcel.position)
      parcel.lookAt(path.getTangent(u, tangent).add(parcel.position))
    })
    const progress = Math.min(1, (t % 18) / 12)
    ambulance.position.set(hospital.x - 44 + progress * 44, 0.06, hospital.z + 10.2 - 2 * progress ** 8)
    ambulance.rotation.y = progress ** 8 * Math.PI / 2
    beacon.material.color.setHex(Math.sin(t * 4) > 0 ? 0xa1f3ff : 0x136fbf)
  }
}
