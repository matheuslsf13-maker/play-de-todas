import assert from 'node:assert/strict'
import test from 'node:test'
import { checkinsNaArena, contaDoAluguel } from '../src/lib/aluguel'
import { LOCAIS_INICIAIS, economiaDoAluguel, relatorioDasArenas, entradasDosEventos, resumoDoCaixa, saidasDosEventos, saldoDosEventosEm } from '../src/lib/checkins'
import { emptyData, type Checkin, type LancamentoDeCaixa } from '../src/lib/types'
import { checkinsDaFicha, fichaDe } from '../src/lib/fichaDaMensalidade'

test('aluguel de janeiro: check-ins da V3 em dezembro (sem contar o uso do crédito) e o exemplo do dono', () => {
  const data = emptyData()
  data.checkinLocais = LOCAIS_INICIAIS
  const [v3, itaparica, outra] = data.checkinLocais
  data.checkinDias = ['2026-12-03', '2026-12-10', '2027-01-07'].map((date) => ({
    id: date, date, session_id: null, titulo: null, valor_cheio: 50, valor_com_checkin: 20, created_at: '',
  }))
  const play = (id: string, extra: Partial<Checkin> = {}): Checkin => ({
    id, dia_id: '2026-12-03', player_id: id, local_id: v3.id, conta_id: null,
    modo: 'checkin', compareceu: true, checkin_confirmado: true, created_at: '', ...extra,
  })
  data.checkins = [
    ...Array.from({ length: 7 }, (_, i) => play(String(i))),
    play('origem', { compareceu: false, credito_checkin: true }),
    play('uso', { player_id: 'origem', dia_id: '2026-12-10', credito_de: 'origem' }),
    play('fora-da-v3', { local_id: outra.id }),
    play('outro-mes', { dia_id: '2027-01-07' }),
    play('integral', { modo: 'integral' }),
  ]
  data.mensalidadeItens = [{
    id: 'item', player_id: 'bia', tipo: 'checkin', date: '2026-12-15', mes: '2027-01',
    local_id: v3.id, conta_id: null, confirmado: true, valor: null, observacao: null, created_at: '',
  }]
  // 7 plays + o "nao veio, mas fez o check-in" + o da mensalidade; o USO do credito nao e check-in novo
  assert.equal(checkinsNaArena(data, v3.id, '2026-12'), 9)
  // a Itaparica e da mesma afiliacao: a V3 abate os de la tambem (a GW nao)
  data.checkins.push(play('na-itaparica', { local_id: itaparica.id }))
  assert.equal(checkinsNaArena(data, v3.id, '2026-12'), 10)
  // o exemplo do dono: 10 check-ins no mes anterior
  assert.deepEqual(contaDoAluguel({ valorNoPlano: 1824, checkinsMesAnterior: 10 }), {
    semPlano: 1920, economia: 96, credito: 250, pagarNoPix: 1574,
  })
})

test('crédito acima do aluguel zera o Pix e devolve só o excedente', () => {
  assert.deepEqual(contaDoAluguel({ valorNoPlano: 95, checkinsMesAnterior: 4 }), {
    semPlano: 100, economia: 5, credito: 100, pagarNoPix: 0, sobraDeCredito: 5,
  })
})

test('mês sem check-ins paga exatamente o valor do plano', () => {
  const data = emptyData()
  data.checkinLocais = LOCAIS_INICIAIS
  const quantidade = checkinsNaArena(data, data.checkinLocais[0].id, '2026-12')
  assert.equal(quantidade, 0)
  assert.deepEqual(contaDoAluguel({ valorNoPlano: 99.99, checkinsMesAnterior: quantidade }), {
    semPlano: 105.25, economia: 5.26, credito: 0, pagarNoPix: 99.99,
  })
})

test('caixa de eventos: a economia dos alugueis no plano mensal, acumulada no resumo', () => {
  const data = emptyData()
  const aluguel = (id: string, date: string, extra: Partial<LancamentoDeCaixa>): LancamentoDeCaixa => ({
    id, date, descricao: '', categoria: 'aluguel', tipo: 'saida', valor: 1574, created_at: '', ...extra,
  })
  data.caixa = [
    aluguel('dez', '2026-12-10', { plano_mensal: true, valor_cobrado: 1824, checkins_abatidos: 10 }),
    aluguel('jan', '2027-01-10', { plano_mensal: false, valor_cobrado: 1920 }),
    aluguel('fev', '2027-02-10', { plano_mensal: true, valor_cobrado: 1824 }),
  ]
  assert.equal(economiaDoAluguel(data.caixa[0]), 96)
  assert.equal(economiaDoAluguel(data.caixa[1]), 0)
  // desconto escolhido (script 40): o avulso com desconto manda para a caixinha; o mensal zerado nao manda
  assert.equal(economiaDoAluguel(aluguel('a', '2027-01-11', { plano_mensal: false, valor_cobrado: 900, desconto: 0.1 })), 100)
  assert.equal(economiaDoAluguel(aluguel('m', '2027-01-11', { plano_mensal: true, valor_cobrado: 1824, desconto: 0 })), 0)
  const r = resumoDoCaixa(data)
  assert.deepEqual(r.map((x) => [x.eventos, x.eventosAcumulado, x.aluguel]), [[96, 96, 1574], [0, 96, 1574], [96, 192, 1574]])
})

test('substituta: metade do que ela pagou vai para o caixa de eventos', () => {
  const data = emptyData()
  data.checkinDias = [{ id: 'd', date: '2026-12-07', session_id: null, titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: '' }]
  const c = (id: string, extra: Partial<Checkin>): Checkin => ({
    id, dia_id: 'd', player_id: id, conta_id: null, local_id: null, modo: 'integral', compareceu: true, checkin_confirmado: false, created_at: '', ...extra,
  })
  data.checkins = [c('sub', { substitui: 'mensalista' }), c('normal', {}), c('nao-veio', { substitui: 'mensalista', compareceu: false })]
  data.checkinPagamentos = ['sub', 'normal', 'nao-veio'].map((id) => ({ checkin_id: id, valor_pago: 50, valor_devido: null, pagamento_confirmado: true, observacao: null }))
  assert.deepEqual(resumoDoCaixa(data).map((r) => [r.eventos, r.eventosAcumulado]), [[25, 25]])
  // com check-in: 25 no Pix + o check-in (50 - 25) = 50 -> 25 para o caixa de eventos
  data.checkins = [c('sub', { substitui: 'mensalista', modo: 'checkin' })]
  data.checkinPagamentos = [{ checkin_id: 'sub', valor_pago: 25, valor_devido: null, pagamento_confirmado: true, observacao: null }]
  assert.deepEqual(resumoDoCaixa(data).map((r) => r.eventos), [25])
})

test('historico do caixa de eventos: cada entrada com a origem, e a soma bate com o resumo', () => {
  const data = emptyData()
  data.checkinDias = [{ id: 'd', date: '2026-12-07', session_id: null, titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: '' }]
  data.checkins = [{ id: 'sub', dia_id: 'd', player_id: 'bia', conta_id: null, local_id: null, modo: 'checkin', compareceu: true, checkin_confirmado: false, created_at: '', substitui: 'ana' }]
  data.checkinPagamentos = [{ checkin_id: 'sub', valor_pago: 25, valor_devido: null, pagamento_confirmado: true, observacao: null }]
  data.caixa = [{ id: 'dez', date: '2026-12-10', descricao: '', categoria: 'aluguel', tipo: 'saida', valor: 1574, created_at: '', plano_mensal: true, valor_cobrado: 1824 }]
  const e = entradasDosEventos(data)
  assert.deepEqual(e.map((x) => [x.origem, x.date, x.valor]), [['aluguel', '2026-12-10', 96], ['substituta', '2026-12-07', 25]])
  assert.deepEqual([e[1].player_id, e[1].substitui, e[1].pix, e[1].doCheckin], ['bia', 'ana', 25, 25])
  assert.equal(e.reduce((t, x) => t + x.valor, 0), resumoDoCaixa(data).slice(-1)[0].eventosAcumulado)
})

test('tirar do caixa de eventos: sem o "no lugar de" e sem o plano mensal a entrada some, e o pago continua', () => {
  const data = emptyData()
  data.checkinDias = [{ id: 'd', date: '2026-12-07', session_id: null, titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: '' }]
  data.checkins = [{ id: 'sub', dia_id: 'd', player_id: 'bia', conta_id: null, local_id: null, modo: 'integral', compareceu: true, checkin_confirmado: false, created_at: '', substitui: 'ana' }]
  data.checkinPagamentos = [{ checkin_id: 'sub', valor_pago: 50, valor_devido: null, pagamento_confirmado: true, observacao: null }]
  data.caixa = [{ id: 'dez', date: '2026-12-10', descricao: '', categoria: 'aluguel', tipo: 'saida', valor: 1574, created_at: '', plano_mensal: true, valor_cobrado: 1824 }]
  assert.equal(entradasDosEventos(data).find((e) => e.origem === 'substituta')?.checkin_id, 'sub')
  data.checkins = [{ ...data.checkins[0], substitui: null }]
  data.caixa = [{ ...data.caixa[0], plano_mensal: false }]
  assert.deepEqual(entradasDosEventos(data), [])
  const r = resumoDoCaixa(data)[0]
  assert.deepEqual([r.eventosAcumulado, r.receitasPlay, r.aluguel], [0, 50, 1574])
})

test('gasto pago com o caixa de eventos: cobre ate o saldo, o resto sai do caixa geral, na ordem do calendario', () => {
  const data = emptyData()
  const l = (id: string, date: string, extra: Partial<LancamentoDeCaixa>): LancamentoDeCaixa => ({
    id, date, descricao: id, categoria: 'brinde', tipo: 'saida', valor: 0, created_at: date, ...extra,
  })
  data.caixa = [
    l('dez', '2026-12-10', { categoria: 'aluguel', valor: 1574, plano_mensal: true, valor_cobrado: 1824 }), // +96
    l('flores', '2026-12-20', { valor: 60, do_eventos: true }),
    l('presentes', '2027-01-05', { valor: 100, do_eventos: true }),
    l('comum', '2027-01-06', { valor: 30 }),
  ]
  const s = saidasDosEventos(data)
  assert.deepEqual(s.map((x) => [x.caixa_id, x.coberto, x.resto]), [['presentes', 36, 64], ['flores', 60, 0]])
  assert.equal(saldoDosEventosEm(data, '2026-12-31'), 36)
  assert.equal(saldoDosEventosEm(data, '2027-01-31'), 0)
  const r = resumoDoCaixa(data)
  assert.deepEqual(r.map((x) => [x.eventos, x.eventosAcumulado, x.brindes]), [[36, 36, 60], [-36, 0, 130]])
  // o gasto inteiro continua na despesa (a reserva fica dentro do saldo): nada some nem conta duas vezes
  assert.equal(r[1].despesaTotal, 130)
})

test('check-in retroativo da mensalidade de novembro: conta no aluguel e na arena, não na ficha de dezembro', () => {
  const data = emptyData()
  data.checkinLocais = LOCAIS_INICIAIS
  const v3 = data.checkinLocais[0]
  data.mensalidadeItens = [{
    id: 'nov', player_id: 'bia', tipo: 'checkin', date: '2026-11-20', mes: '2026-11',
    local_id: v3.id, conta_id: null, confirmado: true, valor: null, observacao: null, created_at: '',
  }]
  assert.equal(checkinsNaArena(data, v3.id, '2026-11'), 1)
  assert.equal(checkinsDaFicha(fichaDe(data, 'bia', '2026-12')), 0)
  assert.equal(relatorioDasArenas(data, { mes: '2026-11' }, () => 'Bia').total, 1)
})
