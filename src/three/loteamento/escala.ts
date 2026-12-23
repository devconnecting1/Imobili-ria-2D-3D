/**
 * The humanized plan to scale: the land of `plantaEmEscala` built with the app's
 * models at their real size, and photographed from straight above one stretch at
 * a time, so a very long land still comes out sharp.
 */
import * as THREE from 'three'
import {
  escalaDaFolha,
  PISTA_DA_PRACA,
  type Copa,
  type PlantaEscala,
  type Ponto,
  type Retangulo
} from '../../../lib/loteamento/escala'
import { clarao } from './cartaz'
import type { Recursos } from './cena'
import * as modelos from './modelos'
import { cor, granulado, limparMateriais, lugar, Montagem, repetir, sorteio } from './pecas'

export interface MaqueteEmEscala {
  cena: THREE.Scene
  sol: THREE.DirectionalLight
  descartar: () => void
}

/** A full, round bush: from above it covers the circle the plan gives it */
function moita(semente: number) {
  const m = new Montagem()
  const folhas = [cor(0x86a85c), cor(0x6f9150), cor(0x9bb866)]
  m.tufo(folhas[semente % 3], 0.65, 0, 0.45, 0, semente, 0.8)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + semente
    m.tufo(folhas[(semente + i) % 3], 0.45, Math.cos(a) * 0.55, 0.35, Math.sin(a) * 0.55, semente + i * 5)
  }
  return m.partes()
}

export function montarEmEscala(planta: PlantaEscala, recursos: Recursos): MaqueteEmEscala {
  const { largura, frente, comprimento, rua, corredor, estrada, faixaLotes, lotes, praca, comercio, guarita } = planta
  const g = planta.guaritaZ
  // how far past the walls the ground and the public road go: past the edges of the sheet
  const mm = 1000 / escalaDaFolha(planta)
  const SOBRA = Math.max(120, (230 - largura * mm) / 2) / mm + 20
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
  const pisoDeck = cor(0xffffff, { map: piso('/images/floors/deck-ipe.png', 2), roughness: 0.75 })
  const pisoLoja = cor(0xffd9a0, { map: piso('/images/floors/carvalho-natural.png', 2), roughness: 0.6 })
  const branco = cor(0xf6f6f1, { roughness: 0.7 })
  const amarelo = cor(0xf0c437, { roughness: 0.7 })
  const meioFio = cor(0xbfbab0, { roughness: 0.9 })
  const pedra = cor(0xdcd8ce, { roughness: 0.9 })
  const vermelho = cor(0xc0392b, { roughness: 0.5 })
  const creme = cor(0xefe6cf, { roughness: 0.8 })
  const escuro = cor(0x2b3036, { roughness: 0.4, metalness: 0.3 })
  const telha = cor(0x8b959d, { roughness: 0.45, metalness: 0.3 })
  const telhaClara = cor(0xb7bfc5, { roughness: 0.4, metalness: 0.3 })
  const tijolo = cor(0xb9633a, { roughness: 0.9 })
  const madeira = cor(0x9a7653, { roughness: 0.7 })

  const m = new Montagem()
  const r = sorteio(lotes.length * 131 + 7)
  const chao = (material: THREE.Material, a: Retangulo, y: number) => m.chao(material, a.x0, a.z0, a.x1, a.z1, y)
  const area = (x0: number, z0: number, x1: number, z1: number) => ({ x0, x1, z0, z1 })

  const brilho = clarao(recursos)
  const claroes: THREE.Mesh[] = []
  const acender = (x: number, z: number, raio: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 2), brilho)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.6, z)
    mesh.renderOrder = 2
    claroes.push(mesh)
  }

  // sand all around, the public road and its sidewalks
  m.chao(areia, -SOBRA, planta.perto - SOBRA, largura + SOBRA, comprimento + SOBRA, -0.02)
  m.chao(asfalto, -SOBRA, estrada.z0, largura + SOBRA, estrada.z1, 0.01)
  const eixo = (estrada.z0 + estrada.z1) / 2
  for (let x = -SOBRA; x < largura + SOBRA; x += 5) m.caixa(amarelo, 2.5, 0.02, 0.15, x, 0.02, eixo)
  for (const z of [estrada.z0 + 0.3, estrada.z1 - 0.3]) m.caixa(branco, largura + SOBRA * 2, 0.02, 0.1, largura / 2, 0.02, z)
  m.chao(calcada, -SOBRA, estrada.z0 - 1.5, largura + SOBRA, estrada.z0, 0.03)
  m.chao(calcada, -SOBRA, estrada.z1, largura + SOBRA, -0.4, 0.03)

  // walls: along the road and around the land, narrower at the front
  const muro = (x0: number, z0: number, x1: number, z1: number) =>
    m.caixa(pedra, x1 - x0, 2, z1 - z0, (x0 + x1) / 2, 1, (z0 + z1) / 2)
  muro(-SOBRA, -0.4, rua.x0, 0)
  muro(rua.x1, -0.4, largura + SOBRA, 0)
  muro(-0.4, 0, 0, comprimento)
  muro(frente, 0, frente + 0.4, g)
  muro(frente, g, largura + 0.4, g + 0.4)
  muro(largura, g + 0.4, largura + 0.4, comprimento)
  muro(0, comprimento, largura, comprimento + 0.4)

  // the ground inside the walls before each area goes on top
  chao(calcada, area(0, 0, frente, g), 0.02)
  chao(calcada, area(0, g, largura, comprimento), 0.02)

  // the street, with its dashed middle, and the lamps
  m.chao(asfalto, rua.x0, estrada.z1 - 0.1, rua.x1, planta.fimDaRua, 0.05)
  for (const x of [rua.x0, rua.x1]) m.caixa(meioFio, 0.15, 0.15, planta.fimDaRua, x, 0.075, planta.fimDaRua / 2)
  for (let z = 1; z < planta.fimDaRua - 2; z += 5) m.caixa(branco, 0.15, 0.02, 2.5, (rua.x0 + rua.x1) / 2, 0.07, z)
  const meioDoCorredor = corredor / 2
  const lampadas = repetir(
    modelos.poste(),
    modelos.lugares(planta.postes.map(([x, z]): [number, number, number] => [x, z, x < meioDoCorredor ? 0 : Math.PI]))
  )
  for (const peca of lampadas.children) peca.castShadow = false
  mundo.add(lampadas)
  for (const [x, z] of planta.postes) acender(x + (x < meioDoCorredor ? 1.1 : -1.1), z, 1.8)

  // the planted strip, the parking and its cars
  chao(grama, planta.canteiro, 0.1)
  const { vagas } = planta
  if (vagas.length) {
    const ultima = vagas[vagas.length - 1]
    chao(cor(0x77736c, { roughness: 0.95 }), area(vagas[0].x0, vagas[0].z0, vagas[0].x1, ultima.z1), 0.06)
    for (const z of [...vagas.map((v) => v.z0), ultima.z1]) {
      m.caixa(branco, vagas[0].x1 - vagas[0].x0 - 0.2, 0.02, 0.1, (vagas[0].x0 + vagas[0].x1) / 2, 0.08, z)
    }
  }
  const pinturas = [0xb3362d, 0x2f5479, 0xf1f1ee, 0x565c63, 0x5e8cb4, 0xf4f4f2]
  pinturas.forEach((pintura, i) => {
    const deles = planta.ocupadas.filter((_, n) => n % pinturas.length === i)
    mundo.add(
      repetir(
        modelos.carro(pintura),
        deles.map((n) => lugar((vagas[n].x0 + vagas[n].x1) / 2 + 0.1, 0.08, (vagas[n].z0 + vagas[n].z1) / 2, -Math.PI / 2))
      )
    )
  })
  chao(calcada, planta.passeio, 0.08)

  // shops: one row, floors and fronts in sight, under the curved roof
  if (planta.lojas.length) {
    const moveis = new Montagem()
    chao(pisoLoja, comercio, 0.1)
    m.caixa(creme, 0.25, 3.3, comercio.z1 - comercio.z0, comercio.x1 - 0.12, 1.65, (comercio.z0 + comercio.z1) / 2)
    for (const z of [...planta.lojas.map((l) => l.z0), comercio.z1]) {
      m.caixa(creme, comercio.x1 - comercio.x0, 3.2, 0.18, (comercio.x0 + comercio.x1) / 2, 1.6, z)
      m.caixa(tijolo, comercio.x1 - comercio.x0, 0.05, 0.22, (comercio.x0 + comercio.x1) / 2, 3.22, z)
    }
    planta.lojas.forEach((sala, i) => {
      modelos.interiorDaLoja(moveis, i % 3, sala.x0, sala.x1 - 0.3, sala.z0, sala.z1)
      acender(sala.x0 + 0.8, (sala.z0 + sala.z1) / 2, 1.2)
    })
    mundo.add(moveis.grupo())
    const telhado = planta.telhado
    const laje = new THREE.ExtrudeGeometry(new THREE.Shape(telhado.map(([x, z]) => new THREE.Vector2(x, z))), {
      depth: 0.3,
      bevelEnabled: false
    })
    // the shape is drawn on (x, y); laid down, its y becomes the plan's z
    laje.rotateX(Math.PI / 2)
    laje.translate(0, 3.9, 0)
    m.juntar(telha, laje)
    /** Where the roof starts across the land at a given z */
    const borda = (z: number) => {
      let inicio: number = comercio.x1
      telhado.forEach(([ax, az], i) => {
        const [bx, bz] = telhado[(i + 1) % telhado.length]
        if (az !== bz && (z - az) * (z - bz) <= 0) inicio = Math.min(inicio, ax + ((z - az) / (bz - az)) * (bx - ax))
      })
      return inicio
    }
    for (let z = comercio.z0 + 4; z < comercio.z1; z += 2) {
      const x = borda(z)
      if (x < comercio.x1 - 0.5) m.caixa(telhaClara, comercio.x1 - x, 0.04, 0.15, (x + comercio.x1) / 2, 3.93, z)
    }
    telhado.slice(0, -2).forEach(([ax, az]: Ponto, i) => {
      const [bx, bz] = telhado[i + 1]
      const passo = Math.hypot(bx - ax, bz - az)
      if (!passo) return
      m.caixa(branco, passo + 0.1, 0.12, 0.3, (ax + bx) / 2, 3.96, (az + bz) / 2, { y: -Math.atan2(bz - az, bx - ax) })
    })
    // the glass entrance facing the public road
    const porta = (comercio.x0 + comercio.x1) / 2
    chao(cor(0x8fb1c4, { roughness: 0.15, metalness: 0.4 }), area(porta - 3, comercio.z0 - 0.4, porta + 3, comercio.z0 + 3), 0.14)
    for (let x = porta - 3; x <= porta + 3.01; x += 1.5) m.caixa(branco, 0.15, 0.04, 3.4, x, 0.18, comercio.z0 + 1.3)
    modelos.abertura(m, 'storefront-entry', porta, 1.2, comercio.z0, Math.PI, 1.2)
    acender(porta, comercio.z0 - 1, 2)
  }

  // the garden before the gatehouse
  chao(grama, planta.jardim, 0.12)
  const canteiro = planta.canteiroDaGuarita
  const meioX = (canteiro.x0 + canteiro.x1) / 2
  const meioZ = (canteiro.z0 + canteiro.z1) / 2
  const borda = new THREE.CylinderGeometry(1, 1, 0.3, 40)
  borda.scale((canteiro.x1 - canteiro.x0) / 2, 1, (canteiro.z1 - canteiro.z0) / 2)
  m.juntar(pedra, borda, lugar(meioX, 0.15, meioZ))
  const flores = [cor(0xf2efe6), cor(0xe2b93b), cor(0xc8503f)]
  const canteiroDeFlores = (x: number, z: number, raioX: number, raioZ: number, quantas: number) => {
    for (let i = 0; i < quantas; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r())
      m.tufo(flores[i % 3], 0.14 + r() * 0.12, x + Math.cos(a) * d * raioX, 0.4, z + Math.sin(a) * d * raioZ, i, 0.7, 0)
    }
  }
  canteiroDeFlores(meioX, meioZ - 0.5, (canteiro.x1 - canteiro.x0) / 2 - 1, 0.8, 60)
  const { jardim } = planta
  for (let z = jardim.z0 + 6; z < jardim.z1 - 5; z += 12) {
    canteiroDeFlores((jardim.x0 + jardim.x1) / 2, z, 3, 1.4, 45)
  }

  // the gatehouse, its eave and the barrier across the street
  const gx = (guarita.x0 + guarita.x1) / 2
  const gz = (guarita.z0 + guarita.z1) / 2
  chao(calcada, area(corredor, guarita.z0 - 0.3, guarita.x1 + 2, g - 0.2), 0.14)
  m.caixa(creme, guarita.x1 - guarita.x0, 3.2, guarita.z1 - guarita.z0, gx, 1.6, gz)
  m.caixa(escuro, (guarita.x1 - guarita.x0) * 0.6, 1.1, 0.12, gx, 1.9, guarita.z0 - 0.05)
  const cantos: Ponto[] = [
    [guarita.x0 - 0.6, guarita.z1 + 0.7],
    [guarita.x1 + 0.7, guarita.z1 - 0.4],
    [guarita.x1 + 0.7, guarita.z0 + 1],
    [guarita.x0 - 0.6, guarita.z0 + 1.7]
  ]
  const aba = new THREE.ExtrudeGeometry(new THREE.Shape(cantos.map(([x, z]) => new THREE.Vector2(x, z))), {
    depth: 0.25,
    bevelEnabled: false
  })
  aba.rotateX(Math.PI / 2)
  aba.translate(0, 3.75, 0)
  m.juntar(cor(0x74848f, { roughness: 0.45, metalness: 0.3 }), aba)
  const [a0, a1] = cantos
  m.caixa(branco, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), 0.08, 0.3, (a0[0] + a1[0]) / 2, 3.8, (a0[1] + a1[1]) / 2, {
    y: -Math.atan2(a1[1] - a0[1], a1[0] - a0[0])
  })
  acender(gx, guarita.z0 - 0.4, 2)
  m.caixa(vermelho, 0.8, 1.2, 0.8, rua.x0 - 0.2, 0.6, g)
  const vao = guarita.x0 - rua.x0
  const trechos = 10
  for (let i = 0; i < trechos; i++) {
    m.caixa(i % 2 ? branco : vermelho, vao / trechos, 0.18, 0.35, rua.x0 + (vao / trechos) * (i + 0.5), 1.2, g)
  }

  // the leisure ground: green around the deck and the courts
  chao(grama, area(faixaLotes.x0, g + 0.6, largura, lotes[0].z0 - 0.4), 0.1)

  // the deck with its pergola, barbecue and tables
  const { deck, pergolado, churrasqueira } = planta
  chao(pisoDeck, deck, 0.16)
  for (const z of [deck.z0, deck.z1]) m.caixa(meioFio, deck.x1 - deck.x0, 0.2, 0.15, (deck.x0 + deck.x1) / 2, 0.1, z)
  const px = (pergolado.x0 + pergolado.x1) / 2
  const pz = (pergolado.z0 + pergolado.z1) / 2
  const pw = pergolado.x1 - pergolado.x0
  const pd = pergolado.z1 - pergolado.z0
  modelos.movel(m, 'bbq-grill', px - pw * 0.25, 0.18, pergolado.z0 + 1)
  modelos.movel(m, 'dining-table', px + pw * 0.2, 0.18, pergolado.z0 + 0.8)
  for (const x of [pergolado.x0, pergolado.x1]) for (const z of [pergolado.z0, pergolado.z1]) m.caixa(escuro, 0.2, 2.8, 0.2, x, 1.4, z)
  for (const lado of [-1, 1]) m.caixa(telha, pw / 2 - 0.2, 0.15, pd * 0.55, px + (lado * pw) / 4, 2.85, pz + pd * 0.2)
  for (let x = pergolado.x0 + 0.3; x < pergolado.x1; x += 0.7) m.caixa(madeira, 0.15, 0.12, pd, x, 2.72, pz)
  const cx = (churrasqueira.x0 + churrasqueira.x1) / 2
  const cz = (churrasqueira.z0 + churrasqueira.z1) / 2
  m.caixa(tijolo, churrasqueira.x1 - churrasqueira.x0, 2.8, churrasqueira.z1 - churrasqueira.z0, cx, 1.4, cz)
  m.caixa(escuro, 0.9, 0.5, 0.9, cx, 3, cz + 0.6)
  acender(cx, churrasqueira.z0 - 0.4, 1.6)
  const cadeira = cor(0x2f4b3c, { roughness: 0.8 })
  for (const [x, z] of planta.mesas) {
    m.cilindro(creme, 0.9, 0.9, 0.1, x, 0.9, z, 24)
    m.cilindro(escuro, 0.1, 0.1, 0.75, x, 0.5, z, 8)
    for (const [dx, dz] of [
      [-1.5, 0],
      [1.5, 0],
      [0, -1.5],
      [0, 1.5]
    ]) {
      m.caixa(cadeira, 0.55, 0.45, 0.55, x + dx, 0.5, z + dz)
    }
  }

  // two sand courts side by side, each with its 8 by 16 field
  const fita = cor(0xfafafa, { roughness: 0.8 })
  const rede = cor(0x39414a, { roughness: 0.8 })
  const poste = cor(0x2c5a86, { roughness: 0.5 })
  for (const q of planta.quadras) {
    const qx = (q.x0 + q.x1) / 2
    const qz = (q.z0 + q.z1) / 2
    chao(areiaQuadra, q, 0.18)
    for (const [w, d, x, z] of [
      [q.x1 - q.x0, 0.15, qx, q.z0],
      [q.x1 - q.x0, 0.15, qx, q.z1],
      [0.15, q.z1 - q.z0, q.x0, qz],
      [0.15, q.z1 - q.z0, q.x1, qz]
    ]) {
      m.caixa(pedra, w, 0.25, d, x, 0.12, z)
    }
    const meia = Math.min(4, (q.x1 - q.x0) / 2 - 1)
    for (const x of [qx - meia, qx + meia]) m.caixa(fita, 0.3, 0.02, 16, x, 0.21, qz)
    for (const z of [qz - 8, qz + 8]) m.caixa(fita, meia * 2, 0.02, 0.3, qx, 0.21, z)
    m.caixa(fita, meia * 2 + 1.4, 0.1, 0.25, qx, 2.4, qz)
    m.caixa(rede, meia * 2 + 1.4, 0.04, 0.7, qx, 2.2, qz)
    for (const x of [qx - meia - 0.8, qx + meia + 0.8]) m.cilindro(poste, 0.18, 0.18, 2.5, x, 1.25, qz, 10)
  }

  // the lots, divided by white lines
  const fim = lotes[lotes.length - 1].z1
  chao(gramaLote, { ...faixaLotes, z0: lotes[0].z0, z1: fim }, 0.14)
  for (const z of [...lotes.map((l) => l.z0), fim]) {
    m.caixa(branco, faixaLotes.x1 - faixaLotes.x0, 0.02, 0.25, (faixaLotes.x0 + faixaLotes.x1) / 2, 0.16, z)
  }
  for (const x of [faixaLotes.x0, faixaLotes.x1]) m.caixa(branco, 0.25, 0.02, fim - lotes[0].z0, x, 0.16, (lotes[0].z0 + fim) / 2)
  chao(grama, area(faixaLotes.x0, fim, largura, praca.z0), 0.12)

  // the square: a walking loop, the playground inside it and places to sit
  const { volta, parquinho, entrada } = planta
  chao(grama, praca, 0.2)
  const caminho = cor(0xd9d3c4, { roughness: 0.9 })
  const anel = new THREE.Shape()
  anel.absellipse(0, 0, volta.rx, volta.rz, 0, Math.PI * 2, false, 0)
  const miolo = new THREE.Path()
  miolo.absellipse(0, 0, volta.rx - PISTA_DA_PRACA, volta.rz - PISTA_DA_PRACA, 0, Math.PI * 2, true, 0)
  anel.holes.push(miolo)
  const pista = new THREE.ShapeGeometry(anel, 64)
  pista.rotateX(-Math.PI / 2)
  m.juntar(caminho, pista, lugar(volta.x, 0.24, volta.z))
  for (const trecho of entrada) chao(caminho, trecho, 0.23)

  const disco = (material: THREE.Material, x: number, z: number, raio: number, y: number, alto = 0.06) =>
    m.cilindro(material, raio, raio, alto, x, y, z, 40)
  const amarelinho = cor(0xe2b93b, { roughness: 0.5 })
  const turquesa = cor(0x2aa6a0, { roughness: 0.35 })
  const lonaClara = cor(0xf3ecd8, { roughness: 0.85 })
  const lonaVerde = cor(0x3f7a5c, { roughness: 0.85 })

  // playground on its sand floor, edged in stone
  chao(areiaQuadra, parquinho, 0.26)
  const px0 = parquinho.x0
  const px1 = parquinho.x1
  for (const z of [parquinho.z0, parquinho.z1]) m.caixa(pedra, px1 - px0 + 0.4, 0.3, 0.4, (px0 + px1) / 2, 0.2, z)
  for (const x of [px0, px1]) m.caixa(pedra, 0.4, 0.3, parquinho.z1 - parquinho.z0, x, 0.2, (parquinho.z0 + parquinho.z1) / 2)
  planta.torres.forEach(([x, z], i) => {
    const telha2 = i ? amarelinho : vermelho
    for (const dx of [-1.6, 1.6]) for (const dz of [-1.6, 1.6]) m.caixa(madeira, 0.24, 2.8, 0.24, x + dx, 1.4, z + dz)
    m.caixa(madeira, 3.6, 0.2, 3.6, x, 1.3, z)
    const cone = new THREE.ConeGeometry(2.5, 1.5, 4)
    cone.rotateY(Math.PI / 4)
    m.juntar(telha2, cone, lugar(x, 3.5, z))
    m.caixa(turquesa, 1.4, 0.16, 3.4, x, 0.95, z - 3.2, { x: -0.38 })
    for (const dx of [-0.75, 0.75]) m.caixa(branco, 0.14, 0.3, 3.4, x + dx, 1.05, z - 3.2, { x: -0.38 })
  })
  for (const b of planta.balancos) {
    const bz = (b.z0 + b.z1) / 2
    for (const x of [b.x0, (b.x0 + b.x1) / 2, b.x1]) {
      for (const dz of [-1, 1]) m.cilindro(escuro, 0.14, 0.14, 3, x, 1.45, bz + dz * 0.7, 8, { x: -dz * 0.34 })
    }
    m.caixa(vermelho, b.x1 - b.x0 + 0.3, 0.24, 0.3, (b.x0 + b.x1) / 2, 2.95, bz)
    for (const x of [b.x0 + 1.4, b.x0 + 3.45, b.x0 + 5.5, b.x0 + 7.55]) m.caixa(amarelinho, 0.9, 0.12, 0.7, x, 0.7, bz)
  }
  planta.gangorras.forEach(([x, z], i) => {
    m.cilindro(escuro, 0.3, 0.3, 0.9, x, 0.55, z, 12, { x: Math.PI / 2 })
    m.caixa(i ? turquesa : amarelinho, 3.8, 0.16, 0.55, x, 0.95, z)
    for (const lado of [-1.7, 1.7]) m.caixa(vermelho, 0.5, 0.24, 0.65, x + lado, 1.08, z)
  })
  for (const [x, z] of planta.giras) {
    disco(vermelho, x, z, 1.7, 0.6, 0.18)
    disco(amarelinho, x, z, 1.1, 0.72, 0.1)
    for (const giro of [0, Math.PI / 2]) m.caixa(branco, 3.2, 0.12, 0.14, x, 1.25, z, { y: giro })
    m.cilindro(escuro, 0.16, 0.16, 1.2, x, 0.9, z, 10)
  }

  // the gazebo on its paved floor, the pergola and the picnic tables
  const telhado4 = cor(0x3f7fb5, { roughness: 0.45, metalness: 0.2 })
  for (const q of planta.quiosques) {
    const qx = (q.x0 + q.x1) / 2
    const qz = (q.z0 + q.z1) / 2
    chao(caminho, area(q.x0 - 0.8, q.z0 - 0.8, q.x1 + 0.8, q.z1 + 0.8), 0.27)
    for (const x of [q.x0 + 0.4, q.x1 - 0.4]) {
      for (const z of [q.z0 + 0.4, q.z1 - 0.4]) m.caixa(madeira, 0.3, 3, 0.3, x, 1.5, z)
    }
    const cobertura = new THREE.ConeGeometry(Math.SQRT2, 1, 4)
    cobertura.rotateY(Math.PI / 4)
    cobertura.scale((q.x1 - q.x0) / 2, 1.8, (q.z1 - q.z0) / 2)
    m.juntar(telhado4, cobertura, lugar(qx, 3.9, qz))
  }
  const mesa = (x: number, z: number, comSombra: boolean) => {
    disco(creme, x, z, 0.9, 0.9, 0.1)
    m.cilindro(escuro, 0.1, 0.1, 0.75, x, 0.5, z, 8)
    for (const [dx, dz] of [
      [-1.5, 0],
      [1.5, 0],
      [0, -1.5],
      [0, 1.5]
    ]) {
      m.caixa(cadeira, 0.6, 0.45, 0.6, x + dx, 0.5, z + dz)
    }
    if (comSombra) guardaSol(x, z)
  }
  // an umbrella in wedges of two colours, so it reads as one from straight above
  function guardaSol(x: number, z: number) {
    for (let i = 0; i < 8; i++) {
      const gomo = new THREE.ConeGeometry(1.7, 0.6, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4)
      m.juntar(i % 2 ? lonaClara : lonaVerde, gomo, lugar(x, 2.5, z))
    }
    disco(lonaVerde, x, z, 0.25, 2.85, 0.12)
  }
  for (const s of planta.pergoladosDaPraca) {
    const w = s.x1 - s.x0
    const d = s.z1 - s.z0
    chao(pisoDeck, s, 0.27)
    modelos.pergolado(m, s.x0 + w / 2, s.z0 + d / 2, w, d)
    for (const x of [s.x0 + 2.1, s.x1 - 2.1]) mesa(x, s.z0 + d / 2, false)
  }
  for (const [x, z] of planta.mesasDaPraca) mesa(x, z, true)

  // flowers: round beds, and a gathering place around one of them
  const canteiroRedondo = (x: number, z: number, raio: number) => {
    disco(pedra, x, z, raio, 0.32, 0.3)
    disco(grama, x, z, raio - 0.25, 0.5, 0.08)
    const quantas = Math.round(raio * raio * 24)
    for (let i = 0; i < quantas; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r()) * (raio - 0.4)
      m.tufo(flores[i % 3], 0.2 + r() * 0.12, x + Math.cos(a) * d, 0.68, z + Math.sin(a) * d, i, 0.7, 0)
    }
  }
  for (const c of planta.convivencias) {
    disco(caminho, c.x, c.z, c.r, 0.27)
    canteiroRedondo(c.x, c.z, 1.7)
  }
  for (const f of planta.floreiras) canteiroRedondo(f.x, f.z, f.r)
  mundo.add(repetir(modelos.banco(), modelos.lugares(planta.bancos, 0.3)))

  // planting, in the places and at the sizes the plan gives, so no crown
  // is drawn over a wall, a court or a parking bay
  const semear = (copas: Copa[], partes: ReturnType<typeof modelos.arvore>[], alcance: number) => {
    partes.forEach((parte, tipo) => {
      const onde = copas
        .filter((_, i) => i % partes.length === tipo)
        .map(([x, z, raio]) => lugar(x, 0, z, r() * Math.PI * 2, (raio / alcance) * (0.93 + r() * 0.07)))
      mundo.add(repetir(parte, onde))
    })
  }
  // how far each model reaches from its trunk, at its own size
  semear(planta.arvores, [modelos.arvore(1), modelos.arvore(2), modelos.arvore(3)], 2.3)
  semear(planta.coqueiros, [modelos.coqueiro(4, 0.15), modelos.coqueiro(9, 0.15)], 3.15)
  semear(planta.arbustos, [moita(2), moita(5)], 1.1)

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

/** One stretch of the land seen from straight above, as a picture of the given size */
export function fotografarTrecho(
  maquete: MaqueteEmEscala,
  renderer: THREE.WebGLRenderer,
  planta: PlantaEscala,
  trecho: Retangulo,
  largura: number,
  altura: number
): HTMLCanvasElement {
  const meio = new THREE.Vector3(planta.largura - (trecho.x0 + trecho.x1) / 2, 0, (trecho.z0 + trecho.z1) / 2)
  const w = (trecho.x1 - trecho.x0) / 2
  const h = (trecho.z1 - trecho.z0) / 2
  const camera = new THREE.OrthographicCamera(-w, w, h, -h, 1, 1000)
  camera.position.set(meio.x, 400, meio.z)
  // up on the screen is away from the public road
  camera.up.set(0, 0, 1)
  camera.lookAt(meio)
  camera.updateMatrixWorld()

  // the same light everywhere, its shadows drawn only over this stretch
  const { sol } = maquete
  const alcance = Math.hypot(w, h) + 15
  sol.target.position.copy(meio)
  sol.position.set(meio.x + 55, 130, meio.z + 50)
  sol.target.updateMatrixWorld()
  const sombra = sol.shadow.camera
  sombra.left = sombra.bottom = -alcance
  sombra.right = sombra.top = alcance
  sombra.near = 1
  sombra.far = 600
  sombra.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate = true

  renderer.setSize(largura, altura, false)
  renderer.render(maquete.cena, camera)
  // copied at once: the drawing buffer is not kept between frames
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
  return canvas
}
