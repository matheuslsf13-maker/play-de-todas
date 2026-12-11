// Dados de mentira para o robo: so atletas inventadas, nada do banco de verdade.
const criado = '2026-11-01T12:00:00.000Z'

export const atleta = (id, nome, extra = {}) => ({
  id, name: nome, photo_url: null, active: true, created_at: criado, nickname: null, aliases: [],
  categoria: 'isenta', pago_mes: null, pago_avulso: false, forca_inicial: 1500, ...extra,
})

/** Um dia de cobranca (R$ 50 cheio, R$ 25 com check-in). */
export const dia = (date, session_id = null) => ({
  id: `dia:${date}`, date, session_id, titulo: null, valor_cheio: 50, valor_com_checkin: 25, created_at: criado,
})

/** O lancamento de uma atleta num dia (o mesmo id que o 💰 usa). */
export const lancamento = (diaId, playerId, extra = {}) => ({
  id: `checkin:${encodeURIComponent(diaId)}:${encodeURIComponent(playerId)}`, dia_id: diaId, player_id: playerId, conta_id: null, local_id: null,
  modo: 'integral', compareceu: true, checkin_confirmado: false, created_at: criado, ...extra,
})

export const pagamento = (checkinId, valor, extra = {}) => ({
  checkin_id: checkinId, valor_pago: valor, valor_devido: null, pagamento_confirmado: true, observacao: null, confirmado_em: criado, ...extra,
})

/** Pix da mensalidade (a ficha). */
export const pix = (playerId, mes, date, valor) => ({
  id: `pix:${playerId}:${mes}:${date}`, player_id: playerId, mes, tipo: 'dinheiro', date, valor, conta_id: null, local_id: null,
  confirmado: true, observacao: null, created_at: criado,
})

/** Base vazia: so o que o modo local tambem traz sozinho fica de fora (arenas e planos entram pela semente do app). */
export const base = (extra = {}) => ({
  players: [], sessions: [], matches: [], choices: [], closures: [], checkinContas: [], checkinDias: [], checkins: [],
  checkinPagamentos: [], caixa: [], mensalidades: [], mensalidadeItens: [], ajustes: [], sorteios: [], vagas: [], checkinAcertos: [],
  ...extra,
})
