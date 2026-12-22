// Atribuição na tela, exigida pelas políticas da Map Tiles API e pelo crédito do GOES:
// logo Google Maps + fontes de dados dos tiles visíveis (ordenadas pelo plugin) e,
// enquanto a camada GOES aparece, o crédito NOAA/NESDIS.
// https://developers.google.com/maps/documentation/tile/policies#display-google-maps-attribution
import type { TilesRenderer } from '3d-tiles-renderer'

const GOES_CREDIT = 'GOES-19 GeoColor · NOAA/NESDIS'

export function createAttribution(tiles: TilesRenderer) {
  const goesEl = document.getElementById('attribution-goes')!
  const logoEl = document.getElementById('attribution-logo') as HTMLImageElement
  const dataEl = document.getElementById('attribution-data')!
  const entries: Array<{ type: string; value: string }> = []
  let lastKey = ''

  return {
    /** Atualiza o DOM só quando o conteúdo muda (a lista de tiles muda a cada quadro). */
    update(goesVisible: boolean) {
      entries.length = 0
      tiles.getAttributions(entries)
      let logo = ''
      let data = ''
      for (const e of entries) {
        if (e.type === 'image') logo = e.value
        else if (e.type === 'string') data = e.value
      }
      const key = `${goesVisible}|${logo}|${data}`
      if (key === lastKey) return
      lastKey = key

      goesEl.textContent = goesVisible ? GOES_CREDIT : ''
      goesEl.hidden = !goesVisible
      logoEl.hidden = !logo
      if (logo && logoEl.getAttribute('src') !== logo) logoEl.src = logo
      dataEl.textContent = data
    },
  }
}
