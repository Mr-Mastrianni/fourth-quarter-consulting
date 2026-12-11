import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { SIDE_COLORS, type Space, type SpaceType } from '@/lib/game/engine'

const S = 1.3 // grid step
const GOLD = '#f2c14e'
const NAVY = '#0b2350'

/** Board index to [row, col] on a 7 by 7 ring, starting top-left and running clockwise. */
function cell(i: number): [number, number] {
  if (i <= 6) return [0, i]
  if (i <= 12) return [i - 6, 6]
  if (i <= 18) return [6, 6 - (i - 12)]
  return [6 - (i - 18), 0]
}
const at = (i: number) => { const [r, c] = cell(i); return new THREE.Vector3((c - 3) * S, 0, (r - 3) * S) }

function fonts() {
  const css = getComputedStyle(document.documentElement)
  const display = css.getPropertyValue('--font-anton').trim() || 'Anton, Impact, sans-serif'
  const body = css.getPropertyValue('--font-inter').trim() || 'Inter, Arial, sans-serif'
  return { display, body }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  return [c, c.getContext('2d')!] as const
}
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(' '), lines: string[] = []
  let line = ''
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > max && line) { lines.push(line); line = w } else line = t }
  lines.push(line); return lines
}

function icon(ctx: CanvasRenderingContext2D, type: SpaceType, kind: 'card' | 'loan' | undefined, x: number, y: number, s: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100)
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  const rr = (x0: number, y0: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x0, y0, w, h, r) }
  if (type === 'acc' && kind === 'card') { rr(-45, -30, 90, 60, 10); ctx.stroke(); ctx.fillRect(-45, -14, 90, 12); ctx.fillRect(-32, 12, 26, 8) }
  else if (type === 'acc') { ctx.beginPath(); ctx.moveTo(-48, -14); ctx.lineTo(0, -44); ctx.lineTo(48, -14); ctx.closePath(); ctx.stroke(); for (const cx of [-30, -10, 10, 30]) ctx.fillRect(cx - 4, -6, 8, 34); ctx.fillRect(-48, 32, 96, 8) }
  else if (type === 'play') { rr(-44, -32, 42, 64, 6); ctx.stroke(); rr(2, -32, 42, 64, 6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-32, -14); ctx.lineTo(-14, -14); ctx.moveTo(14, -14); ctx.lineTo(32, -14); ctx.moveTo(-32, 4); ctx.lineTo(-14, 4); ctx.moveTo(14, 4); ctx.lineTo(32, 4); ctx.stroke() }
  else if (type === 'pay') { ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke(); ctx.font = '900 54px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 3) }
  else if (type === 'err') { ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(46, 38); ctx.lineTo(-46, 38); ctx.closePath(); ctx.stroke(); ctx.fillRect(-4, -14, 8, 30); ctx.fillRect(-4, 23, 8, 8) }
  else if (type === 'coll') { ctx.beginPath(); ctx.moveTo(-48, -10); ctx.lineTo(0, -42); ctx.lineTo(48, -10); ctx.closePath(); ctx.fill(); for (const cx of [-30, 0, 30]) ctx.fillRect(cx - 6, -2, 12, 32); ctx.fillRect(-50, 32, 100, 10) }
  else if (type === 'pull') { ctx.beginPath(); ctx.arc(-8, -8, 28, 0, 7); ctx.stroke(); ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(40, 40); ctx.stroke() }
  else if (type === 'med') { rr(-40, -40, 80, 80, 12); ctx.stroke(); ctx.fillRect(-8, -26, 16, 52); ctx.fillRect(-26, -8, 52, 16) }
  else if (type === 'cosign') { ctx.beginPath(); ctx.arc(-18, -14, 14, 0, 7); ctx.arc(22, -14, 14, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-18, 30, 24, Math.PI, 0); ctx.arc(22, 30, 24, Math.PI, 0); ctx.fill() }
  ctx.restore()
}

function tileTexture(s: Space, locked: boolean, f: ReturnType<typeof fonts>) {
  const [c, ctx] = canvas(256, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, locked ? '#2a3550' : '#163a7e'); g.addColorStop(1, locked ? '#1d2639' : '#0e2a63')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = locked ? '#4b5878' : GOLD; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 244, 244)
  ctx.fillStyle = SIDE_COLORS[s.side]; ctx.fillRect(10, 226, 236, 20)
  const kind = s.acc ? (['secured', 'auth', 'store', 'rewards', 'biz'].includes(s.acc) ? 'card' : 'loan') : undefined
  icon(ctx, s.type, kind, 128, 72, 80, locked ? '#7f8ba6' : GOLD)
  ctx.fillStyle = locked ? '#9aa6bf' : '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `400 44px ${f.display}`
  const lines = wrap(ctx, s.name.toUpperCase(), 230).slice(0, 2)
  lines.forEach((l, i) => ctx.fillText(l, 128, 156 + i * 44 - (lines.length - 1) * 22))
  if (locked) { ctx.font = `700 20px ${f.body}`; ctx.fillStyle = "#c9d2de"; ctx.fillText(`UNLOCKS Q${s.unlock}`, 128, 213) }
  return tex(c)
}

function signTexture(title: string, sub: string | undefined, f: ReturnType<typeof fonts>) {
  const [c, ctx] = canvas(512, 256)
  ctx.fillStyle = '#081a3d'; ctx.beginPath(); ctx.roundRect(8, 8, 496, 240, 26); ctx.fill()
  ctx.strokeStyle = GOLD; ctx.lineWidth = 10; ctx.stroke()
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = `400 74px ${f.display}`
  const lines = wrap(ctx, title.toUpperCase(), 450).slice(0, 2)
  lines.forEach((l, i) => ctx.fillText(l, 256, (sub ? 108 : 128) + i * 76 - (lines.length - 1) * 38))
  if (sub) { ctx.font = `700 32px ${f.body}`; ctx.fillStyle = GOLD; ctx.fillText(sub.toUpperCase(), 256, 214) }
  return tex(c)
}

function fieldTexture(f: ReturnType<typeof fonts>) {
  const [c, ctx] = canvas(1024, 1024)
  for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? '#2f7d3d' : '#2a7237'; ctx.fillRect(0, i * 102.4, 1024, 102.4) }
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 6
  for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(40, i * 102.4); ctx.lineTo(984, i * 102.4); ctx.stroke() }
  ctx.strokeRect(40, 20, 944, 984)
  ctx.font = `400 120px ${f.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineWidth = 14; ctx.strokeStyle = NAVY; ctx.fillStyle = '#ffffff'
  ctx.strokeText('THE COMEBACK', 512, 440); ctx.fillText('THE COMEBACK', 512, 440)
  ctx.fillStyle = GOLD; ctx.strokeText('RUN', 512, 570); ctx.fillText('RUN', 512, 570)
  return tex(c)
}

function crowdTexture() {
  const [c, ctx] = canvas(1024, 256)
  ctx.fillStyle = '#0a1630'; ctx.fillRect(0, 0, 1024, 256)
  const cols = ['#1d3f86', '#2a4f9a', '#c9d2de', '#3f7fd9', '#14306b', '#f2c14e']
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)]; ctx.globalAlpha = 0.25 + Math.random() * 0.5; ctx.fillRect(Math.random() * 1024, 30 + Math.random() * 226, 4, 5) }
  ctx.globalAlpha = 1; ctx.fillStyle = '#0b2350'; ctx.fillRect(0, 0, 1024, 26)
  ctx.fillStyle = '#3f7fd9'; for (let x = 0; x < 1024; x += 128) ctx.fillRect(x + 20, 8, 80, 10)
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t
}

function dieMaterials() {
  const pips: Record<number, number[][]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]] }
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  return [3, 4, 1, 6, 2, 5].map((v) => {
    const [c, ctx] = canvas(128, 128)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = v === 1 ? '#c8102e' : NAVY
    for (const [r, k] of pips[v]) { ctx.beginPath(); ctx.arc(30 + k * 34, 30 + r * 34, v === 1 ? 16 : 12, 0, 7); ctx.fill() }
    return new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.35 })
  })
}
const FACE: Record<number, THREE.Euler> = {
  1: new THREE.Euler(0, 0, 0), 6: new THREE.Euler(Math.PI, 0, 0), 2: new THREE.Euler(-Math.PI / 2, 0, 0),
  5: new THREE.Euler(Math.PI / 2, 0, 0), 3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2),
}

function eyes(group: THREE.Group, y: number, z: number, spread = 0.07, size = 0.045) {
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })
  const black = new THREE.MeshStandardMaterial({ color: '#0b1020', roughness: 0.2 })
  for (const x of [-spread, spread]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), white); e.position.set(x, y, z); group.add(e)
    const p = new THREE.Mesh(new THREE.SphereGeometry(size * 0.5, 12, 8), black); p.position.set(x, y, z + size * 0.75); group.add(p)
  }
  const brow = new THREE.Mesh(new THREE.BoxGeometry(spread * 3, 0.018, 0.02), black); brow.position.set(0, y + size * 1.4, z + 0.01); group.add(brow)
}

function coinFace(f: ReturnType<typeof fonts>) {
  const [c, ctx] = canvas(256, 256)
  const g = ctx.createRadialGradient(110, 100, 10, 128, 128, 128); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#c8961e')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 128, 0, 7); ctx.fill()
  ctx.strokeStyle = '#9c7012'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 128, 104, 0, 7); ctx.stroke()
  ctx.fillStyle = '#7a5410'; ctx.font = `400 150px ${f.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('4', 128, 136)
  return tex(c)
}

/** Builds a playing piece. Each faces +z, toward the camera. */
function piece(id: string, f: ReturnType<typeof fonts>): THREE.Group {
  const g = new THREE.Group()
  const gold = new THREE.MeshStandardMaterial({ color: '#e0a92a', metalness: 0.85, roughness: 0.28 })
  if (id === 'me') {
    const cf = coinFace(f)
    const face = new THREE.MeshStandardMaterial({ map: cf, emissive: '#ffffff', emissiveMap: cf, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.4 })
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 40), [gold, face, face])
    coin.rotation.x = Math.PI / 2; coin.position.y = 0.42; coin.castShadow = true; g.add(coin)
    eyes(g, 0.56, 0.05, 0.09, 0.05)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: '#7fc4ff' }))
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.name = 'ring'; g.add(ring)
  } else if (id === 'max') {
    const [c, ctx] = canvas(256, 160)
    ctx.fillStyle = '#d9342b'; ctx.fillRect(0, 0, 256, 160); ctx.fillStyle = '#f2c14e'; ctx.fillRect(26, 46, 44, 34)
    ctx.fillStyle = '#ffd6d2'; ctx.font = '700 22px monospace'; ctx.fillText('•••• 9999', 26, 124)
    const m = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.4 })
    const red = new THREE.MeshStandardMaterial({ color: '#b52a22' })
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.04), [red, red, red, red, m, red])
    card.position.y = 0.32; card.rotation.z = 0.12; card.castShadow = true; g.add(card)
    eyes(g, 0.36, 0.03)
  } else if (id === 'min') {
    const [c, ctx] = canvas(128, 256)
    ctx.fillStyle = '#f6f3ea'; ctx.fillRect(0, 0, 128, 256); ctx.fillStyle = '#9aa0ad'
    for (let y = 100; y < 230; y += 22) ctx.fillRect(16, y, 60 + ((y * 7) % 36), 8)
    ctx.fillStyle = '#6d3fd0'; ctx.font = '700 22px Arial'; ctx.fillText('MIN DUE', 16, 236)
    const m = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.8 })
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.56, 0.03), [m, m, m, m, m, m])
    paper.position.y = 0.32; paper.rotation.z = -0.08; paper.castShadow = true; g.add(paper)
    eyes(g, 0.46, 0.02, 0.06, 0.04)
  } else {
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 32), gold)
      c.position.set(i === 1 ? 0.02 : 0, 0.06 + i * 0.09, 0); c.castShadow = true; g.add(c)
    }
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.03), new THREE.MeshStandardMaterial({ color: '#0b1020' }))
    shades.position.set(0, 0.2, 0.22); g.add(shades)
  }
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true })
  g.scale.setScalar(1.45)
  return g
}

const OFFSETS = [[0, 0.2], [-0.34, -0.14], [0, -0.3], [0.34, -0.14]]
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

export class Board3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200)
  private controls: OrbitControls
  private tiles: THREE.Mesh[] = []
  private pieces = new Map<string, THREE.Group>()
  private order: string[]
  private dice: THREE.Mesh[] = []
  private glow: THREE.Mesh
  private frame = 0
  private ro: ResizeObserver
  private anims = new Set<(t: number) => boolean>()
  private f = fonts()
  private level = 0
  private reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private host: HTMLElement, private spaces: Space[], ids: string[]) {
    this.order = ids
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(this.renderer.domElement)

    const sc = this.scene
    sc.background = new THREE.Color('#050d22')
    sc.fog = new THREE.Fog('#050d22', 30, 70)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minPolarAngle = 0.35; this.controls.maxPolarAngle = 1.15
    this.controls.minDistance = 7; this.controls.maxDistance = 24
    this.controls.target.set(0, 0, 0.3)

    // Lights: cool stadium wash plus a warm key light for shadows.
    sc.add(new THREE.HemisphereLight('#9cc4ff', '#0a1630', 0.9))
    const key = new THREE.DirectionalLight('#fff4dc', 2.2)
    key.position.set(-6, 14, 8); key.castShadow = true
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 })
    key.shadow.bias = -0.0005
    sc.add(key)

    // Ground, field and stands.
    const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#0d1d3c', roughness: 0.9 }))
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.12; ground.receiveShadow = true; sc.add(ground)
    const field = new THREE.Mesh(new THREE.PlaneGeometry(S * 5 - 0.1, S * 5 - 0.1), new THREE.MeshStandardMaterial({ map: fieldTexture(this.f), roughness: 0.85 }))
    field.rotation.x = -Math.PI / 2; field.position.y = -0.02; field.receiveShadow = true; sc.add(field)
    const ct = crowdTexture()
    const crowd = new THREE.MeshStandardMaterial({ map: ct, emissive: '#ffffff', emissiveMap: ct, emissiveIntensity: 0.55, roughness: 1, side: THREE.BackSide })
    const stands = new THREE.Mesh(new THREE.CylinderGeometry(19, 15, 6, 64, 1, true), crowd)
    stands.position.y = 2.2; sc.add(stands)
    for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) this.tower(x, z)

    // Tiles.
    const geo = new RoundedBoxGeometry(S - 0.12, 0.2, S - 0.12, 3, 0.06)
    const sideMat = new THREE.MeshStandardMaterial({ color: '#0a1b40', metalness: 0.2, roughness: 0.6 })
    spaces.forEach((s, i) => {
      const top = new THREE.MeshStandardMaterial({ map: tileTexture(s, false, this.f), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.06, emissiveMap: null })
      const m = new THREE.Mesh(geo, [sideMat, sideMat, top, sideMat, sideMat, sideMat])
      m.position.copy(at(i)); m.position.y = 0.1; m.receiveShadow = true; m.castShadow = true
      sc.add(m); this.tiles.push(m)
      if (s.type === 'corner') this.building(i, s)
    })
    // Highlight under the player's tile.
    this.glow = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40), new THREE.MeshBasicMaterial({ color: '#7fc4ff', transparent: true, opacity: 0.9 }))
    this.glow.rotation.x = -Math.PI / 2; this.glow.position.y = 0.22; sc.add(this.glow)

    // Pieces.
    ids.forEach((id) => { const p = piece(id, this.f); sc.add(p); this.pieces.set(id, p); this.place(id, 0) })

    // Dice.
    const dm = dieMaterials(), dg = new RoundedBoxGeometry(0.55, 0.55, 0.55, 4, 0.08)
    for (const x of [-0.45, 0.45]) {
      const d = new THREE.Mesh(dg, dm); d.position.set(x, 0.3, 1.1); d.castShadow = true
      d.setRotationFromEuler(FACE[x < 0 ? 5 : 2]); sc.add(d); this.dice.push(d)
    }

    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host)
    this.resize()
    const loop = (t: number) => {
      this.frame = requestAnimationFrame(loop)
      for (const a of [...this.anims]) if (!a(t)) this.anims.delete(a)
      const me = this.pieces.get('me')
      if (me) { const ring = me.getObjectByName('ring'); if (ring) ring.scale.setScalar(1 + Math.sin(t / 300) * 0.08) }
      this.glow.rotation.z = t / 1500
      this.controls.update()
      this.renderer.render(this.scene, this.camera)
    }
    this.frame = requestAnimationFrame(loop)
  }

  private tower(x: number, z: number) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 8), new THREE.MeshStandardMaterial({ color: '#3a4560', metalness: 0.6 }))
    pole.position.set(x, 4.5, z); this.scene.add(pole)
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.2), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#eaf3ff', emissiveIntensity: 2.5 }))
    panel.position.set(x, 9.2, z); panel.lookAt(0, 0, 0); this.scene.add(panel)
    const spot = new THREE.SpotLight('#dbe9ff', 60, 40, 0.5, 0.6, 1.6)
    spot.position.set(x, 9, z); spot.target.position.set(0, 0, 0); this.scene.add(spot, spot.target)
  }

  private building(i: number, s: Space) {
    const p = at(i), g = new THREE.Group()
    const [c, ctx] = canvas(128, 128)
    ctx.fillStyle = '#16305f'; ctx.fillRect(0, 0, 128, 128)
    for (let y = 10; y < 118; y += 22) for (let x = 10; x < 118; x += 22) { ctx.fillStyle = Math.random() > 0.25 ? '#ffd98a' : '#22406f'; ctx.fillRect(x, y, 14, 14) }
    const win = new THREE.MeshStandardMaterial({ map: tex(c), emissive: '#ffcf70', emissiveMap: tex(c), emissiveIntensity: 0.6, roughness: 0.6 })
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.75), win)
    body.position.y = 0.58; body.castShadow = true; g.add(body)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.88), new THREE.MeshStandardMaterial({ color: '#0b2350', metalness: 0.4 }))
    roof.position.y = 0.99; g.add(roof)
    if (i === 0) { const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.7), new THREE.MeshStandardMaterial({ color: '#1b3f8f', metalness: 0.5, roughness: 0.3 })); helmet.position.y = 1.05; g.add(helmet) }
    if (i === 12) for (const x of [-0.3, -0.1, 0.1, 0.3]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 10), new THREE.MeshStandardMaterial({ color: '#e7ecf4' })); col.position.set(x, 0.5, 0.42); g.add(col) }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: signTexture(s.name, s.sub, this.f), transparent: true }))
    sign.position.set(0, 1.42, 0.1); g.add(sign)
    g.scale.setScalar(0.78)
    g.position.set(p.x + Math.sign(p.x) * 0.42, 0.2, p.z + Math.sign(p.z) * 0.42)
    this.scene.add(g)
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Fit the board: portrait screens need the camera further back.
    const dist = w / h < 0.8 ? 19.5 : w / h < 1.25 ? 16.5 : 13.5
    this.camera.fov = w / h < 0.8 ? 50 : 42
    this.camera.updateProjectionMatrix()
    this.camera.position.set(0, dist * 0.72, dist * 0.7)
    this.controls.update()
  }

  setLevel(level: number) {
    if (level === this.level) return
    this.level = level
    this.spaces.forEach((s, i) => {
      if (!s.unlock) return
      const top = (this.tiles[i].material as THREE.MeshStandardMaterial[])[2]
      top.map?.dispose(); top.map = tileTexture(s, s.unlock > level, this.f); top.needsUpdate = true
    })
  }

  private spot(id: string, pos: number) {
    const k = this.order.indexOf(id), base = at(pos)
    const [ox, oz] = OFFSETS[k]
    return new THREE.Vector3(base.x + ox, 0.2, base.z + oz)
  }

  place(id: string, pos: number) {
    const p = this.pieces.get(id); if (!p) return
    p.position.copy(this.spot(id, pos))
    if (id === 'me') this.glow.position.set(at(pos).x, 0.22, at(pos).z)
  }

  private tween(ms: number, step: (k: number) => void) {
    return new Promise<void>((done) => {
      if (this.reduce) { step(1); return done() }
      let t0 = -1
      this.anims.add((t) => { if (t0 < 0) t0 = t; const k = Math.min(1, (t - t0) / ms); step(k); if (k >= 1) { done(); return false } return true })
    })
  }

  /** Moves a piece space by space with a little hop. */
  async hop(id: string, path: number[], ms = 170) {
    const p = this.pieces.get(id); if (!p) return
    for (const pos of path) {
      const from = p.position.clone(), to = this.spot(id, pos)
      await this.tween(ms, (k) => { p.position.lerpVectors(from, to, ease(k)); p.position.y = 0.2 + Math.sin(k * Math.PI) * 0.45 })
    }
    if (id === 'me') this.glow.position.set(at(path[path.length - 1]).x, 0.22, at(path[path.length - 1]).z)
  }

  /** Tumbles the dice and lands them on a and b. */
  async roll(a: number, b: number) {
    const ends = [a, b].map((v) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (Math.random() - 0.5) * 1.2, 0)).multiply(new THREE.Quaternion().setFromEuler(FACE[v])))
    const spin = this.dice.map(() => new THREE.Vector3(Math.random() * 14 + 8, Math.random() * 10, Math.random() * 14 + 8))
    const start = this.dice.map((d) => d.quaternion.clone())
    await this.tween(900, (k) => {
      this.dice.forEach((d, i) => {
        const left = 1 - ease(k)
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(spin[i].x * left, spin[i].y * left, spin[i].z * left))
        d.quaternion.copy(start[i]).slerp(ends[i], ease(k)).multiply(q)
        d.position.y = 0.3 + Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 1.4
      })
    })
    this.dice.forEach((d, i) => { d.quaternion.copy(ends[i]); d.position.y = 0.3 })
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.ro.disconnect()
    this.controls.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      mats.forEach((x) => { const s = x as THREE.MeshStandardMaterial; s.map?.dispose(); s.emissiveMap?.dispose(); s.dispose() })
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
