import { useMemo, useState } from 'react'
import { LIGA } from '../liga'
import NovaAtleta from './NovaAtleta'
import { Avatar, Modal } from './ui'
import {
  ehMensalista,
  grafiaNova,
  horasAntesDoPlay,
  posicaoDe,
  quandoComData,
  sugestaoDeVinculo,
  validarNome,
  ativosEmOrdem,
  avisosAoApagar,
  copiaDaApagada,
  dataDoPlay,
  ordemParaGarantir,
  type ListaCompleta,
  type NomeNaLista,
} from '../lib/listaDePresenca'
import { normalizar, semelhanca } from '../lib/roster'
import { useStore } from '../lib/store'
import { categoriaDe } from '../lib/mensalidade'
import { emDiaNaData } from '../lib/fichaDaMensalidade'
import { esquecerCopiaDaApagada, guardarCopiaDaApagada } from '../lib/useLista'
import { plural, type Player } from '../lib/types'
import { EscolherCompensacao, useCompensarFalta } from './FichaDaMensalidade'
import { PerguntaDaVaga, useVagaDeMensalista } from './VagaDeMensalista'
import { avisoDoFinanceiro, lancadosPelaLista, type Desfazer } from '../lib/pagamentoNaLista'

/*
 * GESTAO DA LISTA (organizadora, logada). Toda escrita espera o banco e o erro
 * vira aviso: a ordem e decidida no servidor com atletas escrevendo ao mesmo
 * tempo, entao nada vai pela fila offline (uma troca enviada depois inverteria
 * posicoes que todas ja viram). O tempo real atualiza a lista na tela.
 */

/** O erro do banco numa frase. O indice unico (23505) e "ja esta na lista". */
export function mensagemDeErro(e: unknown): string {
  const err = e as { code?: string; message?: string }
  if (err?.code === '23505' || /já está na lista/.test(err?.message ?? '')) return 'Esse nome (ou essa atleta) já está na lista'
  return `Não consegui gravar: ${err?.message ?? 'sem conexão'}`
}

export const ORIGEM: Record<NomeNaLista['origem'], string> = {
  link: 'pelo link',
  mensalista: 'mensalista em dia (entrou ao criar)',
  organizadora: 'pela organização',
}

/** Roda uma escrita da organizadora: espera, avisa o erro e rele a lista. */
export function useEscrita(recarregar: () => Promise<void>, onToast: (m: string) => void) {
  const [ocupada, setOcupada] = useState(false)
  async function escrever(acao: () => Promise<void>, ok?: string): Promise<boolean> {
    setOcupada(true)
    try {
      await acao()
      if (ok) onToast(ok)
      return true
    } catch (e) {
      onToast(mensagemDeErro(e))
      return false
    } finally {
      setOcupada(false)
      void recarregar()
    }
  }
  return { ocupada, escrever }
}

/** As atletas ativas, filtradas pela busca (ou pelas mais parecidas com `perto`). */
function buscar(players: Player[], busca: string, perto: string): Player[] {
  const alvo = normalizar(busca)
  if (alvo) {
    return players
      .filter((p) => [p.name, p.nickname ?? '', ...(p.aliases ?? [])].some((x) => normalizar(x).includes(alvo)))
      .slice(0, 30)
  }
  if (perto) {
    return [...players]
      .map((p) => ({ p, s: Math.max(semelhanca(perto, p.name), p.nickname ? semelhanca(perto, p.nickname) : 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)
      .map((x) => x.p)
  }
  return players.slice(0, 30)
}

/**
 * Escolher uma atleta do cadastro (vincular a "Outra…" ou adicionar a mao).
 * Sem foco automatico: no celular o teclado subiria cobrindo a lista.
 */
export function EscolherAtleta({
  titulo,
  perto = '',
  ocupadas,
  nomeLivre,
  atual,
  onEscolher,
  onClose,
}: {
  titulo: string
  /** O cadastro vinculado hoje (trocar de cadastro): aparece em cima, para comparar. */
  atual?: Player
  /** O nome digitado: sem busca, as mais parecidas aparecem primeiro. */
  perto?: string
  /** Quem ja esta ativa na lista (aparece marcada, sem toque). */
  ocupadas: Set<string>
  /** Adicionar so o nome escrito, sem cadastro. */
  nomeLivre?: (nome: string) => void
  onEscolher: (p: Player) => void
  onClose: () => void
}) {
  const { data, nameOf } = useStore()
  const [busca, setBusca] = useState('')
  const ativas = useMemo(
    () => data.players.filter((p) => p.active).sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), 'pt-BR')),
    [data.players, nameOf],
  )
  const achadas = buscar(ativas, busca, perto)
  const livre = nomeLivre && busca.trim() ? validarNome(busca) : null
  return (
    <Modal title={titulo} onClose={onClose}>
      <div className="stack lista-pagina">
        {atual && (
          <p className="small muted" style={{ margin: 0 }}>
            Hoje está vinculado a <strong>{atual.name}</strong>. Escolha o cadastro certo:
          </p>
        )}
        <label className="field">
          <span>Procurar pelo nome</span>
          <input className="input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="nome, apelido…" />
        </label>
        {livre && 'nome' in livre && (
          <button className="btn ghost block" onClick={() => nomeLivre?.(livre.nome)}>
            ✍️ Adicionar só o nome “{livre.nome}”
          </button>
        )}
        <div className="stack" style={{ gap: 6 }}>
          {achadas.map((p) => {
            const ja = ocupadas.has(p.id)
            return (
              <button key={p.id} className="lista-escolha" disabled={ja} onClick={() => onEscolher(p)}>
                <Avatar player={p} size={32} />
                <span className="grow">
                  {nameOf(p.id)}
                  {p.nickname?.trim() && <span className="tiny muted"> · {p.name}</span>}
                </span>
                {ja && <span className="tiny muted nowrap">já na lista</span>}
              </button>
            )
          })}
          {achadas.length === 0 && <p className="small muted" style={{ margin: 0 }}>Ninguém com esse nome.</p>}
        </div>
      </div>
    </Modal>
  )
}

/** Vincula o nome digitado a um cadastro e guarda a grafia para a proxima vez. */
export function useVincular(lc: ListaCompleta, recarregar: () => Promise<void>, onToast: (m: string) => void) {
  const { repo, savePlayer, playerById } = useStore()
  const { ocupada, escrever } = useEscrita(recarregar, onToast)
  /** A atleta ja esta ativa noutra linha: a organizadora decide tirar a duplicada. */
  const [duplicada, setDuplicada] = useState<{ n: NomeNaLista; outra: NomeNaLista } | null>(null)

  async function vincular(n: NomeNaLista, p: Player): Promise<boolean> {
    const outra = lc.nomes.find((x) => !x.saiu_em && x.player_id === p.id && x.id !== n.id)
    if (outra) {
      setDuplicada({ n, outra })
      return false
    }
    const ok = await escrever(() => repo.mexerNoNome(n.id, { player_id: p.id }), 'Vinculado ✓')
    // o app aprende a grafia: na proxima lista ela vincula sozinha (se for de uma atleta so)
    if (ok && grafiaNova(n.nome, p)) savePlayer({ ...p, aliases: [...(p.aliases ?? []), n.nome] })
    // trocou de cadastro: o errado esquece essa grafia, senao a proxima lista vincularia nele de novo (dono, 18/11)
    const errada = ok && n.player_id && n.player_id !== p.id ? playerById(n.player_id) : undefined
    const alvo = normalizar(n.nome)
    if (errada?.aliases?.some((a) => normalizar(a) === alvo)) {
      savePlayer({ ...errada, aliases: errada.aliases.filter((a) => normalizar(a) !== alvo) })
    }
    return ok
  }

  const avisoDeDuplicada = duplicada && (
    <Modal title="Ela já está na lista" onClose={() => setDuplicada(null)}>
      <div className="stack lista-pagina">
        <p style={{ margin: 0 }}>
          {/* o nome do cadastro: as duas Bruna tem o mesmo apelido */}
          <strong>{(duplicada.outra.player_id && playerById(duplicada.outra.player_id)?.name) || duplicada.outra.nome}</strong> já está na
          lista (posição {posicaoDe(lc.nomes, duplicada.outra.id)}). Se “{duplicada.n.nome}” é ela, tire esta duplicada.
        </p>
        <button
          className="btn danger block"
          disabled={ocupada}
          onClick={async () => {
            const d = duplicada
            setDuplicada(null)
            await escrever(
              () => repo.mexerNoNome(d.n.id, { saiu_em: new Date().toISOString(), saiu_por: 'organizadora' }),
              'Duplicada tirada',
            )
          }}
        >
          Tirar a duplicada
        </button>
        <button className="btn ghost block" onClick={() => setDuplicada(null)}>Deixar como está</button>
      </div>
    </Modal>
  )

  return { vincular, ocupada, avisoDeDuplicada }
}

/** A compensacao da falta avisada pela lista: id fixo por lista e atleta. */
function useCompensarFaltaNaLista(lc: ListaCompleta) {
  const compensar = useCompensarFalta()
  const { data, deleteItemDaMensalidade } = useStore()
  // grava a compensacao e roda a escrita da lista; se o banco recusar, a compensacao sai de novo (sem credito fantasma)
  return async (playerId: string, tipo: 'credito' | 'checkin' | null, escrita: () => Promise<boolean>) => {
    const id = `falta:${lc.lista.id}:${playerId}`
    const tinha = data.mensalidadeItens.some((i) => i.id === id)
    if (tipo) compensar(playerId, tipo, dataDoPlay(lc.lista), id)
    const ok = await escrita()
    if (!ok && tipo && !tinha) deleteItemDaMensalidade(id)
    return ok
  }
}

/** A mensalista volta a jogar nesta lista: a compensacao da falta e a marca de substituta saem (lista e 💰 ja lancado). */
function useDesfazerFalta(lc: ListaCompleta) {
  const { data, repo, deleteItemDaMensalidade, saveCheckin } = useStore()
  const { marcar } = useVagaDeMensalista()
  return async (playerId: string) => {
    const falta = `falta:${lc.lista.id}:${playerId}`
    if (data.mensalidadeItens.some((i) => i.id === falta)) deleteItemDaMensalidade(falta)
    marcar(dataDoPlay(lc.lista), playerId, false)
    for (const x of lc.nomes.filter((x) => x.substitui === playerId)) await repo.mexerNoNome(x.id, { substitui: null }).catch(() => {})
    // o 💰 da substituta ja lancado deixa de ser "no lugar dela" (a metade para o caixa de eventos sai)
    const dias = new Set(data.checkinDias.filter((d) => d.date === dataDoPlay(lc.lista)).map((d) => d.id))
    for (const c of data.checkins.filter((c) => dias.has(c.dia_id) && c.substitui === playerId)) saveCheckin({ ...c, substitui: null })
  }
}

/** Tocar num nome (organizadora): vincular, trocar de lugar, garantir a vaga, tirar. */
export function OpcoesDoNome({
  n,
  lc,
  recarregar,
  onToast,
  onTrocar,
  onClose,
}: {
  n: NomeNaLista
  lc: ListaCompleta
  recarregar: () => Promise<void>
  onToast: (m: string) => void
  onTrocar: (n: NomeNaLista) => void
  onClose: () => void
}) {
  const { data, repo, nameOf, playerById } = useStore()
  const { ocupada, escrever } = useEscrita(recarregar, onToast)
  const { vincular, avisoDeDuplicada } = useVincular(lc, recarregar, onToast)
  const [tela, setTela] = useState<'menu' | 'outra' | 'nova' | 'tirar' | 'compensar' | 'vaga'>('menu')
  const compensarFalta = useCompensarFaltaNaLista(lc)
  const vagaDeMensalista = useVagaDeMensalista()
  // as respostas de antes da pergunta da vaga (avisou e a compensacao), gravadas so no fim
  const [respostas, setRespostas] = useState<{ avisou: boolean; tipo: 'credito' | 'checkin' | null }>({ avisou: false, tipo: null })
  const player = n.player_id ? playerById(n.player_id) : undefined
  const ativas = data.players.filter((p) => p.active)
  const sugestoes = n.player_id ? [] : sugestaoDeVinculo(n.nome, ativas).slice(0, 3)
  const ocupadas = new Set(lc.nomes.filter((x) => !x.saiu_em && x.player_id).map((x) => x.player_id as string))
  const posicao = posicaoDe(lc.nomes, n.id)
  const mensalista = ehMensalista(n, data, dataDoPlay(lc.lista))

  async function vincularEFechar(p: Player) {
    if (await vincular(n, p)) onClose()
  }

  async function tirar(avisou: boolean | null, vaga?: boolean) {
    // regra antiga (sem o script 45): a confirmada que sai com aviso deixa a 1a suplente marcada como substituta dela
    const ordem = ativosEmOrdem(lc.nomes)
    const entra = !vagaDeMensalista.tem && avisou && n.player_id && posicao <= lc.lista.vagas ? ordem[lc.lista.vagas] : undefined
    const ok = await escrever(async () => {
      await repo.mexerNoNome(n.id, { saiu_em: new Date().toISOString(), saiu_por: 'organizadora', avisou_24h: avisou })
      if (entra) await repo.mexerNoNome(entra.id, { substitui: n.player_id }).catch(() => {}) // sem o script 36: so nao liga
    }, `${player ? nameOf(player.id) : n.nome} saiu da lista`)
    if (ok && vaga !== undefined && n.player_id) vagaDeMensalista.marcar(dataDoPlay(lc.lista), n.player_id, vaga)
    if (ok) onClose()
    return ok
  }

  // depois das 24h (e da compensacao), com o script 45: "alguem vai jogar no lugar dela?"; sem ele, tira direto
  function depoisDasRespostas(avisou: boolean, tipo: 'credito' | 'checkin' | null) {
    if (vagaDeMensalista.tem && player) {
      setRespostas({ avisou, tipo })
      setTela('vaga')
    } else if (avisou && player) void compensarFalta(player.id, tipo, () => tirar(true)).catch((e) => onToast(mensagemDeErro(e)))
    else void tirar(avisou)
  }

  if (avisoDeDuplicada) return avisoDeDuplicada
  if (tela === 'outra') {
    return (
      <EscolherAtleta
        titulo={`Quem é “${n.nome}”?`}
        perto={n.nome}
        ocupadas={ocupadas}
        atual={player}
        onEscolher={(p) => void vincularEFechar(p)}
        onClose={() => setTela('menu')}
      />
    )
  }
  if (tela === 'nova') {
    return (
      <NovaAtleta
        nomeInicial={n.nome}
        acao="Cadastrar e vincular"
        onClose={() => setTela('menu')}
        onCriada={async (p) => {
          // o cadastro novo vai pela fila; o vinculo aponta para ele, entao grava ja
          try {
            await repo.savePlayer(p)
          } catch (e) {
            onToast(mensagemDeErro(e))
            return
          }
          await vincularEFechar(p)
        }}
      />
    )
  }
  if (tela === 'compensar' && player) {
    // FALTA AVISADA (dono, 07/11): R$ 25 de credito na proxima mensalidade ou um check-in a menos na deste ciclo
    return (
      <Modal title={`${nameOf(player.id)} avisou com 24h`} onClose={() => setTela('tirar')}>
        <div className="stack lista-pagina">
          <EscolherCompensacao playerId={player.id} dataDoPlay={dataDoPlay(lc.lista)} ocupada={ocupada} onEscolher={(t) => depoisDasRespostas(true, t)} />
        </div>
      </Modal>
    )
  }
  if (tela === 'vaga' && player) {
    const responder = async (vaga: boolean) => {
      try {
        if (respostas.avisou) await compensarFalta(player.id, respostas.tipo, () => tirar(true, vaga))
        else await tirar(false, vaga)
      } catch (e) {
        onToast(mensagemDeErro(e))
      }
    }
    return (
      <Modal title={`Tirar ${nameOf(player.id)}`} onClose={() => setTela('tirar')}>
        <div className="stack lista-pagina">
          <PerguntaDaVaga nome={nameOf(player.id)} ocupada={ocupada} onResposta={(v) => void responder(v)} />
        </div>
      </Modal>
    )
  }
  if (tela === 'tirar') {
    const faltam = horasAntesDoPlay(new Date().toISOString(), lc.lista.play_em)
    return (
      <Modal title={`Tirar ${player ? nameOf(player.id) : n.nome}?`} onClose={() => setTela('menu')}>
        <div className="stack lista-pagina">
          {mensalista ? (
            <>
              <p style={{ margin: 0 }}>
                <strong>Ela avisou com 24h de antecedência?</strong>
                <br />
                <span className="small muted">
                  {faltam >= 0 ? `Faltam ${plural(faltam, 'hora')} para o play.` : 'O play já começou.'} A resposta fica guardada
                  (vale para o crédito da mensalista).
                </span>
              </p>
              <button
                className="btn teal block"
                disabled={ocupada}
                // a compensacao so existe no Play de Todas, para quem tem cadastro (a ficha e da atleta)
                onClick={() => (LIGA.id === 'feminino' && player ? setTela('compensar') : depoisDasRespostas(true, null))}
              >
                Sim, avisou — tirar
              </button>
              <button className="btn danger block" disabled={ocupada} onClick={() => depoisDasRespostas(false, null)}>Não avisou — tirar</button>
            </>
          ) : (
            <>
              <p style={{ margin: 0 }}>
                {posicao <= lc.lista.vagas
                  ? 'A vaga vai para a próxima suplente.'
                  : 'Ela sai da fila de suplentes.'}
              </p>
              <button className="btn danger block" disabled={ocupada} onClick={() => void tirar(null)}>Tirar da lista</button>
            </>
          )}
          <button className="btn ghost block" onClick={() => setTela('menu')}>Cancelar</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={player ? nameOf(player.id) : n.nome} onClose={onClose}>
      <div className="stack lista-pagina">
        <p className="small muted" style={{ margin: 0 }}>
          {posicao}ª da lista · {ORIGEM[n.origem]} · entrou {quandoComData(n.entrou_em)}
        </p>
        {n.origem !== 'mensalista' && (
          <div className="vinculo-quadro">
            <span className="tiny muted">✍️ {n.origem === 'link' ? 'Ela escreveu' : 'Escrito na lista'}</span>
            <strong>“{n.nome}”</strong>
            <span className="tiny muted">🔗 Cadastro vinculado</span>
            {player ? (
              <span className="row" style={{ gap: 8 }}>
                <Avatar player={player} size={28} />
                <span className="grow">
                  <strong>{player.name}</strong>
                  {player.nickname?.trim() && <span className="tiny muted"> · {player.nickname}</span>}
                </span>
              </span>
            ) : (
              <span className="small muted">Nenhum ainda: escolha abaixo quem é.</span>
            )}
          </div>
        )}
        {!player && (
          <>
            <div className="section-title" style={{ margin: '4px 0 0' }}>Quem é?</div>
            {sugestoes.map((s) => (
              <button key={s.player.id} className="lista-escolha" disabled={ocupada} onClick={() => void vincularEFechar(s.player)}>
                <Avatar player={s.player} size={32} />
                <span className="grow">
                  É a <strong>{nameOf(s.player.id)}</strong>
                  {s.player.nickname?.trim() && <span className="tiny muted"> · {s.player.name}</span>}
                </span>
                {ocupadas.has(s.player.id) ? (
                  <span className="tiny muted nowrap">já na lista</span>
                ) : (
                  <span className="nowrap">✓</span>
                )}
              </button>
            ))}
            <div className="lista-acoes">
              <button className="btn ghost" onClick={() => setTela('outra')}>🔎 Outra…</button>
              <button className="btn ghost" onClick={() => setTela('nova')}>➕ Nova atleta</button>
            </div>
          </>
        )}
        <div className="lista-acoes">
          <button className="btn ghost" onClick={() => { onTrocar(n); onClose() }}>⇅ Trocar de lugar</button>
          {player && <button className="btn ghost" onClick={() => setTela('outra')}>🔁 Não é ela? Trocar</button>}
          {n.origem === 'organizadora' && !n.garantida && (
            <button
              className="btn ghost"
              disabled={ocupada}
              onClick={async () => {
                const ok = await escrever(
                  () => repo.mexerNoNome(n.id, { garantida: true, ordem: ordemParaGarantir(lc.nomes) }),
                  'Vaga garantida ⭐',
                )
                if (ok) onClose()
              }}
            >
              ⭐ Garantir vaga
            </button>
          )}
          {n.garantida && n.origem === 'organizadora' && (
            <button
              className="btn ghost"
              disabled={ocupada}
              onClick={async () => {
                // volta para o lugar da ordem de chegada, como se a estrela nunca tivesse existido
                const ok = await escrever(() => repo.mexerNoNome(n.id, { garantida: false, ordem: null }), 'Vaga garantida tirada')
                if (ok) onClose()
              }}
            >
              ☆ Tirar a vaga garantida
            </button>
          )}
          <button className="btn danger" onClick={() => setTela('tirar')}>✕ Tirar da lista</button>
        </div>
      </div>
    </Modal>
  )
}

/** "A decisao e sua": troca dois nomes de lugar. */
export function ConfirmarTroca({
  a,
  b,
  lc,
  recarregar,
  onToast,
  onClose,
}: {
  a: NomeNaLista
  b: NomeNaLista
  lc: ListaCompleta
  recarregar: () => Promise<void>
  onToast: (m: string) => void
  onClose: () => void
}) {
  const { data, repo, nameOf } = useStore()
  const { ocupada, escrever } = useEscrita(recarregar, onToast)
  const compensarFalta = useCompensarFaltaNaLista(lc)
  const desfazerFalta = useDesfazerFalta(lc)
  const vagaDeMensalista = useVagaDeMensalista()
  const [passo, setPasso] = useState<'confirmar' | 'avisou' | 'compensar' | 'vaga'>('confirmar')
  const [respostas, setRespostas] = useState<{ avisou: boolean; tipo: 'credito' | 'checkin' | null }>({ avisou: false, tipo: null })
  const nome = (n: NomeNaLista) => (n.player_id ? nameOf(n.player_id) : n.nome)
  const pa = posicaoDe(lc.nomes, a.id)
  const pb = posicaoDe(lc.nomes, b.id)
  const vagas = lc.lista.vagas
  const quando = dataDoPlay(lc.lista)
  const movidas: [NomeNaLista, number, number][] = [[a, pa, pb], [b, pb, pa]]
  // TROCAR DE LUGAR (dono, 07/11): a mensalista que sai das confirmadas e como a tirada -- pergunta as 24h
  const sai = LIGA.id === 'feminino' ? movidas.find(([n, de, para]) => de <= vagas && para > vagas && n.player_id && ehMensalista(n, data, quando))?.[0] : undefined
  const entra = sai ? (sai.id === a.id ? b : a) : undefined
  // e a que volta para as confirmadas: desfaz o aviso, a compensacao e a substituta
  const volta = movidas.find(([n, de, para]) => de > vagas && para <= vagas && n.player_id && n.avisou_24h !== null)?.[0]

  async function trocar(avisou: boolean | null, vaga?: boolean) {
    const ok = await escrever(async () => {
      await repo.trocarNaLista(a.id, b.id)
      if (sai) {
        // ela nao vem: sai da lista, como no Tirar (Ingryd, 30/11: ficava como 1a suplente e subia sozinha se alguem saisse)
        await repo.mexerNoNome(sai.id, { avisou_24h: avisou, saiu_em: new Date().toISOString(), saiu_por: 'organizadora' })
        // regra antiga (sem o script 45): quem sobe fica marcada como substituta
        if (!vagaDeMensalista.tem && avisou && entra) await repo.mexerNoNome(entra.id, { substitui: sai.player_id }).catch(() => {})
      }
      if (volta?.player_id) {
        await repo.mexerNoNome(volta.id, { avisou_24h: null })
        await desfazerFalta(volta.player_id)
      }
    }, 'Trocadas ⇅')
    if (ok && sai?.player_id && vaga !== undefined) vagaDeMensalista.marcar(quando, sai.player_id, vaga)
    if (ok) onClose()
    return ok
  }

  function depoisDasRespostas(avisou: boolean, tipo: 'credito' | 'checkin' | null) {
    if (vagaDeMensalista.tem) {
      setRespostas({ avisou, tipo })
      setPasso('vaga')
    } else if (avisou && sai?.player_id) compensarFalta(sai.player_id, tipo, () => trocar(true)).catch((e) => onToast(mensagemDeErro(e)))
    else void trocar(avisou)
  }

  if (sai && sai.player_id && passo === 'vaga') {
    const pid = sai.player_id
    const responder = (vaga: boolean) =>
      (respostas.avisou ? compensarFalta(pid, respostas.tipo, () => trocar(true, vaga)) : trocar(false, vaga)).catch((e) => onToast(mensagemDeErro(e)))
    return (
      <Modal title={`${nome(sai)} sai das confirmadas`} onClose={() => setPasso('avisou')}>
        <div className="stack lista-pagina">
          <PerguntaDaVaga nome={nome(sai)} ocupada={ocupada} onResposta={(v) => void responder(v)} />
        </div>
      </Modal>
    )
  }

  if (sai && passo === 'avisou') {
    return (
      <Modal title={`${nome(sai)} sai das confirmadas`} onClose={() => setPasso('confirmar')}>
        <div className="stack lista-pagina">
          <p style={{ margin: 0 }}><strong>Ela avisou com 24h de antecedência?</strong></p>
          <button className="btn teal block" disabled={ocupada} onClick={() => setPasso('compensar')}>Sim, avisou — trocar</button>
          <button className="btn danger block" disabled={ocupada} onClick={() => depoisDasRespostas(false, null)}>Não avisou — trocar</button>
          <button className="btn ghost block" onClick={() => setPasso('confirmar')}>Voltar</button>
        </div>
      </Modal>
    )
  }
  if (sai && sai.player_id && passo === 'compensar') {
    const pid = sai.player_id
    return (
      <Modal title={`${nome(sai)} avisou com 24h`} onClose={() => setPasso('avisou')}>
        <div className="stack lista-pagina">
          <EscolherCompensacao
            playerId={pid}
            dataDoPlay={quando}
            ocupada={ocupada}
            onEscolher={(t) => depoisDasRespostas(true, t)}
          />
          {entra && !vagaDeMensalista.tem && <span className="hint">{nome(entra)} fica marcada como substituta dela (no 💰).</span>}
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Trocar de lugar" onClose={onClose}>
      <div className="stack lista-pagina">
        <p style={{ margin: 0 }}>
          {sai && entra ? (
            <>
              <strong>{nome(entra)}</strong> fica com a posição {sai.id === a.id ? pa : pb} e <strong>{nome(sai)}</strong>, mensalista, sai da lista (não fica
              de suplente). Antes vem a pergunta das 24h.
            </>
          ) : (
            <>A decisão é sua: <strong>{nome(a)}</strong> vai para a posição {pb} e <strong>{nome(b)}</strong> para a {pa}.</>
          )}
          {volta && <> <strong>{nome(volta)}</strong> volta para as confirmadas: o aviso e a compensação dela são desfeitos.</>}
        </p>
        <button className="btn purple block" disabled={ocupada} onClick={() => (sai ? setPasso('avisou') : void trocar(null))}>
          Trocar
        </button>
        <button className="btn ghost block" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  )
}

/** Quem saiu: hora, quem tirou, quantas horas antes do play e o "avisou 24h". */
export function Sairam({ lc }: { lc: ListaCompleta }) {
  const { nameOf } = useStore()
  const sairam = lc.nomes
    .filter((n) => n.saiu_em)
    .sort((a, b) => (b.saiu_em as string).localeCompare(a.saiu_em as string))
  if (sairam.length === 0) return null
  return (
    <details className="card">
      <summary className="section-title lista-resumo">↩️ Saíram ({sairam.length})</summary>
      <div className="stack" style={{ gap: 8 }}>
        {sairam.map((n) => (
          <div key={n.id} className="small" style={{ borderBottom: '1px solid var(--sep)', paddingBottom: 6 }}>
            <strong>{n.player_id ? nameOf(n.player_id) : n.nome}</strong>
            {n.origem === 'mensalista' && ' 📅'}
            <div className="tiny muted">
              saiu {quandoComData(n.saiu_em as string)} · {n.saiu_por === 'atleta' ? 'ela mesma, pelo link' : 'tirada pela organização'} ·{' '}
              {plural(Math.max(0, horasAntesDoPlay(n.saiu_em as string, lc.lista.play_em)), 'hora')} antes do play
              {n.avisou_24h !== null && <> · avisou com 24h: <strong>{n.avisou_24h ? 'sim' : 'não'}</strong></>}
            </div>
          </div>
        ))}
      </div>
    </details>
  )
}

/** Adicionar a mao: do cadastro ou so o nome. Entra no fim da fila. */
export function AdicionarNaLista({
  lc,
  recarregar,
  onToast,
  onClose,
}: {
  lc: ListaCompleta
  recarregar: () => Promise<void>
  onToast: (m: string) => void
  onClose: () => void
}) {
  const { repo, data } = useStore()
  const { escrever } = useEscrita(recarregar, onToast)
  const desfazerFalta = useDesfazerFalta(lc)
  const ocupadas = new Set(ativosEmOrdem(lc.nomes).flatMap((x) => (x.player_id ? [x.player_id] : [])))
  async function incluir(nome: string, player_id: string | null) {
    // mensalista que ficou em dia DEPOIS de a lista ser criada entra garantida, na vez das mensalistas (nao no fim como suplente)
    const p = player_id ? data.players.find((x) => x.id === player_id) : undefined
    const emDia = !!p && categoriaDe(p) === 'mensalista' && emDiaNaData(data, p, dataDoPlay(lc.lista))
    // voltou depois de sair (Tirar ou Trocar de lugar): a compensacao da falta e a substituta sao desfeitas
    const voltou = !!player_id && lc.nomes.some((x) => x.player_id === player_id && x.saiu_em)
    const ok = await escrever(
      async () => {
        await repo.incluirNaLista([emDia
          ? { lista_id: lc.lista.id, nome, player_id, origem: 'mensalista', garantida: true, ordem: ordemParaGarantir(lc.nomes) }
          : { lista_id: lc.lista.id, nome, player_id, origem: 'organizadora', garantida: false, ordem: null }])
        if (voltou && player_id) await desfazerFalta(player_id)
      },
      emDia ? 'Mensalista em dia: entrou com a vaga garantida' : 'Adicionada no fim da lista',
    )
    if (ok) onClose()
  }
  return (
    <EscolherAtleta
      titulo="➕ Adicionar à lista"
      ocupadas={ocupadas}
      nomeLivre={(nome) => void incluir(nome, null)}
      onEscolher={(p) => void incluir(p.name, p.id)}
      onClose={onClose}
    />
  )
}

/** "Apagar esta lista?" (D39): os avisos, um so passo, sem digitar. Espera o banco; erro deixa a janela aberta. */
/** Quem tem cadastro na lista (ativa ou que saiu): o 💰 so lanca para elas. */
export const cadastrosDaLista = (lc: ListaCompleta) => lc.nomes.flatMap((n) => (n.player_id ? [n.player_id] : []))

/** Grava o desfazer pela fila da store (nunca recusada pelo banco): cadastros, lancamentos soltos e os dias. */
export function aplicarDesfazer(store: ReturnType<typeof useStore>, d: Desfazer) {
  for (const p of d.players) store.savePlayer(p)
  const dosDias = new Set(store.data.checkins.filter((c) => d.dias.includes(c.dia_id)).map((c) => c.id))
  for (const id of d.checkins) if (!dosDias.has(id)) store.deleteCheckin(id)
  // o dia leva junto os lancamentos e pagamentos dele (cascata no banco e na store)
  for (const id of d.dias) store.deleteCheckinDia(id)
  for (const id of d.itens ?? []) store.deleteItemDaMensalidade(id)
  for (const id of d.acertos ?? []) store.deleteAcerto(id)
  for (const id of d.vagas ?? []) store.deleteVaga(id)
}

/**
 * Apaga a lista (D39) e desfaz o 💰 dela. `antes`: o que roda antes de apagar
 * (apagar o play junto: soltar o vinculo, senao o banco recusa).
 */
export async function apagarListaComTudo(store: ReturnType<typeof useStore>, lc: ListaCompleta, antes?: () => Promise<void>) {
  const desfazer = lancadosPelaLista(store.data, { ...lc.lista, session_id: null }, cadastrosDaLista(lc))
  await antes?.()
  await store.repo.apagarLista(lc.lista.id)
  aplicarDesfazer(store, desfazer)
  // D41: os nomes ficam neste celular por 30 minutos, para a lista refeita (lista sem nomes: nao sobra a copia de antes)
  const copia = copiaDaApagada(lc.lista, lc.nomes, new Date())
  if (copia) guardarCopiaDaApagada(copia)
  else esquecerCopiaDaApagada()
}

export function ApagarLista({ lc, onApagou, onClose }: { lc: ListaCompleta; onApagou: () => void; onClose: () => void }) {
  const store = useStore()
  const { repo } = store
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const financeiro = avisoDoFinanceiro(store.data, lancadosPelaLista(store.data, lc.lista, cadastrosDaLista(lc)), true)
  async function apagar() {
    setBusy(true)
    setErro('')
    try {
      await apagarListaComTudo(store, lc)
      onApagou()
    } catch (e) {
      console.warn('não consegui apagar a lista:', e)
      // a resposta pode ter se perdido com a lista ja apagada, ou outro celular montou o play
      const atual = await repo.carregarLista({ id: lc.lista.id }).catch(() => undefined)
      if (atual === null) {
        // apagou mesmo: desfaz o 💰 e guarda a copia como no caminho certo
        aplicarDesfazer(store, lancadosPelaLista(store.data, lc.lista, cadastrosDaLista(lc)))
        const copia = copiaDaApagada(lc.lista, lc.nomes, new Date())
        if (copia) guardarCopiaDaApagada(copia)
        return onApagou()
      }
      setErro(atual?.lista.session_id ? 'Esta lista já virou play e não pode ser apagada.' : 'Não consegui apagar agora. Confira a internet e tente de novo.')
      setBusy(false)
    }
  }
  return (
    <Modal title="Apagar esta lista?" onClose={onClose}>
      <div className="stack lista-pagina">
        <p className="small muted" style={{ margin: '-6px 0 0', overflowWrap: 'anywhere' }}>
          {lc.lista.titulo} · {quandoComData(lc.lista.play_em)}
        </p>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {/* o 💰 entra antes do "Não dá para desfazer", que fecha a lista */}
          {avisosAoApagar(lc.nomes).flatMap((a, i, xs) => (i === xs.length - 1 && financeiro ? [financeiro, a] : [a])).map((a) => <li key={a}>{a}</li>)}
        </ul>
        {erro && <div className="banner err" style={{ margin: 0 }}>{erro}</div>}
        <button className="btn danger block" disabled={busy} onClick={() => void apagar()}>
          {busy ? 'Apagando…' : '🗑️ Apagar lista'}
        </button>
        <button className="btn ghost block" disabled={busy} onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  )
}
