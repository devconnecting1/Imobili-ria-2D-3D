/**
 * The whole development in 3D, built from the same data as the flat drawing:
 * real sizes in metres, the app's houses, furniture, doors, windows and floors,
 * and outdoor models made in code.
 */
import * as THREE from 'three'
import type { Loteamento } from '../../../lib/loteamento/linear'
import { plantaEmMetros, type Planta3D } from '../../../lib/loteamento/metros'
import { casasDoApp, type CarregarTextura } from './casas'
import * as modelos from './modelos'
import { cor, granulado, limparMateriais, lugar, Montagem, repetir, sorteio } from './pecas'

export interface Recursos {
  carregarTextura: CarregarTextura
  criarCanvas: (largura: number, altura: number) => HTMLCanvasElement
}

export interface Maquete {
  cena: THREE.Scene
  planta: Planta3D
  sol: THREE.DirectionalLight
  /** shows or takes off the roofs, so the rooms and furniture can be seen */
  telhados: (visiveis: boolean) => void
  /** turns the lot numbers so they read upright from where the camera looks */
  orientar: (camera: THREE.Camera) => void
  descartar: () => void
}

/** Turns a point of the plan (x across, z along) into one of the scene */
export function noMundo(planta: Planta3D, x: number, z: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(planta.largura - x, y, z)
}

const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'

/** A flat plate with text. Drawn mirrored because the whole plan is mirrored. */
function placa(
  recursos: Recursos,
  texto: string,
  largura: number,
  altura: number,
  estilo: { fundo: string; tinta: string; redonda?: boolean }
): THREE.Mesh {
  const px = 96
  const canvas = recursos.criarCanvas(Math.round(largura * px), Math.round(altura * px))
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  ctx.translate(w, 0)
  ctx.scale(-1, 1)
  ctx.fillStyle = estilo.fundo
  if (estilo.redonda) {
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillRect(0, 0, w, h)
  }
  ctx.fillStyle = estilo.tinta
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let corpo = Math.round(h * (estilo.redonda ? 0.52 : 0.55))
  ctx.font = `700 ${corpo}px ${FONTE}`
  const medida = ctx.measureText(texto).width
  if (medida > w * 0.9) {
    corpo = Math.floor((corpo * w * 0.9) / medida)
    ctx.font = `700 ${corpo}px ${FONTE}`
  }
  ctx.fillText(texto, w / 2, h / 2 + corpo * 0.04)
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = 8
  const material = new THREE.MeshBasicMaterial({
    map: textura,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), material)
}

export function montarMaquete(dados: Loteamento, recursos: Recursos): Maquete {
  const planta = plantaEmMetros(dados)
  const { largura, comprimento, rua, calcadaEsquerda, calcadaDireita, faixaLotes } = planta
  const cena = new THREE.Scene()
  cena.background = new THREE.Color(0xe3eaee)
  // distances are set by each view, so the far ground melts into the sky
  cena.fog = new THREE.Fog(0xe3eaee, 1000, 2000)

  // the plan reads left to right like the drawing when seen from the lots side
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
  const areia = cor(0xffffff, { map: granulado(0xd9d0b8, 22, 3, 18), roughness: 1 })
  const areiaQuadra = cor(0xffffff, { map: granulado(0xe6d3a8, 34, 5, 5), roughness: 1 })
  const grama = cor(0xffffff, { map: granulado(0x93a86b, 30, 7, 9), roughness: 1 })
  const gramaLivre = cor(0xffffff, { map: granulado(0xb3bd8c, 26, 11, 11), roughness: 1 })
  const asfalto = cor(0xffffff, { map: granulado(0x5c6066, 22, 13, 8, 0.3), roughness: 0.95 })
  const calcada = cor(0xffffff, { map: piso('/images/floors/cimento-queimado.png', 2.5), roughness: 0.9 })
  const deck = cor(0xffffff, { map: piso('/images/floors/deck-ipe.png', 2), roughness: 0.75 })
  const meioFio = cor(0xd9d6ce, { roughness: 0.9 })
  const branco = cor(0xf4f4f0, { roughness: 0.8 })
  const reboco = cor(0xf3f1ec, { roughness: 0.9 })
  const faixaMarca = cor(modelos.VERDE_MARCA, { roughness: 0.7 })
  const concreto = cor(0xbdbab3, { roughness: 0.9 })

  const m = new Montagem()
  const r = sorteio(dados.lotes * 97 + 5)
  // what the roofs cover shows only when they come off
  const partes = { telhado: new Montagem(), moveis: new Montagem() }
  const pisos = ['porcelanato-calacata', 'carvalho-natural', 'granilite-claro'].map((nome) =>
    cor(0xffffff, { map: piso(`/images/floors/${nome}.png`, 2), roughness: 0.7 })
  )

  // ground around the development and the public road
  const borda = 900
  m.chao(areia, -borda, -borda, largura + borda, comprimento + borda, -0.02)
  m.chao(asfalto, -borda, planta.estrada - 5, largura + borda, planta.estrada + 5, 0.01)
  for (let x = -150; x < largura + 150; x += 6) {
    m.caixa(branco, 3, 0.02, 0.15, x, 0.02, planta.estrada)
  }
  m.chao(calcada, -borda, planta.estrada + 5, largura + borda, 0, 0.02)

  // wall around the land, open where the street comes in
  const muro = (x0: number, z0: number, x1: number, z1: number) => {
    const aoLongo = Math.abs(z1 - z0) > Math.abs(x1 - x0)
    const total = aoLongo ? z1 - z0 : x1 - x0
    const cx = (x0 + x1) / 2
    const cz = (z0 + z1) / 2
    m.caixa(reboco, aoLongo ? 0.18 : total, 2.2, aoLongo ? total : 0.18, cx, 1.1, cz)
    m.caixa(faixaMarca, aoLongo ? 0.24 : total, 0.1, aoLongo ? total : 0.24, cx, 2.25, cz)
    const passos = Math.max(1, Math.round(total / 6))
    for (let i = 0; i <= passos; i++) {
      const t = (i / passos) * total
      m.caixa(reboco, 0.34, 2.35, 0.34, aoLongo ? x0 : x0 + t, 1.17, aoLongo ? z0 + t : z0)
    }
  }
  muro(0, 0, 0, comprimento)
  muro(largura, 0, largura, comprimento)
  muro(0, comprimento, largura, comprimento)
  muro(calcadaDireita.x1, 0, largura, 0)

  // the whole land starts as sand, then each area is laid on top
  m.chao(concreto, 0, 0, calcadaEsquerda.x0, comprimento, 0.02)
  const fimDaRua = planta.praca.z0 - 1
  m.chao(asfalto, rua.x0, planta.estrada + 4.9, rua.x1, fimDaRua, 0.03)
  for (const x of [rua.x0, rua.x1]) m.caixa(meioFio, 0.18, 0.16, fimDaRua, x, 0.08, fimDaRua / 2)
  for (let z = 2; z < fimDaRua - 3; z += 5) m.caixa(branco, 0.14, 0.02, 2.4, (rua.x0 + rua.x1) / 2, 0.045, z)
  for (const faixa of [calcadaEsquerda, calcadaDireita]) {
    m.chao(calcada, faixa.x0, 0, faixa.x1, fimDaRua, 0.09)
  }

  const arvores = [modelos.arvore(1), modelos.arvore(2), modelos.arvore(3)]
  const lugaresDeArvore: THREE.Matrix4[][] = [[], [], []]
  const plantar = (x: number, z: number, escala = 1) => {
    const tipo = Math.floor(r() * 3)
    lugaresDeArvore[tipo].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.85 + r() * 0.3)))
  }
  const coqueiros = [modelos.coqueiro(4), modelos.coqueiro(9)]
  const lugaresDeCoqueiro: THREE.Matrix4[][] = [[], []]
  const coqueiro = (x: number, z: number, escala = 1) => {
    lugaresDeCoqueiro[Math.floor(r() * 2)].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.9 + r() * 0.2)))
  }
  const pinturas = [0xf1f1ee, 0xb9bfc5, 0x3a3f45, modelos.VERDE_MARCA, 0x32475f]
  const carros = pinturas.map(modelos.carro)
  const lugaresDeCarro: THREE.Matrix4[][] = pinturas.map(() => [])
  const carro = (x: number, z: number, giro: number) => {
    lugaresDeCarro[Math.floor(r() * pinturas.length)].push(lugar(x, 0.05, z, giro))
  }
  const arbustos = [modelos.arbusto(2), modelos.arbusto(5)]
  const lugaresDeArbusto: THREE.Matrix4[][] = [[], []]
  const arbusto = (x: number, z: number, escala = 1) => {
    lugaresDeArbusto[Math.floor(r() * 2)].push(lugar(x, 0, z, r() * Math.PI * 2, escala * (0.8 + r() * 0.5)))
  }

  // street lamps on the wall side
  const postes: [number, number][] = []
  for (let z = 10; z < fimDaRua; z += 24) postes.push([calcadaEsquerda.x0 + 0.5, z])
  mundo.add(repetir(modelos.poste(), modelos.lugares(postes)))

  // shops and their parking before the gatehouse
  const { comercio, lojas } = planta
  if (lojas) {
    const frenteDoComercio = lojas.x0
    modelos.comercio(m, partes, pisos, lojas.x0, lojas.x1, comercio.z0, comercio.z1)
    m.chao(asfalto, faixaLotes.x0, comercio.z0, frenteDoComercio, comercio.z1, 0.04)
    for (let z = comercio.z0 + 0.4; z <= comercio.z1; z += 3) {
      m.caixa(branco, 5, 0.02, 0.1, frenteDoComercio - 2.8, 0.055, z)
    }
    for (let z = comercio.z0 + 1.9; z < comercio.z1 - 1; z += 3) {
      if (r() < 0.55) carro(frenteDoComercio - 2.8, z, r() < 0.5 ? Math.PI / 2 : -Math.PI / 2)
    }
  }
  for (let z = 6; z < planta.guarita - 6; z += 12) plantar(calcadaDireita.x1 - 0.7, z, 0.7)

  // shared barbecue deck after the gatehouse
  const { deck: areaDeck } = planta
  const deckX0 = faixaLotes.x0 + 2
  const deckX1 = Math.min(faixaLotes.x1 - 2, deckX0 + 16)
  m.caixa(deck, deckX1 - deckX0, 0.18, areaDeck.z1 - areaDeck.z0, (deckX0 + deckX1) / 2, 0.09, (areaDeck.z0 + areaDeck.z1) / 2)
  const sombrinhas: [number, number][] = []
  for (const x of [deckX0 + 4, deckX1 - 4]) {
    for (const z of [areaDeck.z0 + 4, areaDeck.z1 - 4.5]) {
      sombrinhas.push([x, z])
      modelos.movel(m, 'round-table', x, 0.18, z)
      for (const [dx, dz, giro] of [[-0.85, 0, Math.PI / 2], [0.85, 0, -Math.PI / 2], [0, -0.85, 0], [0, 0.85, Math.PI]]) {
        modelos.movel(m, 'chair-modern', x + dx, 0.18, z + dz, giro)
      }
    }
  }
  mundo.add(repetir(modelos.guardaSol(), modelos.lugares(sombrinhas, 0.18)))
  modelos.movel(m, 'bbq-grill', (deckX0 + deckX1) / 2, 0.18, areaDeck.z0 + 0.8)
  modelos.movel(m, 'bbq-grill', (deckX0 + deckX1) / 2 + 2, 0.18, areaDeck.z0 + 0.8)
  for (const x of [deckX0 + 0.6, deckX1 - 0.6]) {
    for (const z of [areaDeck.z0 + 0.6, areaDeck.z1 - 0.6]) modelos.movel(m, 'plant-pot', x, 0.18, z)
  }
  for (let z = areaDeck.z0; z <= areaDeck.z1; z += 6) coqueiro(faixaLotes.x1 - 1.4, z)

  // entrance: gatehouse, barriers and the arch with the name
  modelos.guarita(m, partes, pisos[2], calcadaDireita.x1 + 0.6, planta.guarita)
  const meioDaRua = (rua.x0 + rua.x1) / 2
  modelos.cancela(m, rua.x0 - 0.1, meioDaRua - 0.3, planta.guarita)
  modelos.cancela(m, rua.x1 + 0.1, meioDaRua + 0.3, planta.guarita)
  m.caixa(meioFio, 0.5, 0.2, 5, meioDaRua, 0.1, planta.guarita)
  const portalZ = 1.2
  const portalX0 = calcadaEsquerda.x0 + 0.5
  const portalX1 = calcadaDireita.x1 - 0.4
  for (const x of [portalX0, portalX1]) m.caixa(reboco, 0.9, 5.2, 0.9, x, 2.6, portalZ)
  m.caixa(faixaMarca, portalX1 - portalX0 + 0.9, 1.5, 0.6, (portalX0 + portalX1) / 2, 5.1, portalZ)
  const nome = placa(recursos, dados.nome, portalX1 - portalX0 - 0.8, 1.2, { fundo: '#24493c', tinta: '#ffffff' })
  nome.position.set((portalX0 + portalX1) / 2, 5.1, portalZ - 0.32)
  nome.rotation.y = Math.PI
  mundo.add(nome)

  // leisure: two sand courts after the deck
  const { lazer } = planta
  m.chao(grama, faixaLotes.x0, planta.guarita - 3, faixaLotes.x1, planta.lotes[0].z0 - 1, 0.04)
  const larguraLazer = faixaLotes.x1 - faixaLotes.x0
  const quadras = larguraLazer >= 24 ? 2 : 1
  const larguraQuadra = Math.min(8, larguraLazer / quadras - 4)
  for (let i = 0; i < quadras; i++) {
    const x = faixaLotes.x0 + (larguraLazer * (i + 0.5)) / quadras
    modelos.quadra(m, areiaQuadra, x, (lazer.z0 + lazer.z1) / 2, larguraQuadra, lazer.z1 - lazer.z0 - 6)
  }
  const bancos: [number, number, number][] = []
  for (let x = faixaLotes.x0 + 4; x < faixaLotes.x1 - 2; x += 7) {
    bancos.push([x, lazer.z0 + 0.6, 0])
    plantar(x + 3, lazer.z1 + 1)
  }
  for (let z = lazer.z0; z <= lazer.z1; z += 8) coqueiro(faixaLotes.x1 - 1.3, z)

  // the lots
  const casas = casasDoApp(recursos.carregarTextura)
  const ondeCasas: THREE.Matrix4[][] = casas.map(() => [])
  const numeros = new THREE.Group()
  for (const lote of planta.lotes) {
    const { z0, z1 } = lote
    const meio = (z0 + z1) / 2
    const x0 = faixaLotes.x0
    const x1 = faixaLotes.x1
    const casa = lote.casa === null ? null : casas[lote.casa]
    m.chao(casa ? grama : gramaLivre, x0, z0, x1, z1, 0.05)
    // boundaries
    m.caixa(meioFio, x1 - x0, 0.12, 0.2, (x0 + x1) / 2, 0.06, z0)
    m.caixa(meioFio, 0.2, 0.12, z1 - z0, x1 - 0.1, 0.06, meio)

    const numero = placa(recursos, String(lote.numero).padStart(2, '0'), 3.4, 3.4, {
      fundo: '#ffffff',
      tinta: '#15372e',
      redonda: true
    })
    numero.rotation.x = -Math.PI / 2
    if (casa) {
      // on the roof while there is one, in the front garden once it comes off
      numero.userData.chao = new THREE.Vector3(x0 + 2.4, 0.16, z1 - 2.8)
      numero.userData.telhado = new THREE.Vector3(x0 + 5 + casa.fundo / 2, 4.4, meio)
      numero.position.copy(numero.userData.telhado)
    } else {
      numero.position.set(x0 + 4, 0.13, meio)
    }
    numeros.add(numero)

    if (!casa) {
      // a survey stake at each front corner
      m.caixa(branco, 0.18, 0.5, 0.18, x0 + 0.2, 0.25, z0 + 0.2)
      if (r() < 0.35) arbusto(x1 - 2 - r() * 6, z0 + 2 + r() * (dados.frente - 4))
      continue
    }

    const recuo = 5
    const cx = x0 + recuo + casa.fundo / 2
    ondeCasas[lote.casa!].push(lugar(cx, 0.09, meio))

    // driveway with a car, and a low front garden beside it
    m.chao(concreto, rua.x1, z0 + 0.5, x0 + recuo, z0 + 3.6, 0.11)
    carro(x0 + 2.6, z0 + 2.05, Math.PI / 2)
    m.chao(calcada, x0, meio - 0.8, x0 + recuo, meio + 0.8, 0.1)
    for (let z = z0 + 4.2; z < z1 - 3.8; z += 1.1) arbusto(x0 + 0.6, z, 0.8)

    // back yard
    const inicioQuintal = cx + casa.fundo / 2 + 0.8
    const sobra = x1 - inicioQuintal - 0.6
    if (sobra >= 5) {
      const xPiscina = inicioQuintal + sobra * 0.62
      const zPiscina = meio + 0.6
      modelos.piscina(m, xPiscina, zPiscina, Math.min(3.4, sobra * 0.4), Math.min(5.6, dados.frente - 4.2))
      m.caixa(deck, Math.min(3, sobra * 0.35), 0.14, dados.frente - 2.4, inicioQuintal + Math.min(1.5, sobra * 0.18), 0.07, meio)
      const xVaranda = inicioQuintal + 1.2
      modelos.movel(m, 'armchair', xVaranda, 0.14, meio - 1.4, Math.PI / 2)
      modelos.movel(m, 'armchair', xVaranda, 0.14, meio + 1.4, Math.PI / 2)
      modelos.movel(m, 'side-table', xVaranda, 0.14, meio)
      modelos.movel(m, 'bbq-grill', xVaranda, 0.14, z0 + 1.6, Math.PI / 2)
      modelos.movel(m, 'plant-pot', xVaranda, 0.14, z1 - 1.4)
      coqueiro(x1 - 1.4, z0 + 1.6, 0.75)
      plantar(x1 - 1.8, z1 - 1.8, 0.7)
    }
  }
  const fimDosLotes = planta.lotes.at(-1)!.z1
  m.caixa(meioFio, faixaLotes.x1 - faixaLotes.x0, 0.12, 0.2, (faixaLotes.x0 + faixaLotes.x1) / 2, 0.06, fimDosLotes)
  for (let z = planta.lotes[0].z0; z < fimDosLotes; z += dados.frente * 2) {
    plantar(calcadaDireita.x0 + 0.6, z, 0.6)
  }

  // square at the far end
  const { praca } = planta
  m.chao(grama, calcadaEsquerda.x0, praca.z0 - 1, faixaLotes.x1, praca.z1 + 3, 0.1)
  const centroX = largura / 2
  const centroZ = (praca.z0 + praca.z1) / 2
  const raio = Math.min(15, largura / 2 - 4)
  const anel = new THREE.RingGeometry(raio - 2.2, raio, 72)
  anel.rotateX(-Math.PI / 2)
  m.juntar(cor(0xd8d3c6, { roughness: 0.9 }), anel, lugar(centroX, 0.14, centroZ))
  m.cilindro(meioFio, 4.2, 4.2, 0.35, centroX, 0.17, centroZ, 36)
  m.cilindro(cor(0x6f5a45), 3.9, 3.9, 0.12, centroX, 0.36, centroZ, 36)
  const flores = [cor(0xf2efe6), cor(0xd9b64a), cor(0x7d9160)]
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2
    const d = Math.sqrt(r()) * 3.6
    m.tufo(flores[i % 3], 0.22 + r() * 0.2, centroX + Math.cos(a) * d, 0.55, centroZ + Math.sin(a) * d, i, 0.7, 0)
  }
  coqueiro(centroX - 1.2, centroZ, 1.1)
  coqueiro(centroX + 1.3, centroZ + 0.8, 0.9)
  modelos.playground(m, centroX + raio * 0.45, centroZ - raio * 0.45)
  modelos.pergolado(m, centroX - raio * 0.5, centroZ + raio * 0.42, 6, 4.4)
  modelos.movel(m, 'dining-table', centroX - raio * 0.5, 0.1, centroZ + raio * 0.42)
  for (const dx of [-0.6, 0.6]) {
    modelos.movel(m, 'chair-modern', centroX - raio * 0.5 + dx, 0.1, centroZ + raio * 0.42 - 0.8)
    modelos.movel(m, 'chair-modern', centroX - raio * 0.5 + dx, 0.1, centroZ + raio * 0.42 + 0.8, Math.PI)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    bancos.push([centroX + Math.cos(a) * (raio - 3), centroZ + Math.sin(a) * (raio - 3), -a - Math.PI / 2])
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const x = centroX + Math.cos(a) * (raio + 3.5)
    if (x > 2 && x < largura - 2) plantar(x, Math.min(praca.z1 + 2, Math.max(praca.z0 + 1, centroZ + Math.sin(a) * (raio + 3.5))))
  }
  mundo.add(repetir(modelos.banco(), modelos.lugares(bancos, 0.08)))

  // scrub and palms on the sand outside the walls
  const fora = () => {
    const lado = r() < 0.5 ? -1 : 1
    const x = lado < 0 ? -3 - r() * r() * 55 : largura + 3 + r() * r() * 55
    return [x, r() * (comprimento + 30)] as const
  }
  // capped, so a very long land does not weigh down a phone
  for (let i = 0; i < Math.min(600, comprimento * 0.9); i++) arbusto(...fora(), 1.2)
  for (let i = 0; i < Math.min(90, comprimento * 0.12); i++) {
    const [x, z] = fora()
    if (i % 3) coqueiro(x, z)
    else plantar(x, z)
  }

  arvores.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeArvore[i])))
  coqueiros.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeCoqueiro[i])))
  carros.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeCarro[i])))
  arbustos.forEach((partes, i) => mundo.add(repetir(partes, lugaresDeArbusto[i])))

  const coberturas = new THREE.Group()
  const mobilia = new THREE.Group()
  mobilia.visible = false
  casas.forEach((casa, i) => {
    mundo.add(repetir(casa.casa, ondeCasas[i]))
    mobilia.add(repetir(casa.moveis, ondeCasas[i]))
    coberturas.add(repetir(casa.telhado, ondeCasas[i]))
  })
  coberturas.add(partes.telhado.grupo())
  mobilia.add(partes.moveis.grupo())
  mundo.add(coberturas, mobilia, numeros, m.grupo())

  cena.add(new THREE.HemisphereLight(0xf2f6ff, 0xbfae8c, 1.5))
  const sol = new THREE.DirectionalLight(0xfff4e2, 2.3)
  sol.position.set(-40, 90, -30)
  sol.castShadow = true
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.04
  cena.add(sol, sol.target)

  const frente = new THREE.Vector3()
  const descartar = () => {
    cena.traverse((objeto) => {
      const mesh = objeto as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const comMapa = material as THREE.MeshStandardMaterial
        comMapa.map?.dispose()
        material.dispose()
      }
    })
    limparMateriais()
    sol.shadow.map?.dispose()
  }

  return {
    cena,
    planta,
    sol,
    telhados: (visiveis) => {
      coberturas.visible = visiveis
      mobilia.visible = !visiveis
      for (const numero of numeros.children) {
        const onde = visiveis ? numero.userData.telhado : numero.userData.chao
        if (onde) numero.position.copy(onde)
      }
    },
    orientar: (camera) => {
      // the direction of view over the ground; the plan is mirrored across x
      camera.getWorldDirection(frente)
      // looking straight down, what is up on the screen says which way is forward
      if (Math.hypot(frente.x, frente.z) < 0.2) frente.setFromMatrixColumn(camera.matrixWorld, 1)
      const giro = Math.atan2(frente.x, -frente.z)
      // from far away they grow, never wider than the lot
      const distancia = camera.position.distanceTo(noMundo(planta, largura / 2, comprimento / 2))
      const deCima = (camera as THREE.OrthographicCamera).isOrthographicCamera
      const escala = Math.max(1, Math.min((dados.frente * 0.85) / 3.4, deCima ? 1.4 : distancia / 190))
      for (const numero of numeros.children) {
        numero.rotation.z = giro
        numero.scale.setScalar(escala)
      }
    },
    descartar
  }
}
