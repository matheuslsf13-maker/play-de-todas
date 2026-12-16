import { useState } from 'react'
import { Modal } from './ui'
import { HistoricoFinanceiro } from './HistoricoFinanceiro'
import { CheckinsParaPagar, problemasDosCheckins, type CheckinParaPagar } from './CheckinsParaPagar'
import { useStore } from '../lib/store'
import { categoriaDe } from '../lib/mensalidade'
import { centavos, checkinJaFeito, contasDaAtleta, creditoDisponivel, formatarReais, lerValor, nomeDoTitular } from '../lib/checkins'
import {
  checkinsDaFicha,
  contaDaRenovacao,
  dividaDaMensalidade,
  dividirPix,
  faltaDaFicha,
  fichaDe,
  idDaFaltaPassada,
  idDaFicha,
  MENSALIDADE_PADRAO,
  mensalidadeDaData,
  mesAnterior,
  mesDaCompensacao,
  MES_INICIAL,
  mesSugeridoDoCheckin,
  pendenteDaAnterior,
  prazoDosCheckins,
  proximoMes,
  quitada,
  renovada,
  valorDaFicha,
  valorParaRenovar,
  vencimento,
} from '../lib/fichaDaMensalidade'
import { dateLabel, monthLabel, monthOf, plural, todayISO, uid, type ItemDaMensalidade } from '../lib/types'

/*
 * 📅 A FICHA DA MENSALIDADE (dono, 07/11): a Ingryd registra o que chega pelo
 * WhatsApp -- o Pix e cada check-in direcionado a mensalidade (data, arena e
 * conta). Tudo o mais (em dia, divida, virou avulsa) sai da regra pura
 * (fichaDaMensalidade.ts); aqui so se grava item.
 */

/** A mensalidade que importa hoje: a do mes (nunca antes da regra nova). */
export const mensalidadeDeHoje = (hoje = todayISO()) => mensalidadeDaData(hoje)

const dm = (date: string) => dateLabel(date).slice(0, 5)
const prazos = (mes: string) => `renovar até ${dm(vencimento(mes))} · check-ins até ${dm(prazoDosCheckins(mes))}`

/** A situacao da ficha numa data, em texto curto e cor (a mesma na lista e na ficha). */
function situacaoDaFicha(f: ReturnType<typeof fichaDe>, hoje: string, devendoAntes = 0): { t: string; c: string } {
  const falta = faltaDaFicha(f, hoje)
  // para renovar tem de quitar a anterior (dono, 07/11): com divida vencida, os 80 deste mes nao bastam
  if (devendoAntes > 0) {
    return quitada(f, hoje)
      ? { t: `quitada, mas deve ${formatarReais(devendoAntes)} da anterior (joga como avulsa)`, c: 'var(--danger)' }
      : { t: `não renovou: deve ${formatarReais(devendoAntes)} da anterior (joga como avulsa)`, c: 'var(--danger)' }
  }
  if (quitada(f, hoje)) return { t: '✅ quitada', c: 'var(--verde)' }
  if (!renovada(f, hoje)) {
    if (vencimento(f.mes) < hoje) return { t: 'não renovou (joga como avulsa)', c: 'var(--danger)' }
    return { t: f.itens.length ? `falta renovar até ${dm(vencimento(f.mes))}` : 'nada registrado', c: f.itens.length ? 'var(--yellow)' : 'var(--muted)' }
  }
  if (prazoDosCheckins(f.mes) < hoje) return { t: `deve ${formatarReais(falta)} (joga como avulsa até quitar)`, c: 'var(--danger)' }
  return { t: `renovada · faltam ${formatarReais(falta)} em check-ins até ${dm(prazoDosCheckins(f.mes))}`, c: 'var(--verde)' }
}

/** Uma linha curta para a lista de atletas: "R$ 80 + 2/4 check-ins · falta R$ 50". */
export function resumoDaMensalidade(f: ReturnType<typeof fichaDe>, hoje: string, devendoAntes = 0): { texto: string; cor: string } {
  if (devendoAntes > 0) {
    const s = situacaoDaFicha(f, hoje, devendoAntes)
    return { texto: s.t, cor: s.c }
  }
  if (f.itens.length === 0) return vencimento(f.mes) < hoje ? { texto: 'não renovou (joga como avulsa)', cor: 'var(--danger)' } : { texto: 'nada registrado', cor: 'var(--muted)' }
  const partes = [] as string[]
  const dinheiro = f.itens.filter((i) => i.tipo === 'dinheiro').reduce((s, i) => s + (i.valor ?? 0), 0)
  if (dinheiro > 0) partes.push(formatarReais(dinheiro))
  const abat = f.itens.filter((i) => i.tipo === 'abatimento').reduce((s, i) => s + (i.valor ?? 0), 0)
  if (abat > 0) partes.push(`crédito ${formatarReais(abat)}`)
  const ck = checkinsDaFicha(f)
  if (ck > 0 || (dinheiro > 0 && dinheiro < f.valor_cheio)) partes.push(`${Math.min(ck, f.max_checkins)}/${f.max_checkins} check-ins`)
  const s = situacaoDaFicha(f, hoje)
  return { texto: `${partes.join(' + ')} · ${s.t}`, cor: s.c }
}

/** Grava um item na ficha, criando o cabecalho (valores congelados) se for o primeiro do mes. Lanca sem o script 34. */
export function useGravarNaFicha() {
  const { data, saveMensalidade, saveItemDaMensalidade } = useStore()
  return (item: ItemDaMensalidade) => {
    if (item.mes >= MES_INICIAL && !data.mensalidades.some((m) => m.player_id === item.player_id && m.mes === item.mes)) {
      saveMensalidade({ id: idDaFicha(item.player_id, item.mes), player_id: item.player_id, mes: item.mes, ...MENSALIDADE_PADRAO, created_at: new Date().toISOString() })
    }
    saveItemDaMensalidade(item)
  }
}

/**
 * FALTA AVISADA (dono, 07/11): grava a compensacao escolhida na ficha -- R$ 25 de credito na mensalidade
 * seguinte ou um check-in a menos na que ela esta fechando. `id` fixo por origem (lista ou play): repetir
 * nao duplica. Lanca sem o script 34.
 */
export function useCompensarFalta() {
  const { data } = useStore()
  const gravarNaFicha = useGravarNaFicha()
  return (playerId: string, tipo: 'credito' | 'checkin', dataDoPlay: string, id: string) => {
    gravarNaFicha({
      id, player_id: playerId, mes: mesDaCompensacao(data, playerId, dataDoPlay, tipo), tipo: 'abatimento',
      date: dataDoPlay, valor: MENSALIDADE_PADRAO.valor_checkin, conta_id: null, local_id: null, confirmado: true, created_at: new Date().toISOString(),
      observacao: `falta avisada no play de ${dataDoPlay.slice(8, 10)}/${dataDoPlay.slice(5, 7)}: ${tipo === 'credito' ? 'crédito' : 'um check-in a menos'}`,
    })
  }
}

/** Os botoes de como compensar a falta avisada (os mesmos na lista e no play). */
export function EscolherCompensacao({ playerId, dataDoPlay, ocupada, onEscolher }: { playerId: string; dataDoPlay: string; ocupada?: boolean; onEscolher: (t: 'credito' | 'checkin' | null) => void }) {
  const { data } = useStore()
  return (
    <>
      <p style={{ margin: 0 }}>
        <strong>Como ela prefere compensar?</strong>
        <br />
        <span className="small muted">Fica registrado na ficha da mensalidade dela.</span>
      </p>
      <button className="btn teal block" disabled={ocupada} onClick={() => onEscolher('credito')}>
        💰 {formatarReais(MENSALIDADE_PADRAO.valor_checkin)} de crédito na mensalidade de {monthLabel(mesDaCompensacao(data, playerId, dataDoPlay, 'credito')).toLowerCase()}
      </button>
      <button className="btn block" disabled={ocupada} onClick={() => onEscolher('checkin')}>
        ✅ Um check-in a menos na mensalidade de {monthLabel(mesDaCompensacao(data, playerId, dataDoPlay, 'checkin')).toLowerCase()}
      </button>
      <button className="btn ghost block" disabled={ocupada} onClick={() => onEscolher(null)}>Nenhum</button>
    </>
  )
}

export function FichaDaMensalidade({ playerId, mesInicial, onClose, onToast }: { playerId: string; mesInicial?: string; onClose: () => void; onToast: (m: string) => void }) {
  const { data, nameOf, deleteItemDaMensalidade, saveAcerto, deleteAcerto } = useStore()
  const gravarNaFicha = useGravarNaFicha()
  const hoje = todayISO()
  const [mes, setMes] = useState(mesInicial ?? mensalidadeDeHoje(hoje))
  const [novo, setNovo] = useState<null | 'checkin' | 'dinheiro'>(null)
  const [historico, setHistorico] = useState(false)
  const f = fichaDe(data, playerId, mes)
  const falta = faltaDaFicha(f)
  const divida = dividaDaMensalidade(data, playerId, hoje)
  // passou do dia 5 sem renovar a do mes: perde a vaga e so volta pela fila (dono, 07/11) -- o Pix desta ficha some
  // vale para qualquer mes vencido sem renovar: Pix tardio num mes passado renovaria de tras para frente e criaria divida na hora
  const perdeuEsteMes = vencimento(mes) < hoje && !renovada(f, hoje)
  const credito = creditoDisponivel(data, playerId)
  const novoItem = (i: Pick<ItemDaMensalidade, 'mes' | 'tipo' | 'valor' | 'observacao'>, date = hoje): ItemDaMensalidade => ({
    ...i, id: uid(), player_id: playerId, date, conta_id: null, local_id: null, confirmado: true, created_at: new Date().toISOString(),
  })

  // o cabecalho congela os valores do mes; grava junto com o primeiro item
  function gravar(itens: ItemDaMensalidade | ItemDaMensalidade[]) {
    const lista = Array.isArray(itens) ? itens : [itens]
    const item = lista[lista.length - 1]
    try {
      for (const i of lista) gravarNaFicha(i)
    } catch (e) {
      // sem o script 34 a store recusa: avisa em vez de quebrar a janela
      onToast(e instanceof Error ? e.message : 'Não deu para gravar a mensalidade.')
      return
    }
    setNovo(null)
    if (item.mes !== mes && item.mes >= MES_INICIAL) setMes(item.mes)
    onToast(item.tipo === 'checkin' && item.mes < MES_INICIAL ? `Check-in de ${monthLabel(item.mes).toLowerCase()} (só para a arena)` : item.tipo === 'checkin' ? `Check-in na mensalidade de ${monthLabel(item.mes)}` : `${formatarReais(item.valor ?? 0)} na mensalidade de ${monthLabel(item.mes)}`)
  }

  const devendoAntes = divida.porMes.filter((x) => x.mes < mes).reduce((t, x) => t + x.falta, 0)
  const s = situacaoDaFicha(f, hoje, devendoAntes)
  const situacao = { t: s.t[0].toUpperCase() + s.t.slice(1), c: s.c }
  const pct = Math.min(100, Math.round((valorDaFicha(f) / f.valor_cheio) * 100))
  // os check-ins da mensalidade antiga (so arena) aparecem na primeira ficha, para dar para apagar
  const itensNaTela = mes === MES_INICIAL
    ? [...f.itens, ...data.mensalidadeItens.filter((i) => i.player_id === playerId && i.tipo === 'checkin' && i.mes < MES_INICIAL)]
    : f.itens

  return (
    <Modal title={`📅 Mensalidade · ${nameOf(playerId)}`} onClose={onClose}>
      <div className="row spread" style={{ marginBottom: 8 }}>
        <button className="btn ghost sm" disabled={mesAnterior(mes) < MES_INICIAL} onClick={() => setMes(mesAnterior(mes))} aria-label="Mensalidade anterior">‹</button>
        <div style={{ textAlign: 'center' }}>
          <strong>{monthLabel(mes)}</strong>
          <div className="tiny muted">{prazos(mes)}</div>
        </div>
        <button className="btn ghost sm" onClick={() => setMes(proximoMes(mes))} aria-label="Próxima mensalidade">›</button>
      </div>

      <button className="btn ghost sm block" style={{ marginBottom: 10 }} onClick={() => setHistorico(true)}>📜 Histórico (mensalidades, Pix, check-ins e plays)</button>
      {historico && <HistoricoFinanceiro playerId={playerId} onClose={() => setHistorico(false)} />}

      <div className="ficha-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      <div className="row spread" style={{ margin: '6px 0 10px' }}>
        <strong style={{ color: situacao.c }}>{situacao.t}</strong>
        <span className="tiny muted">{formatarReais(valorDaFicha(f))} de {formatarReais(f.valor_cheio)}</span>
      </div>
      <p className="tiny muted" style={{ margin: '0 0 10px' }}>
        {formatarReais(f.valor_cheio)} no Pix, ou {formatarReais(f.valor_cheio - f.max_checkins * f.valor_checkin)} + {f.max_checkins} check-ins (cada um vale {formatarReais(f.valor_checkin)}).
      </p>
      {perdeuEsteMes && (
        <div className="banner warn" style={{ margin: '0 0 10px' }}>
          Passou do dia {Number(vencimento(mes).slice(8))} sem renovar: ela perde a vaga e vira avulsa no dia seguinte. Renovação atrasada (só a do mês de agora) não é por aqui: Financeiro › Atletas › Forma de pagamento › Mensalista, se houver vaga; senão, pela lista de espera.
          {credito > 0 && <> Os avulsos descontam do crédito dela (hoje {formatarReais(credito)}); quando chegar a vez, o que sobrar completa o valor — se acabar, ela paga completo.</>}
        </div>
      )}
      {credito > 0 && !renovada(f) && !perdeuEsteMes && (() => {
        // RENOVAR COM CREDITO (dono, 07/11): a conta aparece antes; so grava quando ela pagar a diferenca
        const devendo = divida.porMes.filter((d) => d.mes < mes).reduce((t, d) => t + d.falta, 0)
        const { usa, cobrar } = contaDaRenovacao(f, credito, devendo, hoje)
        if (usa <= 0) return null
        // CHECK-INS FALTANDO NA ANTERIOR (bateria de 13/12): a mesma pergunta do ➕ Pix. Sem ela a renovacao gravava e, no
        // dia 6, a falta virava divida: ela caia para avulsa com o mes ja pago
        const pend = pendenteDaAnterior(data, playerId, mes, hoje)
        const faltaPend = centavos(pend.reduce((t, p) => t + p.falta, 0))
        const nPend = pend.reduce((t, p) => t + p.checkins, 0)
        const mesesPend = pend.map((p) => monthLabel(p.mes).split(' ')[0].toLowerCase()).join(' e ')
        const mesNovo = monthLabel(mes).split(' ')[0].toLowerCase()
        const renovar = (passar: boolean) => {
          try {
            saveAcerto({ id: `renovacao-credito:${playerId}:${mes}`, player_id: playerId, date: hoje, valor: -usa, dinheiro: false, descricao: `usado na mensalidade de ${monthLabel(mes).toLowerCase()}`, created_at: new Date().toISOString() })
          } catch (e) {
            return onToast(e instanceof Error ? e.message : 'Não deu para usar o crédito.')
          }
          const total = passar ? cobrar : centavos(cobrar + faltaPend)
          gravar([
            ...(passar ? pend.map((p) => ({ ...novoItem({ mes: p.mes, tipo: 'abatimento', valor: p.falta, observacao: `falta passada para ${mesNovo}` }), id: idDaFaltaPassada(playerId, p.mes, mes) })) : []),
            novoItem({ mes, tipo: 'abatimento', valor: usa, observacao: 'crédito usado na renovação' }),
            ...(total > 0 ? dividirPix(data, playerId, mes, total, hoje, !passar).map((p) => novoItem(p)) : []),
          ])
        }
        // so renova quem ainda e mensalista e tem vaga (dono, 07/11): quem ja foi para a fila volta pelo "Topou e pagou"
        const atleta = data.players.find((x) => x.id === playerId)
        if (!atleta || categoriaDe(atleta) !== 'mensalista') {
          return <div className="banner" style={{ margin: '0 0 10px' }}>💰 Ela tem {formatarReais(credito)} de crédito. Não é mais mensalista: volta pela lista de espera (ligue o interesse em Financeiro › Atletas; depois, Financeiro › Mensalistas → “Topou e pagou”), e o crédito entra sozinho.</div>
        }
        return (
          <div className="banner" style={{ margin: '0 0 10px' }}>
            💰 Ela tem {formatarReais(credito)} de crédito. Para renovar: {formatarReais(usa)} do crédito
            {cobrar > 0 ? <> + <strong>cobrar {formatarReais(cobrar)} no Pix</strong>{devendo > 0 ? ` (com ${formatarReais(devendo)} da dívida)` : ''}</> : ''}.
            <span className="tiny muted" style={{ display: 'block', marginTop: 4 }}>Se ela não for renovar, não toque: o crédito continua valendo para os avulsos.</span>
            {pend.length > 0 && (
              <span className="tiny" style={{ display: 'block', marginTop: 6 }}>
                ⚠️ Falta {plural(nPend, 'check-in', 'check-ins')} de {mesesPend} ({formatarReais(faltaPend)}). Passar a falta para {mesNovo} (ela fica com {nPend + MENSALIDADE_PADRAO.max_checkins} check-ins e não fica devedora) ou quitar agora?
              </span>
            )}
            <button className="btn teal sm block" style={{ marginTop: 8 }} onClick={() => renovar(true)}>
              {(cobrar > 0 ? `Recebi os ${formatarReais(cobrar)} — renovar` : 'Renovar com o crédito') + (pend.length > 0 ? ' e passar a falta' : '')}
            </button>
            {pend.length > 0 && (
              <button className="btn sm block" style={{ marginTop: 6 }} onClick={() => renovar(false)}>
                Recebi os {formatarReais(centavos(cobrar + faltaPend))} — quitar {mesesPend} e renovar
              </button>
            )}
          </div>
        )
      })()}
      {divida.porMes.some((d) => d.mes !== mes) && (
        <p className="hint aviso" style={{ marginTop: 0 }}>
          ⚠️ Deve {divida.porMes.filter((d) => d.mes !== mes).map((d) => `${formatarReais(d.falta)} de ${monthLabel(d.mes)}`).join(' e ')}.
        </p>
      )}

      {itensNaTela.length > 0 && (
        <div className="stack" style={{ gap: 6, marginBottom: 12 }}>
          {[...itensNaTela].sort((a, b) => a.date.localeCompare(b.date)).map((i) => (
            <div key={i.id} className="row ficha-item" style={{ gap: 8 }}>
              <span aria-hidden="true">{i.tipo === 'checkin' ? '✅' : i.tipo === 'dinheiro' ? '💸' : '➖'}</span>
              <span className="grow">
                <strong>{dateLabel(i.date).slice(0, 5)}</strong>{' '}
                {i.tipo === 'checkin'
                  ? <>check-in {data.checkinLocais.find((l) => l.id === i.local_id)?.nome ?? 'sem arena'} · <span className="muted">{tituloDaConta(i)}{i.mes < MES_INICIAL ? ` · de ${monthLabel(i.mes).toLowerCase()}, só arena` : ''}</span></>
                  : <>{i.tipo === 'dinheiro' ? 'Pix' : 'abatimento'} {formatarReais(i.valor ?? 0)}{i.observacao ? <span className="muted"> · {i.observacao}</span> : null}</>}
              </span>
              {i.id.startsWith('credito-na-divida:') || i.id.endsWith(':resto') ? null : <button
                className="btn ghost sm"
                aria-label="Apagar"
                onClick={() => {
                  if (!confirm('Apagar este registro da mensalidade?')) return
                  try {
                    deleteItemDaMensalidade(i.id)
                    // apagar o abatimento da renovacao devolve o credito que ela gastou (o acerto negativo nasceu junto)
                    if (i.tipo === 'abatimento' && i.observacao === 'crédito usado na renovação') deleteAcerto(`renovacao-credito:${playerId}:${i.mes}`)
                    onToast('Registro apagado')
                  } catch (e) {
                    onToast(e instanceof Error ? e.message : 'Não deu para apagar.')
                  }
                }}
              >
                ✕
              </button>}
            </div>
          ))}
        </div>
      )}

      {novo === null && (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn grow" onClick={() => setNovo('checkin')}>➕ Check-in</button>
          {!perdeuEsteMes && <button className="btn grow" onClick={() => setNovo('dinheiro')}>➕ Pix</button>}
        </div>
      )}
      {novo === 'checkin' && <NovoCheckin playerId={playerId} onCancelar={() => setNovo(null)} onGravar={gravar} />}
      {novo === 'dinheiro' && <NovoPix playerId={playerId} mes={mes} novoItem={novoItem} sugestao={renovada(f) ? falta : Math.max(0, valorParaRenovar(f) - f.itens.filter((i) => i.tipo !== 'checkin').reduce((t, i) => t + (i.valor ?? 0), 0))} onCancelar={() => setNovo(null)} onGravar={gravar} />}
    </Modal>
  )

  function tituloDaConta(i: ItemDaMensalidade) {
    const c = contasDaAtleta(data, playerId).find((x) => (i.conta_id === null ? x.principal : x.id === i.conta_id))
    return c ? nomeDoTitular(c, nameOf(playerId)) : 'conta apagada'
  }
}

function NovoCheckin({ playerId, onCancelar, onGravar }: { playerId: string; onCancelar: () => void; onGravar: (i: ItemDaMensalidade) => void }) {
  const { data, nameOf } = useStore()
  const contas = contasDaAtleta(data, playerId)
  const locais = data.checkinLocais.filter((l) => l.ativo).sort((a, b) => a.ordem - b.ordem)
  const principal = contas.find((c) => c.principal) ?? contas[0]
  const [date, setDate] = useState(todayISO())
  const [contaId, setContaId] = useState<string | null>(null)
  const conta = contas.find((c) => (contaId === null ? c.principal : c.id === contaId)) ?? principal
  const [localId, setLocalId] = useState<string | null>(conta?.local_padrao_id ?? locais[0]?.id ?? null)
  // CHECK-IN DE ANTES DA REGRA NOVA (Ingryd, 01/12): o retroativo que pagou a mensalidade antiga (novembro) conta so
  // para a arena (cota, relatorio, aluguel); gravado no mes dele, que a ficha ignora (< MES_INICIAL)
  const [daAntiga, setDaAntiga] = useState(false)
  const antiga = !!date && monthOf(date) < MES_INICIAL
  const mes = antiga && daAntiga ? monthOf(date) : mesSugeridoDoCheckin(data, playerId, date)
  // UM CHECK-IN POR CONTA POR DIA, em todo caminho (play, divida, ficha): a mesma trava do 💰 (auditoria de 11/12)
  const usado = date ? checkinJaFeito(data, playerId, contaId, date) : null

  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="field">
        <span>Dia do check-in</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="field">
        <span>Conta usada</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {contas.map((c) => (
            <button key={c.id} className={`chip ${conta?.id === c.id ? 'on' : ''}`} onClick={() => { setContaId(c.principal ? null : c.id); if (c.local_padrao_id) setLocalId(c.local_padrao_id) }}>
              {nomeDoTitular(c, nameOf(playerId))}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Arena</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {locais.map((l) => (
            <button key={l.id} className={`chip ${localId === l.id ? 'on' : ''}`} onClick={() => setLocalId(l.id)}>{l.nome}</button>
          ))}
        </div>
      </div>
      {antiga && (
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" checked={daAntiga} onChange={(e) => setDaAntiga(e.target.checked)} />
          <span>Era da mensalidade de {monthLabel(monthOf(date)).toLowerCase()} (conta só para a arena e o aluguel)</span>
        </label>
      )}
      <span className="hint">
        {mes < MES_INICIAL ? <>Não entra em nenhuma ficha: só na cota, no relatório da arena e no aluguel.</> : <>Vai para a mensalidade de <strong>{monthLabel(mes)}</strong>.</>}
      </span>
      {usado && <span className="hint aviso">⚠️ O check-in desta conta neste dia {usado.texto}.</span>}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn ghost grow" onClick={onCancelar}>Cancelar</button>
        <button
          className="btn grow"
          disabled={!date || !localId || !!usado}
          onClick={() =>
            onGravar({ id: uid(), player_id: playerId, mes, tipo: 'checkin', date, valor: null, conta_id: contaId, local_id: localId, confirmado: true, observacao: null, created_at: new Date().toISOString() })
          }
        >
          Salvar check-in
        </button>
      </div>
    </div>
  )
}

function NovoPix({ playerId, mes, sugestao, novoItem, onCancelar, onGravar }: {
  playerId: string
  mes: string
  sugestao: number
  novoItem: (i: Pick<ItemDaMensalidade, 'mes' | 'tipo' | 'valor' | 'observacao'>, date?: string) => ItemDaMensalidade
  onCancelar: () => void
  onGravar: (i: ItemDaMensalidade[]) => void
}) {
  const { data } = useStore()
  const [date, setDate] = useState(todayISO())
  const [texto, setTexto] = useState(sugestao > 0 ? String(sugestao) : '')
  const valor = lerValor(texto)
  // RENOVAR COM CHECK-IN FALTANDO (dono, 18/11): a anterior ainda no prazo e sem os check-ins todos
  const pend = date && !renovada(fichaDe(data, playerId, mes, date), date) ? pendenteDaAnterior(data, playerId, mes, date) : []
  const [escolha, setEscolha] = useState<null | 'passar' | 'quitar'>(null)
  const [como, setComo] = useState<'pix' | 'checkins'>('pix')
  const [checkins, setCheckins] = useState<CheckinParaPagar[]>([])
  const faltaPend = pend.reduce((t, p) => t + p.falta, 0)
  const nPend = pend.reduce((t, p) => t + p.checkins, 0)
  const vc = MENSALIDADE_PADRAO.valor_checkin
  const mesNovo = monthLabel(mes).split(' ')[0].toLowerCase()
  const mesesPend = pend.map((p) => monthLabel(p.mes).split(' ')[0].toLowerCase()).join(' e ')
  // cada check-in vai para a anterior que ainda tem vaga, na ordem
  const itensDeCheckin: ItemDaMensalidade[] = escolha === 'quitar' && como === 'checkins'
    ? checkins.map((c, i) => {
        let k = i
        const p = pend.find((x) => (k -= x.checkins) < 0) ?? pend[pend.length - 1]
        return { id: uid(), player_id: playerId, mes: p.mes, tipo: 'checkin', date: c.date, valor: null, conta_id: c.contaId, local_id: c.localId, confirmado: true, observacao: 'completou a falta antes de renovar', created_at: new Date().toISOString() }
      })
    : []
  const problemas = escolha === 'quitar' && como === 'checkins' ? problemasDosCheckins(data, playerId, checkins) : []
  const comCheckins = { ...data, mensalidadeItens: [...data.mensalidadeItens, ...itensDeCheckin] }
  // quem deve: o Pix quita a divida primeiro (dono, 07/11); no "quitar primeiro", tambem a falta da anterior
  const divididas = valor && valor > 0 && date ? dividirPix(comCheckins, playerId, mes, valor, date, escolha === 'quitar') : []
  const valorDoPix = (falta: number) => String(Math.max(0, sugestao) + Math.max(0, Math.round(falta * 100) / 100))
  // passar a falta: a anterior fecha com um abatimento; a ficha nova ganha os check-ins (calculado em fichaBruta)
  const passadas = escolha === 'passar'
    ? pend.map((p) => ({ ...novoItem({ mes: p.mes, tipo: 'abatimento', valor: p.falta, observacao: `falta passada para ${mesNovo}` }, date), id: idDaFaltaPassada(playerId, p.mes, mes) }))
    : []
  // O QUE PASSA DO QUE FALTA neste mes vai para a mensalidade seguinte (auditoria de 11/12: ficava na ficha sem
  // valer nada, nem como credito)
  const cabe = faltaDaFicha(fichaDe({ ...comCheckins, mensalidadeItens: [...comCheckins.mensalidadeItens, ...passadas] }, playerId, mes))
  const doMes = divididas.filter((p) => p.mes === mes).reduce((t, p) => t + (p.valor ?? 0), 0)
  const excesso = Math.max(0, centavos(doMes - cabe))
  const partes = excesso > 0
    ? [
        ...divididas.map((p) => (p.mes === mes ? { ...p, valor: centavos((p.valor ?? 0) - excesso) } : p)).filter((p) => (p.valor ?? 0) > 0),
        { mes: proximoMes(mes), tipo: 'dinheiro' as const, valor: excesso, observacao: `passou da mensalidade de ${monthLabel(mes).toLowerCase()}` },
      ]
    : divididas
  const dividido = partes.some((p) => p.mes !== mes)
  if (pend.length > 0 && escolha === null) {
    return (
      <div className="stack" style={{ gap: 10 }}>
        <div className="banner warn" role="alert" style={{ margin: 0 }}>
          Não consegue renovar porque falta <strong>{plural(nPend, 'check-in', 'check-ins')}</strong> da mensalidade de {mesesPend} ({formatarReais(faltaPend)}). Deseja renovar mesmo assim?
        </div>
        <button className="btn teal block" onClick={() => setEscolha('passar')}>Renovar e passar falta para {mesNovo}</button>
        <span className="tiny muted" style={{ marginTop: -4 }}>
          A de {mesesPend} fecha e a de {mesNovo} fica com {nPend + MENSALIDADE_PADRAO.max_checkins} check-ins. Ela não fica devedora.
        </span>
        <button className="btn block" onClick={() => { setEscolha('quitar'); setTexto(valorDoPix(faltaPend)) }}>Quitar primeiro</button>
        <span className="tiny muted" style={{ marginTop: -4 }}>Ela paga o que falta (check-in ou {formatarReais(vc)} cada) junto com a renovação, até o dia 5.</span>
        <button className="btn ghost block" onClick={onCancelar}>Cancelar</button>
      </div>
    )
  }
  const salvar = () => {
    onGravar([...passadas, ...itensDeCheckin, ...partes.map((p) => novoItem(p, date))])
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      {escolha === 'passar' && (
        <div className="banner info" style={{ margin: 0 }}>
          Renova e passa {plural(nPend, 'check-in', 'check-ins')} de {mesesPend} para {mesNovo} ({nPend + MENSALIDADE_PADRAO.max_checkins} no total).
          <button className="linkish" style={{ display: 'block', marginTop: 6 }} onClick={() => setEscolha(null)}>↩ Prefere quitar primeiro? Voltar</button>
        </div>
      )}
      {escolha === 'quitar' && (
        <>
          <div className="banner info" style={{ margin: 0 }}>
            {nPend === 1 ? 'Falta' : 'Faltam'} {plural(nPend, 'check-in', 'check-ins')} de {mesesPend} ({formatarReais(faltaPend)}). Escolha abaixo como ela paga: no Pix (junto com a renovação) ou com check-in.
            <button className="linkish" style={{ display: 'block', marginTop: 6 }} onClick={() => { setEscolha(null); setCheckins([]); setComo('pix'); setTexto(valorDoPix(0)) }}>↩ Prefere passar a falta para {mesNovo}? Voltar</button>
          </div>
          <div className="segmented" role="group" aria-label="Quitar com">
            {(['pix', 'checkins'] as const).map((c) => (
              <button key={c} className={como === c ? 'on' : ''} aria-pressed={como === c} style={{ minHeight: 44 }}
                onClick={() => { setComo(c); setCheckins([]); setTexto(valorDoPix(faltaPend)) }}>
                {c === 'pix' ? `Pix ${formatarReais(Number(valorDoPix(faltaPend)))}` : 'Check-ins'}
              </button>
            ))}
          </div>
          {como === 'checkins' && (
            <CheckinsParaPagar playerId={playerId} linhas={checkins} max={nPend} valorDeCada={vc}
              onMudar={(l) => { setCheckins(l); setTexto(valorDoPix(faltaPend - l.length * vc)) }} />
          )}
        </>
      )}
      <div className="row wrap" style={{ gap: 6 }}>
        {[80, 180, 25].map((v) => (
          <button key={v} className={`chip ${valor === v ? 'on' : ''}`} onClick={() => setTexto(String(v))}>{formatarReais(v)}</button>
        ))}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <label className="field grow">
          <span>Valor</span>
          <input className="input" inputMode="decimal" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <label className="field grow">
          <span>Dia do Pix</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {dividido ? (
        <span className="hint aviso">
          {partes.map((p) => `${formatarReais(p.valor ?? 0)} ${p.mes === mes ? `vão para ${monthLabel(mes).toLowerCase()}` : p.mes > mes ? `passam do que falta e vão para ${monthLabel(p.mes).toLowerCase()}` : `quitam ${monthLabel(p.mes).toLowerCase()}`}`).join(' · ')}.
        </span>
      ) : (
        <span className="hint">Mensalidade de <strong>{monthLabel(mes)}</strong>.</span>
      )}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn ghost grow" onClick={onCancelar}>Cancelar</button>
        <button className="btn grow" disabled={valor === null || (valor <= 0 && itensDeCheckin.length === 0) || !date || problemas.some(Boolean)} onClick={salvar}>
          {escolha === 'passar' ? 'Renovar e passar falta' : itensDeCheckin.length > 0 && !valor ? 'Salvar check-ins' : 'Salvar Pix'}
        </button>
      </div>
    </div>
  )
}
