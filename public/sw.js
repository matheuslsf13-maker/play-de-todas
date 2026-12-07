/* Service worker simples: guarda a "casca" do app para abrir sem sinal.
   Os dados vem do Supabase e nunca sao cacheados aqui -- quem cuida do
   offline dos dados e o cache/fila em localStorage. */
// a versao vem da URL de registro (sw.js?v=...), entao cada publicacao usa um
// cache novo e os arquivos da versao anterior sao apagados
const VERSAO = new URL(self.location.href).searchParams.get('v') || 'dev'
// o caminho entra no nome: o app feminino (/) e o masculino (/masculino/)
// moram na mesma origem, e um nao pode apagar o cache do outro ao ativar
const ESCOPO = new URL('./', self.location.href).pathname.replace(/[^a-z0-9]+/gi, '-')
const DO_ESCOPO = 'play@' + ESCOPO + '@'
const CACHE = DO_ESCOPO + VERSAO

// a logo entra no cache ja na instalacao: ela nao tem hash no nome e so era
// guardada depois de carregar uma vez -- na primeira abertura com sinal fraco
// ela falhava e a tela ficava sem logo. O catch e para uma falha aqui nunca
// impedir o service worker de instalar.
// o logo vai com a versao na URL, a mesma que o app pede (URL_DO_LOGO)
const PRECACHE = ['./logo.png?v=' + VERSAO, './icon-192.png']

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => {})))
})

// as bibliotecas (React, Supabase: assets/bibliotecas-<hash>.js) tem hash no nome e quase nunca mudam:
// passam do cache velho para o novo, em vez de o celular baixar de novo a cada publicacao (08/11).
// shortcut: uma versao velha das bibliotecas vai junto quando o hash muda (atualizar React/Supabase);
// sao poucos arquivos por ano -- se crescer, levar so a que o index.html novo pede.
async function levarBibliotecas() {
  const novo = await caches.open(CACHE)
  for (const k of await caches.keys()) {
    if (k === CACHE || !k.startsWith(DO_ESCOPO)) continue
    const velho = await caches.open(k)
    for (const req of await velho.keys()) {
      if (!new URL(req.url).pathname.includes('/assets/bibliotecas-')) continue
      const res = await velho.match(req)
      if (res) await novo.put(req, res)
    }
  }
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    levarBibliotecas().catch(() => {}).then(() => caches.keys()).then((keys) => Promise.all(keys.filter((k) => k !== CACHE && (k.startsWith(DO_ESCOPO) || !k.startsWith('play@'))).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // Supabase e fontes: sempre rede
  if (url.searchParams.has('versao')) return // o app conferindo se ha versao nova: sempre rede, sem guardar
  // o app masculino mora em /masculino/ e tem o proprio service worker:
  // o do feminino (escopo /) nao se mete nas paginas dele
  if (url.pathname.includes('/masculino/') && !self.location.pathname.includes('/masculino/')) return
  // o misto, em /mista/, idem
  if (url.pathname.includes('/mista/') && !self.location.pathname.includes('/mista/')) return

  // navegacao: tenta a rede, cai para o cache quando esta sem sinal
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
          return res
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('index.html'))),
    )
    return
  }

  // assets com hash no nome: cache primeiro
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})
