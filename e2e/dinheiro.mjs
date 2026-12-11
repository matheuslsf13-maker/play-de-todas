// O DINHEIRO NA TELA (auditoria de 11/12/2026): o robo faz no app o que a organizadora faz (monta o play, escala quem
// deve, tira e poe gente pelo Entra / sai, finaliza) e confere o saldo com a MESMA conta do Financeiro
// (saldoDaAtleta). Modo local, atletas inventadas, nada sai do computador.
// Rodar: npm run e2e  (Chrome do sistema; CHROME=<caminho> para outro; PORTA=<n> se a 5199 estiver ocupada)
//
// ERRO CONHECIDO: o caso que prova um erro ainda sem conserto aprovado fica em CONHECIDOS. Ele roda sempre e aparece no
// relatorio, mas so derruba a publicacao se o resultado MUDAR (consertou: tire da lista; quebrou de outro jeito: veja).
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { abrirApp, abrirNavegador, dadosDoApp, escolher, esperar, preencher, subirApp, textoDaTela, tocar } from './robo.mjs'
import { atleta, base, dia, lancamento, pagamento, pix } from './semente.mjs'

// a conta do Financeiro, empacotada do proprio app (a mesma que a tela usa)
const pasta = mkdtempSync(join(tmpdir(), 'pdt-e2e-'))
await build({
  stdin: { contents: "export { saldoDaAtleta } from './src/lib/checkins'", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: join(pasta, 'contas.mjs'), logLevel: 'error',
})
const { saldoDaAtleta } = await import(pathToFileURL(join(pasta, 'contas.mjs')).href)
const saldo = (d, id) => saldoDaAtleta(d, id).saldo

const ATLETAS = () => [atleta('bia', 'Bia Teste'), atleta('carla', 'Carla Teste'), atleta('dani', 'Dani Teste'), atleta('eva', 'Eva Teste')]

/** Novo play com estas atletas; quem deve e escalado com o pagamento pendente (o caminho de sempre). */
async function montarPlay(page, nomes, { data } = {}) {
  await tocar(page, 'Play', { seletor: '.tabbar button' })
  await tocar(page, 'Novo play')
  await tocar(page, 'Outras atletas')
  if (data) await preencher(page, 'Data', data)
  for (const n of nomes) {
    await tocar(page, n, { seletor: 'button, [role=button], .chip, label' })
    const t = await textoDaTela(page)
    if (t.includes('Escalar e anotar')) await tocar(page, 'Escalar e anotar')
  }
  await tocar(page, 'Gerar')
  return esperar(async () => (await dadosDoApp(page)).sessions[0], 'o play ser criado')
}

/** A ficha da mensalidade pela aba Financeiro › Atletas, como a Ingryd abre. */
async function abrirFicha(page, nome, mes) {
  await tocar(page, 'Financeiro', { seletor: '.tabbar button' })
  await tocar(page, 'Atletas')
  await tocar(page, nome)
  await tocar(page, `Mensalidade de ${mes}`, { seletor: '.modal button' })
}

async function entraSai(page, sai, entra) {
  await tocar(page, '⋯')
  await tocar(page, 'Entra / sai', { seletor: '.ini-linha' })
  await escolher(page, 'Quem sai', sai)
  await escolher(page, 'Quem entra', entra)
  await tocar(page, 'Aplicar')
}

const CASOS = [
  {
    id: 'credito-paga-o-play',
    o: 'quem tem crédito no Financeiro e joga: o crédito paga o play (o caso da Aline e da Gabi, 07/12)',
    async rodar(b) {
      const d7 = dia('2026-12-07')
      // as duas pagaram o play de 07/12 e nao foram: R$ 50 de credito; a Gabi ainda com o "pago" de Meninas
      const la = lancamento(d7.id, 'aline', { compareceu: false })
      const lg = lancamento(d7.id, 'gabi', { compareceu: false })
      const dados = base({
        players: [...ATLETAS(), atleta('aline', 'Aline Teste', { categoria: 'avulsa' }), atleta('gabi', 'Gabi Teste', { categoria: 'avulsa', pago_avulso: true })],
        checkinDias: [d7], checkins: [la, lg], checkinPagamentos: [pagamento(la.id, 50), pagamento(lg.id, 50)],
      })
      const app = await abrirApp(b, { dados, agora: '2026-12-14T20:00:00-03:00' })
      await montarPlay(app.page, ['Bia Teste', 'Carla Teste', 'Aline Teste', 'Gabi Teste'])
      await tocar(app.page, 'Finalizar o play')
      const d = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return x.sessions[0]?.status === 'finished' && x
      }, 'finalizar')
      await app.fechar()
      return [
        ['Aline: saldo zerado (o crédito pagou o play)', saldo(d, 'aline'), 0],
        ['Gabi: saldo zerado (o "pago" de Meninas não vale de novo)', saldo(d, 'gabi'), 0],
        ['Gabi: o "pago" de Meninas foi gasto', d.players.find((p) => p.id === 'gabi').pago_avulso, false],
      ]
    },
  },
  {
    id: 'sai-sem-jogar',
    o: 'avulsa escalada sem pagar sai pelo Entra / sai antes de jogar: não fica devendo',
    async rodar(b) {
      const dados = base({ players: [...ATLETAS(), atleta('fabi', 'Fabi Teste', { categoria: 'avulsa' })] })
      const app = await abrirApp(b, { dados, agora: '2026-12-14T20:00:00-03:00' })
      await montarPlay(app.page, ['Bia Teste', 'Carla Teste', 'Dani Teste', 'Fabi Teste'])
      const antes = await dadosDoApp(app.page)
      await entraSai(app.page, 'Fabi Teste', 'Eva Teste')
      const d = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return !x.sessions[0].player_ids.includes('fabi') && x
      }, 'a Fabi sair do play')
      await app.fechar()
      return [
        ['Fabi escalada: devia o play', saldo(antes, 'fabi'), -50],
        ['Fabi saiu sem jogar: não deve nada', saldo(d, 'fabi'), 0],
      ]
    },
  },
  {
    id: 'mensalista-volta',
    o: 'mensalista sai avisando (ganha a compensação) e volta no mesmo play: a compensação e a vaga saem',
    async rodar(b) {
      const dados = base({
        players: [...ATLETAS(), atleta('mel', 'Mel Teste', { categoria: 'mensalista' })],
        mensalidadeItens: [pix('mel', '2026-12', '2026-12-02', 180)],
      })
      const app = await abrirApp(b, { dados, agora: '2026-12-14T20:00:00-03:00' })
      await montarPlay(app.page, ['Bia Teste', 'Carla Teste', 'Dani Teste', 'Mel Teste'])
      await entraSai(app.page, 'Mel Teste', 'Eva Teste')
      await tocar(app.page, 'Sim, avisou')
      await tocar(app.page, 'de crédito na mensalidade')
      const t = await textoDaTela(app.page)
      if (t.includes('Sim, substituir por pagante')) await tocar(app.page, 'Sim, substituir por pagante')
      else if (t.includes('Não vai pagar')) await tocar(app.page, 'Não vai pagar')
      const saiu = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return !x.sessions[0].player_ids.includes('mel') && x.mensalidadeItens.some((i) => i.id.startsWith('falta:play:')) && x
      }, 'a Mel sair com a compensação')
      // engano: ela volta no lugar da Eva
      await entraSai(app.page, 'Eva Teste', 'Mel Teste')
      const d = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return x.sessions[0].player_ids.includes('mel') && x
      }, 'a Mel voltar')
      await app.fechar()
      return [
        ['Mel saiu avisando: ganhou R$ 25 na ficha', saiu.mensalidadeItens.filter((i) => i.id.startsWith('falta:play:')).length, 1],
        ['Mel voltou e jogou: a compensação saiu', d.mensalidadeItens.filter((i) => i.id.startsWith('falta:play:')).length, 0],
        ['Mel voltou: a vaga de pagante fechou', (d.vagas ?? []).length, 0],
      ]
    },
  },
  {
    id: 'pagou-e-saiu-sem-jogar',
    o: 'avulsa que pagou o play sai pelo Entra / sai antes de jogar: o que pagou vira crédito; voltando, paga de novo',
    async rodar(b) {
      const dados = base({ players: [...ATLETAS(), atleta('fabi', 'Fabi Teste', { categoria: 'avulsa' })] })
      const app = await abrirApp(b, { dados, agora: '2026-12-14T20:00:00-03:00' })
      await montarPlay(app.page, ['Bia Teste', 'Carla Teste', 'Dani Teste', 'Fabi Teste'])
      // ela paga o play (o que o 💰 grava) antes de sair
      await app.page.evaluate((p) => {
        const d = JSON.parse(localStorage.getItem('play-de-todas:v1'))
        const c = d.checkins.find((x) => x.player_id === 'fabi')
        d.checkinPagamentos.push({ ...p, checkin_id: c.id })
        localStorage.setItem('play-de-todas:v1', JSON.stringify(d))
      }, pagamento('x', 50))
      await app.page.reload({ waitUntil: 'networkidle0' })
      await tocar(app.page, 'Play', { seletor: '.tabbar button' })
      await tocar(app.page, 'Play de Todas', { seletor: '.pl-linha' })
      const pagou = await dadosDoApp(app.page)
      await entraSai(app.page, 'Fabi Teste', 'Eva Teste')
      const saiu = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return !x.sessions[0].player_ids.includes('fabi') && x
      }, 'a Fabi sair do play')
      await entraSai(app.page, 'Eva Teste', 'Fabi Teste')
      const voltou = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return x.sessions[0].player_ids.includes('fabi') && x
      }, 'a Fabi voltar')
      await app.fechar()
      return [
        ['Fabi pagou: em dia', saldo(pagou, 'fabi'), 0],
        ['Fabi saiu sem jogar: os R$ 50 viram crédito', saldo(saiu, 'fabi'), 50],
        ['Fabi voltou: o play é pago com o que ela tinha pago', saldo(voltou, 'fabi'), 0],
      ]
    },
  },
  {
    id: 'pix-a-mais-na-ficha',
    o: 'Pix na ficha acima do que falta: o que passa vai para a mensalidade seguinte (não some)',
    async rodar(b) {
      const dados = base({
        players: [atleta('mel', 'Mel Teste', { categoria: 'mensalista' })],
        mensalidadeItens: [pix('mel', '2026-12', '2026-12-02', 80)],
      })
      const app = await abrirApp(b, { dados, agora: '2026-12-10T12:00:00-03:00' })
      await abrirFicha(app.page, 'Mel Teste', 'dezembro')
      await tocar(app.page, '➕ Pix', { seletor: '.modal button' })
      await preencher(app.page, 'Valor', '150')
      await tocar(app.page, 'Salvar Pix', { seletor: '.modal button' })
      const d = await esperar(async () => {
        const x = await dadosDoApp(app.page)
        return x.mensalidadeItens.length > 1 && x
      }, 'o Pix ser gravado')
      await app.fechar()
      const soma = (mes) => d.mensalidadeItens.filter((i) => i.mes === mes && i.tipo === 'dinheiro').reduce((t, i) => t + i.valor, 0)
      return [
        ['dezembro fica com o que faltava (R$ 180 no total)', soma('2026-12'), 180],
        ['os R$ 50 a mais vão para janeiro', soma('2027-01'), 50],
      ]
    },
  },
  {
    id: 'checkin-repetido-na-ficha',
    o: 'check-in na ficha no dia em que a conta já fez check-in no play: o app não deixa salvar',
    async rodar(b) {
      const d7 = dia('2026-12-07')
      const dados = base({
        players: [atleta('mel', 'Mel Teste', { categoria: 'mensalista' })],
        mensalidadeItens: [pix('mel', '2026-12', '2026-12-02', 80)],
        checkinDias: [d7],
        checkins: [lancamento(d7.id, 'mel', { modo: 'checkin', local_id: 'local-arena-v3', checkin_confirmado: true })],
      })
      const app = await abrirApp(b, { dados, agora: '2026-12-10T12:00:00-03:00' })
      await abrirFicha(app.page, 'Mel Teste', 'dezembro')
      await tocar(app.page, '➕ Check-in', { seletor: '.modal button' })
      await preencher(app.page, 'Dia do check-in', '2026-12-07')
      const travado = await app.page.evaluate(() =>
        [...document.querySelectorAll('.modal button')].find((e) => e.textContent.includes('Salvar check-in'))?.disabled,
      )
      await preencher(app.page, 'Dia do check-in', '2026-12-08')
      const livre = await app.page.evaluate(() =>
        [...document.querySelectorAll('.modal button')].find((e) => e.textContent.includes('Salvar check-in'))?.disabled,
      )
      await app.fechar()
      return [
        ['07/12 (já usado no play): Salvar travado', travado, true],
        ['08/12 (livre): Salvar liberado', livre, false],
      ]
    },
  },
  {
    id: 'play-criado-antes',
    o: 'play montado no dia 5 para o dia 11: a mensalista que não renovou janeiro é cobrada como avulsa',
    async rodar(b) {
      const dados = base({
        players: [...ATLETAS(), atleta('nina', 'Nina Teste', { categoria: 'mensalista' })],
        mensalidadeItens: [pix('nina', '2026-12', '2026-12-02', 180)],
      })
      const app = await abrirApp(b, { dados, agora: '2027-01-05T18:00:00-03:00' })
      await montarPlay(app.page, ['Bia Teste', 'Carla Teste', 'Dani Teste', 'Nina Teste'], { data: '2027-01-11' })
      const d = await dadosDoApp(app.page)
      await app.fechar()
      return [
        ['o play ficou no dia 11', d.sessions[0].date, '2027-01-11'],
        ['Nina (não renovou janeiro) ficou devendo o play do dia 11', saldo(d, 'nina'), -50],
      ]
    },
  },
]

/** Erro achado e ainda sem conserto: o caso entra aqui ate consertar (hoje nenhum). */
const CONHECIDOS = new Set([])

const desligar = await subirApp()
const b = await abrirNavegador()
let falhou = 0
for (const c of CASOS) {
  let checagens
  try {
    checagens = await c.rodar(b)
  } catch (e) {
    checagens = [[`o robo não conseguiu: ${e.message}`, 'erro', 'ok']]
  }
  const ruins = checagens.filter(([, veio, esperado]) => veio !== esperado)
  const conhecido = CONHECIDOS.has(c.id)
  const status = ruins.length === 0 ? (conhecido ? '✅ (consertado? tire de CONHECIDOS)' : '✅') : conhecido ? '⚠️ ERRO CONHECIDO' : '❌'
  console.log(`${status} ${c.o}`)
  for (const [o, veio, esperado] of checagens) console.log(`   ${veio === esperado ? '✓' : '✗'} ${o}${veio === esperado ? '' : ` (veio ${JSON.stringify(veio)}, devia ser ${JSON.stringify(esperado)})`}`)
  // derruba: erro novo, ou o conhecido que nao falha mais (a lista ficou velha)
  if (ruins.length > 0 !== conhecido) falhou++
}
await b.close()
desligar()
console.log(falhou ? `\n${falhou} caso(s) fora do esperado` : '\nTudo como esperado')
process.exit(falhou ? 1 : 0)
