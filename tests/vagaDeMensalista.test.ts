import assert from 'node:assert/strict'
import test from 'node:test'
import { entradasDosEventos, vagasDoPlay } from '../src/lib/checkins'
import { emptyData, type AppData, type Checkin, type CheckinPagamento } from '../src/lib/types'

const DATA = '2026-12-07'
function base(): AppData {
  const d = emptyData()
  d.checkinDias = [{ id: 'dia', date: DATA, session_id: 's', titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: DATA }]
  return d
}
const lanc = (id: string, extra: Partial<Checkin> = {}): Checkin => ({
  id, dia_id: 'dia', player_id: id, conta_id: null, local_id: null, modo: 'integral', compareceu: true,
  checkin_confirmado: false, created_at: `${DATA}T10:00:0${id.length}Z`, ...extra,
})
const pag = (id: string, valor_pago: number, confirmado_em: string | null): CheckinPagamento => ({
  checkin_id: id, valor_pago, valor_devido: null, pagamento_confirmado: confirmado_em !== null, observacao: null, confirmado_em,
})
const vaga = (mensalista: string, created_at: string) => ({ id: `vaga:${DATA}:${mensalista}`, date: DATA, player_id: mensalista, created_at })

test('as vagas vão para quem confirmou o pagamento primeiro, metade do valor cheio cada', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z'), vaga('bia', '2026-12-05T11:00:00Z')]
  d.checkins = [lanc('ana'), lanc('carla'), lanc('duda')]
  d.checkinPagamentos = [pag('ana', 50, '2026-12-08T09:00:00Z'), pag('carla', 50, '2026-12-07T22:00:00Z'), pag('duda', 50, null)]
  const v = vagasDoPlay(d)
  assert.deepEqual(v.map((x) => [x.vaga.player_id, x.checkin?.player_id, x.valor]), [['karine', 'carla', 25], ['bia', 'ana', 25]])
  assert.deepEqual(entradasDosEventos(d).map((e) => [e.origem, e.valor, e.substitui]), [['vaga', 25, 'karine'], ['vaga', 25, 'bia']])
})

test('sem pagante confirmado, a vaga fica aberta e nada entra na caixinha (pagar depois do play preenche)', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z')]
  d.checkins = [lanc('ana')]
  d.checkinPagamentos = [pag('ana', 50, null)]
  assert.equal(vagasDoPlay(d)[0].checkin, undefined)
  assert.equal(entradasDosEventos(d).length, 0)
  d.checkinPagamentos = [pag('ana', 50, '2026-12-10T09:00:00Z')]
  assert.equal(vagasDoPlay(d)[0].checkin?.id, 'ana')
})

test('play pago com crédito conta; pago só em parte não; quem pagou dívida + play conta só a metade do play', () => {
  const d = base()
  d.checkinDias.push({ id: 'antes', date: '2026-11-30', session_id: null, titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: '2026-11-30' })
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z'), vaga('bia', '2026-12-05T11:00:00Z'), vaga('lu', '2026-12-05T12:00:00Z')]
  d.checkins = [
    lanc('cred', { dia_id: 'antes', id: 'cred-antes', created_at: '2026-11-30T10:00:00Z' }), lanc('cred'),
    lanc('dev', { dia_id: 'antes', id: 'dev-antes', created_at: '2026-11-30T10:00:00Z' }), lanc('dev'),
    lanc('meia'),
  ]
  d.checkinPagamentos = [
    pag('cred-antes', 100, '2026-11-30T20:00:00Z'), pag('cred', 0, null), // o crédito de 50 paga o play
    pag('dev-antes', 0, null), pag('dev', 100, '2026-12-07T23:00:00Z'), // 50 da dívida + 50 do play
    pag('meia', 20, '2026-12-07T21:00:00Z'),
  ]
  const v = vagasDoPlay(d)
  assert.deepEqual(v.map((x) => [x.checkin?.id, x.valor]), [['cred', 25], ['dev', 25], [undefined, 0]])
})

test('quem não veio, mensalista sem cobrança e lançamento da regra antiga (substitui) não preenchem', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z')]
  d.checkins = [lanc('faltou', { compareceu: false }), lanc('mensal'), lanc('antiga', { substitui: 'x' })]
  d.checkinPagamentos = [pag('faltou', 50, '2026-12-07T20:00:00Z'), { ...pag('mensal', 0, null), valor_devido: 0 }, pag('antiga', 50, '2026-12-07T20:00:00Z')]
  assert.equal(vagasDoPlay(d)[0].checkin, undefined)
  // a antiga segue a regra antiga: metade do que pagou
  assert.deepEqual(entradasDosEventos(d).map((e) => [e.origem, e.valor]), [['substituta', 25]])
})

const acerto = (id: string, player_id: string, valor: number, dinheiro: boolean) => ({
  id, player_id, date: '2026-12-01', valor, dinheiro, descricao: '', created_at: '2026-12-01T10:00:00Z',
})

test('Pix de R$ 25 + check-in confirmado ocupa a vaga, mesmo com o check-in ainda a verificar', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z')]
  d.checkins = [lanc('ana', { modo: 'checkin', checkin_confirmado: false })]
  d.checkinPagamentos = [pag('ana', 25, '2026-12-07T21:00:00Z')]
  assert.deepEqual(vagasDoPlay(d).map((x) => [x.checkin?.id, x.valor]), [['ana', 25]])
})

test('crédito de acerto sem dinheiro (perdão, presente) não ocupa a vaga; ela vai para a próxima pagante', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z')]
  d.checkinAcertos = [acerto('presente', 'ana', 50, false)]
  d.checkins = [lanc('ana'), lanc('bia')]
  d.checkinPagamentos = [pag('ana', 0, null), pag('bia', 50, '2026-12-08T09:00:00Z')]
  assert.deepEqual(vagasDoPlay(d).map((x) => [x.checkin?.id, x.valor]), [['bia', 25]])
})

test('crédito misturado: o mais antigo primeiro; ocupa só se a parte em dinheiro cobre a metade', () => {
  const d = base()
  d.vagas = [vaga('karine', '2026-12-05T10:00:00Z'), vaga('lu', '2026-12-05T11:00:00Z')]
  // ana: 30 de presente (mais antigo) + 20 em dinheiro -> o play gasta 30 do presente e 20 do dinheiro: 20 < 25
  // bia: 20 em dinheiro (mais antigo) + 30 de presente, e paga 10 no Pix -> 20 + 10 = 30: ocupa
  d.checkinAcertos = [
    { ...acerto('a1', 'ana', 30, false), created_at: '2026-12-01T09:00:00Z' }, { ...acerto('a2', 'ana', 20, true), created_at: '2026-12-01T10:00:00Z' },
    { ...acerto('b1', 'bia', 20, true), created_at: '2026-12-01T09:00:00Z' }, { ...acerto('b2', 'bia', 30, false), created_at: '2026-12-01T10:00:00Z' },
  ]
  d.checkins = [lanc('ana'), lanc('bia')]
  d.checkinPagamentos = [pag('ana', 0, null), pag('bia', 10, '2026-12-07T21:00:00Z')]
  assert.deepEqual(vagasDoPlay(d).map((x) => [x.checkin?.id, x.valor]), [['bia', 25], [undefined, 0]])
})
