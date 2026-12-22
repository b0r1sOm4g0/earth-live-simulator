// Spike da Fase 0: valida a pilha Three.js + 3d-tiles-renderer (+ GOES + Takram nas Tasks 8–9).
import { PerspectiveCamera, Scene, SRGBColorSpace, TextureLoader, WebGLRenderer, type Texture } from 'three'
import GUI from 'lil-gui'
import { createGlobe, DEFAULT_START } from './globe'
import { createDebugOverlay } from './debugOverlay'
import { createAttribution } from './attribution'
import { createGoesShell } from './goesShell'
import { createAtmosphere } from './atmosphere'
import { bandAt, gsdAt } from '../src/core/scaleBands'
import { formatAltitude, formatGsd } from '../src/core/units'
import {
  fetchLatestFrame,
  pickResolution,
  frameAgeMinutes,
  frameStatus,
  parseGoesTimestamp,
  FALLBACK_FRAME_URL,
  GOES_FD_BASE,
  type GoesFrame,
} from '../src/data/goesFeed'

const apiKey = import.meta.env.VITE_GOOGLE_MAP_TILES_KEY as string | undefined
if (!apiKey) {
  document.body.innerHTML =
    '<p style="color:#fff;font:16px sans-serif;padding:24px">Falta VITE_GOOGLE_MAP_TILES_KEY em .env.local</p>'
  throw new Error('VITE_GOOGLE_MAP_TILES_KEY ausente')
}

// Depth buffer padrão (não logarítmico): o AerialPerspectiveEffect do Takram não
// reconstruiu a profundidade com o logarítmico (pintava céu sobre os tiles).
// A precisão de 36.000 km a 150 m vem do GlobeControls, que ajusta near/far da
// câmera conforme a altitude.
const renderer = new WebGLRenderer({ antialias: true })
renderer.setPixelRatio(window.devicePixelRatio)
renderer.setSize(window.innerWidth, window.innerHeight)
document.body.appendChild(renderer.domElement)

const scene = new Scene()
// Cena separada para a camada GOES, desenhada por cima de tudo (ver atmosphere.ts).
const goesScene = new Scene()
const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 1e9)

// Parâmetros de depuração pela URL (usados nas medições do spike):
//   ?atm=0                 desliga a atmosfera (comparar fps e visual)
//   ?lat=..&lon=..&alt=..  ponto inicial da câmera (graus, graus, metros)
//   ?goes=off|full         esconde a camada GOES ou força o chão do GOES opaco
//   ?time=<ISO 8601>       horário do sol na atmosfera (padrão: horário do frame GOES)
//   ?goesFile=<arquivo>    frame GOES fixo do CDN (ex.: 20263341500_GOES19-ABI-FD-GEOCOLOR-5424x5424.jpg),
//                          para conferir o alinhamento com a costa num frame diurno
//   ?rec=9x16              gravação vertical: esconde os painéis e leva a atribuição
//                          para a área segura de Reels/TikTok/Shorts
const params = new URLSearchParams(location.search)
// ?rec=9x16: modo de gravação vertical (CSS em spike.html).
if (params.get('rec') === '9x16') document.body.classList.add('rec-9x16')
const numParam = (name: string, fallback: number) => {
  const v = Number(params.get(name))
  return params.has(name) && Number.isFinite(v) ? v : fallback
}
const start = {
  latDeg: numParam('lat', DEFAULT_START.latDeg),
  lonDeg: numParam('lon', DEFAULT_START.lonDeg),
  altitude: numParam('alt', DEFAULT_START.altitude),
}
const goesMode = params.get('goes') // null | 'off' | 'full'
const sunTimeParam = params.has('time') ? new Date(params.get('time')!) : null
const sunTimeOverride = sunTimeParam && !Number.isNaN(sunTimeParam.getTime()) ? sunTimeParam : null
const goesFileParam = params.get('goesFile')
const fixedGoesFile =
  goesFileParam && /^\d{11}_GOES19-ABI-FD-GEOCOLOR-(1808x1808|5424x5424)\.jpg$/.test(goesFileParam) ? goesFileParam : null

const globe = createGlobe(renderer, camera, scene, apiKey, start)

const useAtmosphere = params.get('atm') !== '0'
const atmosphere = useAtmosphere ? await createAtmosphere(renderer, scene, camera, goesScene) : null
const debug = createDebugOverlay()
const attribution = createAttribution(globe.tiles)

// Camada GOES: busca o frame mais recente e atualiza a cada 10 minutos.
const goes = createGoesShell(goesScene)
const textureLoader = new TextureLoader().setCrossOrigin('anonymous')
const resolution = pickResolution(renderer.capabilities.maxTextureSize)
let currentFrame: GoesFrame | null = null
let currentTexture: Texture | null = null

async function refreshGoes() {
  let frame: GoesFrame = fixedGoesFile
    ? { url: `${GOES_FD_BASE}/${fixedGoesFile}`, time: parseGoesTimestamp(fixedGoesFile), isFallback: false }
    : await fetchLatestFrame(resolution)
  if (currentFrame && frame.url === currentFrame.url) return

  let tex: Texture
  try {
    tex = await textureLoader.loadAsync(frame.url)
  } catch {
    if (frame.isFallback || currentFrame) return
    frame = { url: FALLBACK_FRAME_URL, time: null, isFallback: true }
    try {
      tex = await textureLoader.loadAsync(frame.url)
    } catch {
      return
    }
  }
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  goes.setTexture(tex)
  currentTexture?.dispose()
  currentTexture = tex
  currentFrame = frame
}
void refreshGoes()
setInterval(() => void refreshGoes(), 10 * 60 * 1000)

// Painel para calibrar a máscara de nuvem durante o spike.
const gui = new GUI({ title: 'GOES' })
gui.add(goes.material.uniforms.cloudBrightness!, 'value', 0, 1, 0.01).name('brilho mín. nuvem')
gui.add(goes.material.uniforms.cloudMaxSaturation!, 'value', 0, 0.5, 0.01).name('saturação máx.')

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
  atmosphere?.setSize(window.innerWidth, window.innerHeight)
})

// Medidor de FPS simples (média móvel de 1 s).
let frames = 0
let fps = 0
let lastFpsTime = performance.now()

// Leitura somente para os scripts de medição do spike (Playwright).
Object.assign(window, {
  __spike: {
    altitude: () => globe.cameraAltitude(),
    latLon: () => globe.cameraLatLonDeg(),
    fps: () => fps,
    goesReady: () => currentFrame !== null,
    tilesLoadProgress: () => globe.tiles.loadProgress,
  },
})

renderer.setAnimationLoop(() => {
  globe.update()
  if (atmosphere) {
    // Sol na posição do horário do frame GOES (ou agora, se for o fallback).
    atmosphere.setDate(sunTimeOverride ?? currentFrame?.time ?? new Date())
    atmosphere.render()
  } else {
    renderer.autoClear = false
    renderer.clear()
    renderer.render(scene, camera)
    renderer.render(goesScene, camera)
  }

  frames++
  const now = performance.now()
  if (now - lastFpsTime >= 1000) {
    fps = (frames * 1000) / (now - lastFpsTime)
    frames = 0
    lastFpsTime = now
  }

  const alt = globe.cameraAltitude()
  goes.setAltitude(alt)
  if (goesMode === 'off') goes.mesh.visible = false
  if (goesMode === 'full' && goes.material.uniforms.goesMap!.value) {
    goes.material.uniforms.groundOpacity!.value = 1
    goes.mesh.visible = true
  }
  attribution.update(goes.mesh.visible)
  const band = bandAt(alt)
  debug.set({
    altitude: formatAltitude(alt),
    'lat/lon': (({ lat, lon }) => `${lat.toFixed(4)}, ${lon.toFixed(4)}`)(globe.cameraLatLonDeg()),
    faixa: band.id,
    sensor: `${band.platform} · ${band.sensor}`,
    gsd: formatGsd(gsdAt(alt)),
    fps: fps.toFixed(0),
    goes: currentFrame
      ? currentFrame.isFallback || !currentFrame.time
        ? 'FALLBACK (horário desconhecido)'
        : `${currentFrame.time.toISOString().slice(11, 16)} UTC · há ${frameAgeMinutes(currentFrame.time, new Date())} min · ${frameStatus(currentFrame.time, new Date())} · ${resolution}px`
      : 'carregando…',
  })
})
