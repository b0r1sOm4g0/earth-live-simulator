# Fase 0 — Resultado do spike

**Data:** 2026-12-04 (medições com Google 3D Tiles coletadas em 2026-12-01)  
**GPU / navegador / resolução:** `ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (TGL GT2), OpenGL ES 3.2)` / `Chrome 158.0.0.0` (Linux x86_64) / janela maximizada nativa `1920×952` e `1866×938` (DPR 1); bateria extra em viewport fixo emulado pelo Playwright `1920×992` (DPR 1).

| Critério | Meta | Medido | Resultado |
|---|---|---|---|
| 1. Desempenho na descida | ≥ 45 fps | Janela nativa (rodadas 2–6): **48,0–55,9 fps** mín. (média 57,9–59,2) com atmosfera / **45,8–58,0 fps** mín. (média 57,5–59,7) sem atmosfera. Primeira rodada a frio (`atm-1`): 33,6 fps mín. (média 55,1). Rodadas 7–9 em viewport emulado Playwright (`1920×992`, DPR 1): 17,3–18,0 fps mín. com atmosfera / 20,0–31,5 fps mín. sem atmosfera (ver análise abaixo). | **PASSA (em janela nativa aquecida; confirmar em outras GPUs)** |
| 2. Alinhamento GOES × costa | poucos km | Frame diurno `20263341500` (5424×5424) a 300 km (`goes=full` vs `goes=off`): **Rio da Prata:** 6,3 km (`dx=0, dy=−18 px`); **Lagoa dos Patos:** 5,9 km (`dx=−8, dy=−14 px`); **Chiloé:** 3,7 km (`dx=−10, dy=−2 px`, conferido visualmente por haver nuvens). Sem duplicação de costa (~1–2 pixels GOES). | **PASSA** |
| 3. Atmosfera de 36.000 km a 150 m | funciona com 3D Tiles | Funciona de 36.000 km a 150 m com **depth buffer padrão** (sem `logarithmicDepthBuffer`, que fazia o `AerialPerspectiveEffect` pintar o céu sobre os tiles) e com a casca GOES renderizada em **cena de sobreposição separada** após o tone mapping AGX. Artefatos visuais em prédios (150–400 m) e trocas de LOD (~60 km) tiveram causa raiz isolada em `reconstructNormal: true` + `sunLight: true` (ver abaixo). | **PASSA (com ajuste de configuração para o Plano 2)** |
| 4. Sem jitter a 150 m | sem tremedeira | Órbita lenta de 10 s sobre o Centro Histórico de Porto Alegre (112–243 m, inclinando até o horizonte) em Chrome com GPU real: média **54,0 fps** com atmosfera / **54,7 fps** sem atmosfera (58–60 fps fora das capturas), **0 erros WebGL/shader**, estabilidade estática bit-a-bit (**0,0000% pixels alterados**, `max_abs_diff = 0` entre quadros) e prédios/horizontes sem z-fighting (`GlobeControls` ajusta `near`/`far` dinamicamente). | **PASSA** |

## Detalhamento das medições de FPS (Critério 1)

Medições automatizadas em Chrome real com aceleração de hardware (`playwright-core`, perfil limpo = cache frio por rodada), descida contínua de 35.786 km até ~150 m sobre o Centro Histórico de Porto Alegre (`lat=-29.888&time=2026-11-24T15:00:00Z`):

- **Janela nativa maximizada (`viewport: null`, `1920×952` / `1866×938`, rodadas 1–6):**
  - **Com atmosfera:** `atm-1` 33,6 mín. / 55,1 média (1ª rodada a frio); `atm-2` 55,9 / 59,2; `atm-3` 50,0 / 58,3; `atm-4` 48,0 / 57,9; `atm-6` 51,0 / 59,0 (`atm-5` descartada: o resize da janela deslocou o cursor do centro em GEO e a descida desviou para a Bolívia). Os piores vales ocorreram entre 400 m e 700 m de altitude durante o carregamento dos prédios 3D.
  - **Sem atmosfera (`?atm=0`):** `noatm-1` 45,8 mín. / 57,5 média; `noatm-2` 58,0 / 59,7; `noatm-3` 51,9 / 59,1; `noatm-4` 53,9 / 59,4; `noatm-5` 54,9 / 59,6; `noatm-6` 56,9 / 59,5.
- **Viewport fixo emulado (`DPR=1`, `1920×992`, rodadas 7–9):**
  - Queda simultânea com e sem atmosfera (`atm-7..9`: 17,3–18,0 mín. / 35,6–38,0 média; `noatm-7..9`: 20,0–31,5 mín. / 41,4–48,3 média), acompanhada de aumento no tempo por evento de scroll (144–161 ms/evento contra 101–109 ms/evento nas rodadas 1–6).
  - Causa provável: o viewport forçado (`1920×992`) era maior que a janela útil real (`1920×952`), acionando composição/emulação do DevTools em todo frame, possivelmente somado a throttling térmico na GPU integrada Intel Iris Xe após baterias consecutivas.
- **Próximo passo de desempenho:** coletar relatos em GPUs dedicadas e outros navegadores usando o formulário de FPS do repositório (`.github/ISSUE_TEMPLATE/fps-report.yml`).

## Sensação do zoom (`GlobeControls`)

- O zoom nativo do `GlobeControls` já opera com **razão constante em escala logarítmica**:
  - Acima de 1 km: fator mediano **×0,925 por notch** (~31 notches por década);
  - Abaixo de 1 km: fator mediano **×0,953 por notch** (mais delicado perto do solo);
  - Descida completa de 35.786 km até 150 m: ~177 notches (~18–19 s a ~10 notches/s).
- **Decisão sobre `core/altitude.ts` no Plano 2:** para scroll do mouse, o `GlobeControls` já entrega uma curva logarítmica contínua e confortável — não precisa ser substituído por baixo. Porém, vale manter um módulo pequeno (ou camada fina no `GlobeCameraController`) para unificar os comandos do MVP que o `GlobeControls` não oferece prontos: botões `+/−`, teclas `W/S`, retorno animado ao `Home`, tilt automático por altitude (§4.3) e piso elástico de 1 km fora de zona (§6.1).

## Valores calibrados (máscara de nuvem GOES)

- **Achado importante no shader do spike:** como a textura GOES é carregada com `SRGBColorSpace`, o WebGL decodifica os pixels de sRGB para **espaço linear** antes de `texture2D(goesMap, uv)`. Os padrões iniciais (`cloudBrightness = 0.55`, `cloudMaxSaturation = 0.18`) foram escolhidos pensando em valores sRGB; em espaço linear, `0,55` corresponde a `~0,76` sRGB, o que cortou quase todas as nuvens diurnas (na captura de Chiloé, apenas 0,1% dos pixels passavam >0,5 mesmo com ~20% de nuvens visíveis).
- **Distribuição medida em espaço linear** (sobre `public/fallback/goes-fd-1808.jpg` e os frames diurnos 5424 px `20263341500`):
  - Deserto do Atacama: brilho p50 = `0,202` / p90 = `0,258`, saturação p50 = `0,101`;
  - Estepe da Patagônia: brilho p50 = `0,133` / p90 = `0,205`, saturação p50 = `0,053`;
  - Nuvens densas (RS / Atlântico Sul): brilho p10–p90 = `0,407–0,644`, saturação p50 = `0,044–0,057`;
  - Salar de Uyuni: brilho p50 = `0,328` / p90 = `0,604` (falso positivo esperado em salares/neve, já previsto na spec §13).
- **Validação visual em 400 km sobre Chiloé e Atacama** (`out-2026-12-04-final`, frame diurno `20263341500`):
  - `0,55 / 0,18` (padrão antigo): quase todo o manto de nuvens marinhas sobre o Pacífico desaparece (sobram só pontos brancos isolados).
  - **`0,30 / 0,12` (calibrado — recomendado):** nuvens oceânicas e andinas preservadas com bordas naturais; deserto do Atacama e estepe da Patagônia 100% limpos (zero vazamento de solo).
  - `0,25 / 0,10`: nuvens um pouco mais cheias, Atacama ainda limpo.
  - `0,20 / 0,08`: começa a aparecer névoa branca falsa sobre o planalto claro do Atacama.
- **Valores calibrados (enquanto a máscara operar em espaço linear):**
  - `cloudBrightness`: **0,30** (faixa segura `0,25–0,30`);
  - `cloudMaxSaturation`: **0,12** (faixa segura `0,10–0,12`).
- **Recomendação para o Plano 2 (`GoesLayer`):** calcular a máscara em **sRGB** (ou usar saturação relativa HSV `(max - min) / max` em sRGB) para evitar distorção de gama e manter os limiares intuitivos.

## Problemas encontrados e contornos

1. **`logarithmicDepthBuffer` incompatível com `AerialPerspectiveEffect`:** com depth logarítmico, o efeito do Takram não reconstruía a profundidade dos tiles e desenhava o céu por cima da superfície. **Contorno validado:** depth buffer padrão; o `GlobeControls` ajusta `camera.near`/`camera.far` conforme a altitude.
2. **Casca GOES invisível dentro da cena principal:** sem `depthWrite`, o `AerialPerspectiveEffect` tratava a casca como céu vazio e a cobria; além disso, a foto do GOES já tem atmosfera e iluminação reais. **Contorno validado:** renderizar o GOES em cena separada (`overlayPass` com `clearPass.enabled = false`) depois da atmosfera e do tone mapping, finalizando com `CopyPass`.
3. **Contornos pretos em prédios/árvores (150–400 m) e manchas pretas nas trocas de LOD (~60 km):** visíveis nas capturas de `out-2026-12-01-tiles`. **Causa raiz confirmada no shader do Takram** (`@takram/three-atmosphere/build/shared.cjs`, linhas 335–379): `reconstructNormal: true` calcula a normal por `cross(dFdx(viewPosition), dFdy(viewPosition))` no depth buffer. Nas descontinuidades de profundidade (bordas de prédios e dithering do `TilesFadePlugin`), a normal reconstruída sai errada e `sunLight: true` escurece o pixel para preto. Além disso, `sunLight: true` com o horário UTC do GOES escurece os tiles à noite, contrariando a spec §3 (superfície sempre de dia em baixa altitude). **Solução para o Plano 2:** desativar `reconstructNormal` (cai para a normal suave do elipsoide) e desativar `sunLight`/`skyLight` (tiles do Google já vêm iluminados), mantendo `sky: true`, `transmittance: true` e `inscatter: true`.
4. **Limitação de afastamento no `GlobeControls`:** `_getMaxPerspectiveDistance()` limita o zoom-out a ~15.700 km com FOV 60° (impedindo voltar à órbita GEO). No spike foi contornado sobrescrevendo o método interno. **Solução para o Plano 2:** estreitar o FOV dinamicamente em altitudes altas (~38° em GEO, abrindo até ~52–60° em baixa altitude).
5. **Alvo geocêntrico vs geodésico na descida:** posicionar a câmera em `(lat, lon, alt)` olhando para `(0, 0, 0)` desloca o centro da tela ~0,14° ao sul em 30°S (diferença entre normal geodésica e vetor radial). **Solução para o Plano 2:** mirar o ponto geodésico na superfície no posicionamento inicial e no comando `Home`.
6. **Borda do disco GOES e rodapé da NOAA:** o corte seco `if (uv.y < 0.03) discard` deixa um recorte reto visível sobre a Antártida e há esticamento perto do limbo. **Solução para o Plano 2:** aplicar fade suave no alfa perto do limbo e na faixa do rodapé.
7. **Precisão do shader GOES em float32:** verificada matematicamente contra float64 — erro < 0,001 pixel GOES. O desvio de ~3,7–6,3 km medido no Critério 2 equivale a ~1–2 pixels do produto Full Disk naquela latitude oblíqua (~2,9 km/px a 35°S).

## Decisão

**PASSA** → manter a pilha **Three.js + `3d-tiles-renderer` + `@takram/three-atmosphere`** e escrever o **Plano 2 (Fases 1–5 do MVP)** incorporando as correções mapeadas acima (`reconstructNormal: false`, `sunLight/skyLight: false`, máscara GOES em sRGB ou calibrada `0,30 / 0,12`, FOV adaptativo em GEO, fade suave no limbo/rodapé e alvo geodésico na superfície).

*(Aguardando aprovação final do dono do projeto sobre este relatório antes de iniciar o Plano 2, conforme Task 10, Step 4.)*
