/**
 * The humanized plan of the sheet: the development laid out as in
 * `plantaDoCartaz`, built with the app's models and seen straight from above.
 */
import * as THREE from 'three'
import type { Area, PlantaCartaz, Ponto, Quadro } from '../../../lib/loteamento/cartaz'
import type { Recursos } from './cena'
import * as modelos from './modelos'
import { cor, granulado, limparMateriais, lugar, Montagem, repetir, sorteio } from './pecas'

export interface Cartaz {
  cena: THREE.Scene
  sol: THREE.DirectionalLight
  descartar: () => void
}

/** A soft round light on the ground, as a lit lamp looks from above */
export function clarao(recursos: Recursos): THREE.MeshBasicMaterial {
  const canvas = recursos.criarCanvas(128, 128)
  const ctx = canvas.getContext('2d')!
  const degrade = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  degrade.addColorStop(0, 'rgba(255, 236, 170, 0.95)')
  degrade.addColorStop(0.25, 'rgba(255, 200, 90, 0.5)')
  degrade.addColorStop(1, 'rgba(255, 180, 60, 0)')
  ctx.fillStyle = degrade
  ctx.fillRect(0, 0, 128, 128)
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({
    map: textura,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  })
}

export function montarCartaz(planta: PlantaCartaz, recursos: Recursos, quadro: Quadro): Cartaz {
  const { largura, comprimento, rua, estrada, faixaLotes, lotes, praca, comercio } = planta
  const folha = quadro.area
  const cena = new THREE.Scene()
  // plan coordinates, mirrored like the 3D so that a top view reads them left to right
  const mundo = new THREE.Group()
  mundo.scale.x = -1
  mundo.position.x = largura
  cena.add(mundo)

  const piso = (url: string, ladrilho: number) => {
    const textura = recursos.carregarTextura(url)
    textura.wrapS = textura.wrapT = THREE.RepeatWrapping
    textura.colorSpace = THREE.SRGBColorSpace
    textura.repeat.set(1 / ladrilho, 1 / ladrilho)
    textura.anisotropy = 8
    return textura
  }
  const granito = (hex: number, variacao: number, semente: number, ladrilho: number) =>
    cor(0xffffff, { map: granulado(hex, variacao, semente, ladrilho), roughness: 0.95 })
  const areia = granito(0xe6cf9c, 20, 3, 16)
  const areiaQuadra = granito(0xeccf94, 26, 5, 6)
  const grama = granito(0x58912c, 34, 7, 7)
  const gramaLote = granito(0x4f8c24, 22, 17, 12)
  const asfalto = granito(0x44474c, 14, 13, 8)
  const calcada = granito(0xd3d0c8, 14, 11, 3)
  const piso_deck = cor(0xffffff, { map: piso('/images/floors/deck-ipe.png', 2), roughness: 0.75 })
  const piso_loja = cor(0xffd9a0, { map: piso('/images/floors/carvalho-natural.png', 2), roughness: 0.6 })
  const branco = cor(0xf6f6f1, { roughness: 0.7 })
  const amarelo = cor(0xf0c437, { roughness: 0.7 })
  const meioFio = cor(0xbfbab0, { roughness: 0.9 })
  const pedra = cor(0xdcd8ce, { roughness: 0.9 })
  const junta = cor(0xaaa59a, { roughness: 0.9 })
  const vermelho = cor(0xc0392b, { roughness: 0.5 })
  const creme = cor(0xefe6cf, { roughness: 0.8 })
  const escuro = cor(0x2b3036, { roughness: 0.4, metalness: 0.3 })
  const telha = cor(0x8b959d, { roughness: 0.45, metalness: 0.3 })
  const telhaClara = cor(0xb7bfc5, { roughness: 0.4, metalness: 0.3 })
  const tijolo = cor(0xb9633a, { roughness: 0.9 })

  const m = new Montagem()
  const r = sorteio(lotes.length * 131 + 7)
  const chao = (material: THREE.Material, a: Area, y: number) => m.chao(material, a.x0, a.z0, a.x1, a.z1, y)

  const arvores = [modelos.arvore(1), modelos.arvore(2), modelos.arvore(3)]
  const lugaresDeArvore: THREE.Matrix4[][] = [[], [], []]
  const plantar = (x: number, z: number, escala = 1) => {
    const tipo = Math.floor(r() * 3)
    lugaresDeArvore[tipo].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.85 + r() * 0.3)))
  }
  // crowns over their trunks, so a palm stays in its strip
  const coqueiros = [modelos.coqueiro(4, 0.15), modelos.coqueiro(9, 0.15)]
  const lugaresDeCoqueiro: THREE.Matrix4[][] = [[], []]
  const coqueiro = (x: number, z: number, escala = 1) => {
    lugaresDeCoqueiro[Math.floor(r() * 2)].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.9 + r() * 0.2)))
  }
  const arbustos = [modelos.arbusto(2), modelos.arbusto(5)]
  const lugaresDeArbusto: THREE.Matrix4[][] = [[], []]
  const arbusto = (x: number, z: number, escala = 1) => {
    lugaresDeArbusto[Math.floor(r() * 2)].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.8 + r() * 0.4)))
  }
  const flores = [cor(0xf2efe6), cor(0xe2b93b), cor(0xc8503f)]
  const canteiroDeFlores = (x: number, z: number, raioX: number, raioZ: number, quantas: number) => {
    for (let i = 0; i < quantas; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r())
      m.tufo(flores[i % 3], 0.18 + r() * 0.15, x + Math.cos(a) * d * raioX, 0.45, z + Math.sin(a) * d * raioZ, i, 0.7, 0)
    }
  }

  const brilho = clarao(recursos)
  const claroes: THREE.Mesh[] = []
  const acender = (x: number, z: number, raio = 1.4) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 2), brilho)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.6, z)
    mesh.renderOrder = 2
    claroes.push(mesh)
  }

  // sand all around, the public road and its sidewalks
  m.chao(areia, folha.x0 - 6, folha.z0 - 6, folha.x1 + 6, folha.z1 + 6, -0.02)
  m.chao(asfalto, folha.x0 - 6, estrada.z0, folha.x1 + 6, estrada.z1, 0.01)
  const eixoDaEstrada = (estrada.z0 + estrada.z1) / 2
  for (let x = folha.x0; x < folha.x1; x += 5.5) m.caixa(amarelo, 2.8, 0.02, 0.28, x, 0.02, eixoDaEstrada)
  for (const z of [estrada.z0 + 0.35, estrada.z1 - 0.35]) {
    m.caixa(branco, folha.x1 - folha.x0 + 12, 0.02, 0.14, largura / 2, 0.02, z)
  }
  m.chao(calcada, folha.x0 - 6, estrada.z0 - 1.2, folha.x1 + 6, estrada.z0, 0.03)
  m.chao(calcada, folha.x0 - 6, estrada.z1, folha.x1 + 6, -0.6, 0.03)

  // stone walls, with a joint every couple of metres
  const muro = (x0: number, z0: number, x1: number, z1: number) => {
    const aoLongo = z1 - z0 > x1 - x0
    m.caixa(pedra, x1 - x0, 1.8, z1 - z0, (x0 + x1) / 2, 0.9, (z0 + z1) / 2)
    for (let s = 1; s < (aoLongo ? z1 - z0 : x1 - x0); s += 1.8) {
      m.caixa(
        junta,
        aoLongo ? x1 - x0 + 0.02 : 0.12,
        0.02,
        aoLongo ? 0.12 : z1 - z0 + 0.02,
        aoLongo ? (x0 + x1) / 2 : x0 + s,
        1.81,
        aoLongo ? z0 + s : (z0 + z1) / 2
      )
    }
  }
  muro(folha.x0 - 4, -0.7, rua.x0 - 0.2, 0)
  muro(rua.x1 + 0.2, -0.7, folha.x1 + 4, 0)
  muro(-0.4, 0, 0.3, comprimento)
  muro(planta.frenteEstreita, 0, planta.frenteEstreita + 0.7, planta.alargamento)
  muro(planta.frenteEstreita, planta.alargamento, largura + 0.4, planta.alargamento + 0.7)
  muro(largura - 0.3, planta.alargamento + 0.7, largura + 0.4, comprimento)
  muro(0.3, comprimento - 0.7, largura - 0.3, comprimento)

  // the ground inside the walls before each area goes on top
  chao(calcada, { x0: 0.3, x1: planta.frenteEstreita, z0: 0, z1: planta.alargamento }, 0.02)
  chao(calcada, { x0: 0.3, x1: largura - 0.3, z0: planta.alargamento, z1: comprimento }, 0.02)

  // the main street, with its dashed middle and the lamps on both sides
  m.chao(asfalto, rua.x0, estrada.z1 - 0.1, rua.x1, praca.z0, 0.05)
  for (const x of [rua.x0, rua.x1]) m.caixa(meioFio, 0.24, 0.16, praca.z0, x, 0.08, praca.z0 / 2)
  for (let z = 1; z < praca.z0 - 2; z += 3.4) m.caixa(branco, 0.22, 0.02, 1.8, (rua.x0 + rua.x1) / 2, 0.07, z)
  const postes: [number, number, number][] = []
  for (let z = 6; z < praca.z0 - 4; z += 12) {
    postes.push([1.1, z, 0], [rua.x1 + 1.1, z + 6, Math.PI])
    acender(2.2, z, 1.7)
    acender(rua.x1, z + 6, 1.7)
  }
  const lampadas = repetir(modelos.poste(), modelos.lugares(postes))
  for (const peca of lampadas.children) peca.castShadow = false
  mundo.add(lampadas)

  // the planted strip between the sidewalk and the parking
  const { canteiro, vagas, comercio: lojasArea } = planta
  chao(grama, canteiro, 0.1)
  for (let z = canteiro.z0 + 2.4; z < canteiro.z1 - 1; z += 5) coqueiro((canteiro.x0 + canteiro.x1) / 2, z, 0.34)
  for (let z = canteiro.z0 + 0.6; z < canteiro.z1; z += 1.4) arbusto(canteiro.x0 + 0.5 + r() * 0.9, z, 0.75)

  // parking: six spaces, six cars, read from the door up
  const primeira = vagas[0]
  const ultima = vagas[vagas.length - 1]
  const meioDaVaga = (primeira.x0 + primeira.x1) / 2
  chao(cor(0x77736c, { roughness: 0.95 }), { x0: primeira.x0 - 0.2, x1: primeira.x1 + 0.2, z0: primeira.z0 - 0.6, z1: ultima.z1 + 0.6 }, 0.06)
  for (const z of [...vagas.map((v) => v.z0), ultima.z1]) {
    m.caixa(branco, primeira.x1 - primeira.x0 - 0.4, 0.02, 0.2, meioDaVaga, 0.08, z)
  }
  m.caixa(branco, 0.2, 0.02, ultima.z1 - primeira.z0, primeira.x0 + 0.2, 0.08, (primeira.z0 + ultima.z1) / 2)
  const pinturas = [0xb3362d, 0x2f5479, 0xf1f1ee, 0x565c63, 0x5e8cb4, 0xf4f4f2]
  pinturas.forEach((pintura, i) => {
    const vaga = vagas[i % vagas.length]
    mundo.add(
      repetir(modelos.carro(pintura), [
        lugar(meioDaVaga + 0.2, 0.08, (vaga.z0 + vaga.z1) / 2, -Math.PI / 2, 1.9)
      ])
    )
  })

  // the walk between the parking and the shops
  chao(calcada, { x0: primeira.x1 + 0.2, x1: lojasArea.x0, z0: lojasArea.z0, z1: lojasArea.z1 }, 0.08)

  // shops: warm floors and fronts in sight, under the curved roof
  const lojas = 6
  const passo = (comercio.z1 - comercio.z0) / lojas
  const moveis = new Montagem()
  chao(piso_loja, comercio, 0.1)
  m.caixa(creme, 0.35, 3.3, comercio.z1 - comercio.z0, comercio.x1 - 0.2, 1.65, (comercio.z0 + comercio.z1) / 2)
  for (let i = 0; i <= lojas; i++) {
    const z = comercio.z0 + passo * i
    m.caixa(creme, comercio.x1 - comercio.x0, 3.2, 0.24, (comercio.x0 + comercio.x1) / 2, 1.6, z)
    m.caixa(tijolo, comercio.x1 - comercio.x0, 0.05, 0.28, (comercio.x0 + comercio.x1) / 2, 3.22, z)
  }
  for (let i = 0; i < lojas; i++) {
    const z0 = comercio.z0 + passo * i
    modelos.interiorDaLoja(moveis, i % 3, comercio.x0, comercio.x1 - 0.4, z0, z0 + passo)
    acender(comercio.x0 + 1.2, z0 + passo / 2, 2.2)
  }
  mundo.add(moveis.grupo())
  const telhado = planta.telhado
  const forma = new THREE.Shape(telhado.map(([x, z]) => new THREE.Vector2(x, z)))
  const laje = new THREE.ExtrudeGeometry(forma, { depth: 0.3, bevelEnabled: false })
  // the shape is drawn on (x, y); laid down, its y becomes the plan's z
  laje.rotateX(Math.PI / 2)
  laje.translate(0, 3.9, 0)
  m.juntar(telha, laje)
  /** Where the roof starts across the land at a given z */
  const bordaDoTelhado = (z: number) => {
    let borda: number = comercio.x1
    telhado.forEach(([ax, az], i) => {
      const [bx, bz] = telhado[(i + 1) % telhado.length]
      if (az !== bz && (z - az) * (z - bz) <= 0) borda = Math.min(borda, ax + ((z - az) / (bz - az)) * (bx - ax))
    })
    return borda
  }
  for (let z = comercio.z0 + 3.2; z < comercio.z1; z += 1.5) {
    const x = bordaDoTelhado(z)
    if (x < comercio.x1 - 0.5) m.caixa(telhaClara, comercio.x1 - x, 0.04, 0.16, (x + comercio.x1) / 2, 3.93, z)
  }
  // a light trim drawing the curve of the roof
  telhado.slice(0, -2).forEach(([ax, az]: Ponto, i) => {
    const [bx, bz] = telhado[i + 1]
    const comprimentoDaBorda = Math.hypot(bx - ax, bz - az)
    if (!comprimentoDaBorda) return
    m.caixa(branco, comprimentoDaBorda + 0.12, 0.12, 0.32, (ax + bx) / 2, 3.96, (az + bz) / 2, {
      y: -Math.atan2(bz - az, bx - ax)
    })
  })
  // the glass entrance facing the public road
  const meioDaPorta = comercio.x0 + 6.6
  chao(cor(0x8fb1c4, { roughness: 0.15, metalness: 0.4 }), { x0: meioDaPorta - 3.6, x1: meioDaPorta + 3.6, z0: comercio.z0 - 0.4, z1: comercio.z0 + 3 }, 0.14)
  for (let x = meioDaPorta - 3.6; x <= meioDaPorta + 3.61; x += 1.8) m.caixa(branco, 0.18, 0.04, 3.4, x, 0.18, comercio.z0 + 1.3)
  modelos.abertura(m, 'storefront-entry', meioDaPorta, 1.2, comercio.z0, Math.PI, 1.4)
  for (const x of [comercio.x0 + 0.8, comercio.x1 - 1]) {
    arbusto(x, 0.9, 1.1)
    acender(x, 1.6, 1.3)
  }

  // the lawn before the gatehouse
  const { gramado, canteiroDaGuarita, guarita, passagem, deck, pergolado, churrasqueira, mesa, palmeira } = planta
  chao(grama, gramado, 0.12)
  for (let x = gramado.x0 + 1.5; x < gramado.x1 - 1; x += 2.6) {
    arbusto(x, gramado.z0 + 0.8 + r() * (gramado.z1 - gramado.z0 - 1.6), 0.8)
  }
  coqueiro(gramado.x0 + 7, (gramado.z0 + gramado.z1) / 2, 0.5)
  coqueiro(gramado.x1 - 6, (gramado.z0 + gramado.z1) / 2, 0.5)
  for (const x of [canteiro.x1 + 1, gramado.x1 - 1]) {
    const z = (gramado.z0 + gramado.z1) / 2 + 0.8
    m.cilindro(escuro, 0.12, 0.12, 2.4, x, 1.2, z, 8)
    acender(x, z, 1.8)
  }

  // the walk to the right of the gatehouse
  chao(calcada, passagem, 0.13)
  for (const z of [passagem.z0, passagem.z1]) {
    m.caixa(meioFio, passagem.x1 - passagem.x0, 0.14, 0.2, (passagem.x0 + passagem.x1) / 2, 0.07, z)
  }
  chao(grama, { x0: planta.frenteEstreita, x1: largura - 0.3, z0: passagem.z1, z1: deck.z0 - 0.2 }, 0.12)

  // the gatehouse, its planted bed and the barrier across the street
  const bedX = (canteiroDaGuarita.x0 + canteiroDaGuarita.x1) / 2
  const bedZ = (canteiroDaGuarita.z0 + canteiroDaGuarita.z1) / 2
  const bed = new THREE.CylinderGeometry(1, 1, 0.3, 40)
  bed.scale((canteiroDaGuarita.x1 - canteiroDaGuarita.x0) / 2, 1, (canteiroDaGuarita.z1 - canteiroDaGuarita.z0) / 2)
  m.juntar(pedra, bed, lugar(bedX, 0.15, bedZ))
  for (let x = canteiroDaGuarita.x0 + 1.4; x < canteiroDaGuarita.x1 - 1; x += 1.2) arbusto(x, bedZ, 1)
  canteiroDeFlores(bedX, bedZ - 0.5, (canteiroDaGuarita.x1 - canteiroDaGuarita.x0) / 2 - 1.4, 0.5, 30)
  const gx = (guarita.x0 + guarita.x1) / 2
  const gz = (guarita.z0 + guarita.z1) / 2
  const fundoDaGuarita = guarita.z1 - guarita.z0
  chao(calcada, { x0: planta.calcadaDireita.x0, x1: guarita.x1 + 1.4, z0: guarita.z0 - 0.2, z1: guarita.z1 + 0.8 }, 0.14)
  m.caixa(creme, guarita.x1 - guarita.x0, 3.2, fundoDaGuarita, gx, 1.6, gz)
  m.caixa(escuro, 6, 1.1, 0.12, gx + 1, 1.9, guarita.z0 - 0.05)
  const cantos: Ponto[] = [
    [guarita.x0 - 0.8, guarita.z1 + 1],
    [guarita.x1 + 1, guarita.z1 - 0.6],
    [guarita.x1 + 1, guarita.z0 + 1.4],
    [guarita.x0 - 0.8, guarita.z0 + 2.4]
  ]
  const aba = new THREE.ExtrudeGeometry(new THREE.Shape(cantos.map(([x, z]) => new THREE.Vector2(x, z))), {
    depth: 0.25,
    bevelEnabled: false
  })
  aba.rotateX(Math.PI / 2)
  aba.translate(0, 3.75, 0)
  m.juntar(cor(0x74848f, { roughness: 0.45, metalness: 0.3 }), aba)
  const [a0, a1] = cantos
  m.caixa(branco, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), 0.08, 0.35, (a0[0] + a1[0]) / 2, 3.8, (a0[1] + a1[1]) / 2, {
    y: -Math.atan2(a1[1] - a0[1], a1[0] - a0[0])
  })
  acender(guarita.x1 - 0.4, guarita.z0 + 0.2, 1.7)
  m.caixa(vermelho, 1, 1.3, 1, 1.4, 0.65, planta.cancela)
  const trechos = 12
  const braco = (guarita.x0 - 1.4) / trechos
  for (let i = 0; i < trechos; i++) {
    m.caixa(i % 2 ? branco : vermelho, braco, 0.18, 0.7, 1.4 + braco * (i + 0.5), 1.2, planta.cancela)
  }

  // the leisure ground: green around the deck and the courts, palms on both sides
  chao(grama, { x0: faixaLotes.x0, x1: largura - 0.3, z0: deck.z0 - 0.4, z1: lotes[0].z0 - 0.4 }, 0.1)
  for (let z = deck.z0 + 1.4; z < lotes[0].z0 - 1.6; z += 4) {
    coqueiro(faixaLotes.x0 + 1.2, z, 0.32)
    coqueiro(faixaLotes.x1 - 1.3, z + 1.4, 0.34)
    arbusto(faixaLotes.x0 + 1, z + 2, 0.85)
    arbusto(faixaLotes.x1 - 1, z + 3.2, 0.85)
  }

  // the deck with its pergola, barbecue and table
  chao(piso_deck, deck, 0.16)
  for (const z of [deck.z0, deck.z1]) m.caixa(meioFio, deck.x1 - deck.x0, 0.22, 0.2, (deck.x0 + deck.x1) / 2, 0.11, z)
  const px = (pergolado.x0 + pergolado.x1) / 2
  const pz = (pergolado.z0 + pergolado.z1) / 2
  const pw = pergolado.x1 - pergolado.x0
  const pd = pergolado.z1 - pergolado.z0
  modelos.movel(m, 'bbq-grill', px - 2.4, 0.18, pergolado.z0 + 1.2)
  modelos.movel(m, 'dining-table', px + 1.6, 0.18, pergolado.z0 + 1)
  for (const x of [pergolado.x0, pergolado.x1]) for (const z of [pergolado.z0, pergolado.z1]) m.caixa(escuro, 0.26, 2.8, 0.26, x, 1.4, z)
  for (const lado of [-1, 1]) m.caixa(telha, pw / 2 - 0.2, 0.16, pd * 0.6, px + (lado * pw) / 4, 2.85, pz + pd * 0.2)
  for (let x = pergolado.x0 + 0.4; x < pergolado.x1; x += 0.9) m.caixa(cor(0x9a7653, { roughness: 0.7 }), 0.2, 0.12, pd, x, 2.72, pz)
  const cx = (churrasqueira.x0 + churrasqueira.x1) / 2
  const cz = (churrasqueira.z0 + churrasqueira.z1) / 2
  m.caixa(tijolo, churrasqueira.x1 - churrasqueira.x0, 3, churrasqueira.z1 - churrasqueira.z0, cx, 1.5, cz)
  m.caixa(escuro, 1.1, 0.5, 1.1, cx, 3.25, cz + 0.5)
  acender(cx, churrasqueira.z0 - 0.4, 1.6)
  m.cilindro(creme, 1.5, 1.5, 0.12, mesa[0], 0.95, mesa[1], 24)
  m.cilindro(escuro, 0.15, 0.15, 0.8, mesa[0], 0.55, mesa[1], 8)
  for (const [dx, dz] of [
    [-2.2, 0],
    [2.2, 0],
    [0, -2.2],
    [0, 2.2]
  ]) {
    m.caixa(cor(0x2f4b3c, { roughness: 0.8 }), 1.1, 0.5, 1.1, mesa[0] + dx, 0.55, mesa[1] + dz)
  }
  coqueiro(palmeira[0], palmeira[1], 0.42)
  for (const x of [mesa[0] + 3.4, mesa[0] + 5]) modelos.movel(m, 'plant-pot', x, 0.18, deck.z1 - 1)

  // two sand courts side by side
  const fita = cor(0xfafafa, { roughness: 0.8 })
  const rede = cor(0x39414a, { roughness: 0.8 })
  const poste = cor(0x2c5a86, { roughness: 0.5 })
  for (const q of planta.quadras) {
    const cx = (q.x0 + q.x1) / 2
    const cz = (q.z0 + q.z1) / 2
    chao(areiaQuadra, q, 0.18)
    for (const [w, d, x, z] of [
      [q.x1 - q.x0, 0.22, cx, q.z0],
      [q.x1 - q.x0, 0.22, cx, q.z1],
      [0.22, q.z1 - q.z0, q.x0, cz],
      [0.22, q.z1 - q.z0, q.x1, cz]
    ]) {
      m.caixa(pedra, w, 0.3, d, x, 0.15, z)
    }
    for (const x of [q.x0 + 1.1, q.x1 - 1.1]) m.caixa(fita, 0.14, 0.02, q.z1 - q.z0 - 2.2, x, 0.21, cz)
    for (const z of [q.z0 + 1.1, q.z1 - 1.1]) m.caixa(fita, q.x1 - q.x0 - 2.2, 0.02, 0.14, cx, 0.21, z)
    m.caixa(fita, q.x1 - q.x0 - 1.2, 0.12, 0.14, cx, 2.3, cz)
    m.caixa(rede, q.x1 - q.x0 - 1.2, 0.04, 0.5, cx, 2.1, cz)
    for (const x of [q.x0 + 0.6, q.x1 - 0.6]) m.cilindro(poste, 0.24, 0.24, 2.6, x, 1.3, cz, 10)
  }

  // the lots, divided by thin white lines
  const fim = lotes[lotes.length - 1].z1
  chao(gramaLote, { ...faixaLotes, z0: lotes[0].z0, z1: fim }, 0.14)
  for (const z of [...lotes.map((l) => l.z0), fim]) {
    m.caixa(branco, faixaLotes.x1 - faixaLotes.x0, 0.02, 0.14, (faixaLotes.x0 + faixaLotes.x1) / 2, 0.16, z)
  }
  for (const x of [faixaLotes.x0, faixaLotes.x1]) m.caixa(branco, 0.16, 0.02, fim - lotes[0].z0, x, 0.16, (lotes[0].z0 + fim) / 2)
  chao(grama, { x0: faixaLotes.x0, x1: largura - 0.3, z0: fim, z1: praca.z0 }, 0.12)

  // the square: a looping path, playground, kiosk, swings and planting
  const { volta, torres, quiosque, balanco, pergoladoDaPraca } = planta
  const c = volta.z
  chao(grama, praca, 0.2)
  const caminho = cor(0xd9d3c4, { roughness: 0.9 })
  const anel = new THREE.RingGeometry(0.82, 1, 72)
  anel.rotateX(-Math.PI / 2)
  anel.scale(volta.rx + 0.4, 1, volta.rz + 0.3)
  m.juntar(caminho, anel, lugar(volta.x, 0.24, c))
  m.chao(caminho, planta.rua.x0 + 3, praca.z0, planta.rua.x1 - 2, c - 1, 0.23)
  m.chao(caminho, planta.rua.x1 - 3, c - 3, volta.x - volta.rx + 1.4, c - 1, 0.235)
  torres.forEach(([x, z], i) => {
    for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) m.caixa(vermelho, 0.24, 2.6, 0.24, x + dx, 1.3, z + dz)
    const cone = new THREE.ConeGeometry(2.6, 1.4, 4)
    cone.rotateY(Math.PI / 4)
    m.juntar(cor(i ? 0xe2b93b : 0xc0392b, { roughness: 0.5 }), cone, lugar(x, 3.3, z))
    m.caixa(cor(0x2aa6a0, { roughness: 0.35 }), 1.2, 0.14, 4, x, 0.9, z - 3, { x: -0.4 })
  })
  const meioDoBalanco = (balanco.z0 + balanco.z1) / 2
  for (const x of [balanco.x0, (balanco.x0 + balanco.x1) / 2, balanco.x1]) {
    for (const dz of [-1, 1]) m.cilindro(escuro, 0.12, 0.12, 3, x, 1.45, meioDoBalanco + dz * 0.6, 8, { x: -dz * 0.3 })
  }
  m.caixa(escuro, balanco.x1 - balanco.x0, 0.2, 0.2, (balanco.x0 + balanco.x1) / 2, 2.9, meioDoBalanco)
  for (const x of [balanco.x0 + 1.5, balanco.x1 - 1.5]) m.caixa(vermelho, 1, 0.12, 0.6, x, 0.8, meioDoBalanco)
  const qx = (quiosque.x0 + quiosque.x1) / 2
  const qz = (quiosque.z0 + quiosque.z1) / 2
  for (const x of [quiosque.x0 + 0.4, quiosque.x1 - 0.4]) for (const z of [quiosque.z0 + 0.4, quiosque.z1 - 0.4]) m.caixa(cor(0x9a7653), 0.3, 3, 0.3, x, 1.5, z)
  const coberturaDoQuiosque = new THREE.ConeGeometry(Math.SQRT2, 1, 4)
  coberturaDoQuiosque.rotateY(Math.PI / 4)
  coberturaDoQuiosque.scale((quiosque.x1 - quiosque.x0) / 2, 1.4, (quiosque.z1 - quiosque.z0) / 2)
  m.juntar(cor(0x3f7fb5, { roughness: 0.45, metalness: 0.2 }), coberturaDoQuiosque, lugar(qx, 3.7, qz))
  const pw2 = pergoladoDaPraca.x1 - pergoladoDaPraca.x0
  const pd2 = pergoladoDaPraca.z1 - pergoladoDaPraca.z0
  modelos.pergolado(m, pergoladoDaPraca.x0 + pw2 / 2, pergoladoDaPraca.z0 + pd2 / 2, pw2, pd2)
  m.caixa(vermelho, 2.8, 0.7, 1.3, 6, 0.45, praca.z0 + 4)
  m.caixa(vermelho, 1.5, 0.6, 1.3, 8.8, 0.4, praca.z0 + 3, { y: 0.4 })
  canteiroDeFlores(19, c, 2, 1.6, 36)
  canteiroDeFlores(38.4, c + 1, 1.6, 1.5, 28)
  canteiroDeFlores(volta.x, c + 4.2, 4, 0.9, 30)
  canteiroDeFlores(3.4, praca.z0 + 1.8, 2, 1.2, 20)
  const sobOPergolado = (x: number) => x > pergoladoDaPraca.x0 - 1.8 && x < pergoladoDaPraca.x1 + 1.8
  for (let x = 2.4; x < largura - 1; x += 3.2) {
    if (!sobOPergolado(x + 0.5)) plantar(x + r(), praca.z1 - 1.8 - r() * 0.6, 0.85)
    if (x < planta.rua.x0 || x > planta.rua.x1) arbusto(x + 1.4, praca.z0 + 1 + r(), 1.1)
  }
  for (let z = praca.z0 + 4; z < praca.z1 - 3; z += 3.4) {
    plantar(1.8, z, 0.8)
    if (z + 1.2 < pergoladoDaPraca.z0 - 1) plantar(largura - 1.8, z + 1.2, 0.8)
  }
  for (const [x, z] of [
    [15, c + 5.6],
    [37, praca.z1 - 3],
    [14.6, c - 5.4],
    [47.4, c]
  ]) {
    coqueiro(x, z, 0.6)
  }
  const bancos: [number, number, number][] = [
    [volta.x - 6, c - volta.rz + 0.9, 0],
    [volta.x + 6, c - volta.rz + 0.9, 0],
    [volta.x - 6, c + volta.rz - 0.9, Math.PI],
    [volta.x + 6, c + volta.rz - 0.9, Math.PI]
  ]
  mundo.add(repetir(modelos.banco(), modelos.lugares(bancos, 0.2)))

  arvores.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeArvore[i])))
  coqueiros.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeCoqueiro[i])))
  arbustos.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeArbusto[i])))
  mundo.add(m.grupo(), ...claroes)

  cena.add(new THREE.HemisphereLight(0xfff6e6, 0xbfa77c, 1.55))
  const sol = new THREE.DirectionalLight(0xfff0d8, 2.2)
  sol.castShadow = true
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.04
  cena.add(sol, sol.target)

  const descartar = () => {
    cena.traverse((objeto) => {
      const mesh = objeto as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        ;(material as THREE.MeshStandardMaterial).map?.dispose()
        material.dispose()
      }
    })
    limparMateriais()
    sol.shadow.map?.dispose()
  }

  return { cena, sol, descartar }
}

/** The sheet's plan seen straight from above, at the size of the sheet */
export function fotografarCartaz(
  cartaz: Cartaz,
  renderer: THREE.WebGLRenderer,
  planta: PlantaCartaz,
  quadro: Quadro
): HTMLCanvasElement {
  const { area } = quadro
  const meio = new THREE.Vector3(planta.largura - (area.x0 + area.x1) / 2, 0, (area.z0 + area.z1) / 2)
  const w = (area.x1 - area.x0) / 2
  const h = (area.z1 - area.z0) / 2
  const camera = new THREE.OrthographicCamera(-w, w, h, -h, 1, 1000)
  camera.position.set(meio.x, 400, meio.z)
  // up on the screen is away from the public road
  camera.up.set(0, 0, 1)
  camera.lookAt(meio)
  camera.updateMatrixWorld()

  // light from the top left, with short shadows that keep the plan clear
  const { sol } = cartaz
  const alcance = Math.max(planta.comprimento / 2 + 25, planta.largura)
  sol.target.position.set(planta.largura / 2, 0, planta.comprimento / 2)
  sol.position.set(planta.largura / 2 + 55, 130, planta.comprimento / 2 + 50)
  sol.target.updateMatrixWorld()
  const sombra = sol.shadow.camera
  sombra.left = sombra.bottom = -alcance
  sombra.right = sombra.top = alcance
  sombra.near = 1
  sombra.far = 600
  sombra.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate = true

  renderer.setPixelRatio(1)
  renderer.setSize(quadro.largura, quadro.altura, false)
  renderer.render(cartaz.cena, camera)
  // copied at once: the drawing buffer is not kept between frames
  const canvas = document.createElement('canvas')
  canvas.width = quadro.largura
  canvas.height = quadro.altura
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
  return canvas
}
