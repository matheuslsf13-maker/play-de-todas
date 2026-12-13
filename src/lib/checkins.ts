/**
 * CHECK-INS: a regra pura, sem React e sem banco.
 *
 * Tudo aqui e derivado dos dados brutos a cada leitura -- saldo, quantos
 * check-ins sobram, status, relatorios. Nada e acumulado em coluna: corrigir
 * um lancamento antigo corrige o presente sozinho, como no resto do app.
 */
import { creditoDaMensalidade, MES_INICIAL, usosDoCreditoNaDivida } from './fichaDaMensalidade'
import type {
  Acerto,
  AppData,
  LancamentoDeCaixa,
  AulaDaConta,
  Plano,
  CategoriaDeCaixa,
  Checkin,
  CheckinConta,
  CheckinDia,
  VagaDeMensalista,
  CheckinLocal,
  CheckinPagamento,
  PlaySession,
  TipoDeConta,
} from './types'
import { EXCEDENTE_EM_DINHEIRO, EXCEDENTE_PARA_LOCAL, dateLabel, monthLabel, monthOf, plural, todayISO } from './types'

/** Check-ins que uma conta de passe da por mes. */
export const COTA_MENSAL = 12

/**
 * Os locais de hoje, com ids fixos: sao os mesmos que o script 15 semeia no
 * banco, entao o modo local e o online falam da mesma "Arena V3".
 */
export const LOCAIS_INICIAIS: CheckinLocal[] = [
  { id: 'local-arena-v3', nome: 'Arena V3', ativo: true, ordem: 1, afiliacao: 'v3-itaparica' },
  { id: 'local-itaparica-beach', nome: 'Itaparica Beach', ativo: true, ordem: 2, afiliacao: 'v3-itaparica' },
  { id: 'local-gw-lider', nome: 'GW Líder', ativo: true, ordem: 3, afiliacao: null },
]

/** As outras arenas que dividem check-in com esta (mesma afiliacao). A GW nao divide com ninguem. */
export function arenasAfiliadas(local: CheckinLocal, locais: CheckinLocal[]): CheckinLocal[] {
  if (!local.afiliacao) return []
  return locais.filter((l) => l.id !== local.id && l.afiliacao === local.afiliacao)
}

/**
 * Os planos de hoje, com ids fixos (os mesmos que o script 18 semeia). A cota
 * e POR LOCAL: o Gold nao aceita a Itaparica; Gold+ e TotalPass aceitam as tres.
 */
export const PLANOS_INICIAIS: Plano[] = [
  { id: 'plano-wellhub-gold', nome: 'Wellhub Gold', app: 'wellhub', ativo: true, ordem: 1,
    cotas: { 'local-arena-v3': 12, 'local-gw-lider': 12 } },
  { id: 'plano-wellhub-gold-plus', nome: 'Wellhub Gold+', app: 'wellhub', ativo: true, ordem: 2,
    cotas: { 'local-arena-v3': 12, 'local-itaparica-beach': 12, 'local-gw-lider': 12 } },
  { id: 'plano-totalpass', nome: 'TotalPass', app: 'totalpass', ativo: true, ordem: 3,
    cotas: { 'local-arena-v3': 12, 'local-itaparica-beach': 12, 'local-gw-lider': 12 } },
]

/**
 * Quanto as aulas consomem da cota DO LOCAL no mes. E a conta da arena, nao do
 * app: 1 aula por semana cobra 8, 2 cobram 12, 3 cobram 16 -- 4 x (n + 1).
 * Passou da cota do local, a tela avisa: precisa de outra conta ou outro plano.
 */
/** Dias do mes (AAAA-MM): uma conta faz no maximo um check-in por dia, entao e o teto dela no mes. */
export function diasNoMes(mes: string): number {
  const [y, m] = mes.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export function consumoDasAulas(porSemana: number | null | undefined): number {
  if (!porSemana || porSemana <= 0) return 0
  return 4 * (porSemana + 1)
}

/** As aulas da conta; a conta antiga (`aulas_semana` na arena padrao) vira uma aula nesse local. */
export function aulasDaConta(conta: CheckinConta): AulaDaConta[] {
  if (conta.aulas && conta.aulas.length > 0) return conta.aulas.filter((a) => a.por_semana > 0)
  if (conta.aulas_semana && conta.local_padrao_id) return [{ local_id: conta.local_padrao_id, por_semana: conta.aulas_semana }]
  return []
}

/** Sem plano escolhido, a conta vale como antes: 12 em qualquer arena ativa. */
export function planoVirtual(data: AppData, app: TipoDeConta): Plano {
  return {
    id: '',
    nome: 'Sem plano',
    app,
    cotas: Object.fromEntries(data.checkinLocais.filter((l) => l.ativo).map((l) => [l.id, COTA_MENSAL])),
    ativo: true,
    ordem: 0,
  }
}

export function planoDaConta(data: AppData, conta: CheckinConta): Plano {
  return (conta.plano_id && data.checkinPlanos.find((p) => p.id === conta.plano_id)) || planoVirtual(data, conta.tipo)
}

/** O app que a arena ve: o do plano; nas contas antigas, o que estava na conta. */
export function appDaConta(data: AppData, conta: CheckinConta): TipoDeConta {
  const plano = conta.plano_id ? data.checkinPlanos.find((p) => p.id === conta.plano_id) : undefined
  return plano?.app ?? conta.tipo
}

/** Quantos check-ins o plano da num local (0 = nao aceita). */
export function cotaDoPlano(plano: Plano, localId: string): number {
  const n = plano.cotas[localId]
  return Number.isFinite(n) && n > 0 ? n : 0
}

export const TIPOS_DE_CONTA: { valor: TipoDeConta; rotulo: string }[] = [
  { valor: 'wellhub', rotulo: 'Wellhub' },
  { valor: 'totalpass', rotulo: 'TotalPass' },
  { valor: 'outro', rotulo: 'Outro' },
]

export function rotuloDoTipo(tipo: TipoDeConta | undefined): string {
  return TIPOS_DE_CONTA.find((t) => t.valor === tipo)?.rotulo ?? 'Outro'
}

/** As categorias do caixa, como na planilha da organizadora. */
export const CATEGORIAS_DE_CAIXA: { valor: CategoriaDeCaixa; rotulo: string; tipo: 'entrada' | 'saida' }[] = [
  { valor: 'extra', rotulo: 'Receita extra', tipo: 'entrada' },
  { valor: 'aluguel', rotulo: 'Aluguel', tipo: 'saida' },
  { valor: 'brinde', rotulo: 'Brindes e presentes', tipo: 'saida' },
  { valor: 'confraternizacao', rotulo: 'Confraternização', tipo: 'saida' },
  { valor: 'outra', rotulo: 'Outras despesas', tipo: 'saida' },
]

/* ------------------------------------------------------------------ contas */

export function idDaContaPrincipal(playerId: string): string {
  return `principal:${playerId}`
}

/** A principal de quem nunca teve a dela editada: existe na tela, nao no banco. */
export function contaPrincipalVirtual(playerId: string): CheckinConta {
  return {
    id: idDaContaPrincipal(playerId),
    player_id: playerId,
    nome: '',
    principal: true,
    tipo: 'wellhub',
    aulas_semana: null,
    plano_id: null,
    aulas: [],
    local_padrao_id: null,
    ativo: true,
    created_at: '',
  }
}

/** A principal primeiro (gravada ou virtual), depois as secundarias por nome. */
export function contasDaAtleta(
  data: AppData,
  playerId: string,
  opts: { incluirInativas?: boolean } = {},
): CheckinConta[] {
  const minhas = data.checkinContas.filter((c) => c.player_id === playerId)
  const principal = minhas.find((c) => c.principal) ?? contaPrincipalVirtual(playerId)
  const secundarias = minhas
    .filter((c) => !c.principal && (opts.incluirInativas || c.ativo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return [principal, ...secundarias]
}

/** A conta de um lancamento: `conta_id` nulo e a principal da propria menina. */
export function contaDoCheckin(data: AppData, c: Pick<Checkin, 'player_id' | 'conta_id'>): CheckinConta {
  if (c.conta_id) {
    const achada = data.checkinContas.find((x) => x.id === c.conta_id)
    if (achada) return achada
  }
  return data.checkinContas.find((x) => x.player_id === c.player_id && x.principal) ?? contaPrincipalVirtual(c.player_id)
}

/**
 * Os check-ins feitos fora de um lancamento de play, pela data: os da ficha da mensalidade e os que pagaram
 * divida de play (acerto com arena, script 41). Gastam a cota e vao para o relatorio da arena.
 */
function itensDeCheckin(data: AppData): { id: string; player_id: string; conta_id: string | null; local_id: string | null; date: string; confirmado: boolean; descricao: string }[] {
  const daFicha = (data.mensalidadeItens ?? [])
    // conta no mes da DATA (o ciclo de dezembro comeca em 06/11); os de mes < MES_INICIAL pagaram a mensalidade antiga: so arena
    .filter((i) => i.tipo === 'checkin')
    .map((i) => ({ id: i.id, player_id: i.player_id, conta_id: i.conta_id, local_id: i.local_id, date: i.date, confirmado: i.confirmado, descricao: `mensalidade de ${monthLabel(i.mes).toLowerCase()}` }))
  const daDivida = (data.checkinAcertos ?? [])
    .filter((a) => a.local_id && !a.credito_de)
    .map((a) => ({ id: a.id, player_id: a.player_id, conta_id: a.conta_id ?? null, local_id: a.local_id ?? null, date: a.date, confirmado: true, descricao: 'pagou dívida de play' }))
  return [...daFicha, ...daDivida]
}

/**
 * O que fica pendurado ao apagar estes lancamentos (18/11): o check-in de credito que ja foi usado (num play ou para
 * pagar divida) e os check-ins de divida que o 💰 gravou junto com o lancamento (ficam: aconteceram). Frase pronta
 * para o confirmar; vazia quando nao ha nada.
 */
export function avisoAoApagarLancamentos(data: AppData, checkinIds: string[]): string {
  const ids = new Set(checkinIds)
  const dias = new Map(data.checkinDias.map((d) => [d.id, d.date]))
  const partes: string[] = []
  const usosDoCredito = [
    ...data.checkins.filter((c) => c.credito_de && ids.has(c.credito_de) && !ids.has(c.id)).map((c) => `no play de ${dateLabel(dias.get(c.dia_id) ?? '')}`),
    ...(data.checkinAcertos ?? []).filter((a) => a.credito_de && ids.has(a.credito_de)).map(() => "para pagar dívida"),
  ]
  if (usosDoCredito.length) partes.push(`O check-in de crédito deste lançamento já foi usado ${usosDoCredito.join(' e ')}: esse uso fica sem a origem. Confira se não é melhor corrigir em vez de apagar.`)
  const daDivida = (data.checkinAcertos ?? []).filter((a) => checkinIds.some((id) => a.id.startsWith(`divida:${id}:`))).length
  if (daDivida) partes.push(`${daDivida === 1 ? 'O check-in que pagou dívida' : `Os ${daDivida} check-ins que pagaram dívida`} junto com ele ${daDivida === 1 ? 'fica' : 'ficam'} no saldo (apague no Extrato, se for o caso).`)
  return partes.join('\n\n')
}

/**
 * UM CHECK-IN POR CONTA POR DIA (dono, 18/11): onde esta conta ja fez check-in nesta data -- play (inclusive o
 * "nao veio" que virou credito), ficha da mensalidade ou divida paga com check-in. `ignorar`: ids que estao sendo
 * editados. O texto diz onde, para a tela travar. Nulo = livre.
 */
export function checkinJaFeito(
  data: AppData,
  playerId: string,
  contaId: string | null,
  date: string,
  ignorar: string[] = [],
): { texto: string; credito?: Checkin } | null {
  const conta = contaDoItem(data, { player_id: playerId, conta_id: contaId }).id
  const mesma = (x: Pick<Checkin, 'player_id' | 'conta_id'>) => x.player_id === playerId && contaDoItem(data, x).id === conta
  const dias = new Map(data.checkinDias.map((d) => [d.id, d.date]))
  const usados = new Set([...data.checkins, ...(data.checkinAcertos ?? [])].filter((x) => !ignorar.includes(x.id)).map((x) => x.credito_de).filter(Boolean))
  for (const c of data.checkins) {
    if (ignorar.includes(c.id) || !gastaCheckin(c) || dataDoCheckin(c, dias) !== date || !mesma(c)) continue
    if (!c.compareceu) {
      return usados.has(c.id)
        ? { texto: 'já foi usado: virou check-in de crédito e esse crédito já foi gasto' }
        : { texto: 'virou check-in de crédito (ela não veio ao play)', credito: c }
    }
    return { texto: 'já foi usado no play deste dia' }
  }
  for (const i of itensDeCheckin(data)) {
    if (!ignorar.includes(i.id) && i.date === date && mesma(i)) return { texto: `já foi usado (${i.descricao})` }
  }
  return null
}

export function contaDoItem(data: AppData, item: Pick<Checkin, 'player_id' | 'conta_id'>) {
  const dono = item.conta_id?.startsWith('principal:') ? item.conta_id.slice('principal:'.length) : item.player_id
  return contaDoCheckin(data, { conta_id: item.conta_id, player_id: dono })
}

/** O nome que a arena ve: o titular da conta. Na principal, a propria menina. */
export function nomeDoTitular(conta: CheckinConta, nomeDaAtleta: string): string {
  return conta.principal || !conta.nome.trim() ? nomeDaAtleta : conta.nome.trim()
}

/* -------------------------------------------------------------------- dias */

export function rotuloDoDia(dia: CheckinDia, sessions: PlaySession[]): string {
  if (dia.titulo?.trim()) return dia.titulo.trim()
  const play = dia.session_id ? sessions.find((s) => s.id === dia.session_id) : null
  if (play) return play.title
  return `Check-in de ${dateLabel(dia.date)}`
}

/** Meses com dia de check-in ou play, mais o atual, do mais novo ao mais velho. */
export function mesesComCheckins(data: AppData): string[] {
  const set = new Set<string>()
  for (const d of data.checkinDias) set.add(monthOf(d.date))
  for (const s of data.sessions) set.add(monthOf(s.date))
  for (const l of data.caixa) set.add(monthOf(l.date))
  for (const a of data.checkinAcertos) set.add(monthOf(a.date))
  set.add(monthOf(todayISO()))
  return [...set].sort().reverse()
}

export function diasDoMes(data: AppData, mes: string): CheckinDia[] {
  return data.checkinDias.filter((d) => monthOf(d.date) === mes).sort((a, b) => b.date.localeCompare(a.date))
}

/** Datas sao strings YYYY-MM-DD: comparar como texto e comparar como data. */
export function diasNoIntervalo(data: AppData, de: string, ate: string): CheckinDia[] {
  return data.checkinDias.filter((d) => d.date >= de && d.date <= ate).sort((a, b) => b.date.localeCompare(a.date))
}

export function checkinsDoDia(data: AppData, diaId: string): Checkin[] {
  return data.checkins.filter((c) => c.dia_id === diaId)
}

export function checkinDaAtletaNoDia(data: AppData, diaId: string, playerId: string): Checkin | undefined {
  return data.checkins.find((c) => c.dia_id === diaId && c.player_id === playerId)
}

export function pagamentoDoCheckin(data: AppData, checkinId: string): CheckinPagamento | undefined {
  return data.checkinPagamentos.find((p) => p.checkin_id === checkinId)
}

/* ---------------------------------------------------------------- dinheiro */

/** Centavos: somar floats sem arredondar acumula 0,0000001 e vira "deve R$ 0,00". */
export function centavos(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * O que o lancamento deve: quem nao foi nao deve nada (o que pagou vira
 * credito); quem tem preco combinado usa o dele; senao, o do dia pelo modo.
 */
export function valorDevido(c: Checkin, dia: CheckinDia, pag?: CheckinPagamento): number {
  if (!c.compareceu) return 0
  if (pag && pag.valor_devido !== null && pag.valor_devido !== undefined) return centavos(pag.valor_devido)
  return centavos(c.modo === 'checkin' ? dia.valor_com_checkin : dia.valor_cheio)
}

/** Pago menos devido: positivo e credito para o proximo play, negativo e divida. */
export function saldoDoCheckin(c: Checkin, dia: CheckinDia, pag?: CheckinPagamento): number {
  return centavos((pag?.valor_pago ?? 0) - valorDevido(c, dia, pag))
}

export type Saldo = { pago: number; devido: number; acertos: number; saldo: number; lancamentos: number }

/**
 * O saldo da menina: tudo que pagou menos tudo que devia, mais os acertos.
 * Positivo e credito para o proximo play; negativo e o que falta. E a soma
 * de todos os lancamentos, entao apagar um dia devolve o credito sozinho.
 */
/**
 * O CREDITO DA MENSALIDADE NO SALDO DOS PLAYS (dono, 07/11): o que ela pagou sem renovar vira credito
 * no dia 6 e os plays avulsos descontam dele sozinhos, como de qualquer credito. Calculado, nao gravado:
 * apagar o Pix (devolveu) tira o credito. `dinheiro: false` -- a receita ja contou o Pix no mes dele.
 */
export function acertosDaMensalidade(data: AppData, playerId: string, hoje = todayISO()): Acerto[] {
  return creditoDaMensalidade(data, playerId, hoje).porMes.map((c) => ({
    id: `mensalidade-credito:${playerId}:${c.mes}`, player_id: playerId, date: `${c.mes}-06`, valor: c.valor, dinheiro: false,
    descricao: `crédito da mensalidade de ${monthLabel(c.mes).toLowerCase()} (não renovou)`, created_at: `${c.mes}-06`,
  }))
}

/** Os acertos da atleta: os gravados, o credito da mensalidade e o credito que cobriu a divida (negativo). */
export const acertosDe = (data: AppData, playerId: string): Acerto[] => [
  ...data.checkinAcertos.filter((a) => a.player_id === playerId),
  ...acertosDaMensalidade(data, playerId),
  ...usosDoCreditoNaDivida(data, playerId).map((u) => ({
    id: `credito-na-divida:${playerId}:${u.mes}`, player_id: playerId, date: u.date, valor: -u.valor, dinheiro: false,
    descricao: `crédito cobriu a dívida da mensalidade de ${monthLabel(u.mes).toLowerCase().replace(' de ', '/')} (automático)`, created_at: u.date,
  })),
]

/**
 * O saldo dos plays ANTES de uma data (lancamentos e acertos com data anterior, mais o credito da mensalidade),
 * sem o credito ja usado na divida: a base de `usosDoCreditoNaDivida`.
 */
export function saldoDosPlaysAntesDe(data: AppData, playerId: string, date: string): number {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  let saldo = [...data.checkinAcertos.filter((a) => a.player_id === playerId), ...acertosDaMensalidade(data, playerId)]
    .filter((a) => a.date < date)
    .reduce((t, a) => t + a.valor, 0)
  for (const c of data.checkins) {
    if (c.player_id !== playerId) continue
    const dia = dias.get(c.dia_id)
    if (!dia || dia.date >= date) continue
    const pag = pagamentoDoCheckin(data, c.id)
    saldo += (pag?.valor_pago ?? 0) - valorDevido(c, dia, pag)
  }
  return centavos(saldo)
}

export function saldoDaAtleta(data: AppData, playerId: string): Saldo {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  let pago = 0
  let devido = 0
  let lancamentos = 0
  for (const c of data.checkins) {
    if (c.player_id !== playerId) continue
    const dia = dias.get(c.dia_id)
    if (!dia) continue
    const pag = pagamentoDoCheckin(data, c.id)
    pago += pag?.valor_pago ?? 0
    devido += valorDevido(c, dia, pag)
    lancamentos++
  }
  const acertos = acertosDe(data, playerId).reduce((t, a) => t + a.valor, 0)
  return {
    pago: centavos(pago),
    devido: centavos(devido),
    acertos: centavos(acertos),
    saldo: centavos(pago - devido + acertos),
    lancamentos,
  }
}

/** O saldo da menina sem contar um lancamento (o que esta sendo editado): positivo e credito, negativo e divida. */
export function saldoAntesDe(data: AppData, playerId: string, semCheckinId?: string): number {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  let saldo = acertosDe(data, playerId).reduce((t, a) => t + a.valor, 0)
  for (const c of data.checkins) {
    if (c.player_id !== playerId || c.id === semCheckinId) continue
    const dia = dias.get(c.dia_id)
    if (!dia) continue
    const pag = pagamentoDoCheckin(data, c.id)
    saldo += (pag?.valor_pago ?? 0) - valorDevido(c, dia, pag)
  }
  return centavos(saldo)
}

/** O credito que a menina tem para o proximo play. */
export function creditoDisponivel(data: AppData, playerId: string, semCheckinId?: string): number {
  return Math.max(0, saldoAntesDe(data, playerId, semCheckinId))
}

export type Movimento =
  | {
      tipo: 'lancamento'
      date: string
      checkin: Checkin
      dia: CheckinDia
      pag: CheckinPagamento | undefined
      devido: number
      pago: number
      /** Quanto do credito que ela tinha cobriu este play. */
      creditoUsado: number
      /** Quanto do que pagou a mais foi para quitar divida de antes. */
      dividaQuitada: number
      /** O que ainda falta deste play depois do credito (0 quando fechou). */
      falta: number
      /** O que pagou a mais e virou credito novo (depois de quitar o que devia). */
      sobra: number
      saldoDepois: number
    }
  | { tipo: 'acerto'; date: string; acerto: Acerto; saldoDepois: number }

/**
 * O extrato da menina, na ordem do calendario, com o saldo correndo: e aqui
 * que o credito de um play e "gasto" no seguinte. O credito nao e gravado em
 * lugar nenhum -- ele e o saldo que sobrou antes daquele dia.
 */
export function extratoDaAtleta(data: AppData, playerId: string): Movimento[] {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  type Bruto = { date: string; criado: string; checkin?: Checkin; acerto?: Acerto }
  const brutos: Bruto[] = []
  for (const c of data.checkins) {
    if (c.player_id !== playerId) continue
    const dia = dias.get(c.dia_id)
    if (dia) brutos.push({ date: dia.date, criado: c.created_at, checkin: c })
  }
  for (const a of acertosDe(data, playerId)) brutos.push({ date: a.date, criado: a.created_at, acerto: a })
  brutos.sort((a, b) => a.date.localeCompare(b.date) || a.criado.localeCompare(b.criado))
  let saldo = 0
  const extrato: Movimento[] = []
  for (const b of brutos) {
    if (b.acerto) {
      saldo = centavos(saldo + b.acerto.valor)
      extrato.push({ tipo: 'acerto', date: b.date, acerto: b.acerto, saldoDepois: saldo })
      continue
    }
    const checkin = b.checkin as Checkin
    const dia = dias.get(checkin.dia_id) as CheckinDia
    const pag = pagamentoDoCheckin(data, checkin.id)
    const devido = valorDevido(checkin, dia, pag)
    const pago = centavos(pag?.valor_pago ?? 0)
    const faltava = centavos(devido - pago)
    const creditoUsado = faltava > 0 ? Math.min(Math.max(0, saldo), faltava) : 0
    const pagouAMais = Math.max(0, -faltava)
    const dividaQuitada = Math.min(Math.max(0, -saldo), pagouAMais)
    saldo = centavos(saldo + pago - devido)
    extrato.push({
      tipo: 'lancamento', date: b.date, checkin, dia, pag, devido, pago,
      creditoUsado: centavos(creditoUsado),
      dividaQuitada: centavos(dividaQuitada),
      falta: centavos(Math.max(0, faltava - creditoUsado)),
      sobra: centavos(pagouAMais - dividaQuitada),
      saldoDepois: saldo,
    })
  }
  return extrato
}

export type StatusDoCheckin = 'regularizado' | 'verificar'

/**
 * Como na planilha: "Regularizado" quando o pagamento esta confirmado e, se
 * usou check-in, a arena confirmou o check-in. Sem os dados de pagamento
 * (quem nao esta logada) so o check-in conta.
 */
export function statusDoCheckin(c: Checkin, pag: CheckinPagamento | undefined, logada: boolean): StatusDoCheckin {
  const checkinOk = c.modo !== 'checkin' || c.checkin_confirmado || !c.compareceu
  if (!logada) return checkinOk ? 'regularizado' : 'verificar'
  return checkinOk && Boolean(pag?.pagamento_confirmado) ? 'regularizado' : 'verificar'
}

/* ----------------------------------------------------- check-in de credito */

/**
 * O lancamento gastou um check-in do app? Veio com check-in (e nao pelo
 * credito), ou nao veio mas fez o check-in -- esse virou credito.
 */
export function gastaCheckin(c: Checkin): boolean {
  if (c.modo !== 'checkin') return false
  return c.compareceu ? !c.credito_de : Boolean(c.credito_checkin)
}

/** O dia em que o check-in foi feito: o gravado (script 42, a atrasada faz noutro dia) ou o do play. `dias`: id → data. */
export const dataDoCheckin = (c: Pick<Checkin, 'dia_id' | 'data_checkin'>, dias: Map<string, string>) => c.data_checkin ?? dias.get(c.dia_id)

/** `quando`: o dia em que ela fez o check-in (script 42), que o botao mostra (dono, 19/11). */
export type CreditoDeCheckin = { checkin: Checkin; dia: CheckinDia | undefined; quando: string | undefined }

/**
 * Os check-ins de credito que a menina ainda tem: fez o check-in, nao foi, e
 * nenhum lancamento usou ainda. `semCheckinId`: o lancamento sendo editado (o
 * credito que ele usa volta a aparecer para ele).
 */
export function creditosDeCheckin(data: AppData, playerId: string, semCheckinId?: string): CreditoDeCheckin[] {
  const usados = new Set([
    ...data.checkins.filter((c) => c.credito_de && c.id !== semCheckinId).map((c) => c.credito_de as string),
    // usado para pagar divida (script 41): some daqui tambem
    ...(data.checkinAcertos ?? []).filter((a) => a.credito_de && !a.id.startsWith(`divida:${semCheckinId}:`)).map((a) => a.credito_de as string),
  ])
  return data.checkins
    .filter((c) => c.player_id === playerId && c.modo === 'checkin' && !c.compareceu && c.credito_checkin && !usados.has(c.id))
    .map((c) => {
      const dia = data.checkinDias.find((d) => d.id === c.dia_id)
      return { checkin: c, dia, quando: c.data_checkin ?? dia?.date }
    })
    .sort((a, b) => (a.quando ?? '').localeCompare(b.quando ?? ''))
}

/* --------------------------------------------------------- disponibilidade */

export type ComplementoRecebido = {
  quanto: number
  /** De quem vieram as aulas: outra conta da menina (na mesma arena) ou a propria conta (de outra arena). */
  de: CheckinConta
  deLocal: CheckinLocal
}

export type UsoNoLocal = {
  local: CheckinLocal
  /** O plano da conta aceita este local. */
  aceita: boolean
  cota: number
  aulasPorSemana: number
  /** O que as aulas desta conta cobram AQUI, ja limitado ao que sobrava (o que passa vai para `excedente`). */
  consumoAulas: number
  /** Check-ins desta conta cobrindo aulas de outra conta, ou aulas dela mesma feitas noutra arena. */
  complemento: number
  complementos: ComplementoRecebido[]
  /** O que as aulas daqui cobram alem do que sobrava, e para onde foi. */
  excedente: number
  excedentePara: 'conta' | 'local' | 'dinheiro' | null
  usadosEmPlays: number
  /** Pode ficar negativo: um play alem da cota, ou complemento que nao cabia. A tela avisa, nao bloqueia. */
  disponiveis: number
}

export type UsoDaConta = {
  conta: CheckinConta
  plano: Plano
  locais: UsoNoLocal[]
  /** O teto do mes da conta: um check-in por dia (30 ou 31), somando todas as arenas. */
  tetoDoMes: number
  usadosNoMes: number
  livresNoMes: number
  /** O que nao fecha nesta conta: aulas alem da cota sem destino, aula num local que o plano nao aceita. */
  avisos: string[]
  /** O que esta conta faz pelas outras (e por ela mesma noutra arena): "cobre 4 das aulas da principal na V3". */
  notas: string[]
}

export type Disponibilidade = {
  contas: UsoDaConta[]
  /** Somando as contas: quantos check-ins sobram para o play em cada arena. */
  porLocal: { local: CheckinLocal; disponiveis: number; aceita: boolean }[]
  avisos: string[]
}

/** O destino do excedente de uma aula, ja interpretado. */
export type DestinoDoExcedente =
  | { tipo: 'dinheiro' }
  | { tipo: 'conta'; conta: CheckinConta }
  | { tipo: 'local'; local: CheckinLocal }
  | null

export function destinoDoExcedente(
  escolha: string | null | undefined,
  conta: CheckinConta,
  contasDaMenina: CheckinConta[],
  locais: CheckinLocal[],
): DestinoDoExcedente {
  if (!escolha) return null
  if (escolha === EXCEDENTE_EM_DINHEIRO) return { tipo: 'dinheiro' }
  if (escolha.startsWith(EXCEDENTE_PARA_LOCAL)) {
    const local = locais.find((l) => l.id === escolha.slice(EXCEDENTE_PARA_LOCAL.length))
    return local ? { tipo: 'local', local } : null
  }
  const outra = contasDaMenina.find((c) => c.id === escolha && c.id !== conta.id && c.ativo)
  return outra ? { tipo: 'conta', conta: outra } : null
}

/**
 * Quantos check-ins cada conta da menina ainda tem no mes, POR ARENA.
 *
 * Em cada arena a conta tem a cota do plano. Dela saem, nesta ordem: o que
 * a conta cobre das aulas das OUTRAS contas (ou das aulas dela mesma feitas
 * noutra arena), depois as aulas dela ali, depois os plays lancados ali. O
 * que as aulas cobram alem do que sobrava e o EXCEDENTE, e vai para onde a
 * organizadora mandou (outra conta, outra arena da mesma conta, ou
 * dinheiro); sem destino, vira aviso. Por fim, a conta faz um check-in por
 * dia: somando as arenas, o teto do mes e o numero de dias dele.
 */
export function disponibilidade(data: AppData, playerId: string, mes: string): Disponibilidade {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  const locais = [...data.checkinLocais].sort((a, b) => a.ordem - b.ordem)
  const lista = contasDaAtleta(data, playerId)
  const planos = new Map(lista.map((c) => [c.id, planoDaConta(data, c)]))
  const nomeDaConta = (c: CheckinConta) => (c.principal || !c.nome.trim() ? 'A conta principal' : `A conta ${c.nome.trim()}`)
  const deQuem = (c: CheckinConta) => (c.principal || !c.nome.trim() ? 'da conta principal' : `de ${c.nome.trim()}`)
  const chave = (c: CheckinConta, l: CheckinLocal) => `${c.id}|${l.id}`
  const somaPorSemana = (c: CheckinConta, l: CheckinLocal) =>
    aulasDaConta(c).filter((a) => a.local_id === l.id).reduce((t, a) => t + a.por_semana, 0)
  const plays = data.checkins.flatMap((c) => {
    const date = c.data_checkin ?? dias.get(c.dia_id)?.date
    return gastaCheckin(c) && date && monthOf(date) === mes
      ? [{ conta: contaDoCheckin(data, c).id, local: c.local_id, date }]
      : []
  })
  const itens = itensDeCheckin(data).filter((i) => monthOf(i.date) === mes)
    .map((i) => ({ conta: contaDoItem(data, i).id, local: i.local_id, date: i.date }))
  const usosEm = (conta: CheckinConta, local: CheckinLocal) => {
    const ali = (u: typeof plays[number]) => u.conta === conta.id && u.local === local.id
    const dePlay = plays.filter(ali).length
    return { dePlay, total: dePlay + itens.filter(ali).length }
  }

  type Excesso = { quanto: number; destino: DestinoDoExcedente }
  let excessos = new Map<string, Excesso>()
  let complementos = new Map<string, ComplementoRecebido[]>()

  // Duas rodadas: o excedente de uma conta depende do que ela ja cobre das
  // outras, e isso so se sabe depois de olhar todas. Na segunda rodada cada
  // conta usa os complementos que a primeira encontrou.
  for (let rodada = 0; rodada < 2; rodada++) {
    const anteriores = complementos
    excessos = new Map()
    complementos = new Map()
    for (const conta of lista) {
      const plano = planos.get(conta.id) as Plano
      for (const local of locais) {
        const porSemana = somaPorSemana(conta, local)
        if (porSemana === 0) continue
        const cota = cotaDoPlano(plano, local.id)
        // as aulas usam o que sobrou depois do que a conta cobre dos outros E dos
        // plays ja lancados aqui: com arenas que se cobrem, um play na V3 empurra
        // mais aula para a Itaparica em vez de deixar a V3 negativa
        const recebido = (anteriores.get(chave(conta, local)) ?? []).reduce((t, r) => t + r.quanto, 0)
        const sobrava = Math.max(0, cota - recebido - usosEm(conta, local).total)
        const quanto = Math.max(0, consumoDasAulas(porSemana) - sobrava)
        if (quanto === 0) continue
        const escolha = aulasDaConta(conta).find((a) => a.local_id === local.id && a.excedente)?.excedente ?? null
        let destino = destinoDoExcedente(escolha, conta, lista, locais)
        // destino que nao serve (arena igual, nao afiliada, ou que o plano nao aceita) e o mesmo que nenhum
        if (destino?.tipo === 'local') {
          const alvo = destino.local
          const serve = alvo.id !== local.id && cotaDoPlano(plano, alvo.id) > 0 && arenasAfiliadas(local, locais).some((a) => a.id === alvo.id)
          if (!serve) destino = null
        }
        excessos.set(chave(conta, local), { quanto, destino })
        if (destino?.tipo === 'conta') {
          const k = chave(destino.conta, local)
          complementos.set(k, [...(complementos.get(k) ?? []), { quanto, de: conta, deLocal: local }])
        } else if (destino?.tipo === 'local') {
          const k = chave(conta, destino.local)
          complementos.set(k, [...(complementos.get(k) ?? []), { quanto, de: conta, deLocal: local }])
        }
      }
    }
  }

  const contas: UsoDaConta[] = lista.map((conta) => {
    const plano = planos.get(conta.id) as Plano
    const avisos: string[] = []
    const notas: string[] = []
    const usos: UsoNoLocal[] = []
    const s = (k: number) => (k === 1 ? '' : 's')
    for (const local of locais) {
      const cota = cotaDoPlano(plano, local.id)
      const aceita = cota > 0
      const aulasPorSemana = somaPorSemana(conta, local)
      const consumoBruto = consumoDasAulas(aulasPorSemana)
      const recebidos = complementos.get(chave(conta, local)) ?? []
      const complemento = recebidos.reduce((t, r) => t + r.quanto, 0)
      const excesso = excessos.get(chave(conta, local))
      const { dePlay: usadosEmPlays, total: usados } = usosEm(conta, local)
      // as aulas daqui usam o que sobrou depois do que a conta cobre dos outros e dos plays
      const consumoAulas = Math.min(consumoBruto, Math.max(0, cota - complemento - usados))
      if (!local.ativo && !aceita && aulasPorSemana === 0 && usados === 0 && complemento === 0) continue

      if (excesso && excesso.destino === null) {
        avisos.push(
          aceita
            ? `As aulas passam da cota: ${aulasPorSemana} por semana em ${local.nome} gastam ${consumoBruto} check-ins no mês e ${nomeDaConta(conta).replace(/^A /, 'a ')} só tem ${Math.max(0, cota - complemento - usados)} livres lá. Os ${excesso.quanto} que faltam precisam ir para outra conta${arenasAfiliadas(local, locais).length > 0 ? ', outra arena' : ''} ou ser pagos em dinheiro (em Contas de check-in).`
            : `O ${plano.nome} não aceita ${local.nome}: os ${excesso.quanto} check-ins das aulas de lá precisam ir para outra conta${arenasAfiliadas(local, locais).length > 0 ? ', outra arena' : ''} ou ser pagos em dinheiro (em Contas de check-in).`,
        )
      } else if (excesso?.destino?.tipo === 'local') {
        notas.push(`${excesso.quanto} das aulas em ${local.nome} usam ${excesso.destino.local.nome}.`)
      }
      for (const r of recebidos) {
        if (r.de.id !== conta.id) notas.push(`Cobre ${r.quanto} das aulas ${deQuem(r.de)} em ${local.nome}.`)
      }
      if (complemento > 0 && !aceita) {
        avisos.push(`O ${plano.nome} ${deQuem(conta)} não aceita ${local.nome}, então não cobre aulas lá.`)
      } else if (complemento > cota) {
        avisos.push(`${nomeDaConta(conta)} não tem ${complemento} em ${local.nome} para cobrir as aulas que mandaram para cá (a cota é ${cota}).`)
      }
      const disponiveis = cota - complemento - consumoAulas - usados
      // play lancado alem do que sobrava: nao bloqueia, mas a organizadora precisa ver
      if (aceita && complemento <= cota && disponiveis < 0) {
        avisos.push(`${nomeDaConta(conta)} passou ${-disponiveis} check-in${s(-disponiveis)} da cota em ${local.nome} este mês (${usados === usadosEmPlays ? 'plays' : 'check-ins'} além do que sobrava).`)
      }
      usos.push({
        local, aceita, cota, aulasPorSemana, consumoAulas, complemento, complementos: recebidos,
        excedente: excesso?.quanto ?? 0, excedentePara: excesso?.destino?.tipo ?? null,
        usadosEmPlays, disponiveis,
      })
    }
    // o teto do mes: a conta faz um check-in por dia, em qualquer arena. Com
    // tres arenas de 12 o plano "daria" 36, mas o mes tem 30 dias
    const tetoDoMes = diasNoMes(mes)
    const daConta = itens.filter((i) => i.conta === conta.id)
    const datas = new Set(plays.filter((p) => p.conta === conta.id).map((p) => p.date))
    const repetidas = new Set<string>()
    for (const item of daConta) {
      if (!item.local) avisos.push(`${nomeDaConta(conta)} tem check-in de mensalidade sem arena em ${dateLabel(item.date)}.`)
      if (datas.has(item.date)) repetidas.add(item.date)
      datas.add(item.date)
    }
    for (const date of repetidas) avisos.push(`${nomeDaConta(conta)} tem mais de um check-in em ${dateLabel(date)}.`)
    const usadosNoMes = daConta.length + usos.filter((u) => u.aceita).reduce((t, u) => t + u.consumoAulas + u.complemento + u.usadosEmPlays, 0)
    const livresNoMes = tetoDoMes - usadosNoMes
    if (livresNoMes < 0) avisos.push(`${nomeDaConta(conta)} passou dos ${tetoDoMes} dias do mês: ${usadosNoMes} check-ins somando as arenas.`)
    for (const u of usos) if (u.aceita) u.disponiveis = Math.min(u.disponiveis, livresNoMes)
    return { conta, plano, locais: usos, tetoDoMes, usadosNoMes, livresNoMes, avisos, notas }
  })
  const porLocal = locais
    .filter((l) => l.ativo || contas.some((c) => c.locais.some((u) => u.local.id === l.id)))
    .map((local) => {
      const usos = contas.flatMap((c) => c.locais.filter((u) => u.local.id === local.id && u.aceita))
      return { local, aceita: usos.length > 0, disponiveis: usos.reduce((t, u) => t + Math.max(0, u.disponiveis), 0) }
    })
  return { contas, porLocal, avisos: contas.flatMap((c) => c.avisos) }
}

/** Os livres de uma conta num local (0 quando o plano nao aceita). */
export function livresNoLocal(uso: UsoDaConta, localId: string | null): UsoNoLocal | undefined {
  return localId ? uso.locais.find((u) => u.local.id === localId) : undefined
}

/**
 * O palpite da conta e da arena de um check-in novo (o Lancar da aba Check-ins
 * e o 💰 da lista): a primeira conta com check-in livre em alguma arena, de
 * preferencia na arena padrao dela; senao a arena mais usada no dia. `livre`
 * falso = nenhuma conta tem check-in livre (o Lancar sugere integral).
 * `contaId` nulo = a principal.
 */
export function palpiteDaConta(data: AppData, playerId: string, dia: CheckinDia): { contaId: string | null; localId: string | null; livre: boolean } {
  const disp = disponibilidade(data, playerId, monthOf(dia.date))
  const locais = data.checkinLocais.filter((l) => l.ativo).sort((a, b) => a.ordem - b.ordem)
  const cont = new Map<string, number>()
  for (const c of checkinsDoDia(data, dia.id)) if (c.local_id) cont.set(c.local_id, (cont.get(c.local_id) ?? 0) + 1)
  const maisUsada = [...cont.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const livreEm = (u: UsoDaConta, id: string | null | undefined) => (id ? (livresNoLocal(u, id)?.disponiveis ?? 0) > 0 : false)
  const escolha = disp.contas
    .map((u) => ({
      u,
      arena: livreEm(u, u.conta.local_padrao_id)
        ? u.conta.local_padrao_id
        : livreEm(u, maisUsada)
          ? maisUsada
          : (u.locais.find((x) => x.aceita && x.disponiveis > 0)?.local.id ?? null),
    }))
    .find((e) => e.arena !== null)
  const u = escolha?.u ?? disp.contas[0]
  return {
    contaId: u.conta.principal ? null : u.conta.id,
    localId: escolha?.arena ?? u.conta.local_padrao_id ?? maisUsada ?? locais[0]?.id ?? null,
    livre: Boolean(escolha),
  }
}

/* -------------------------------------------------------------- relatorios */

export type FiltroDoRelatorio = {
  mes: string | null
  de: string | null
  ate: string | null
  /** Ids dos locais; null = todos. */
  locais: string[] | null
}

export type LinhaDoRelatorio = {
  date: string
  dia: string
  local: string
  atleta: string
  titular: string
  app: string
  modo: Checkin['modo']
  compareceu: boolean
  confirmado: boolean
  /** uso de um check-in de credito: a arena precisa ver o dia, mas nao e check-in novo (nao entra no total) */
  usoDeCredito?: boolean
}

export type BlocoDoRelatorio = { local: CheckinLocal | null; linhas: LinhaDoRelatorio[] }
/** Os check-ins que a arena recebeu no bloco, sem os usos de credito (bateria de 13/12: a tela dizia 9 onde o aluguel abatia 8). */
export const checkinsDoBloco = (b: BlocoDoRelatorio) => b.linhas.filter((l) => !l.usoDeCredito)
export type Relatorio = { periodo: string; blocos: BlocoDoRelatorio[]; total: number }

export function periodoDoFiltro(f: FiltroDoRelatorio): string {
  if (f.de && f.ate) return `${dateLabel(f.de)} a ${dateLabel(f.ate)}`
  if (f.mes) return monthLabel(f.mes)
  return 'tudo'
}

/**
 * Os check-ins feitos em cada arena, para a arena conferir: data, o TITULAR
 * da conta (e esse nome que a arena tem), o app e a menina. Sem dinheiro --
 * isso e da organizacao, nao da arena. So os lancamentos com check-in.
 */
export function relatorioDasArenas(
  data: AppData,
  f: FiltroDoRelatorio,
  nameOf: (id: string) => string,
): Relatorio {
  const porId = new Map(data.checkinDias.map((d) => [d.id, d]))
  const noPeriodo = (date: string) => (f.de && f.ate ? date >= f.de && date <= f.ate : !f.mes || monthOf(date) === f.mes)
  // a linha vai pela data do check-in (script 42); o uso do credito, pelo dia do play
  const dataDaLinha = (c: Checkin, dia: CheckinDia) => (gastaCheckin(c) ? c.data_checkin ?? dia.date : dia.date)
  const locais = [...data.checkinLocais].sort((a, b) => a.ordem - b.ordem)
  const escolhidos = f.locais ? new Set(f.locais) : null
  const blocos: BlocoDoRelatorio[] = []
  const itens = itensDeCheckin(data).filter((i) => f.de && f.ate
    ? i.date >= f.de && i.date <= f.ate
    : !f.mes || monthOf(i.date) === f.mes)
  const linhasDe = (localId: string | null): LinhaDoRelatorio[] =>
    data.checkins
      // o check-in que virou credito foi feito na arena; e o dia em que ela usa o
      // credito a arena precisa saber, porque nao ha check-in novo
      .filter((c) => (gastaCheckin(c) || (c.compareceu && c.credito_de)) && (c.local_id ?? null) === localId && porId.has(c.dia_id) &&
        noPeriodo(dataDaLinha(c, porId.get(c.dia_id) as CheckinDia)))
      .map((c): LinhaDoRelatorio => {
        const dia = porId.get(c.dia_id) as CheckinDia
        const conta = contaDoCheckin(data, c)
        const atleta = nameOf(c.player_id)
        return {
          date: dataDaLinha(c, dia),
          dia: rotuloDoDia(dia, data.sessions),
          local: locais.find((l) => l.id === localId)?.nome ?? 'Sem local',
          atleta: atleta === '—' ? '(atleta removida)' : atleta,
          titular: nomeDoTitular(conta, atleta),
          app: !c.compareceu
            ? `${rotuloDoTipo(appDaConta(data, conta))} · não veio (vira crédito)`
            : c.credito_de
              ? `crédito do check-in de ${dataDoCredito(data, c.credito_de)}`
              : rotuloDoTipo(appDaConta(data, conta)),
          modo: c.modo,
          compareceu: c.compareceu,
          confirmado: c.checkin_confirmado,
          usoDeCredito: Boolean(c.compareceu && c.credito_de),
        }
      })
      .concat(itens.filter((i) => i.local_id === localId).map((i): LinhaDoRelatorio => {
        const conta = contaDoItem(data, i)
        const atleta = nameOf(i.player_id)
        // a arena nao ve o financeiro da organizacao (dono, 18/11): o check-in que pagou divida sai como "fora do play"
        const descricao = i.id.startsWith('divida:') ? 'check-in fora do play' : i.descricao
        return {
          date: i.date, dia: descricao,
          local: locais.find((l) => l.id === localId)?.nome ?? 'Sem local',
          atleta: atleta === '-' ? '(atleta removida)' : atleta,
          titular: nomeDoTitular(conta, nameOf(conta.player_id)),
          app: `${rotuloDoTipo(appDaConta(data, conta))} · ${descricao}`,
          modo: 'checkin', compareceu: true, confirmado: i.confirmado,
        }
      }))
      // divida paga com um check-in de credito (script 41): nao gasta cota, mas a arena precisa saber, como no play
      .concat((data.checkinAcertos ?? []).flatMap((a): LinhaDoRelatorio[] => {
        const orig = a.credito_de ? data.checkins.find((c) => c.id === a.credito_de) : undefined
        if (!orig || (orig.local_id ?? null) !== localId) return []
        if (f.de && f.ate ? a.date < f.de || a.date > f.ate : f.mes && monthOf(a.date) !== f.mes) return []
        const conta = contaDoCheckin(data, orig)
        const atleta = nameOf(a.player_id)
        return [{
          date: a.date, dia: 'fora do play (uso do crédito)',
          local: locais.find((l) => l.id === localId)?.nome ?? 'Sem local',
          atleta: atleta === '—' ? '(atleta removida)' : atleta,
          titular: nomeDoTitular(conta, atleta),
          app: `crédito do check-in de ${dataDoCredito(data, orig.id)} · fora do play`,
          modo: 'checkin', compareceu: true, confirmado: orig.checkin_confirmado, usoDeCredito: true,
        }]
      }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.titular.localeCompare(b.titular, 'pt-BR'))
  for (const l of locais) {
    if (escolhidos && !escolhidos.has(l.id)) continue
    const linhas = linhasDe(l.id)
    if (linhas.length > 0 || !escolhidos) blocos.push({ local: l, linhas })
  }
  if (!escolhidos) {
    const semLocal = linhasDe(null)
    if (semLocal.length > 0) blocos.push({ local: null, linhas: semLocal })
  }
  return { periodo: periodoDoFiltro(f), blocos, total: blocos.reduce((t, b) => t + b.linhas.length, 0) }
}

function dataDoCredito(data: AppData, checkinId: string): string {
  const c = data.checkins.find((x) => x.id === checkinId)
  const dia = c ? data.checkinDias.find((d) => d.id === c.dia_id) : undefined
  const date = c?.data_checkin ?? dia?.date
  return date ? dateLabel(date) : 'outro dia'
}

/** Texto para o WhatsApp: so *negrito* e _italico_, uma linha por check-in. */
export function textoDoRelatorio(rel: Relatorio): string {
  const partes: string[] = [`✅ *CHECK-INS — ${rel.periodo.toUpperCase()}*`, '_Play de Todas · Beach Tennis_']
  for (const b of rel.blocos) {
    partes.push(
      `\n*📍 ${b.local?.nome ?? 'Sem local'}* — ${plural(checkinsDoBloco(b).length, 'check-in')}\n` +
        (b.linhas.length === 0
          ? '_nenhum_'
          : b.linhas
              .map(
                (l) =>
                  `• ${dateLabel(l.date).slice(0, 5)} · ${l.titular}` +
                  (l.titular !== l.atleta ? ` _(${l.atleta})_` : '') +
                  ` · ${l.app}` +
                  (l.confirmado ? '' : ' · _a confirmar_'),
              )
              .join('\n')),
    )
  }
  partes.push(`\n*Total:* ${plural(rel.blocos.reduce((t, b) => t + checkinsDoBloco(b).length, 0), 'check-in')}`)
  return partes.join('\n')
}

/* ------------------------------------------------------------------- caixa */

export type LinhaDoResumo = {
  mes: string
  receitasPlay: number
  /** O Pix das mensalidades (desde a de dezembro/2026), no mes do Pix. */
  mensalidades: number
  receitasExtras: number
  receitaTotal: number
  aluguel: number
  brindes: number
  confraternizacao: number
  outras: number
  despesaTotal: number
  saldoDoMes: number
  saldoAcumulado: number
  /** Transferido do caixa geral para a caixinha no mes, menos o que ela devolveu (nao e receita nem despesa). */
  transferido: number
  /** 🎉 o que o caixa de eventos ganhou no mes (entradas menos o que pagou de gastos) e o total ate ali. */
  eventos: number
  eventosAcumulado: number
}

/** O desconto do aluguel da V3 no plano mensal (dono, 07/11). */
export const DESCONTO_DO_PLANO = 0.05

/** O desconto de um aluguel: o escolhido no lancamento; sem ele (antigo), 5% no plano mensal e 0 no avulso. */
export function descontoDoAluguel(l: LancamentoDeCaixa): number {
  return l.desconto ?? (l.plano_mensal ? DESCONTO_DO_PLANO : 0)
}

/** A economia de um aluguel com desconto: o que custaria sem ele menos o cobrado (vai para a caixinha). */
export function economiaDoAluguel(l: LancamentoDeCaixa): number {
  const d = descontoDoAluguel(l)
  if (l.categoria !== 'aluguel' || !l.valor_cobrado || !(d > 0 && d < 1)) return 0
  return centavos(centavos(l.valor_cobrado / (1 - d)) - l.valor_cobrado)
}

/** Uma entrada do 🎉 caixa de eventos, para o historico de onde veio cada real. */
export type EntradaDosEventos = {
  date: string
  valor: number
  /** transferencia = "Transferir do caixa"; externa = dinheiro de fora (terceiros ou aporte pessoal), que e receita extra. */
  /** vaga = vaga de mensalista (script 45): metade do valor cheio do play, paga por quem preencheu a vaga. */
  origem: 'substituta' | 'vaga' | 'aluguel' | 'transferencia' | 'externa'
  descricao?: string
  /** substituta: quem jogou e no lugar de quem; aluguel, transferencia e externa: o lancamento do caixa. */
  player_id?: string
  substitui?: string
  pix?: number
  doCheckin?: number
  checkin_id?: string
  caixa_id?: string
  valor_cobrado?: number
  vaga_id?: string
}

/** Uma vaga de mensalista e quem a preencheu (sem ninguem ainda = `checkin` vazio). */
export type VagaPreenchida = { vaga: VagaDeMensalista; checkin?: Checkin; valor: number }

/**
 * VAGAS DE MENSALISTA (script 45, dono 30/11): em cada data, as vagas (pela ordem em que foram abertas) sao
 * preenchidas pelos lancamentos que pagaram o play, na ordem em que o pagamento foi confirmado. Paga o play quem
 * veio, devia algo e fechou o play (com Pix confirmado e/ou credito; o que pagou de divida antiga nao entra).
 * Metade do valor cheio do dia vai para a caixinha, fixa. Lancamento com o `substitui` antigo segue a regra antiga.
 */
/**
 * Quanto de cada play foi pago com DINHEIRO (dono, 30/11): o Pix que ficou no play (o que passou quitou divida) mais
 * o credito usado que veio de dinheiro, gastando o credito mais antigo primeiro (como `origemDoSaldo`). Credito de
 * acerto sem dinheiro (perdao, presente) nao conta; o credito da mensalidade nao renovada e o check-in que pagou
 * divida sao dinheiro de verdade (o Pix e a arena ja receberam).
 */
function dinheiroNosPlays(extrato: Movimento[]): Map<string, number> {
  const out = new Map<string, number>()
  let lotes: { resta: number; dinheiro: boolean }[] = []
  for (const m of extrato) {
    if (m.tipo === 'lancamento') {
      // o credito usado sai dos lotes positivos mais antigos (o que o extrato ja tirou do saldo)
      let usar = m.creditoUsado
      let doCredito = 0
      for (const l of lotes) {
        if (usar <= 0) break
        if (l.resta <= 0) continue
        const usa = Math.min(usar, l.resta)
        if (l.dinheiro) doCredito += usa
        usar = centavos(usar - usa)
      }
      out.set(m.checkin.id, centavos(Math.min(m.pago, m.devido) + doCredito))
    }
    const dinheiro = m.tipo === 'lancamento' || m.acerto.dinheiro || /^(mensalidade-credito|divida):/.test(m.acerto.id)
    let efeito = m.tipo === 'acerto' ? m.acerto.valor : centavos(m.pago - m.devido)
    while (efeito !== 0 && lotes.length > 0 && Math.sign(lotes[0].resta) !== Math.sign(efeito)) {
      const usa = Math.min(Math.abs(efeito), Math.abs(lotes[0].resta)) * Math.sign(efeito)
      lotes[0] = { ...lotes[0], resta: centavos(lotes[0].resta + usa) }
      efeito = centavos(efeito - usa)
      if (lotes[0].resta === 0) lotes = lotes.slice(1)
    }
    if (efeito !== 0) lotes.push({ resta: efeito, dinheiro })
  }
  return out
}

export function vagasDoPlay(data: AppData): VagaPreenchida[] {
  if (data.vagas.length === 0) return []
  const porData = new Map<string, VagaDeMensalista[]>()
  for (const v of data.vagas) porData.set(v.date, [...(porData.get(v.date) ?? []), v])
  const diasDaData = new Map<string, CheckinDia[]>()
  for (const d of data.checkinDias) if (porData.has(d.date)) diasDaData.set(d.date, [...(diasDaData.get(d.date) ?? []), d])
  const extratos = new Map<string, Movimento[]>()
  const extrato = (id: string) => extratos.get(id) ?? extratos.set(id, extratoDaAtleta(data, id)).get(id)!
  const dinheiros = new Map<string, Map<string, number>>()
  const dinheiroDe = (id: string) => dinheiros.get(id) ?? dinheiros.set(id, dinheiroNosPlays(extrato(id))).get(id)!
  const out: VagaPreenchida[] = []
  for (const [date, vagas] of porData) {
    const dias = diasDaData.get(date) ?? []
    const ids = new Set(dias.map((d) => d.id))
    const cheio = Math.max(0, ...dias.map((d) => d.valor_cheio))
    const metade = centavos(cheio / 2)
    const pagantes = data.checkins
      .filter((c) => ids.has(c.dia_id) && c.compareceu && !c.substitui)
      .flatMap((c) => {
        const m = extrato(c.player_id).find((x) => x.tipo === 'lancamento' && x.checkin.id === c.id)
        if (!m || m.tipo !== 'lancamento' || m.devido <= 0 || m.falta > 0) return []
        // o Pix so vale confirmado (o check-in pendente nao segura nada); toda vaga ocupada tem de render a metade em dinheiro
        if (m.pago > 0 && !m.pag?.pagamento_confirmado) return []
        if ((dinheiroDe(c.player_id).get(c.id) ?? 0) < metade) return []
        return [{ c, quando: (m.pago > 0 ? m.pag?.confirmado_em : null) ?? c.created_at }]
      })
      .sort((a, b) => a.quando.localeCompare(b.quando))
    vagas
      .slice()
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      .forEach((vaga, i) => out.push({ vaga, checkin: pagantes[i]?.c, valor: pagantes[i] ? metade : 0 }))
  }
  return out
}

/** Tudo o que entrou no caixa de eventos, do mais recente ao mais antigo (o resumo soma esta lista). */
export function entradasDosEventos(data: AppData): EntradaDosEventos[] {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  const out: EntradaDosEventos[] = []
  // a substituta: metade do que ela pagou vai para o caixa de eventos (a outra cobre o credito da mensalista);
  // com check-in, o check-in tambem paga (a V3 abate no aluguel): conta a diferenca do dia (integral - com check-in)
  for (const c of data.checkins) {
    const dia = c.substitui && c.compareceu ? dias.get(c.dia_id) : undefined
    if (!dia) continue
    const pix = pagamentoDoCheckin(data, c.id)?.valor_pago ?? 0
    const doCheckin = c.modo === 'checkin' ? Math.max(0, dia.valor_cheio - dia.valor_com_checkin) : 0
    const valor = centavos((pix + doCheckin) / 2)
    if (valor) out.push({ date: dia.date, valor, origem: 'substituta', checkin_id: c.id, player_id: c.player_id, substitui: c.substitui ?? undefined, pix, doCheckin })
  }
  for (const v of vagasDoPlay(data)) {
    if (v.checkin && v.valor) out.push({ date: v.vaga.date, valor: v.valor, origem: 'vaga', vaga_id: v.vaga.id, checkin_id: v.checkin.id, player_id: v.checkin.player_id, substitui: v.vaga.player_id })
  }
  for (const l of data.caixa) {
    const valor = economiaDoAluguel(l)
    if (valor) out.push({ date: l.date, valor, origem: 'aluguel', caixa_id: l.id, valor_cobrado: l.valor_cobrado ?? undefined })
    // a caixinha recebendo na mao (dono, 17/11): do caixa geral (transferencia) ou de fora (receita extra marcada)
    if (l.transferencia && l.tipo === 'saida') out.push({ date: l.date, valor: l.valor, origem: 'transferencia', caixa_id: l.id, descricao: l.descricao })
    else if (!l.transferencia && l.do_eventos && l.tipo === 'entrada') out.push({ date: l.date, valor: l.valor, origem: 'externa', caixa_id: l.id, descricao: l.descricao })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

/** Um gasto pago com o caixa de eventos: quanto o caixa cobriu e quanto passou do que ele tinha (caixa geral). */
export type SaidaDosEventos = {
  caixa_id: string; date: string; descricao: string; valor: number; coberto: number; resto: number
  /** "Devolver ao caixa": a caixinha libera o valor (o que passar do saldo nao sai de lugar nenhum). */
  devolucao?: boolean
}

/**
 * Os gastos marcados "pagar com o caixa de eventos", na ordem do calendario: cada um tira do caixa ate o que ele
 * tem naquela data (as entradas do mesmo dia valem antes); o que passa fica como despesa comum da categoria, que
 * ja sai do saldo geral. Tudo derivado: apagar ou mudar um lancamento refaz a conta. Mais recente primeiro.
 */
export function saidasDosEventos(data: AppData): SaidaDosEventos[] {
  type Mov = { date: string; ordem: number; criado: string; entra?: number; saida?: LancamentoDeCaixa }
  const movs: Mov[] = [
    // a entrada que vem de um lancamento do caixa (transferencia, externa, aluguel) entra na ordem em que foi lancada,
    // como os gastos: a que chega depois nao refaz a divisao de um gasto ja lancado (bateria de 13/12). As outras
    // (substituta, vaga) continuam valendo antes dos gastos do mesmo dia
    ...entradasDosEventos(data).map((e) => {
      const criado = e.caixa_id ? data.caixa.find((l) => l.id === e.caixa_id)?.created_at ?? '' : ''
      return { date: e.date, ordem: criado ? 1 : 0, criado, entra: e.valor }
    }),
    ...data.caixa
      // os gastos marcados e as devolucoes ao caixa geral
      .filter((l) => (l.do_eventos && l.tipo === 'saida' && !l.transferencia) || (l.transferencia && l.tipo === 'entrada'))
      .map((l) => ({ date: l.date, ordem: 1, criado: l.created_at, saida: l })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.ordem - b.ordem || a.criado.localeCompare(b.criado))
  let saldo = 0
  const out: SaidaDosEventos[] = []
  for (const m of movs) {
    if (m.entra !== undefined) {
      saldo = centavos(saldo + m.entra)
      continue
    }
    const l = m.saida as LancamentoDeCaixa
    const coberto = centavos(Math.min(l.valor, Math.max(0, saldo)))
    saldo = centavos(saldo - coberto)
    const devolucao = Boolean(l.transferencia)
    out.push({ caixa_id: l.id, date: l.date, descricao: l.descricao, valor: l.valor, coberto, resto: devolucao ? 0 : centavos(l.valor - coberto), ...(devolucao ? { devolucao } : {}) })
  }
  return out.reverse()
}

/** Quanto o caixa de eventos tem ao fim de `date` (para mostrar antes de lancar um gasto). */
export function saldoDosEventosEm(data: AppData, date: string): number {
  const entrou = entradasDosEventos(data).filter((e) => e.date <= date).reduce((t, e) => t + e.valor, 0)
  const saiu = saidasDosEventos(data).filter((s) => s.date <= date).reduce((t, s) => t + s.coberto, 0)
  return centavos(entrou - saiu)
}

/**
 * O resumo da planilha, mes a mes: receita dos plays (a soma do que foi pago
 * nos lancamentos), receitas extras e as saidas por categoria, com o saldo
 * acumulado desde o primeiro mes com movimento.
 */
export function resumoDoCaixa(data: AppData): LinhaDoResumo[] {
  const dias = new Map(data.checkinDias.map((d) => [d.id, d]))
  const meses = new Set<string>()
  const porMes = new Map<string, LinhaDoResumo>()
  const linha = (mes: string): LinhaDoResumo => {
    meses.add(mes)
    let l = porMes.get(mes)
    if (!l) {
      l = { mes, receitasPlay: 0, mensalidades: 0, receitasExtras: 0, receitaTotal: 0, aluguel: 0, brindes: 0, confraternizacao: 0, outras: 0, despesaTotal: 0, saldoDoMes: 0, saldoAcumulado: 0, transferido: 0, eventos: 0, eventosAcumulado: 0 }
      porMes.set(mes, l)
    }
    return l
  }
  for (const p of data.checkinPagamentos) {
    const c = data.checkins.find((x) => x.id === p.checkin_id)
    const dia = c ? dias.get(c.dia_id) : undefined
    if (!dia) continue
    linha(monthOf(dia.date)).receitasPlay += p.valor_pago
  }
  // um acerto com dinheiro e receita dos plays no mes em que aconteceu: a
  // divida paga depois entra (+), o credito devolvido sai (-); o perdao nao mexe
  for (const a of data.checkinAcertos) {
    if (a.dinheiro) linha(monthOf(a.date)).receitasPlay += a.valor
  }
  for (const i of data.mensalidadeItens ?? []) {
    if (i.tipo === 'dinheiro' && i.mes >= MES_INICIAL) linha(monthOf(i.date)).mensalidades += i.valor ?? 0
  }
  for (const e of entradasDosEventos(data)) linha(monthOf(e.date)).eventos += e.valor
  for (const s of saidasDosEventos(data)) {
    linha(monthOf(s.date)).eventos -= s.coberto
    if (s.devolucao) linha(monthOf(s.date)).transferido -= s.coberto
  }
  for (const l of data.caixa) {
    const r = linha(monthOf(l.date))
    // transferencia so move dinheiro que ja esta no caixa: fica fora da receita e da despesa
    if (l.transferencia) {
      if (l.tipo === 'saida') r.transferido += l.valor
      continue
    }
    if (l.tipo === 'entrada') r.receitasExtras += l.valor
    else if (l.categoria === 'aluguel') r.aluguel += l.valor
    else if (l.categoria === 'brinde') r.brindes += l.valor
    else if (l.categoria === 'confraternizacao') r.confraternizacao += l.valor
    else r.outras += l.valor
  }
  let acumulado = 0
  let eventos = 0
  return [...meses]
    .sort()
    .map((mes) => {
      const r = porMes.get(mes) as LinhaDoResumo
      r.mensalidades = centavos(r.mensalidades)
      r.receitaTotal = centavos(r.receitasPlay + r.mensalidades + r.receitasExtras)
      r.eventos = centavos(r.eventos)
      r.transferido = centavos(r.transferido)
      eventos = centavos(eventos + r.eventos)
      r.eventosAcumulado = eventos
      r.despesaTotal = centavos(r.aluguel + r.brindes + r.confraternizacao + r.outras)
      r.saldoDoMes = centavos(r.receitaTotal - r.despesaTotal)
      acumulado = centavos(acumulado + r.saldoDoMes)
      r.saldoAcumulado = acumulado
      for (const k of ['receitasPlay', 'receitasExtras', 'aluguel', 'brindes', 'confraternizacao', 'outras'] as const) {
        r[k] = centavos(r[k])
      }
      return r
    })
}

/* ---------------------------------------------------------------- formatos */

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarReais(n: number): string {
  return reais.format(centavos(n))
}

/** "45", "45,50", "R$ 45,50", "1.250,00" -> numero em reais; texto sem numero -> null. */
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.-]/g, '')
  if (!limpo) return null
  // com virgula, ela e o decimal e o ponto e milhar; sem virgula, o ponto e decimal, menos no "1.500" (milhar com 3
  // algarismos depois de cada ponto: era lido R$ 1,50, auditoria de 11/12)
  const milhar = /^-?\d{1,3}(\.\d{3})+$/.test(limpo)
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : milhar ? limpo.replace(/\./g, '') : limpo
  const n = Number(normalizado)
  return Number.isFinite(n) ? centavos(n) : null
}
