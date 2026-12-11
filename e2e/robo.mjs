// O robo do navegador: abre o app no MODO LOCAL (sem Supabase: nada sai do computador, nunca os dados de producao),
// com o dia e o fuso de Sao Paulo fixos e os dados semeados no navegador. Usa o puppeteer-core do projeto com o
// Chrome do sistema (CHROME=<caminho> para outro). Rodar: npm run e2e
import puppeteer from 'puppeteer-core'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

export const PORTA = Number(process.env.PORTA ?? 5199)
const URL = `http://localhost:${PORTA}/`
const CHAVE = 'play-de-todas:v1'

const chrome = () =>
  [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .find((c) => c && existsSync(c))

const responde = () => fetch(URL).then((r) => r.ok, () => false)

/** Sobe o app (vite) desta pasta no modo local. Devolve como desligar. */
export async function subirApp() {
  // porta ocupada pode ser OUTRO app (outra pasta, outro clube): o robo testaria a coisa errada
  if (await responde()) throw new Error(`a porta ${PORTA} ja esta em uso: rode com PORTA=<outra>`)
  const p = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA), '--strictPort'], {
    env: { ...process.env, VITE_SUPABASE_URL: 'local', VITE_SUPABASE_ANON_KEY: 'local' },
    stdio: 'ignore',
  })
  for (let i = 0; i < 240; i++) {
    if (await responde()) return () => p.kill()
    await new Promise((r) => setTimeout(r, 500))
  }
  p.kill()
  throw new Error('o app nao subiu')
}

export async function abrirNavegador() {
  const executablePath = chrome()
  if (!executablePath) throw new Error('Chrome nao encontrado: defina CHROME=<caminho>')
  return puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox'] })
}

/** Uma aba nova e limpa, com `dados` no navegador e o relogio parado em `agora` (anda a partir dali). */
export async function abrirApp(browser, { dados, agora }) {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  await page.emulateTimezone('America/Sao_Paulo')
  await page.setViewport({ width: 420, height: 900 })
  page.on('dialog', (d) => void d.accept())
  const erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.evaluateOnNewDocument(
    (dados, base, chave) => {
      const D = Date
      const inicio = D.now()
      const agora = () => base + (D.now() - inicio)
      class Relogio extends D {
        constructor(...a) {
          if (a.length === 0) super(agora())
          else super(...a)
        }
        static now() {
          return agora()
        }
      }
      globalThis.Date = Relogio
      if (!sessionStorage.getItem('robo:semeado')) {
        localStorage.clear()
        localStorage.setItem(chave, JSON.stringify(dados))
        sessionStorage.setItem('robo:semeado', '1')
      }
    },
    dados,
    Date.parse(agora),
    CHAVE,
  )
  await page.goto(URL, { waitUntil: 'networkidle0' })
  return { page, erros, fechar: () => ctx.close() }
}

/** Os dados como o app gravou no navegador (a verdade do modo local). */
export const dadosDoApp = (page) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CHAVE)

/** Espera `fn` ficar verdadeira (ate 10 s). */
export async function esperar(fn, msg = 'condicao') {
  for (let i = 0; i < 100; i++) {
    const v = await fn()
    if (v) return v
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error(`esperei demais: ${msg}`)
}

/** Clica no primeiro elemento visivel (botao, link, chip, opcao...) cujo texto contem `texto`. */
export async function tocar(page, texto, { seletor = 'button, [role=button], a, label, summary, .ini-linha' } = {}) {
  const ok = await esperar(
    () =>
      page.evaluate(
        (texto, seletor) => {
          const el = [...document.querySelectorAll(seletor)].find(
            (e) => e.textContent.replace(/\s+/g, ' ').includes(texto) && e.getClientRects().length > 0 && !e.disabled,
          )
          if (!el) return false
          el.scrollIntoView({ block: 'center' })
          el.click()
          return true
        },
        texto,
        seletor,
      ),
    `tocar em "${texto}"`,
  )
  await new Promise((r) => setTimeout(r, 150))
  return ok
}

/** Digita no campo (input) do `.field` cujo rotulo comeca com `rotulo` (como o React espera: setter nativo + "input"). */
export async function preencher(page, rotulo, valor) {
  await esperar(
    () =>
      page.evaluate(
        (rotulo, valor) => {
          const campo = [...document.querySelectorAll('.field')].find(
            (f) => f.getClientRects().length > 0 && f.querySelector('span')?.textContent.trim().toUpperCase().startsWith(rotulo.toUpperCase()),
          )
          const input = campo?.querySelector('input')
          if (!input) return false
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, valor)
          input.dispatchEvent(new Event('input', { bubbles: true }))
          return true
        },
        rotulo,
        valor,
      ),
    `preencher "${rotulo}"`,
  )
  await new Promise((r) => setTimeout(r, 150))
}

/** Escolhe a opcao (pelo texto) no <select> que vem logo depois do rotulo `rotulo`. */
export async function escolher(page, rotulo, opcao) {
  await esperar(
    () =>
      page.evaluate(
        (rotulo, opcao) => {
          const campo = [...document.querySelectorAll('.field')].find((f) => f.querySelector('span')?.textContent.includes(rotulo))
          const sel = campo?.querySelector('select')
          const op = sel && [...sel.options].find((o) => o.textContent.includes(opcao))
          if (!op) return false
          const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
          set.call(sel, op.value)
          sel.dispatchEvent(new Event('change', { bubbles: true }))
          return true
        },
        rotulo,
        opcao,
      ),
    `escolher "${opcao}" em "${rotulo}"`,
  )
  await new Promise((r) => setTimeout(r, 150))
}

export const textoDaTela = (page) => page.evaluate(() => document.body.innerText)
