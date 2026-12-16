import { subirAoConteudo } from '../lib/rolagem'
import { Sorteador } from '../components/Sorteador'
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import CampoDeBusca from '../components/CampoDeBusca'
import { useVoltar } from '../lib/voltar'
import { LIGA, URL_DO_LOGO } from '../liga'
import { cabeMensalista } from '../lib/vagasDeMensalista'

/** O app do Play Mista (homens e mulheres dos dois campeonatos). */
const EH_MISTO = LIGA.id === 'misto'
import { AvisoDoBanco } from '../components/AvisoDoBanco'
import CriarLista, { MensagemDoLink } from '../components/CriarLista'
import CartaoDoMomento from '../components/CartaoDoMomento'
import { situacaoDoPlay } from '../lib/momentoDaInicio'
import type { Montagem } from './ListaDePresenca'
import { dataDoPlay, type Lista, type ListaCompleta } from '../lib/listaDePresenca'
import { avisoDoFinanceiro, desfazerDoPlay, diaParaLigar } from '../lib/pagamentoNaLista'
import { adiarPlay, podeAdiar } from '../lib/adiarPlay'
import { aplicarDesfazer, apagarListaComTudo, cadastrosDaLista, mensagemDeErro } from '../components/GestaoDaLista'
import { TEM_LISTA } from '../lib/useLista'
import DuplasFixasNaCriacao from '../components/DuplasFixasNaCriacao'
import {
  dividirDuplasEmCategorias,
  filaDeDuplas,
  manterDuplas,
  montarDuplasPorNivel,
  moverDupla,
  partidasEntreDuplas,
  trocarNasDuplas,
} from '../lib/duplasFixas'
import ClassificacaoDosGrupos from '../components/ClassificacaoDosGrupos'
import DesempateEmQuadra from '../components/DesempateEmQuadra'
import DivisaoDoCampeonato from '../components/DivisaoDoCampeonato'
import { NomesDaDupla } from '../components/NomeClicavel'
import {
  PONTUACAO_PADRAO,
  aplicarMovidasNoCampeonato,
  lugaresNoCampeonato,
  categoriaDaJogadora,
  categoriaDaPartida,
  categoriasDoPlay,
  classificacaoDasDuplasFixas,
  nomeDaCategoria,
  filaDasDuplasFixas,
  refazerDuplasFixas,
  colocacoesDaCategoria,
  duosDaCategoria,
  pontosDeColocacao,
  dividirEmCategorias,
  esperamOTerceiroLugar,
  estimativaDaNoite,
  montarCategorias,
} from '../lib/campeonato'
import ImportarLista from '../components/ImportarLista'
import NovaAtleta from '../components/NovaAtleta'
import NivelDaNovata from '../components/NivelDaNovata'
import { Avatar, Empty, Modal, Stepper, atrasoDoSurge, baixarOuCompartilhar, shareOrCopy } from '../components/ui'
import {
  duplasDaFase2,
  aplicarAjustesDeGrupo,
  formarGrupos,
  formarGruposMistos,
  grupoMisto,
  type Generos,
  gerarFila,
  nomeDaRodada,
  rodadaDoMataMata,
  type PlannedMatch,
  jogadorasDaPartida,
  ordemDeEspera,
  jogosDoRodizio,
  gruposRecomendados,
  melhoresTamanhos,
  gruposQueRepetem,
  podeRepetirRodizio,
  vezesDoRodizio,
  parceirasDoRodizio,
  repeticoesPorJogadora,
  partidasDoRodizio,
  quadrasSimultaneas,
  planToMatches,
  refazerFila,
  pendentesPelaAtrasada,
} from '../lib/pairing'
import { normalizar } from '../lib/roster'
import { dayRankingText, scheduleText } from '../lib/share'
import { isPlayed, matchPoints } from '../lib/scoring'
import {
  loadAusentes,
  loadFins,
  loadInicios,
  saveAusentes,
  saveFins,
  saveInicios,
  type Horarios,
} from '../lib/emQuadra'
import {
  aplicarBye,
  buildHistory,
  computeStats,
  type CriterioDoDia,
  type DuplaDoDia,
  DUPLAS_NO_PODIO,
  FORCA_PADRAO,
  pairKey,
  playedMatches,
  type PlayerStat,
  pontosDeBye,
  rankDuplasDoDia,
  rankPlayers,
  ratings,
  aplicarColocacao,
  computeStatsComPontos,
  fecharPausa,
  mediaDaForca,
  novatas,
  pausaAberta,
} from '../lib/stats'
import { buildDayPoster, buildDayPosterGrupos, buildPosterComFoto, type PosterRow } from '../lib/poster'
import { BotoesDeFoto } from '../components/BotoesDeFoto'
import type { Enquadre } from '../lib/enquadre'
import {
  MODOS,
  REGRA_PADRAO,
  TIES,
  escreverRegra,
  explicarRegra,
  decidiuNoTie,
  explicarGamesInvalido,
  explicarTieInvalido,
  gamesDoPerdedor,
  gamesDoVencedor,
  placarDoTie,
  placarDeGamesValido,
  pontosDoPerdedorNoTie,
  tieValido,
  lerRegra,
  type Modo,
  type Regra,
  type Tie,
} from '../lib/desempate'
import { ajusteDeEntrosamento, avaliacaoCurta, emAvaliacao, forcaDaDupla, forcaDeDuplas, nivelDeForca, notaDeForca } from '../lib/forca'
import { OPCOES_DE_FASE, resumoDaFase } from '../lib/desempate'
import {
  CATEGORIAS,
  categoriaDe,
  confirmarPagamento,
  consumirAvulsos,
  situacaoDoAtleta,
  type Categoria,
} from '../lib/mensalidade'
import { emDiaNaData } from '../lib/fichaDaMensalidade'
import { EscolherCompensacao, useCompensarFalta } from '../components/FichaDaMensalidade'
import { PerguntaDaVaga, useVagaDeMensalista } from '../components/VagaDeMensalista'
import { diaDoPlay, diaJaExiste, pendentesNoPlay, prepararPagamento, saiuSemJogar } from '../lib/pagamentoNaLista'
import { formatarReais, lerValor } from '../lib/checkins'
import { selosDosPlays } from '../lib/selos'
import { computeStreaks, contaFalta, contaNoStatus, empatesNoPodio, MAX_STREAK, mesFechado, podiosDoDia, streakLevel, vagasDoPodio } from '../lib/streaks'
import { desempatesDoGrupo, ordenarComDesempates, partidasDoConfronto } from '../lib/desempateDoDia'
import { chavesDoPlay, formatarMinutos, horaLocal, horarioDaNoite, minutosDaPartida, quadrasDaCategoriaAgora, regrasDoPlay, restanteDaNoite as contaDoRestante, resumoAoVivo, ritmoDaNoite } from '../lib/previsaoDaNoite'
import { useWakeLock } from '../lib/wakelock'
import { useStore } from '../lib/store'
import { planoDoRefazer } from '../lib/fila'
import { estadoDasQuadras, quadrasAbertas } from '../lib/quadras'
import { filaDosGruposArrumados, moverNoRascunho, problemasDaFila } from '../lib/arrumarGrupos'
import { hasSupabase, supabase } from '../lib/supabase'
import { avisosDoBanco } from '../data/supabaseRepo'
import {
  type DesempateDeGrupo,
  type EventoDoPlay,
  dateLabel,
  monthLabel,
  monthOf,
  plural,
  todayISO,
  uid,
  type Match,
  type PlayFormat,
  type Player,
  type PlaySession,
} from '../lib/types'
import { ClassificacaoEmLista, PodioDoRecorte } from './Ranking'
import PainelDaNoite, { AguardandoInicio, AoVivo } from '../components/PainelDaNoite'

/** Os formatos, na ordem em que fazem sentido escolher. */
/** O formato escolhido na tela: o campeonato e um `grupos-duplas` com categorias. */
type FormatoDaTela = PlayFormat | 'campeonato' | 'duplas-fixas'

const FORMATOS: { valor: FormatoDaTela; rotulo: string; explica: string }[] = [
  {
    valor: 'todas',
    rotulo: '🔁 Todas com todas',
    explica: 'cada uma faz dupla com cada uma das outras, exatamente uma vez',
  },
  {
    valor: 'grupos-duplas',
    rotulo: '🤝 Grupos + duplas',
    explica: 'rodízio dentro do grupo, depois dupla fixa por colocação e mata-mata',
  },
  {
    valor: 'campeonato',
    rotulo: '🏆 Campeonato',
    explica: 'categorias por nível (A, B, C…), grupos em cada uma, duplas fixas e mata-mata, com pódio por categoria',
  },
  {
    valor: 'duplas-fixas',
    rotulo: '🔗 Duplas fixas',
    explica: 'a dupla joga a noite toda junta: categorias por força, todas contra todas e mata-mata',
  },
  {
    valor: 'grupos',
    rotulo: '👥 Em grupos',
    explica: 'o mesmo rodízio dentro de cada grupo, e cada grupo tem o seu pódio',
  },
]

export default function Play({
  onToast,
  abrir,
  onAbriu,
  montar,
  onMontou,
  onAbrirLista,
}: {
  onToast: (m: string) => void
  abrir?: string | null
  onAbriu?: () => void
  /** Montar o play a partir da lista de presenca (as confirmadas ja marcadas). */
  montar?: Montagem | null
  onMontou?: () => void
  onAbrirLista?: (codigo: string) => void
}) {
  const { data, repo, canEdit, saveCheckinDia } = useStore()
  const [openId, setOpenId] = useState<string | null>(null)
  /** A lista de onde este Novo Play esta sendo montado. */
  const [daLista, setDaLista] = useState<Montagem | null>(null)
  const [criandoLista, setCriandoLista] = useState(false)
  /** Lista recem-criada: mostra o link e a mensagem do WhatsApp. */
  const [criada, setCriada] = useState<Lista | null>(null)

  useEffect(() => {
    if (!montar) return
    setDaLista(montar)
    setOpenId(null)
    setCriandoLista(false)
    setCreating({ title: montar.lista.titulo, date: dataDoPlay(montar.lista) })
    onMontou?.()
  }, [montar, onMontou])

  // veio da tela inicial pedindo para abrir um play especifico
  useEffect(() => {
    if (abrir) {
      setOpenId(abrir)
      onAbriu?.()
    }
  }, [abrir, onAbriu])
  const [creating, setCreating] = useState<Partial<PlaySession> | null>(null)

  const sessions = useMemo(
    () => [...data.sessions].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [data.sessions],
  )

  const open = sessions.find((s) => s.id === openId) ?? null
  // o voltar do celular, com um play aberto, volta para a lista de plays (08/11)
  useVoltar(open !== null, () => setOpenId(null))

  if (criandoLista) {
    return (
      <CriarLista
        onCancel={() => setCriandoLista(false)}
        onPronta={(l) => { setCriandoLista(false); setCreating(null); setCriada(l) }}
        onToast={onToast}
      />
    )
  }

  const mensagemDaCriada = criada && (
    <MensagemDoLink
      lista={criada}
      titulo="✅ Lista criada"
      onClose={() => setCriada(null)}
      onAbrir={onAbrirLista ? () => { setCriada(null); onAbrirLista(criada.codigo) } : undefined}
      onToast={onToast}
    />
  )

  if (creating) {
    return (
      <NewPlay
        preset={creating}
        daLista={daLista?.ids}
        onCriarLista={TEM_LISTA && canEdit && !daLista && !creating.id ? () => setCriandoLista(true) : undefined}
        onCancel={() => { setCreating(null); setDaLista(null) }}
        onCreated={(id) => {
          // a lista guarda de qual play ela virou (serve ao financeiro)
          if (daLista) {
            const l = daLista.lista
            // o dia de check-in criado pelo 💰 da lista antes do play passa a ser deste play
            const dia = diaParaLigar(data, l, id)
            if (dia) saveCheckinDia(dia)
            void repo.carregarLista({ id: l.id })
              .then((atual) => repo.salvarLista({ ...(atual?.lista ?? l), fechada: true, session_id: id }))
              .catch(() => onToast('O play foi criado, mas a lista não guardou o vínculo com ele'))
          }
          setDaLista(null)
          setCreating(null)
          setOpenId(id)
        }}
        onToast={onToast}
      />
    )
  }

  if (open) {
    return (
      <PlayDetail
        session={open}
        onBack={() => setOpenId(null)}
        // reconfigurar: a tela de criar no lugar do play (o openId fica, e o Cancelar volta para ele)
        onReconfigurar={() => setCreating(open)}
        onToast={onToast}
      />
    )
  }

  return (
    <>
      {/* o mesmo cartao da tela inicial (o "📋 Listas de presença" saiu: o cartao ja leva a lista, dono 06/11) */}
      <CartaoDoMomento onAbrirPlay={setOpenId} onAbrirLista={onAbrirLista ?? (() => {})} />
      <PlayList sessions={sessions} onOpen={setOpenId} onNew={() => setCreating({})} />
      {mensagemDaCriada}
    </>
  )
}

/* ------------------------------------------------------------------ lista */

function PlayList({
  sessions,
  onOpen,
  onNew,
}: {
  sessions: PlaySession[]
  onOpen: (id: string) => void
  onNew: () => void
}) {
  const { data, canEdit } = useStore()
  const [apagando, setApagando] = useState<PlaySession | null>(null)
  const selos = selosDosPlays(data)
  // por mes, do mais novo ao mais antigo (a lista ja vem ordenada)
  const porMes: [string, PlaySession[]][] = []
  for (const s of sessions) {
    const mes = s.date.slice(0, 7)
    const ultimo = porMes[porMes.length - 1]
    if (ultimo && ultimo[0] === mes) ultimo[1].push(s)
    else porMes.push([mes, [s]])
  }
  return (
    <>
      <div className="ini-sec">
        <h2>Plays</h2>
        {canEdit && (
          <button className="pl-novo" onClick={onNew}>
            <span aria-hidden="true">＋</span> Novo play
          </button>
        )}
      </div>
      <AvisoDoBanco />
      {sessions.length === 0 ? (
        <div className="ini-grupo" style={{ padding: 14 }}>
          <Empty>Nenhum play ainda. Crie o primeiro e o app monta as duplas pra você.</Empty>
        </div>
      ) : (
        porMes.map(([mes, lista]) => (
          <Fragment key={mes}>
            <div className="ini-cap">{monthLabel(mes)}</div>
            <div className="ini-grupo">
              {lista.map((s) => (
                <LinhaDoPlay
                  key={s.id}
                  s={s}
                  ms={data.matches.filter((m) => m.session_id === s.id)}
                  selo={selos.get(s.id)}
                  podeApagar={canEdit}
                  onOpen={() => onOpen(s.id)}
                  onApagar={() => setApagando(s)}
                />
              ))}
            </div>
          </Fragment>
        ))
      )}
      {canEdit && sessions.length > 0 && <div className="ini-legenda">Deslize um play para a esquerda para apagar.</div>}
      {apagando && <ConfirmarExclusao session={apagando} onClose={() => setApagando(null)} />}
    </>
  )
}

const LARGURA_DO_APAGAR = 88

/**
 * Uma linha da lista de plays. A organizadora desliza para a esquerda e aparece o "Apagar" (como no iPhone):
 * a lixeira de cada linha saiu da tela. A atleta so abre. Interrompivel: o dedo segura a linha 1:1 e, ao soltar,
 * ela assenta aberta ou fechada.
 */
function LinhaDoPlay({
  s,
  ms,
  selo,
  podeApagar,
  onOpen,
  onApagar,
}: {
  s: PlaySession
  ms: Match[]
  selo: ReturnType<typeof selosDosPlays> extends Map<string, infer V> ? V | undefined : never
  podeApagar: boolean
  onOpen: () => void
  onApagar: () => void
}) {
  const done = ms.filter(isPlayed).length
  const [x, setX] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const gesto = useRef<{ sx: number; sy: number; base: number; horizontal: boolean | null } | null>(null)
  const moveu = useRef(false)
  const aberta = x < 0

  const aoSoltar = () => {
    const g = gesto.current
    gesto.current = null
    if (!g?.horizontal) return
    setArrastando(false)
    setX((atual) => (atual < -LARGURA_DO_APAGAR / 2 ? -LARGURA_DO_APAGAR : 0))
  }
  const porDesliza = podeApagar
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
          gesto.current = { sx: e.clientX, sy: e.clientY, base: x, horizontal: null }
          moveu.current = false
        },
        onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
          const g = gesto.current
          if (!g) return
          const dx = e.clientX - g.sx
          const dy = e.clientY - g.sy
          if (g.horizontal === null) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
            g.horizontal = Math.abs(dx) > Math.abs(dy)
            if (g.horizontal) {
              setArrastando(true)
              try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* segue sem captura */ }
            }
          }
          if (!g.horizontal) return
          moveu.current = true
          setX(Math.max(-LARGURA_DO_APAGAR, Math.min(0, g.base + dx)))
        },
        onPointerUp: aoSoltar,
        onPointerCancel: aoSoltar,
      }
    : {}

  return (
    <div className={`pl-desliza${aberta ? ' aberta' : ''}`}>
      {podeApagar && (
        <button className="pl-apagar" aria-label={`Apagar ${s.title}`} tabIndex={aberta ? 0 : -1} onClick={onApagar}>
          <span aria-hidden="true">🗑</span>Apagar
        </button>
      )}
      <div
        className="ini-linha ini-chev pl-linha"
        role="button"
        tabIndex={0}
        style={{ transform: x ? `translateX(${x}px)` : undefined, transition: arrastando ? 'none' : undefined }}
        onClick={() => {
          // o toque que fecha a linha aberta ou que veio depois de arrastar nao abre o play
          if (moveu.current) { moveu.current = false; return }
          if (aberta) { setX(0); return }
          onOpen()
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
        {...porDesliza}
      >
        <div className="g">
          <b>
            <span className="ellipsis" style={{ maxWidth: '100%' }}>{s.title}</span>
            <BadgeDoPlay s={s} matches={ms} />
          </b>
          <span className="sub">
            {dateLabel(s.date)} · {s.player_ids.length} jogadoras · {done === ms.length ? ms.length : `${done}/${ms.length}`} partidas
          </span>
          {(selo || s.ranked === false || !contaNoStatus(s)) && (
            // avulso e sem 🔥 descem para ca: no titulo espremiam o nome do play ate sumir
            <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
              {selo && <span className="tiny nowrap" style={{ fontWeight: 800 }} title="Força média de quem jogou, com a força do dia">💪 {selo.forca}</span>}
              {selo?.selo && <span className="selo-do-play" style={{ marginTop: 0 }}>{selo.selo.emoji} {selo.selo.nome}</span>}
              {s.ranked === false && <span className="badge avulso">avulso</span>}
              {!contaNoStatus(s) && <span className="badge avulso">sem 🔥</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Mudar, com o play ja montado, se ele vale para o mes e se mexe no status (o
 * campeonato que virou play de aniversario). Grava so a coluna mexida.
 */
/** 📅 Escolher o dia novo do play adiado: as atletas, a fila, os grupos e o que ja foi pago ficam como estao. */
function AdiarPlay({ dataAtual, onAdiar, onClose }: { dataAtual: string; onAdiar: (d: string) => void; onClose: () => void }) {
  const umaSemana = new Date(`${dataAtual}T12:00:00`)
  umaSemana.setDate(umaSemana.getDate() + 7)
  const [nova, setNova] = useState(umaSemana.toISOString().slice(0, 10))
  const valida = nova > dataAtual
  return (
    <Modal title="📅 Adiar o play" onClose={onClose}>
      <div className="stack">
        <p className="small muted" style={{ margin: 0 }}>
          O play de {dateLabel(dataAtual)} vai para outro dia com tudo o que já foi montado: quem joga, grupos, fila e
          os pagamentos já lançados para ele.
        </p>
        <label className="field">
          <span>Novo dia do play</span>
          <input type="date" value={nova} min={dataAtual} onChange={(e) => setNova(e.target.value)} />
        </label>
        {!valida && <span className="hint aviso">A data nova precisa ser depois de {dateLabel(dataAtual)}.</span>}
        <button className="btn pink block" disabled={!valida} onClick={() => onAdiar(nova)}>
          📅 Adiar para {valida ? dateLabel(nova) : '…'}
        </button>
      </div>
    </Modal>
  )
}

/** O texto da opcao "Conta falta" (separada do status desde 16/11). */
function textoDaFalta(conta: boolean, status: boolean): string {
  return conta
    ? `quem não vier leva falta: da 2ª seguida a força cai${status ? ' e perde a sequência 🔥' : ''}`
    : 'quem não vier não leva falta (nem na força, nem no 🔥); quem vier zera as faltas dela'
}

function OpcoesDoPlay({ session }: { session: PlaySession }) {
  const { mesclarNoPlay } = useStore()
  const vale = session.ranked !== false
  const status = contaNoStatus(session)
  const falta = contaFalta(session)
  return (
    <details className="card">
      <summary className="small" style={{ fontWeight: 700, cursor: 'pointer' }}>
        ⚙️ Vale para o mês, para o 🔥 e conta falta?
      </summary>
      <div className="stack" style={{ marginTop: 10 }}>
        <label className={`toggle-card row${vale ? '' : ' avulso'}`} style={{ gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={vale}
            onChange={(e) => mesclarNoPlay(session.id, { campo: 'ranked', valor: e.target.checked })}
          />
          <span className="grow">
            <strong>{vale ? '🏆 Vale para o ranking do mês' : '🎈 Play avulso'}</strong>
            <span className="hint" style={{ marginTop: 2 }}>
              {vale ? 'os pontos entram no ranking do mês' : 'não soma pontos no ranking do mês'}
            </span>
          </span>
        </label>
        <label className={`toggle-card row${status ? '' : ' avulso'}`} style={{ gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={status}
            onChange={(e) => mesclarNoPlay(session.id, { campo: 'conta_status', valor: e.target.checked })}
          />
          <span className="grow">
            <strong>{status ? '🔥 Conta no status' : '🧊 Play sem status'}</strong>
            <span className="hint" style={{ marginTop: 2 }}>
              {status
                ? 'o pódio soma 🔥; quem joga e fica fora do pódio perde a sequência'
                : 'o 🔥 fica como está: quem subir ao pódio não soma, e quem ficar fora não perde'}
            </span>
          </span>
        </label>
        <label className={`toggle-card row${falta ? '' : ' avulso'}`} style={{ gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={falta}
            onChange={(e) => mesclarNoPlay(session.id, { campo: 'conta_falta', valor: e.target.checked })}
          />
          <span className="grow">
            <strong>{falta ? '📉 Conta falta' : '🙈 Não conta falta'}</strong>
            <span className="hint" style={{ marginTop: 2 }}>{textoDaFalta(falta, status)}</span>
          </span>
        </label>
      </div>
    </details>
  )
}

/**
 * Apagar um play tira os pontos das meninas do ranking do mes e pode derrubar
 * sequencias, entao nao basta um "ok": tem que escrever APAGAR.
 */
function ConfirmarExclusao({ session, onClose }: { session: PlaySession; onClose: () => void }) {
  const store = useStore()
  const { data, nameOf, deleteSession, repo } = store
  const [texto, setTexto] = useState('')
  const PALAVRA = 'APAGAR'
  // a lista de onde o play foi montado: a organizadora escolhe manter ou apagar junto (dono, 07/11)
  const [lc, setLc] = useState<ListaCompleta | null | undefined>(TEM_LISTA ? undefined : null)
  const [destino, setDestino] = useState<'manter' | 'apagar' | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => {
    if (!TEM_LISTA) return
    let vivo = true
    repo.carregarLista({ sessionId: session.id }).then(
      (l) => vivo && setLc(l),
      () => vivo && setLc(null), // sem sinal: o banco solta a lista sozinho (on delete set null)
    )
    return () => {
      vivo = false
    }
  }, [repo, session.id])
  const desfazer = useMemo(
    () => desfazerDoPlay(data, session, lc ? { lista: lc.lista, playerIds: cadastrosDaLista(lc) } : undefined, destino === 'manter'),
    [data, session, lc, destino],
  )
  const financeiro = avisoDoFinanceiro(data, desfazer, false)
  const devolvidos = desfazer.players.filter((p) => p.pago_avulso).length

  async function apagar() {
    setBusy(true)
    setErro('')
    try {
      // a lista primeiro: se o banco recusar, nada foi apagado ainda
      if (lc && destino === 'apagar') await apagarListaComTudo(store, lc, () => repo.salvarLista({ ...lc.lista, session_id: null }))
      else if (lc) await repo.salvarLista({ ...lc.lista, session_id: null, fechada: false })
    } catch (e) {
      setErro(mensagemDeErro(e))
      setBusy(false)
      return
    }
    aplicarDesfazer(store, desfazer)
    void deleteSession(session.id)
    onClose()
  }

  const jogadas = useMemo(
    () => playedMatches(data, { sessionId: session.id }),
    [data, session.id],
  )
  const perdas = useMemo(() => rankPlayers(computeStats(jogadas), nameOf), [jogadas, nameOf])
  const finalizado = session.status === 'finished'
  const avulso = session.ranked === false

  return (
    <Modal title="Apagar este play?" onClose={onClose}>
      <div className="banner err" style={{ marginTop: 0 }}>
        <strong>{session.title}</strong> — {dateLabel(session.date)}
        <br />
        Isso apaga <strong>{plural(jogadas.length, 'partida já jogada', 'partidas já jogadas')}</strong> e não tem como desfazer.
      </div>

      {perdas.length > 0 && (
        <>
          <p className="tiny muted" style={{ marginBottom: 6 }}>
            {avulso
              ? 'Este play é avulso, então nada sai do ranking do mês — mas estes pontos somem do histórico das jogadoras:'
              : 'Estes pontos saem do ranking do mês:'}
          </p>
          <div className="stack" style={{ marginBottom: 12 }}>
            {perdas.slice(0, 5).map((s) => (
              <div key={s.player_id} className="row tiny" style={{ gap: 8 }}>
                <span className="grow ellipsis">{nameOf(s.player_id)}</span>
                <strong style={{ color: 'var(--pink)' }}>−{s.points} pts</strong>
              </div>
            ))}
            {perdas.length > 5 && (
              <div className="tiny muted">e mais {plural(perdas.length - 5, 'jogadora')}.</div>
            )}
          </div>
        </>
      )}

      {finalizado && !avulso && (
        <div className="banner warn">
          🔥 Este play já foi finalizado. Apagar também <strong>refaz as sequências</strong>: quem
          subiu ao pódio nesse dia pode perder o status.
        </div>
      )}

      {(financeiro || devolvidos > 0) && (
        <div className="banner warn">
          💰 {financeiro}
          {devolvidos > 0 && <> {plural(devolvidos, 'avulsa volta', 'avulsas voltam')} a ter o crédito que o Finalizar tinha gastado.</>}
        </div>
      )}

      {lc && (
        <div className="field">
          <span>Este play foi montado pela lista “{lc.lista.titulo}”. O que fazer com ela?</span>
          <div className="stack" style={{ gap: 6 }}>
            <button className={`opcao ${destino === 'manter' ? 'on' : ''}`} aria-pressed={destino === 'manter'} onClick={() => setDestino('manter')}>
              <span className="opcao-marca">{destino === 'manter' ? '●' : '○'}</span>
              <span style={{ minWidth: 0 }}>
                <strong>Manter a lista</strong>
                <span className="tiny muted">Volta a ficar aberta para montar de novo, com os {plural(lc.nomes.filter((n) => !n.saiu_em).length, 'nome')} e os pagamentos lançados pelo 💰. Se o prazo já passou, reabra com um prazo novo.</span>
              </span>
            </button>
            <button className={`opcao ${destino === 'apagar' ? 'on' : ''}`} aria-pressed={destino === 'apagar'} onClick={() => setDestino('apagar')}>
              <span className="opcao-marca">{destino === 'apagar' ? '●' : '○'}</span>
              <span style={{ minWidth: 0 }}>
                <strong>Apagar a lista também</strong>
                <span className="tiny muted">Some com os nomes e os pagamentos lançados pelo 💰. O link para de funcionar.</span>
              </span>
            </button>
          </div>
        </div>
      )}

      <label className="field">
        <span>Para confirmar, escreva {PALAVRA}</span>
        <input
          className="input"
          value={texto}
          autoCapitalize="characters"
          placeholder={PALAVRA}
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>
      <button
        className="btn danger block"
        style={{ marginTop: 12 }}
        disabled={busy || lc === undefined || (!!lc && !destino) || texto.trim().toUpperCase() !== PALAVRA}
        onClick={() => void apagar()}
      >
        {busy ? 'Apagando…' : `🗑 Apagar o play${jogadas.length === 0 ? '' : jogadas.length === 1 ? ' e o resultado' : ` e os ${jogadas.length} resultados`}`}
      </button>
      {erro && <div className="banner err" role="alert" style={{ marginTop: 8 }}>{erro}</div>}
      {lc && !destino && <p className="tiny muted" style={{ margin: '6px 0 0' }}>Escolha o que fazer com a lista.</p>}
      <button className="btn ghost block sm" style={{ marginTop: 8 }} onClick={onClose}>
        Cancelar
      </button>
    </Modal>
  )
}

/* ------------------------------------------------------------- novo play */

function NewPlay({
  preset,
  daLista,
  onCriarLista,
  onCancel,
  onCreated,
  onToast,
}: {
  preset: Partial<PlaySession>
  /** As confirmadas da lista de presenca: entram marcadas, pelo mesmo portao da lista colada. */
  daLista?: string[]
  /** So o Play de Todas, logada: criar a lista de presenca por link em vez do play. */
  onCriarLista?: () => void
  onCancel: () => void
  onCreated: (id: string) => void
  onToast: (m: string) => void
}) {
  const { data, atualizado, saveSession, saveMatches, savePlayer, playerById, nameOf, replaceSessionMatches, saveCheckinDia, saveCheckin, deleteCheckin } = useStore()
  /**
   * RECONFIGURAR: o preset e o proprio play (tem id). Salvar regrava ESTE play
   * em vez de criar outro, entao o dia dos check-ins e a lista (ligados pelo id),
   * o diario e o "quem nao chegou" ficam. So vale antes do primeiro placar.
   */
  const editando = preset.id ? (preset as PlaySession) : null
  const [date, setDate] = useState(preset.date ?? todayISO())
  const [title, setTitle] = useState(preset.title ?? 'Play de Todas')
  const [courts, setCourts] = useState(preset.courts ?? 3)
  const [format, setFormat] = useState<FormatoDaTela>(
    preset.duplas_definidas?.length
      ? 'duplas-fixas'
      : (preset.categorias?.length ?? 0) > 1
        ? 'campeonato'
        : (preset.format ?? 'todas'),
  )
  /** Quantos grupos (dono, 17/11: antes era "meninas por grupo"); nulo = o que o app recomenda para as confirmadas. */
  const [numGrupos, setNumGrupos] = useState<number | null>(
    editando?.groups && editando.groups.length > 1 ? editando.groups.length : null,
  )
  /** Quantas duplas entram no mata-mata: 8 = 16 jogadoras, quartas de final. */
  const [duplasMM, setDuplasMM] = useState(preset.duplas_mm ?? 8)
  /** Games que fecham a partida em cada fase: grupos, duplas, semi, final. */
  const [alvos, setAlvos] = useState<number[]>(preset.alvos ?? [4, 4, 4, 4])
  /** O desempate de cada fase, na mesma ordem. */
  const [desempates, setDesempates] = useState<string[]>(
    preset.desempates ?? ['nenhum', 'nenhum', 'nenhum', 'nenhum'],
  )
  const [ranked, setRanked] = useState(preset.ranked ?? true)
  /** Indices dos grupos que jogam o rodizio duas vezes ("todas repetem uma vez"). */
  const [repetemIdx, setRepetemIdx] = useState<number[]>(editando?.grupos_repetem ?? [])
  const [contaStatus, setContaStatus] = useState(preset.conta_status ?? preset.ranked ?? true)
  const [comFalta, setComFalta] = useState(preset.id ? contaFalta(preset as PlaySession) : (preset.conta_falta ?? true))
  const [importando, setImportando] = useState(false)
  /** A janela de cadastrar uma atleta nova sem sair da tela. */
  const [cadastrando, setCadastrando] = useState(false)
  const [target, setTarget] = useState(preset.target ?? 4)
  const [regra, setRegra] = useState<Regra>(
    preset.desempate ? lerRegra(preset.desempate) : { ...REGRA_PADRAO },
  )
  const [selected, setSelected] = useState<string[]>(preset.player_ids ?? [])
  const [busy, setBusy] = useState(false)

  /** Quem nunca jogou: o 🆕 ao montar o play (veterana tambem pode estar em 1500). */
  const novatasAgora = useMemo(() => novatas(data), [data])
  const available = [...data.players]
    .filter((p) => p.active || selected.includes(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  // a busca so filtra o que aparece na grade: quem ja foi tocada continua no play
  const [buscaQuem, setBuscaQuem] = useState('')
  const termoQuem = normalizar(buscaQuem.trim())
  const visiveis = termoQuem
    ? available.filter(
        (p) =>
          normalizar(p.name).includes(termoQuem) ||
          normalizar(p.nickname ?? '').includes(termoQuem) ||
          (p.aliases ?? []).some((a) => normalizar(a).includes(termoQuem)),
      )
    : available
  // a grade so crescia com cada cadastro (dono, 06/11): sem busca, aparecem quem esta marcada e quem
  // jogou um dos 2 ultimos plays; o resto fica recolhido em "outras atletas"
  const [verOutras, setVerOutras] = useState(false)
  const recentes = useMemo(() => {
    const ultimos = [...data.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2)
    return new Set(ultimos.flatMap((s) => s.player_ids ?? []))
  }, [data.sessions])
  const frequentes = termoQuem ? visiveis : visiveis.filter((p) => selected.includes(p.id) || recentes.has(p.id))
  const outras = termoQuem ? [] : visiveis.filter((p) => !selected.includes(p.id) && !recentes.has(p.id))
  const naGrade = verOutras ? [...frequentes, ...outras] : frequentes

  const forca = useMemo(() => ratings(data, date), [data, date])

  /**
   * ATLETA NOVA SEM NIVEL: quem esta no play, nunca jogou e nao tem forca
   * inicial escolhida aparece, uma de cada vez, para escolher o nivel
   * (`NivelDaNovata`) -- venha da lista colada, do toque no nome ou do "Todas".
   * `nivelVisto`: ja respondidas nesta tela (escolheu ou pulou), para nao
   * perguntar de novo. No misto, quem tem jogos no campeonato ja vem com forca.
   */
  const [nivelVisto, setNivelVisto] = useState<Set<string>>(() => new Set())
  const semNivel = useMemo(
    () =>
      selected.filter((id) => {
        if (nivelVisto.has(id) || !novatasAgora.has(id)) return false
        const p = data.players.find((x) => x.id === id)
        return Boolean(p) && p?.forca_inicial == null && !p?.jogos_de_casa
      }),
    [selected, nivelVisto, novatasAgora, data.players],
  )
  /** Quantas desta leva ja foram respondidas (o "2 de 3" da janela). */
  const [nivelFeitas, setNivelFeitas] = useState(0)
  useEffect(() => {
    if (semNivel.length === 0) setNivelFeitas(0)
  }, [semNivel.length])
  function nivelRespondido(ids: string[]) {
    setNivelVisto((cur) => new Set([...cur, ...ids]))
    setNivelFeitas((n) => n + ids.length)
  }

  /**
   * PLAY MISTO: as duplas do rodizio podem ser sempre homem + mulher (o padrao)
   * ou livres. So vale com o mesmo numero de cada genero -- senao alguem
   * ficaria sem par do outro genero, e o play sai de duplas livres.
   */
  const [duplasMistas, setDuplasMistas] = useState(true)
  const generos = useMemo<Generos>(
    () => new Map(data.players.filter((p) => p.genero).map((p) => [p.id, p.genero!] as const)),
    [data.players],
  )
  const contagem = useMemo(() => {
    const f = selected.filter((id) => generos.get(id) === 'F').length
    return { f, m: selected.length - f }
  }, [selected, generos])
  const usarMistas = EH_MISTO && duplasMistas && contagem.f === contagem.m && contagem.f >= 2
  /** O genero que vai para o rodizio: so quando as duplas sao mistas. */
  const generoDoRodizio = usarMistas ? generos : undefined
  /** Grupo de duplas mistas tem metade de cada genero; os outros seguem livres. */
  const ehMistoOGrupo = (g: string[]) => grupoMisto(g, generoDoRodizio)

  // no modo em grupos o app decide quantos grupos cabem: quem escolhe e o
  // tamanho, e a conta sai do numero de meninas que confirmaram
  const emCampeonato = format === 'campeonato'
  /** Duplas fixas desde o inicio: categorias de duplas, todas contra todas, mata-mata. */
  const emDuplasFixas = format === 'duplas-fixas'
  const emDuplas = format === 'grupos-duplas' || emCampeonato || emDuplasFixas
  /** Os dois formatos que dividem as quadras por categoria. */
  const porCategorias = emCampeonato || emDuplasFixas
  /** Campeonato: quantas categorias e quantos grupos em cada uma. */
  const [nCategorias, setNCategorias] = useState(preset.categorias?.length || 3)
  const [gruposPorCategoria, setGruposPorCategoria] = useState(preset.categorias?.[0]?.grupos.length || 2)
  /** Campeonato: quantas quadras cada categoria tem (null = dividir o total por igual). */
  // reconfigurando: as quadras de cada categoria como estavam
  const [qtdQuadrasEditada, setQtdQuadras] = useState<number[] | null>(
    editando?.categorias?.length ? editando.categorias.map((c) => c.quadras.length) : null,
  )
  /** Onde cada uma estava no play que esta sendo reconfigurado (categoria e grupo). */
  const lugaresAntes = useMemo(() => (editando ? lugaresNoCampeonato(editando) : {}), [editando])
  /** Campeonato: ajustes na mao, menina -> categoria e grupo (reconfigurando, comeca onde cada uma estava). */
  const [movidasCat, setMovidasCat] = useState<Record<string, { c: number; g: number }>>(() =>
    editando?.duplas_definidas?.length ? {} : lugaresAntes,
  )
  /** Pontos do mes por colocacao (grupos+duplas e campeonato). */
  const [pontuacao, setPontuacao] = useState<number[]>(preset.pontuacao ?? PONTUACAO_PADRAO)
  /**
   * A semente do sorteio entre as empatadas em forca.
   *
   * E semente, e nao sorteio a cada calculo, porque os grupos sao recalculados
   * a cada mudanca de dado -- um pagamento confirmado noutro celular ja basta
   * -- e as empatadas trocariam de grupo sozinhas na frente de quem organiza.
   * So o botao "sortear de novo" troca a semente.
   */
  const [sorteio, setSorteio] = useState(() => Math.floor(Math.random() * 2 ** 31))
  /**
   * AJUSTES NA MAO: quem foi movida e para qual grupo (indice).
   *
   * O app so conhece a forca de quem ja jogou; organizadora conhece o resto.
   * Os ajustes ficam por cima do sorteio e sobrevivem a marcar mais uma
   * presenca -- so um novo sorteio limpa tudo.
   */
  // reconfigurando, cada uma comeca no grupo em que estava; quem chega cai pela forca
  const [movidas, setMovidas] = useState<Record<string, number>>(() =>
    Object.fromEntries((editando?.groups ?? []).flatMap((g, i) => g.map((id) => [id, i]))),
  )
  /** Quem esta selecionada para mudar de grupo. */
  const [movendo, setMovendo] = useState<string | null>(null)
  const maxGrupos = Math.max(1, Math.floor(selected.length / 4))
  const recomendados = gruposRecomendados(selected.length)
  const nGrupos = selected.length < 8 ? 1 : Math.min(maxGrupos, Math.max(1, numGrupos ?? recomendados))
  const tamanhosAlvo = melhoresTamanhos(selected.length, nGrupos)
  /** O misto ainda divide por tamanho: o tamanho medio da quantidade escolhida. */
  const porGrupo = Math.max(4, Math.round(selected.length / nGrupos))
  const gruposBase = useMemo(() => {
    if (selected.length < 8) return [selected]
    // grupos POR NIVEL tambem no grupos+duplas: com grupos equilibrados a 1a de
    // cada grupo era uma das mais fortes do dia, e "1a com 1a" virava uma
    // superdupla. Por nivel, a dupla das primeiras e favorita sem ser imbativel
    if (format === 'grupos' || format === 'grupos-duplas') {
      return generoDoRodizio
        ? formarGruposMistos(selected, forca, porGrupo, generoDoRodizio, sorteio)
        : formarGrupos(selected, forca, porGrupo, sorteio, tamanhosAlvo)
    }
    return [selected]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, selected, forca, porGrupo, sorteio, generoDoRodizio, tamanhosAlvo.join()])
  /**
   * DUPLAS FIXAS: as duplas por nivel (forte com forte), com as trocas feitas na
   * mao por cima -- cada troca e um par de pessoas que trocaram de dupla, e so
   * vale enquanto as duas continuam na lista.
   */
  const [trocasDeDupla, setTrocasDeDupla] = useState<[string, string][]>([])
  /** Duplas levadas na mao para outra categoria (por qualquer uma das duas). */
  // reconfigurando, cada dupla volta para a categoria em que estava
  const [duplasMovidas, setDuplasMovidas] = useState<[string, number][]>(() =>
    (editando?.duplas_definidas ?? []).flatMap(([a]) => (lugaresAntes[a] ? [[a, lugaresAntes[a].c] as [string, number]] : [])),
  )
  const [tocadaNaDupla, setTocadaNaDupla] = useState<string | null>(null)
  /** Categorias das duplas fixas; null = automatico (4 a 7 duplas por categoria). */
  const [nCatsDuplas, setNCatsDuplas] = useState<number | null>(
    editando?.duplas_definidas?.length && editando.categorias?.length ? editando.categorias.length : null,
  )
  /** Reconfigurando: as duplas do play, que ficam enquanto as duas estiverem (o "montar de novo" solta). */
  const [duplasAntes, setDuplasAntes] = useState<[string, string][] | null>(editando?.duplas_definidas ?? null)
  const montagem = useMemo(() => {
    if (!emDuplasFixas) return null
    // no misto as duplas fixas priorizam homem + mulher (quem sobra, mesmo genero, com aviso)
    const montar = (ids: string[]) => montarDuplasPorNivel(ids, forca, EH_MISTO ? generos : undefined, sorteio)
    return duplasAntes ? manterDuplas(duplasAntes, selected, montar) : montar(selected)
  }, [emDuplasFixas, selected, forca, sorteio, generos, duplasAntes])
  const duplasDaNoite = useMemo(() => {
    if (!montagem) return []
    return trocasDeDupla
      .filter(([a, b]) => selected.includes(a) && selected.includes(b))
      .reduce((ds, [a, b]) => trocarNasDuplas(ds, a, b), montagem.duplas)
  }, [montagem, trocasDeDupla, selected])
  // com 12 pessoas o padrao do campeonato (3 categorias) daria 2 duplas e uma
  // partida em cada; nas duplas fixas o padrao e uma categoria a cada 4 duplas
  const categoriasDasDuplas = nCatsDuplas ?? Math.max(1, Math.floor(duplasDaNoite.length / 4))
  const categoriasDeDuplas = useMemo(() => {
    if (!emDuplasFixas) return []
    let cats = dividirDuplasEmCategorias(duplasDaNoite, forca, categoriasDasDuplas)
    for (const [id, c] of duplasMovidas) if (c < cats.length) cats = moverDupla(cats, id, c)
    return cats
  }, [emDuplasFixas, duplasDaNoite, forca, categoriasDasDuplas, duplasMovidas])

  /** Campeonato: [categoria][grupo][ids], ja com os ajustes na mao. Duplas fixas: uma categoria = um grupo. */
  const estrutura = useMemo(
    () =>
      emDuplasFixas
        ? categoriasDeDuplas.map((ds) => [ds.flat()])
        : emCampeonato
          ? aplicarMovidasNoCampeonato(
              dividirEmCategorias(selected, forca, nCategorias, gruposPorCategoria, sorteio),
              movidasCat,
            )
          : [],
    [emDuplasFixas, categoriasDeDuplas, emCampeonato, selected, forca, nCategorias, gruposPorCategoria, sorteio, movidasCat],
  )
  /**
   * Quantas quadras cada categoria tem. O padrao e o que os grupos dela enchem
   * ao mesmo tempo (2 grupos de 4 = 2 quadras): no campeonato o numero de
   * quadras e por categoria, e a organizadora so mexe se tiver menos.
   */
  const qtdQuadras = useMemo(() => {
    const base = qtdQuadrasEditada ?? estrutura.map((gs) => Math.max(1, quadrasSimultaneas(gs.map((g) => g.length))))
    return Array.from({ length: emDuplasFixas ? estrutura.length : Math.max(nCategorias, estrutura.length) }, (_, i) => base[i] ?? 1)
  }, [qtdQuadrasEditada, nCategorias, estrutura])
  const grupos = useMemo(
    () => (porCategorias ? estrutura.flat() : aplicarAjustesDeGrupo(gruposBase, movidas)),
    [porCategorias, estrutura, gruposBase, movidas],
  )
  const tamanhos = grupos.map((g) => g.length)

  /** A forca media do grupo, na escala de 1500 -- a que aparece nas telas. */
  const mediaDeForca = (g: string[]) =>
    Math.round(g.reduce((t, id) => t + notaDeForca(forca.get(id) ?? 2), 0) / Math.max(1, g.length))

  /** A soma das notas -- cresce com o tamanho do grupo, entao so compara grupos do mesmo tamanho. */
  const somaDeForca = (g: string[]) =>
    g.reduce((t, id) => t + notaDeForca(forca.get(id) ?? 2), 0)

  // mover e livre: um grupo pode ficar com menos de 4 no meio da arrumacao;
  // quem acusa e o "criar o play" (e o aviso em cima dos grupos)
  function mover(id: string, para: number) {
    setMovidas((m) => ({ ...m, [id]: para }))
    setMovendo(null)
  }

  function sortearDeNovo() {
    setSorteio(Math.floor(Math.random() * 2 ** 31))
    setMovidas({})
    setMovidasCat({})
    setMovendo(null)
    setTrocasDeDupla([])
    setDuplasMovidas([])
    setTocadaNaDupla(null)
    setDuplasAntes(null)
  }

  /** Campeonato: menina para outra categoria e grupo (livre; o criar acusa grupo com menos de 4). */
  function moverNoCampeonato(id: string, c: number, g: number) {
    setMovidasCat((m) => ({ ...m, [id]: { c, g } }))
    setMovendo(null)
  }

  /**
   * Campeonato: as quadras de cada categoria, numeradas em sequencia (A nas
   * primeiras), sem passar do que os grupos dela enchem ao mesmo tempo -- uma
   * quadra a mais so ficaria parada.
   */
  const quadrasDoCampeonato = useMemo(() => {
    let proxima = 1
    return estrutura.map((gs, c) => {
      const cabem = Math.max(1, quadrasSimultaneas(gs.map((g) => g.length)))
      const qtd = Math.min(qtdQuadras[c] ?? 1, cabem)
      const qs = Array.from({ length: qtd }, (_, i) => proxima + i)
      proxima += qtd
      return qs
    })
  }, [estrutura, qtdQuadras])

  // as quadras saem dos GRUPOS, nao do total: cada partida precisa de quatro do
  // mesmo grupo, entao dois grupos de 6 (12 meninas) enchem duas quadras e nao
  // tres, e sobram duas de cada grupo esperando
  const maxCourts = quadrasSimultaneas(tamanhos)
  // no campeonato as quadras sao por categoria, e quem decide e o cartao delas
  const effCourts = porCategorias
    ? quadrasDoCampeonato.reduce((t, q) => t + q.length, 0)
    : Math.min(courts, maxCourts)
  /** O limite veio da divisao em grupos, e nao de faltar gente? */
  const travadoPorGrupo = grupos.length > 1 && maxCourts < Math.floor(selected.length / 4)

  // "todas repetem uma vez": so no formato em grupos, so nos grupos em que o rodizio fecha sem repetir
  const repeteNaCriacao = format === 'grupos' && !generoDoRodizio && grupos.length > 1
  const repetemDaCriacao = repetemIdx.filter((i) => grupos[i] && podeRepetirRodizio(grupos[i].length)).sort()
  const vezesNaCriacao = (i: number) => (repeteNaCriacao && repetemDaCriacao.includes(i) ? 2 : 1)
  const totalPartidas = emDuplasFixas
    ? categoriasDeDuplas.reduce((t, ds) => t + partidasEntreDuplas(ds.length), 0)
    : grupos.reduce((t, g, i) => t + partidasDoRodizio(g.length, ehMistoOGrupo(g), vezesNaCriacao(i)), 0)
  const parceirasMin = Math.min(...tamanhos.map(parceirasDoRodizio))
  const parceirasMax = Math.max(...tamanhos.map(parceirasDoRodizio))
  // jogos e parceiras nao sao a mesma coisa: num grupo de 6 cada uma joga com
  // as outras 5 e ainda repete uma, entao sao 6 jogos para 5 parceiras
  /** A regra e o alvo que a fase de grupos vai usar: e dela que sai a estimativa de tempo. */
  const regraDaNoite = emDuplas ? lerRegra(desempates[0] ?? 'nenhum') : regra
  const minutosDaNoite = minutosDaPartida(emDuplas ? alvos[0] : target, regraDaNoite)
  const jogosMin = Math.min(...grupos.map((g, i) => jogosDoRodizio(g.length, ehMistoOGrupo(g), vezesNaCriacao(i))))
  const jogosMax = Math.max(...grupos.map((g, i) => jogosDoRodizio(g.length, ehMistoOGrupo(g), vezesNaCriacao(i))))
  const repetem = Math.max(...grupos.map((g) => repeticoesPorJogadora(g.length, ehMistoOGrupo(g))))
  const restPorVez = selected.length - effCourts * 4
  /**
   * Com fases (grupos + duplas, campeonato), o tempo conta tambem o mata-mata,
   * rodada por rodada, com os games e o desempate de cada fase -- antes so a
   * fase de grupos entrava, e a noite parecia bem mais curta.
   */
  const tempoComFases = useMemo(() => {
    if (!emDuplas || selected.length < 8) return null
    return estimativaDaNoite({
      grupos: porCategorias ? estrutura.map((c) => c.map((g) => g.length)) : [tamanhos],
      quadras: porCategorias ? quadrasDoCampeonato.map((q) => q.length) : [effCourts],
      duplasFixas: emDuplasFixas,
      duplasMM,
      minutos: alvos.map((a, i) => minutosDaPartida(a, lerRegra(desempates[i] ?? 'nenhum'))),
    })
  }, [emDuplas, porCategorias, emDuplasFixas, selected.length, estrutura, tamanhos, quadrasDoCampeonato, effCourts, duplasMM, alvos, desempates])

  /** Quem foi tocada mas esta devendo: abre o alerta que resolve na hora. */
  const [pendente, setPendente] = useState<Player | null>(null)
  /** Quem veio na lista colada mas nao pode entrar ainda. */
  const [barradas, setBarradas] = useState<string[]>([])

  /**
   * A lista colada passa pelo mesmo portao do toque na foto.
   *
   * Quem esta devendo nao entra escalada -- fica no aviso amarelo, com o mesmo
   * alerta que confirma o pagamento ou corrige a categoria. Escalar direto
   * seria o portao existir so para quem monta o play no dedo.
   */
  /** Pausada na mao agora (vai ficar um tempo fora): entrar no play pede para despausar. */
  // despausar so vale quando o play e criado (grava o id dele na pausa): desistir
  // de montar, ou apagar o play depois, deixa a menina pausada como estava
  const [despausadas, setDespausadas] = useState<string[]>([])
  const estaPausada = (id: string) => {
    const p = data.players.find((x) => x.id === id)
    return !!p && !despausadas.includes(id) && pausaAberta(data, p)
  }
  function despausar(id: string) {
    setDespausadas((cur) => (cur.includes(id) ? cur : [...cur, id]))
  }

  /** Mensalista da lista de presenca no prazo ate o dia 5: entra garantida, sem pagar ainda (dono, 06/11). */
  const garantidaPelaLista = (p: Player) => !!daLista?.includes(p.id) && emDiaNaData(data, p, date)
  // o dia do play, nao o de hoje: montado ate o dia 5 para depois dele, quem nao renovou paga (auditoria de 11/12)
  const liberada = (p: Player) => situacaoDoAtleta(p, data, date).liberado || garantidaPelaLista(p)

  function aplicarLista(idsDaLista: string[]): number {
    // quem esta pausada na lista colada: pergunta uma vez por todas
    const pausadas = idsDaLista.filter(estaPausada)
    let ids = idsDaLista
    if (pausadas.length > 0) {
      const nomes = pausadas.map(nameOf).join(', ')
      if (confirm(`${nomes} ${pausadas.length === 1 ? 'está pausada' : 'estão pausadas'}. Despausar e colocar no play?`)) {
        pausadas.forEach(despausar)
      } else {
        ids = idsDaLista.filter((id) => !pausadas.includes(id))
        onToast(`${nomes} ${pausadas.length === 1 ? 'ficou' : 'ficaram'} de fora (pausada${pausadas.length === 1 ? '' : 's'})`)
      }
    }
    const liberadas: string[] = []
    const devendo: string[] = []
    for (const id of ids) {
      const p = data.players.find((x) => x.id === id)
      if (p && !liberada(p)) devendo.push(id)
      else liberadas.push(id)
    }
    setSelected(liberadas)
    setBarradas(devendo)
    return liberadas.length
  }

  /** Resolveu o cadastro: sai do aviso e entra no play. */
  function liberar(p: Player) {
    setBarradas((cur) => cur.filter((id) => id !== p.id))
    setSelected((cur) => (cur.includes(p.id) ? cur : [...cur, p.id]))
  }

  /**
   * O PAGAMENTO NAO TRAVA O PLAY (dono, 19/11): o aviso so informa. Quem entra sem pagar fica pendente no dia de
   * cobranca do play (`pendentesNoDia`, ao criar) e aparece "não pago" em Financeiro › Dias.
   */
  function liberarComoPendencia(ids: string[]) {
    setBarradas((cur) => cur.filter((id) => !ids.includes(id)))
    setSelected((cur) => [...cur, ...ids.filter((id) => !cur.includes(id))])
  }

  /** Quem entrou no play sem pagar vai para o dia do play como pendente (sem pagamento = "não pago"). */
  function pendentesNoDia(sessionId: string, date: string, ids: string[]) {
    if (LIGA.id !== 'feminino') return
    // o "pago" de Meninas nao e dinheiro: quem pagou pelo 💰 ja tem lancamento no dia e o pendentesNoPlay pula (07/12)
    const devendo = ids.filter((id) => {
      const p = data.players.find((x) => x.id === id)
      return !!p && !liberada({ ...p, pago_avulso: false })
    })
    if (devendo.length === 0) return
    try {
      const r = pendentesNoPlay(data, sessionId, date, devendo)
      if (r.dia) saveCheckinDia(r.dia)
      r.gravar.forEach(saveCheckin)
    } catch (e) {
      onToast(`O play foi criado, mas as pendentes não foram para o Financeiro: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // as confirmadas da lista de presenca entram UMA vez, pelo portao da lista
  // colada (pausa e pagamento); o ref segura o efeito duplo do StrictMode
  const listaAplicada = useRef(false)
  useEffect(() => {
    if (!daLista || listaAplicada.current) return
    listaAplicada.current = true
    aplicarLista(daLista)
  }, [daLista])

  // a lista e aplicada com o que o aparelho tem (o cache pode ser de dias atras, sem as renovacoes do mes): quando
  // o banco responde, quem ja estava em dia sai do aviso e entra no play (Ingryd, 07/12: no computador as 13
  // mensalistas pagas apareciam como "não pagaram")
  useEffect(() => {
    if (!atualizado) return
    const emDia = barradas.filter((id) => {
      const p = data.players.find((x) => x.id === id)
      return !!p && liberada(p)
    })
    if (emDia.length > 0) liberarComoPendencia(emDia)
  }, [atualizado, data, barradas])

  /** "Todas" tambem respeita o cadastro: entra quem esta liberada. */
  function selecionarTodas() {
    // pausada (vai ficar um tempo fora) nao entra no "Todas": tocar nela pergunta
    setSelected(available.filter((p) => situacaoDoAtleta(p, data, date).liberado && !estaPausada(p.id)).map((p) => p.id))
  }

  function toggle(id: string) {
    const jogadora = data.players.find((p) => p.id === id)
    const jaEscolhida = selected.includes(id)
    // desmarcar nunca pede nada; so entrar no play exige cadastro em dia
    if (!jaEscolhida && jogadora && estaPausada(id)) {
      if (!confirm(`${nameOf(id)} está pausada. Despausar e colocar no play?`)) return
      despausar(id)
    }
    if (!jaEscolhida && jogadora && !liberada(jogadora)) {
      setPendente(jogadora)
      return
    }
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  }

  async function create() {
    // a forca da novata decide grupo e duplas: o nivel vem antes
    if (semNivel.length > 0) {
      onToast('Antes, escolha o nível das atletas novas')
      return
    }
    // sem o script 21 o banco descartaria as categorias e a tabela de pontos
    // calado, e o campeonato viraria um grupos+duplas comum. Pergunta ao banco
    // antes (a copia local nao serve: um play criado agora traz a chave mesmo
    // sem a coluna existir la)
    if (emDuplas && hasSupabase && supabase) {
      const { error } = await supabase.from('sessions').select('categorias, pontuacao, desempates_grupo, quadras_cedidas').limit(1)
      if (error) {
        onToast('Antes, rode o script 21-campeonato.sql no Supabase (pasta supabase/)')
        return
      }
    }
    if (emDuplasFixas && hasSupabase && supabase) {
      const { error } = await supabase.from('sessions').select('duplas_definidas').limit(1)
      if (error) {
        onToast('Antes, rode o script 28-duplas-definidas.sql no Supabase (pasta supabase/)')
        return
      }
    }
    if (emDuplasFixas) {
      if (montagem?.semPar) {
        onToast(`${nameOf(montagem.semPar)} ficou sem dupla: o número de pessoas precisa ser par`)
        return
      }
      const curtas = categoriasDeDuplas.map((ds, c) => (ds.length < 2 ? nomeDaCategoria(c) : '')).filter(Boolean)
      if (categoriasDeDuplas.length === 0 || curtas.length) {
        onToast(`Toda categoria precisa de pelo menos 2 duplas${curtas.length ? `: ${curtas.join(', ')}` : ''}`)
        return
      }
    }
    if (emCampeonato && selected.length < nCategorias * gruposPorCategoria * 4) {
      onToast('Faltam meninas para essas categorias -- cada grupo precisa de pelo menos 4')
      return
    }
    if (!emDuplasFixas && grupos.length > 1 && tamanhos.some((t) => t < 4)) {
      // a arrumacao dos grupos e livre; e aqui que se acusa o que nao fecha
      const nomes = emCampeonato
        ? estrutura.flatMap((gs, c) =>
            gs.map((g, gi) => (g.length < 4 ? `${String.fromCharCode(65 + c)} · grupo ${gi + 1} (${g.length})` : '')),
          )
        : grupos.map((g, i) => (g.length < 4 ? `grupo ${i + 1} (${g.length})` : ''))
      onToast(`Todo grupo precisa de pelo menos 4: ${nomes.filter(Boolean).join(', ')} -- mova alguém para lá`)
      return
    }
    if (selected.length < 4) {
      onToast('Precisa de pelo menos 4 jogadoras')
      return
    }
    setBusy(true)
    try {
      const emGrupos = (format === 'grupos' || emDuplas) && grupos.length > 1
      const camp = porCategorias ? montarCategorias(estrutura, quadrasDoCampeonato) : null
      // com fases (grupos+duplas, campeonato, duplas fixas): tabela de pontos,
      // alvos por fase e o tamanho do mata-mata
      const comFases = emDuplasFixas || (emGrupos && emDuplas)
      const fila =
        emDuplasFixas && camp
          ? filaDeDuplas(categoriasDeDuplas, camp.categorias.map((c) => c.grupos[0] ?? 0))
          : gerarFila({
              playerIds: selected,
              ratings: forca,
              history: buildHistory(playedMatches(data)),
              groups: emGrupos ? (camp ? camp.groups : grupos) : undefined,
              genero: generoDoRodizio,
              repetem: repeteNaCriacao ? gruposQueRepetem(grupos, repetemDaCriacao) : undefined,
            })
      const session: PlaySession = {
        // reconfigurando: o mesmo play, com diario e ausentes; a escolha na mao e
        // as duplas/desempates eram da fila antiga e caem junto com ela
        ...(editando
          ? {
              ...editando,
              duos: null,
              desempates_grupo: null,
              quadras_cedidas: null,
              escolhas: null,
              eventos: [
                ...(editando.eventos ?? []),
                { at: new Date().toISOString(), tipo: 'reconfigurar' as const, texto: `Play reconfigurado: ${selected.length} meninas, ${fila.length} partidas`, jogadas: 0 },
              ],
            }
          : {}),
        id: editando?.id ?? uid(),
        date,
        title: title.trim() || 'Play de Todas',
        courts: effCourts,
        rounds: fila.length, // a coluna se chama rounds; hoje e o total de partidas
        target,
        desempate: escreverRegra(regra),
        // o tie sempre vai a 2; a coluna fica no banco so por compatibilidade
        desempate_vai2: true,
        player_ids: selected,
        status: 'open',
        created_at: editando?.created_at ?? new Date().toISOString(),
        format: emDuplasFixas ? 'grupos-duplas' : emGrupos ? (emDuplas ? 'grupos-duplas' : 'grupos') : 'todas',
        groups: camp ? camp.groups : emGrupos ? grupos : null,
        grupos_repetem: repeteNaCriacao && repetemDaCriacao.length ? repetemDaCriacao : null,
        categorias: camp ? camp.categorias : null,
        // pontos do mes pela colocacao final; plays antigos nao tem e seguem pelo placar
        pontuacao: comFases && ranked ? pontuacao : null,
        duplas_definidas: emDuplasFixas ? categoriasDeDuplas.flat() : null,
        // a coluna so existe no schema do misto: fora dele nem vai para o banco
        duplas_mistas: EH_MISTO ? !emDuplasFixas && !!generoDoRodizio : undefined,
        // todo play novo premia quem venceu mais; os antigos seguem por pontos
        criterio_dia: 'vitorias',
        duplas_mm: comFases ? duplasMM : null,
        alvos: comFases ? alvos : null,
        desempates: comFases ? desempates : null,
        ranked,
        conta_status: contaStatus,
        conta_falta: comFalta,
      }
      await saveSession(session)
      pendentesNoDia(session.id, session.date, selected)
      // reconfigurar so antes do 1o placar: quem saiu nao jogou nada
      for (const id of editando?.player_ids.filter((x) => !selected.includes(x)) ?? []) {
        const r = saiuSemJogar(data, session.id, id)
        if (r.apagar) deleteCheckin(r.apagar)
        if (r.naoVeio) saveCheckin(r.naoVeio)
        if (r.conferir) onToast(`${nameOf(id)} saiu do play: confira o lançamento dela em Financeiro › Dias`)
      }
      if (editando) await replaceSessionMatches(session.id, planToMatches(session.id, fila))
      else await saveMatches(planToMatches(session.id, fila))
      for (const id of despausadas) {
        const p = data.players.find((x) => x.id === id)
        if (p && selected.includes(id)) void savePlayer(fecharPausa(data, p, todayISO(), session.id))
      }
      onToast(editando ? 'Play reconfigurado! ⚙️' : 'Partidas geradas! 🎾')
      onCreated(session.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="card">
        <div className="row spread">
          <div className="section-title" style={{ margin: 0 }}>{editando ? '⚙️ Reconfigurar o play' : '🎾 Novo Play'}</div>
          <button className="btn ghost sm" onClick={onCancel}>Cancelar</button>
        </div>
        {onCriarLista && (
          <button
            className="btn ghost block"
            style={{ margin: '10px 0 4px', minHeight: 44 }}
            disabled={avisosDoBanco.tabelas.has('listas')}
            onClick={onCriarLista}
          >
            📋 Criar lista de presença por link
          </button>
        )}
        {onCriarLista && avisosDoBanco.tabelas.has('listas') && (
          <p className="tiny muted" style={{ margin: '0 0 6px' }}>Para usar a lista, rode o supabase/31-lista-de-presenca.sql.</p>
        )}
        {daLista && (
          <div className="banner info" style={{ margin: '10px 0 4px' }}>
            📋 Montando com a lista de presença: as confirmadas já estão marcadas. Você ainda pode tirar e colocar à mão.
          </div>
        )}
        <div className="row spread">
          <div className="section-title nowrap" style={{ margin: 0 }}>
            👯 Quem joga ({selected.length})
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn ghost sm" onClick={selecionarTodas}>Todas</button>
            <button className="btn ghost sm" onClick={() => setSelected([])}>Limpar</button>
          </div>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn purple sm grow" onClick={() => setImportando(true)}>
            📋 Colar lista do grupo
          </button>
          <button className="btn ghost sm" onClick={() => setCadastrando(true)}>
            ➕ Nova atleta
          </button>
        </div>

        {barradas.length > 0 && (
          <div className="banner warn" style={{ marginTop: 10 }}>
            {!atualizado ? (
              // sem a resposta do banco nao da para acusar ninguem de nao ter pago
              <>
                <strong>Conferindo os pagamentos de {plural(barradas.length, 'atleta', 'atletas')} da lista…</strong> — os
                dados do banco ainda não chegaram neste aparelho.
              </>
            ) : (
              <>
                <strong>
                  {barradas.length === 1
                    ? '1 da lista ainda não pagou'
                    : `${barradas.length} da lista ainda não pagaram`}
                </strong>{' '}
                — sem pagamento confirmado. Toque no nome para confirmar o pagamento ou trocar a categoria, ou libere e o
                pagamento fica pendente no Financeiro.
              </>
            )}
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              {barradas.map((id) => {
                const p = data.players.find((x) => x.id === id)
                if (!p) return null
                const sit = situacaoDoAtleta(p, data)
                return (
                  <button
                    key={id}
                    className="chip off"
                    style={{ borderColor: 'var(--danger)' }}
                    title={sit.rotulo}
                    onClick={() => setPendente(p)}
                  >
                    <Avatar player={playerById(p.id)} size={20} />
                    {p.nickname?.trim() || p.name}
                    <span style={{ color: 'var(--danger)' }}>●</span>
                  </button>
                )
              })}
            </div>
            <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
              <button className="btn pink sm" onClick={() => liberarComoPendencia(barradas)}>
                Liberar todas e anotar o pagamento como pendência
              </button>
              <button className="btn ghost sm" onClick={() => setBarradas([])}>
                Deixar todas de fora deste play
              </button>
            </div>
          </div>
        )}

        {available.length === 0 ? (
          <Empty icon="👯">
            Cadastre as jogadoras na aba <strong>Meninas</strong> — ou cole a lista do grupo no botão acima.
          </Empty>
        ) : (
          <>
          <CampoDeBusca valor={buscaQuem} onMudar={setBuscaQuem} placeholder="Buscar pelo nome ou apelido" rotulo="Buscar atleta" style={{ marginTop: 10 }} />
          {visiveis.length === 0 && <p className="tiny muted" style={{ margin: '8px 0 0' }}>Ninguém com esse nome.</p>}
          <div className="grade-atletas">
            {naGrade.map((p) => {
              const on = selected.includes(p.id)
              const sit = situacaoDoAtleta(p, data)
              return (
                <button
                  key={p.id}
                  className={`chip ${on ? 'on' : 'off'}`}
                  style={!on && !sit.liberado ? { borderColor: 'var(--danger)', opacity: 0.65 } : undefined}
                  title={sit.liberado ? sit.rotulo : `${sit.rotulo} — toque para resolver`}
                  onClick={() => toggle(p.id)}
                >
                  <Avatar player={playerById(p.id)} size={22} />
                  <span className="nome-atleta">{p.nickname?.trim() || p.name}</span>
                  {!sit.liberado && <span style={{ color: 'var(--danger)' }}>●</span>}
                  {sit.alerta && <span title={sit.alerta}>⚠️</span>}
                  {novatasAgora.has(p.id) && <TagNovata />}
                  {estaPausada(p.id) && <span title="pausada: tocar pergunta se é para despausar">⏸️</span>}
                </button>
              )
            })}
          </div>
          {outras.length > 0 && (
            <button className="btn ghost block sm" style={{ marginTop: 8 }} onClick={() => setVerOutras((v) => !v)} aria-expanded={verOutras}>
              {verOutras ? 'Esconder as outras atletas ↑' : `👀 Outras atletas (${outras.length}) ↓`}
            </button>
          )}
          </>
        )}

      </div>

      <div className="card">
        <div className="section-title">🎾 Formato do play</div>
        <div className="stack" style={{ gap: 8 }}>
          {FORMATOS.map((f) => (
            <button
              key={f.valor}
              className={`opcao${format === f.valor ? ' on' : ''}`}
              onClick={() => {
                // o grupos+duplas e jogado em grupos de 4; nos outros o grupo
                // grande e que faz sentido, por isso o padrao muda junto
                if (f.valor === 'grupos-duplas' && format !== 'grupos-duplas') setNumGrupos(Math.max(1, Math.floor(selected.length / 4)))
                if (f.valor === 'grupos' && format !== 'grupos') setNumGrupos(null)
                setFormat(f.valor)
              }}
            >
              <span className="opcao-marca">{format === f.valor ? '◉' : '○'}</span>
              <span className="grow" style={{ minWidth: 0 }}>
                <strong>{f.rotulo}</strong>
                <span className="tiny muted">{f.explica}</span>
              </span>
            </button>
          ))}
        </div>
        {EH_MISTO && !emDuplasFixas && (
          <>
            <div className="section-title" style={{ marginTop: 14 }}>👫 Duplas do rodízio</div>
            <div className="stack" style={{ gap: 8 }}>
              {[
                { v: true, rotulo: '🔀 Duplas mistas', explica: 'Sempre um homem e uma mulher. Cada um joga uma vez com cada pessoa do outro gênero.' },
                { v: false, rotulo: '🎲 Livres', explica: 'Qualquer dupla, como nos campeonatos.' },
              ].map((o) => (
                <button key={String(o.v)} className={`opcao${duplasMistas === o.v ? ' on' : ''}`} onClick={() => setDuplasMistas(o.v)}>
                  <span className="opcao-marca">{duplasMistas === o.v ? '◉' : '○'}</span>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <strong>{o.rotulo}</strong>
                    <span className="tiny muted">{o.explica}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="tiny muted" style={{ marginTop: 8 }}>
              ♀ {contagem.f} · ♂ {contagem.m}
            </div>
            {duplasMistas && selected.length > 0 && !usarMistas && (
              <div className="banner warn" style={{ marginTop: 8 }}>
                Para duplas mistas, o número de homens e de mulheres precisa ser igual (pelo menos 2 de cada).
                Do jeito que está, o play sai com <strong>duplas livres</strong>.
              </div>
            )}
            {!duplasMistas && contagem.f > 0 && contagem.m > 0 && (
              <div className="banner" style={{ marginTop: 8 }}>
                Nas duplas livres, a força de um homem e a de uma mulher não são a mesma régua no começo: as partidas
                do misto vão acertando.
              </div>
            )}
          </>
        )}
      </div>

      {emCampeonato && (
        <DivisaoDoCampeonato
          estrutura={estrutura}
          forca={forca}
          nameOf={nameOf}
          novatas={novatasAgora}
          classeDoGrupo={classeDoGrupo}
          movendo={movendo}
          setMovendo={setMovendo}
          onMover={moverNoCampeonato}
          movidas={movidasCat}
          nCategorias={nCategorias}
          setNCategorias={(n) => { setNCategorias(n); setQtdQuadras(null); setMovidasCat({}) }}
          gruposPorCategoria={gruposPorCategoria}
          setGruposPorCategoria={(n) => { setGruposPorCategoria(n); setMovidasCat({}) }}
          qtdQuadras={qtdQuadras}
          setQtdQuadras={setQtdQuadras}
          onSortear={sortearDeNovo}
          onDesfazer={() => setMovidasCat({})}
          selecionadas={selected.length}
        />
      )}

      {emDuplasFixas && montagem && (
        <DuplasFixasNaCriacao
          categorias={categoriasDeDuplas}
          forca={forca}
          nameOf={nameOf}
          novatas={novatasAgora}
          classeDoGrupo={classeDoGrupo}
          tocada={tocadaNaDupla}
          setTocada={setTocadaNaDupla}
          onTrocar={(a, b) => setTrocasDeDupla((t) => [...t, [a, b]])}
          onMoverDupla={(id, c) => setDuplasMovidas((m) => [...m, [id, c]])}
          nCategorias={categoriasDasDuplas}
          setNCategorias={(n) => { setNCatsDuplas(n); setQtdQuadras(null); setDuplasMovidas([]) }}
          qtdQuadras={qtdQuadras}
          setQtdQuadras={setQtdQuadras}
          onRemontar={sortearDeNovo}
          ajustada={trocasDeDupla.length > 0 || duplasMovidas.length > 0}
          semPar={montagem.semPar}
          mesmoGenero={montagem.mesmoGenero}
        />
      )}

      <div className="card">
        <div className="section-title">⚙️ Detalhes do play</div>
        <div className="stack" style={{ marginTop: 12 }}>
          <label className="field">
            <span>Nome do play</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className="grid2">
            <label className="field">
              <span>Data</span>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            {!porCategorias && <div className="field">
              <span>Quadras</span>
              <Stepper value={courts} min={1} max={12} onChange={setCourts} />
              <em className={`hint${selected.length >= 4 && effCourts < courts ? ' aviso' : ''}`}>
                {selected.length < 4
                  ? 'cada quadra comporta 4 meninas por vez'
                  : effCourts < courts
                    ? `só dá para usar ${effCourts}`
                    : 'quadras disponíveis hoje'}
              </em>
            </div>}
          </div>

          {!emDuplas && (
            <div className="field">
              <span>Vai até</span>
              <Stepper value={target} min={1} max={21} onChange={setTarget} />
              <em className="hint">games para vencer a partida — o padrão é 4</em>
            </div>
          )}

          {!emDuplas && (
          <div className="field">
            <span>No {target - 1}x{target - 1}</span>
            <div className="row wrap" style={{ gap: 6 }}>
              {MODOS.map((d) => (
                <button
                  key={d.valor}
                  className={`chip ${regra.modo === d.valor ? 'on' : 'off'}`}
                  style={{ flex: 'none' }}
                  onClick={() => setRegra((r) => ({ ...r, modo: d.valor as Modo }))}
                >
                  {d.rotulo}
                </button>
              ))}
            </div>

            {/* o tamanho do tie so importa quando existe tie */}
            {regra.modo === 'vantagem-tie' && (
              <>
                <span style={{ marginTop: 12 }}>O tie do {target}x{target} é de</span>
                <div className="row wrap" style={{ gap: 6 }}>
                  {TIES.map((d) => (
                    <button
                      key={d.valor}
                      className={`chip ${regra.tie === d.valor ? 'on' : 'off'}`}
                      style={{ flex: 'none' }}
                      onClick={() => setRegra((r) => ({ ...r, tie: d.valor as Tie }))}
                    >
                      {d.rotulo}
                    </button>
                  ))}
                </div>
              </>
            )}

            <em className="hint" style={{ marginTop: 6 }}>{explicarRegra(target, regra)}</em>
          </div>
          )}

          {emDuplas && (grupos.length > 1 || emDuplasFixas) && (
            <div className="toggle-card">
              <div className="field">
                <span>Games e desempate, por fase</span>
                <div className="stack" style={{ gap: 8 }}>
                  {(emDuplasFixas
                    ? ['Classificação', '1ª do mata-mata', 'Semifinal', 'Final']
                    : ['Grupos', 'Duplas fixas', 'Semifinal', 'Final']
                  ).map((rotulo, i) => (
                    <div key={rotulo} className="fase-box">
                      <span className="fase-nome">{rotulo}</span>
                      <Stepper
                        value={alvos[i]}
                        min={2}
                        max={12}
                        onChange={(v) => setAlvos((a) => a.map((x, k) => (k === i ? v : x)))}
                      />
                      <select
                        className="select"
                        style={{ marginTop: 6 }}
                        value={desempates[i] ?? 'nenhum'}
                        onChange={(e) =>
                          setDesempates((d) => d.map((x, k) => (k === i ? e.target.value : x)))
                        }
                      >
                        {OPCOES_DE_FASE.map((op) => (
                          <option key={op.valor} value={op.valor}>{op.rotulo}</option>
                        ))}
                      </select>
                      <em className="hint" style={{ marginTop: 4 }}>
                        {resumoDaFase(alvos[i], desempates[i] ?? 'nenhum')}
                      </em>
                    </div>
                  ))}
                </div>
                <em className="hint">
                  Cada fase fecha do seu jeito: os grupos podem ir no 4 seco e a final ir a 2 —
                  é o jogo que decide o dia.
                </em>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <span>Duplas no mata-mata{porCategorias ? ', em cada categoria' : ''}</span>
                <Stepper value={duplasMM} min={2} max={16} onChange={setDuplasMM} />
                <em className="hint">
                  {porCategorias
                    ? (() => {
                        // a mesma regra vale para todas: se as categorias tem o mesmo
                        // tamanho, uma frase so; senao, uma por categoria
                        const porCat = estrutura.map((c) => descreverFase2(c, duplasMM))
                        return porCat.every((t) => t === porCat[0])
                          ? `em cada categoria: ${porCat[0] ?? ''}`
                          : porCat.map((t, i) => `${String.fromCharCode(65 + i)}: ${t}`).join(' · ')
                      })()
                    : descreverFase2(grupos, duplasMM)}
                </em>
              </div>
            </div>
          )}

          <div className={`toggle-card${ranked ? '' : ' avulso'}`}>
            <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={ranked} onChange={(e) => setRanked(e.target.checked)} />
              <span className="grow">
                <strong>{ranked ? '🏆 Vale para o ranking do mês' : '🎈 Play avulso'}</strong>
                <span className="hint" style={{ marginTop: 2 }}>
                  {ranked
                    ? 'os pontos entram no ranking do mês e as sequências 🔥 correm normalmente'
                    : 'não soma pontos no ranking do mês — mas conta no histórico da jogadora e no equilíbrio das duplas dos próximos plays'}
                </span>
              </span>
            </label>
          </div>

          <div className={`toggle-card${contaStatus ? '' : ' avulso'}`}>
            <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={contaStatus} onChange={(e) => setContaStatus(e.target.checked)} />
              <span className="grow">
                <strong>{contaStatus ? '🔥 Conta no status' : '🧊 Play sem status'}</strong>
                <span className="hint" style={{ marginTop: 2 }}>
                  {contaStatus
                    ? 'o pódio soma 🔥; quem joga e fica fora do pódio perde a sequência'
                    : 'o 🔥 fica como está: quem subir ao pódio não soma, e quem ficar fora não perde'}
                </span>
              </span>
            </label>
          </div>

          <div className={`toggle-card${comFalta ? '' : ' avulso'}`}>
            <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={comFalta} onChange={(e) => setComFalta(e.target.checked)} />
              <span className="grow">
                <strong>{comFalta ? '📉 Conta falta' : '🙈 Não conta falta'}</strong>
                <span className="hint" style={{ marginTop: 2 }}>{textoDaFalta(comFalta, contaStatus)}</span>
              </span>
            </label>
          </div>

          {emDuplas && ranked && (
            <div className="toggle-card">
              <div className="field" style={{ marginBottom: 0 }}>
                <span>Pontos no mês, pela colocação</span>
                <div className="grid2">
                  {['🥇 Campeã', '🥈 Vice', '🥉 3º lugar', 'Semifinal', 'Quartas ou antes', 'Fase de grupos'].map((rotulo, i) => (
                    <div key={rotulo} className="field" style={{ marginBottom: 0 }}>
                      <span>{rotulo}</span>
                      <Stepper
                        value={pontuacao[i] ?? 0}
                        min={0}
                        max={40}
                        onChange={(v) => setPontuacao((p) => p.map((x, k) => (k === i ? v : x)))}
                      />
                    </div>
                  ))}
                </div>
                <em className="hint">
                  Cada menina leva os pontos de até onde a dupla dela chegou{emCampeonato ? ', em cada categoria' : ''}. As
                  partidas não pontuam pelo placar: assim o título sempre vale mais que atropelar na semifinal.
                </em>
              </div>
            </div>
          )}

          {(format === 'grupos' || format === 'grupos-duplas') && (
            <div className="toggle-card">
              <div className="field" style={{ marginBottom: 0 }}>
                <span>Quantidade de grupos</span>
                <Stepper value={nGrupos} min={1} max={maxGrupos} onChange={setNumGrupos} disabled={selected.length < 8} />
                <em className="hint">
                  {selected.length < 8
                    ? 'com menos de 8 confirmadas não dá para dividir: vai sair um grupo só'
                    : `${selected.length} confirmadas: ${descreverGrupos(tamanhosAlvo)} — grupo 1 com quem está jogando melhor`}
                </em>
                {selected.length >= 8 && (
                  nGrupos === recomendados ? (
                    <em className="hint">✅ a divisão que o app recomenda para {selected.length}</em>
                  ) : (
                    <button type="button" className="btn ghost sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => setNumGrupos(recomendados)}>
                      ✨ Usar a recomendada: {descreverGrupos(melhoresTamanhos(selected.length, recomendados))}
                    </button>
                  )
                )}
                {tamanhosAlvo.some((t) => t % 4 === 3) && (
                  <em className="hint aviso">⚠️ grupo de {tamanhosAlvo.find((t) => t % 4 === 3)}: cada uma repete 2 parceiras — é o tamanho mais difícil de fechar</em>
                )}
              </div>
            </div>
          )}


          {(format === 'grupos' || format === 'grupos-duplas') && grupos.length > 1 && (
            <div className="stack" style={{ marginTop: 4 }}>
              {grupos.map((g, i) => (
                <div key={i} className={`grupo-box ${classeDoGrupo(i + 1)}`}>
                  <div className="grupo-nome">
                    Grupo {i + 1} · {g.length} meninas · {partidasDoRodizio(g.length, false, vezesNaCriacao(i))} partidas
                  </div>
                  {format === 'grupos' && !generoDoRodizio && (
                    <TodasRepetem
                      jogadoras={g.length}
                      ligado={repetemIdx.includes(i)}
                      onChange={(v) => setRepetemIdx((r) => (v ? [...r.filter((x) => x !== i), i] : r.filter((x) => x !== i)))}
                    />
                  )}
                  <div className="tiny muted" style={{ marginBottom: 6 }}>
                    💪 força média <strong>{mediaDeForca(g)}</strong>
                    {' · '}
                    {nivelDeForca(mediaDeForca(g), mediaDaForca(data)).emoji} {nivelDeForca(mediaDeForca(g), mediaDaForca(data)).titulo}
                    {' · '}
                    total <strong>{somaDeForca(g)}</strong>
                  </div>
                  {g.length < 4 && (
                    <em className="hint aviso" style={{ marginBottom: 6 }}>
                      ⚠️ Precisa de pelo menos 4 para ter rodízio — mova alguém para cá antes de criar o play
                    </em>
                  )}
                  <div className="row wrap" style={{ gap: 6 }}>
                    {g.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`chip ${movendo === id ? 'on' : ''}`}
                        onClick={() => setMovendo(movendo === id ? null : id)}
                      >
                        {nameOf(id)}
                        {novatasAgora.has(id) && <TagNovata />}
                        <span className="tiny muted" style={{ fontWeight: 600 }}>
                          {notaDeForca(forca.get(id) ?? 2)}
                        </span>
                        {id in movidas ? ' ✏️' : ''}
                      </button>
                    ))}
                  </div>
                  {movendo && !g.includes(movendo) && (
                    <button
                      type="button"
                      className="btn ghost sm block"
                      style={{ marginTop: 8 }}
                      onClick={() => mover(movendo, i)}
                    >
                      ↪️ Mover {nameOf(movendo)} para o grupo {i + 1}
                    </button>
                  )}
                </div>
              ))}
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn ghost sm grow" onClick={sortearDeNovo}>
                  🎲 Sortear de novo
                </button>
                {Object.keys(movidas).length > 0 && (
                  <button type="button" className="btn ghost sm grow" onClick={() => setMovidas({})}>
                    ↩️ Desfazer ajustes
                  </button>
                )}
              </div>
              <em className="hint">
                Toque numa menina e escolha o grupo dela. Empatadas na força (as novatas) são sorteadas.
              </em>
            </div>
          )}
        </div>
      </div>


      {pendente && (
        <ResolverCadastro
          jogadora={pendente}
          hoje={date}
          onClose={() => setPendente(null)}
          onLiberada={(p) => {
            setPendente(null)
            liberar(p)
          }}
          onPendencia={LIGA.id === 'feminino' ? (p) => { setPendente(null); liberarComoPendencia([p.id]) } : undefined}
        />
      )}

      {cadastrando && (
        <NovaAtleta
          onClose={() => setCadastrando(false)}
          onCriada={(p) => {
            setCadastrando(false)
            setNivelVisto((cur) => new Set([...cur, p.id]))
            // mensalista sem o mes pago passa pelo mesmo portao de todas
            if (!situacaoDoAtleta(p, data, date).liberado) {
              setPendente(p)
              return
            }
            // o nivel ja foi escolhido no cadastro
            setNivelVisto((cur) => new Set([...cur, p.id]))
            setSelected((s) => (s.includes(p.id) ? s : [...s, p.id]))
            onToast(`${p.nickname?.trim() || p.name} cadastrada e no play 🆕`)
          }}
        />
      )}

      {/* uma de cada vez, e so com as outras janelas fechadas (a lista colada termina antes) */}
      {semNivel.length > 0 && !pendente && !cadastrando && !importando && (() => {
        const jogadora = data.players.find((p) => p.id === semNivel[0])
        return jogadora ? (
          <NivelDaNovata
            key={jogadora.id}
            jogadora={jogadora}
            posicao={nivelFeitas + 1}
            total={nivelFeitas + semNivel.length}
            onPronto={() => nivelRespondido([jogadora.id])}
            onPularTodas={() => nivelRespondido(semNivel)}
          />
        ) : null
      })()}

      {importando && (
        <ImportarLista
          onAplicar={aplicarLista}
          onClose={() => setImportando(false)}
          onToast={onToast}
        />
      )}

      {selected.length >= 4 && !(emDuplas && tamanhos.some((t) => t < 4)) && (
        <div className="card">
          <div className="section-title">📋 Como vai ser a noite</div>
          <div className="stack" style={{ gap: 6 }}>
            {/* as partidas: quantas por menina, o total e quanto tempo */}
            {emDuplasFixas ? (
              <div className="small">
                🔗 {plural(categoriasDeDuplas.flat().length, 'dupla')} em {plural(categoriasDeDuplas.length, 'categoria')}: cada
                dupla enfrenta as outras da categoria uma vez ({totalPartidas} partidas na classificação), e a classificação
                monta o mata-mata.
                {tempoComFases && (
                  <>
                    {' '}⏱️ Classificação uns {formatarMinutos(Math.max(...tempoComFases.categorias.map((c) => c.grupos)))},
                    mata-mata uns {formatarMinutos(Math.max(...tempoComFases.categorias.map((c) => c.mataMata)))} —{' '}
                    <strong>a noite toda, uns {formatarMinutos(tempoComFases.total)}</strong>.
                  </>
                )}
              </div>
            ) : (
            <>
            <div className="small">
              🎾 {emDuplas ? 'Na fase de grupos, cada' : 'Cada'} menina joga{' '}
              <strong>
                {jogosMin === jogosMax ? `${jogosMin} partidas` : `${jogosMin} a ${jogosMax} partidas`}
              </strong>{' '}
              ({totalPartidas} no total)
              {emDuplas && tempoComFases ? (
                <>
                  ; depois as duplas fixas vão para o mata-mata. ⏱️ Grupos uns{' '}
                  {formatarMinutos(Math.max(...tempoComFases.categorias.map((c) => c.grupos)))}, mata-mata uns{' '}
                  {formatarMinutos(Math.max(...tempoComFases.categorias.map((c) => c.mataMata)))} —{' '}
                  <strong>a noite toda, uns {formatarMinutos(tempoComFases.total)}</strong>
                  {emCampeonato ? ' (as categorias jogam ao mesmo tempo)' : ''}.
                </>
              ) : (
                <>
                  , uns <strong>{duracaoEstimada(totalPartidas, effCourts, minutosDaNoite)}</strong>.
                </>
              )}
            </div>
            {/* as duplas */}
            <div className="small">
              🤝 Faz dupla com{' '}
              {parceirasMin === parceirasMax ? `as outras ${parceirasMin}` : `${parceirasMin} a ${parceirasMax} parceiras`}
              {grupos.length > 1 ? ' do grupo' : ''}, uma vez com cada
              {repetem > 0 ? ` — e repete ${repetem === 1 ? '1 parceira' : `${repetem} parceiras`}, a mesma quantidade para todas` : ''}.
              {emDuplas && ' No mata-mata, 1ª com 1ª dos grupos.'}
            </div>
            </>
            )}
            {/* as quadras e o descanso */}
            <div className="small">
              🏐{' '}
              {porCategorias ? (
                <>
                  Quadras:{' '}
                  {quadrasDoCampeonato
                    .map((q, c) => `${String.fromCharCode(65 + c)} ${q.length === 1 ? q[0] : `${q[0]}–${q[q.length - 1]}`}`)
                    .join(' · ')}
                  .
                </>
              ) : (
                <>
                  <strong>{plural(effCourts, 'quadra')}</strong> ao mesmo tempo
                  {restPorVez > 0 ? `, ${restPorVez} descansando por vez` : ''}.
                </>
              )}
              {/* o revezamento so faz sentido falar por grupo quando ha grupos */}
              {grupos.length > 1 && <> {descreverFolga(tamanhos)}</>}
            </div>
            {/* como pontua */}
            <div className="small">
              🏆{' '}
              {!ranked
                ? `Play avulso: não soma no ranking do mês${contaStatus ? '; o pódio segura o 🔥.' : ' nem mexe no 🔥.'}`
                : emDuplas
                  ? `Pontos do mês pela colocação final${emCampeonato ? ', em cada categoria' : ''}; ${
                      contaStatus ? 'o pódio (campeã, vice e 3º) segura o 🔥.' : 'não mexe no 🔥.'
                    }`
                  : `Quem vence leva os games que fez menos os da adversária (mínimo 1). O dia é por vitórias; ${
                      !contaStatus
                        ? 'não mexe no 🔥.'
                        : grupos.length > 1
                          ? `o pódio é por grupo: sobem ${descreverPodios(tamanhos)}, que seguram o 🔥.`
                          : 'o pódio é o top 3, que segura o 🔥.'
                    }`}
            </div>
          </div>
          {/* UM aviso so, e so quando precisa da atencao de quem organiza */}
          {!porCategorias && effCourts < courts ? (
            <div className="banner warn" style={{ margin: '10px 0 0' }}>
              🏐 Só dá para usar <strong>{plural(effCourts, 'quadra')}</strong>:{' '}
              {travadoPorGrupo
                ? `cada partida precisa de 4 meninas do mesmo grupo, e ${descreverGrupos(tamanhos)} enchem só ${effCourts} por vez. Para usar as ${courts}, diminua a quantidade de grupos (8 enchem 2 quadras, 12 enchem 3).`
                : `${courts} quadras pedem ${courts * 4} meninas jogando juntas, e são ${selected.length}.`}
            </div>
          ) : format === 'todas' && totalPartidas > 40 ? (
            <div className="banner warn" style={{ margin: '10px 0 0' }}>
              ⏱️ {totalPartidas} partidas é longo para uma noite: o modo <strong>em grupos</strong> resolve (grupos de 8 =
              7 partidas por menina).
            </div>
          ) : !emDuplas && restPorVez === 0 && grupos.length <= 1 && effCourts > 1 ? (
            <div className="banner warn" style={{ margin: '10px 0 0' }}>
              🪑 Ninguém fica de fora: a quadra que acabar primeiro espera as outras. Com {effCourts * 4 + 4} meninas
              (ou uma quadra a menos) todo mundo descansa entre um jogo e outro.
            </div>
          ) : null}
        </div>
      )}

      <button className="btn pink block" disabled={selected.length < 4 || busy} onClick={() => void create()}>
        {busy ? 'Montando as duplas…' : editando ? `⚙️ Salvar e gerar ${totalPartidas || ''} partidas` : `✨ Gerar ${totalPartidas || ''} partidas e começar`}
      </button>
    </>
  )
}

/**
 * "2h15" para a noite: rodadas de quadra cheia, cada uma durando o que uma
 * partida daquelas dura. Mais quadras, menos rodadas; alvo maior ou desempate
 * mais longo, rodada mais longa.
 */
function duracaoEstimada(partidas: number, quadras: number, minutosPorPartida: number): string {
  return formatarMinutos(Math.ceil(partidas / Math.max(1, quadras)) * Math.round(minutosPorPartida))
}

/**
 * O podio da chave so existe depois da final: antes disso, quem venceu a
 * semifinal sairia no texto e na arte como "campea do dia".
 */
function soComCampea(linhas: DuplaDoDia[]): DuplaDoDia[] {
  return linhas.some((d) => d.medalha === 3) ? linhas : []
}

/** "Grupo 3" -- ou, no campeonato, "B · grupo 1". */
function nomeDoGrupoNoPlay(session: PlaySession, i: number): string {
  const cats = categoriasDoPlay(session)
  if (cats.length <= 1) return `Grupo ${i + 1}`
  const c = cats.find((x) => x.grupos.includes(i))
  return c ? `${c.nome} · grupo ${c.grupos.indexOf(i) + 1}` : `Grupo ${i + 1}`
}

/** "2 grupos de 8" quando dao certo, "3 grupos: 7, 7 e 6" quando nao. */
function descreverGrupos(tamanhos: number[]): string {
  const n = tamanhos.length
  if (n === 1) return `1 grupo de ${tamanhos[0]}`
  if (tamanhos.every((t) => t === tamanhos[0])) return `${n} grupos de ${tamanhos[0]}`
  const lista = tamanhos.slice(0, -1).join(', ') + ' e ' + tamanhos[n - 1]
  return `${n} grupos: ${lista}`
}

/** Quantas de cada grupo ficam de fora por vez — 0 quer dizer sem descanso. */
function descreverFolga(tamanhos: number[]): string {
  const folgas = tamanhos.map((t) => t % 4)
  if (folgas.every((f) => f === 0)) {
    const t = Math.min(...tamanhos)
    return t === 4
      ? 'Grupos de 4 não revezam: as mesmas quatro jogam tudo, uma partida atrás da outra.'
      : 'Nenhum grupo tem folga: quem termina já volta, sem descanso entre as partidas.'
  }
  const min = Math.min(...folgas)
  const max = Math.max(...folgas)
  const quantas = min === max ? `${min}` : `${min} a ${max}`
  const verbo = max === 1 ? 'fica' : 'ficam'
  return `${quantas} de cada grupo ${verbo} de fora por vez, revezando — é o que dá descanso entre as partidas.`
}

/** "3 de cada 8 (38%)" — o quanto o pódio do grupo é disputado. */
function descreverPodios(tamanhos: number[]): string {
  const vagas = tamanhos.map(vagasDoPodio)
  const total = vagas.reduce((t, v) => t + v, 0)
  const jogadoras = tamanhos.reduce((t, v) => t + v, 0)
  const chance = Math.round((100 * total) / jogadoras)
  const iguais = tamanhos.every((t) => t === tamanhos[0])
  const detalhe = iguais ? `${vagas[0]} de cada ${tamanhos[0]}` : `${total} das ${jogadoras}`
  return `${detalhe} (${chance}%)`
}

/** Duplas que jogam pela 2ª vez numa partida, e se isso era do plano (grupo que nao fecha) ou veio de troca na mao. */
type Repeticao = { duplas: string[]; planejada: boolean }

/** Devolve a partida com uma jogadora trocada por outra. */
function trocarNaPartida(m: Match, sai: string, entra: string): Match {
  const troca = (id: string) => (id === sai ? entra : id)
  return {
    ...m,
    team_a: m.team_a.map(troca) as [string, string],
    team_b: m.team_b.map(troca) as [string, string],
  }
}

/* ------------------------------------------------------------- detalhe */

function PlayDetail({
  session,
  onBack,
  onReconfigurar,
  onToast,
}: {
  session: PlaySession
  onBack: () => void
  onReconfigurar: () => void
  onToast: (m: string) => void
}) {
  const { data, nameOf, playerById, canEdit, saveMatches, savePlayer, saveSession, anotarNoPlay, mesclarNoPlay, replaceSessionMatches, saveCheckinDia, saveCheckin, saveCheckinPagamento, saveVaga, deleteVaga, deleteCheckin, deleteItemDaMensalidade } =
    useStore()
  const compensarFalta = useCompensarFalta()
  const { marcar: marcarVaga } = useVagaDeMensalista()
  const [showRank, setShowRank] = useState(false)
  /** ⋯ do ranking do dia e o sorteio aberto dele (dono, 24/11) */
  const [menuRank, setMenuRank] = useState(false)
  const [sorteando, setSorteando] = useState(false)
  /** Aba aberta dentro do play (nula = a primeira que existe) e a folha "Gerenciar" da organizadora. */
  const [aba, setAba] = useState<'quadras' | 'fila' | 'jogadas' | 'grupos' | null>(null)
  const [gerenciando, setGerenciando] = useState(false)
  const [adiando, setAdiando] = useState(false)
  const [substituindo, setSubstituindo] = useState(false)
  /** Entra / sai em que quem sai e mensalista em dia: antes, as 24h, a compensacao e o pagamento da substituta. */
  const [faltaNoPlay, setFaltaNoPlay] = useState<Parameters<typeof substituir>[0] | null>(null)
  /** "✏️ Arrumar grupos" aberto: o rascunho dos grupos, so gravado no Salvar. */
  const [arrumando, setArrumando] = useState<string[][] | null>(null)
  const [arte, setArte] = useState<{ url: string; blob: Blob } | null>(null)
  const [gerando, setGerando] = useState(false)
  /** Partida escolhida na mao para uma quadra, no lugar da sugestao. */
  /**
   * A partida escolhida na mao para cada quadra ("Trocar esta partida por
   * outra"). Fica no play (script 22), para o outro celular nao mostrar outra
   * partida na mesma quadra; sem a coluna, so neste aparelho.
   */
  const [manuaisLocais, setManuaisLocais] = useState<Record<number, string>>({})
  const manuais = useMemo<Record<number, string>>(
    () => ('escolhas' in session && !avisosDoBanco.colunas.has('sessions.escolhas') ? (session.escolhas ?? {}) : manuaisLocais) as Record<number, string>,
    [session, manuaisLocais],
  )
  function escolherNaMao(quadra: number, matchId: string | null) {
    mesclarNoPlay(session.id, { campo: 'escolhas', quadra: String(quadra), matchId })
    setManuaisLocais((prev) => {
      const next = { ...prev }
      if (matchId) next[quadra] = matchId
      else delete next[quadra]
      return next
    })
  }
  const [escolhendo, setEscolhendo] = useState<number | null>(null)
  const [corrigindo, setCorrigindo] = useState<Match | null>(null)
  /** A regra do empate deste play. Plays antigos nao tem: e `nenhum`. */
  const regraDoPlay = lerRegra(session.desempate)

  const matches = useMemo(
    () =>
      data.matches
        .filter((m) => m.session_id === session.id)
        .sort((a, b) => a.round - b.round || a.court - b.court),
    [data.matches, session.id],
  )

  const soFase2 = session.format === 'grupos-duplas'
  /** Duplas fixas desde o inicio: a fase 1 e dupla contra dupla (`duplas_definidas`). */
  const duplasFixas = soFase2 && Boolean(session.duplas_definidas?.length)
  /** Play misto de duplas mistas: o refazer e o regenerar so formam duplas homem + mulher. */
  const generoDoPlay = useMemo<Generos | undefined>(
    () =>
      EH_MISTO && session.duplas_mistas
        ? new Map(data.players.filter((p) => p.genero).map((p) => [p.id, p.genero!] as const))
        : undefined,
    [session.duplas_mistas, data.players],
  )
  /** Grupos que jogam o rodizio duas vezes ("todas repetem uma vez"). */
  const repetemNoPlay = useMemo(() => gruposQueRepetem(session.groups, session.grupos_repetem), [session.groups, session.grupos_repetem])
  /** O nome de uma dupla fixa a partir de qualquer uma das duas. */
  const nomeDaDuplaFixa = useCallback(
    (id: string) => {
      const d = session.duplas_definidas?.find((x) => x.includes(id))
      return d ? `${nameOf(d[0])} + ${nameOf(d[1])}` : nameOf(id)
    },
    [session.duplas_definidas, nameOf],
  )
  /** As categorias do campeonato; sem elas, uma so (o grupos+duplas de sempre). */
  const cats = useMemo(() => categoriasDoPlay(session), [session])
  const ehCampeonato = cats.length > 1
  /** A categoria de uma partida (sai de quem joga nela, como o grupo). */
  const catDe = useCallback((m: Match) => Math.max(0, categoriaDaPartida(cats, session.groups, m)), [cats, session.groups])

  /**
   * Quantos pontos fecham ESTA partida.
   *
   * Os quatro alvos configurados sao grupos / duplas / semifinal / final. No
   * mata-mata o numero da fase nao serve de indice -- com 20 jogadoras ha uma
   * rodada preliminar, e ai a semifinal cai na fase 4 e nao na 3. O que
   * identifica a rodada e QUANTOS JOGOS ela tem: 1 e a final, 2 e a semifinal.
   */
  /** So as partidas que valem no grupos+duplas: da fase 2 em diante. */
  const partidasDaFase2 = useMemo(
    () => matches.filter((m) => (m.fase ?? 1) >= 2 && isPlayed(m)),
    [matches],
  )

  /**
   * A regra do empate desta partida.
   *
   * No grupos+duplas cada fase tem a sua (`session.desempates`), pela mesma
   * conta do `alvoDe`. Nos outros formatos, e nos plays antigos, vale o
   * `desempate` unico do play.
   */
  /** O nome da rodada da partida (Final, Semifinal, Quartas de final...). */
  // rodada, degrau (0 grupos, 1 duplas, 2 semi, 3 final), regra e alvo de cada partida:
  // em src/lib/previsaoDaNoite.ts, a mesma conta do cartao da tela inicial
  const regras = useMemo(() => regrasDoPlay(session, matches), [session, matches])
  const { rodadaDe, regraDe, alvoDe, minutosMedios } = regras

  /**
   * Que rodada do mata-mata e esta partida, para a quadra dizer.
   *
   * Sai do numero de jogos da fase, como o alvo -- e a disputa de 3o tem
   * nome proprio, senao ela apareceria como "final" por dividir a fase.
   */
  const rotuloDaPartida = (m: Match): string => {
    if (!soFase2 || (m.fase ?? 1) < 2) return ''
    if (m.disputa_3o) return '🥉 3º lugar'
    const nome = rodadaDe(m)
    return nome === 'Final' ? '🏆 Final' : nome.replace(' de final', '')
  }

  /** "Grupo 3" -- ou, no campeonato, "B · grupo 1". */
  const nomeDoGrupo = (i: number): string => {
    if (!ehCampeonato) return `Grupo ${i + 1}`
    const c = cats.find((x) => x.grupos.includes(i))
    return c ? `${c.nome} · grupo ${c.grupos.indexOf(i) + 1}` : `Grupo ${i + 1}`
  }

  /** CAMPEONATO: categoria de cada menina (1 = A), para colorir as listas como os grupos. */
  const categoriaDe = useMemo(() => {
    const map = new Map<string, number>()
    if (ehCampeonato) for (const id of session.player_ids) map.set(id, Math.max(0, categoriaDaJogadora(cats, session.groups, id)) + 1)
    return map
  }, [ehCampeonato, session.player_ids, session.groups, cats])

  /** O que a quadra mostra: no campeonato, o grupo (ou a rodada); a categoria vai na etiqueta. */
  const rotuloDaQuadra = (m: Match): string => {
    if (!ehCampeonato) return rotuloDaPartida(m)
    const cat = cats[catDe(m)]
    // a letra da categoria ja vai na etiqueta colorida ao lado do numero da quadra
    if ((m.fase ?? 1) >= 2) return rotuloDaPartida(m)
    const g = (session.groups ?? []).findIndex((x) => x.includes(m.team_a[0]))
    return `grupo ${cat.grupos.indexOf(g) + 1}`
  }

  /**
   * CAMPEONATO: quem cuida de uma categoria so ve as quadras e a fila dela.
   * E preferencia de quem olha, nao estado do play: fica no aparelho.
   */
  const chaveDoFiltro = `${LIGA.prefixo}:filtro-categoria:${session.id}`
  const [filtroCat, setFiltroCatState] = useState<number | null>(() => {
    try {
      const v = localStorage.getItem(chaveDoFiltro)
      return v === null ? null : Number(v)
    } catch {
      return null
    }
  })
  function setFiltroCat(v: number | null) {
    setFiltroCatState(v)
    try {
      if (v === null) localStorage.removeItem(chaveDoFiltro)
      else localStorage.setItem(chaveDoFiltro, String(v))
    } catch {
      /* sem armazenamento: o filtro so nao fica lembrado */
    }
  }

  /**
   * A CHAVE DE CADA CATEGORIA.
   *
   * No campeonato cada categoria tem a sua fase de grupos, as suas duplas e o
   * seu mata-mata, e anda no seu ritmo: a C pode estar na final enquanto a A
   * ainda joga os grupos. Sem categorias o play e uma so -- o grupos+duplas de
   * sempre -- e tudo abaixo vale do mesmo jeito.
   */
  const porCategoria = useMemo(
    () =>
      chavesDoPlay(session, matches, regras).map((base) => {
        const { ci, daFase1, daFase2, daUltimaRodada, vivas } = base
        /** A fase 1 acabou e a 2 ainda nao nasceu: e a hora de formar as duplas. */
        const podeGerarFase2 =
          soFase2 && daFase2.length === 0 && daFase1.length > 0 && daFase1.every(isPlayed)
        /** Empates em tudo que so a quadra resolve (simples 1x1 ou par ou impar). */
        const desempates = !podeGerarFase2
          ? []
          : duplasFixas
            ? (() => {
                // com dupla fixa o empate e entre DUPLAS: a quadra decide e grava a 1a de cada
                const cl = classificacaoDasDuplasFixas(session, ci, matches)
                return cl.pendente.map((ds) => ({ grupo: cl.grupo, ids: ds.map((d) => d[0]) }))
              })()
            : colocacoesDaCategoria(session, ci, matches).pendentes
        /** A rodada atual acabou e ainda ha mais de uma dupla viva. */
        const podeGerarRodada =
          soFase2 &&
          daFase2.length > 0 &&
          daUltimaRodada.length > 0 &&
          daUltimaRodada.every(isPlayed) &&
          vivas.length > 1
        return {
          ...base,
          podeGerarFase2,
          desempates,
          podeGerarRodada,
          rotuloDaProxima: vivas.length > 1 ? nomeDaRodada(vivas.length) : '',
        }
      }),
    [matches, session, soFase2, duplasFixas, regras],
  )
  /** Todas as duplas ainda vivas, de todas as categorias. */
  const vivas = useMemo(() => porCategoria.flatMap((c) => c.vivas), [porCategoria])

  /**
   * QUEM JÁ PASSOU, ENQUANTO A RODADA AINDA CORRE (por categoria)
   *
   * Com bye ou com a partida já lançada, a dupla está classificada e
   * ninguém precisa esperar o resto da rodada para saber -- nem ela, que quer
   * saber se dá tempo de ir tomar água, nem quem ainda joga, que quer saber
   * quem está esperando do outro lado.
   *
   * Some quando a rodada fecha (aí o cartão de montar a próxima assume) e na
   * final, que não tem próxima.
   */
  const jaClassificadas = useMemo(() => {
    if (!soFase2) return []
    const chave = (d: readonly string[]) => [...d].sort().join('|')
    const out: { categoria: string; duplas: [string, string][]; onde: string }[] = []
    for (const c of porCategoria) {
      if (!c.duos.length || !c.daUltimaRodada.length) continue
      const jogando = new Set<string>()
      for (const m of c.daUltimaRodada) {
        if (isPlayed(m)) continue
        jogando.add(chave(m.team_a))
        jogando.add(chave(m.team_b))
      }
      // rodada inteira lançada: quem avisa aí é o cartão da próxima fase
      if (!jogando.size) continue
      const passaram = c.vivas.filter((d) => !jogando.has(chave(d)))
      if (!passaram.length) continue
      // quantas entraram nesta rodada = as vivas mais as já eliminadas nela
      const entraram = c.vivas.length + c.daUltimaRodada.filter(isPlayed).length
      const restarao = entraram - c.daUltimaRodada.length
      if (restarao <= 1) continue
      const nome = nomeDaRodada(restarao).toLowerCase()
      out.push({
        categoria: ehCampeonato ? c.cat.nome : '',
        duplas: passaram,
        onde: /^(quartas|oitavas)/.test(nome) ? `nas ${nome}` : `na ${nome}`,
      })
    }
    return out
  }, [soFase2, porCategoria, ehCampeonato])

  /** Ha um proximo passo obrigatorio antes de encerrar o play? */
  const faltaFase = porCategoria.some((c) => c.podeGerarFase2 || c.podeGerarRodada)

  /** Onde a categoria esta: "grupos 4/6", "semifinal", "terminou 🏆". */
  const situacaoDaCategoria = (c: (typeof porCategoria)[number]): string => {
    if (c.terminou) return 'terminou 🏆'
    if (c.daFase2.length === 0) {
      const jogadas = c.daFase1.filter(isPlayed).length
      return jogadas === c.daFase1.length ? 'grupos ✔ — formar duplas' : `grupos ${jogadas}/${c.daFase1.length}`
    }
    const naQuadra = c.daUltimaRodada.find((m) => !isPlayed(m)) ?? c.daUltimaRodada[0]
    return naQuadra ? rotuloDaPartida(naQuadra).replace('🏆 ', '').toLowerCase() : 'mata-mata'
  }

  /** O que decide o ranking deste dia: gravado no play, para nao mudar depois. */
  const criterioDoDia: CriterioDoDia = session.criterio_dia ?? 'pontos'

  /** Os pontos que o bye pagou neste play (so existe no grupos+duplas). */
  const byeDoDia = useMemo(
    () => pontosDeBye([session], matches),
    [session, matches],
  )

  /** O podio do mata-mata, quando o play foi em grupos+duplas. */
  const duplasPorCategoria = useMemo(
    () =>
      soFase2
        ? cats.map((_, ci) => {
            const duos = duosDaCategoria(session, ci)
            return rankDuplasDoDia(
              partidasDaFase2.filter((m) => catDe(m) === ci),
              nameOf,
              byeDoDia.porDupla,
              duos.length ? duos : undefined,
            )
          })
        : [],
    [soFase2, cats, session, partidasDaFase2, nameOf, byeDoDia, catDe],
  )
  /** Os pontos por colocacao deste play (vazio sem tabela ou antes de alguma categoria terminar). */
  const colocacaoDoDia = useMemo(() => pontosDeColocacao(session, matches), [session, matches])
  /** CAMPEONATO: a categoria escolhida para o ranking, o texto e a arte (null = todas). */
  const [catArte, setCatArte] = useState<number | null>(null)
  /** O podio da chave no recorte escolhido (uma categoria so = o de sempre). */
  const duplasDoDia = useMemo(
    () => (catArte === null ? (duplasPorCategoria.length === 1 ? duplasPorCategoria[0] : []) : (duplasPorCategoria[catArte] ?? [])),
    [duplasPorCategoria, catArte],
  )

  const dayRows = useMemo(() => {
    const todas = playedMatches(data, { sessionId: session.id })
    // a fase de grupos so serviu para formar as duplas; da fase 2 em diante conta
    const ms = soFase2 ? todas.filter((m) => (m.fase ?? 1) >= 2) : todas
    // com tabela de colocacao os pontos do dia sao os da colocacao final
    if (soFase2 && session.pontuacao?.length) {
      // todas as partidas do dia (tambem as dos grupos): quem nao entrou na chave
      // aparece com os pontos de "fase de grupos" quando a categoria fecha
      return rankPlayers(aplicarColocacao(computeStatsComPontos([session], todas), pontosDeColocacao(session, todas)), nameOf)
    }
    // empate exato: decidido na quadra ou pelo confronto direto (todas e grupos)
    return ordenarComDesempates(
      rankPlayers(aplicarBye(computeStats(ms), byeDoDia.porJogadora), nameOf, criterioDoDia),
      soFase2 ? [] : (session.desempates_grupo ?? []),
      soFase2 ? undefined : partidasDoConfronto(session, ms),
    ).lista
  }, [data, session, nameOf, soFase2, criterioDoDia])

  /** Os desempates em quadra do dia (so nos formatos todas e grupos). */
  const desempatesDoDia = useMemo(() => (soFase2 ? [] : (session.desempates_grupo ?? [])), [soFase2, session.desempates_grupo])
  /** As partidas do dia que valem para o confronto direto (plays desde 19/10, todas e grupos). */
  const partidasConfronto = useMemo(
    () => (soFase2 ? undefined : partidasDoConfronto(session, playedMatches(data, { sessionId: session.id }))),
    [soFase2, session, data],
  )

  /**
   * Como o dia e dividido para o podio.
   *
   * No formato com fase 2 nao ha divisao: os grupos ja se misturaram no
   * mata-mata, e o podio do dia e um so, pela campanha de cada uma da fase 2
   * em diante. Nos outros formatos continua sendo o grupo.
   */
  const podios = useMemo(
    () => podiosDoDia(dayRows, soFase2 ? null : session.groups, criterioDoDia, desempatesDoDia, partidasConfronto),
    [dayRows, session.groups, soFase2, criterioDoDia, desempatesDoDia, partidasConfronto],
  )
  /** O lugar no podio de cada uma (1, 2, 3), para o bonus do sorteio: nas duplas, a medalha da dupla. */
  const colocacaoNoSorteio = useMemo(() => {
    const m = new Map<string, number>()
    if (soFase2) {
      for (const d of duplasPorCategoria.flat()) if (d.medalha > 0) { m.set(d.a, 4 - d.medalha); m.set(d.b, 4 - d.medalha) }
    } else {
      for (const p of podios) p.rows.forEach((r, i) => m.set(r.player_id, i + 1))
    }
    return m
  }, [soFase2, duplasPorCategoria, podios])

  /**
   * EMPATE NO PODIO (todas e grupos): empatadas em tudo que mexem no podio,
   * ainda sem desempate em quadra. So aparece quando o grupo (ou o play, no
   * todas) ja nao tem partida por jogar -- antes disso o empate ainda pode
   * se desfazer sozinho.
   */
  const empatesAbertos = useMemo(() => {
    if (soFase2) return []
    const grupoAcabou = (gi: number) => {
      const g = session.groups?.length ? new Set(session.groups[gi]) : null
      return matches.every((m) => isPlayed(m) || (g !== null && !jogadorasDaPartida(m).some((id) => g.has(id))))
    }
    return empatesNoPodio(dayRows, session.groups, desempatesDoDia, partidasConfronto).filter((e) => grupoAcabou(e.grupo))
  }, [soFase2, session.groups, matches, dayRows, desempatesDoDia, partidasConfronto])

  /**
   * QUEM JA PODE IR EMBORA
   *
   * Nao basta "nao tem partida marcada": no grupos+duplas, entre o fim da
   * fase de grupos e a formacao das duplas todo mundo fica sem partida, e
   * ninguem esta liberada -- a proxima rodada ainda vai nascer.
   *
   * Entao sao duas condicoes: nenhuma partida sem placar, E nao seguir viva
   * na chave (nos outros formatos a fila ja nasce inteira, entao a primeira
   * condicao basta).
   */
  const jaPodemIr = useMemo(() => {
    // play encerrado nao libera ninguem: a noite acabou para todo mundo, e o
    // aviso viraria a lista inteira de quem jogou
    if (session.status === 'finished') return []
    const comJogo = new Set<string>()
    for (const m of matches) {
      if (isPlayed(m)) continue
      for (const id of jogadorasDaPartida(m)) comJogo.add(id)
    }
    if (soFase2) {
      // categoria sem as duplas formadas: a fase 2 ainda vai escolher quem fica
      const vivasAgora = new Set(vivas.flat())
      // quem perdeu a semifinal ainda joga o 3o lugar (montado junto com a final)
      const terceiro = esperamOTerceiroLugar(session, matches)
      return session.player_ids.filter((id) => {
        const ci = Math.max(0, categoriaDaJogadora(cats, session.groups, id))
        if (!porCategoria[ci]?.duos.length) return false
        return !comJogo.has(id) && !vivasAgora.has(id) && !terceiro.has(id)
      })
    }
    return session.player_ids.filter((id) => !comJogo.has(id))
  }, [matches, soFase2, session.groups, session.player_ids, session.status, vivas, cats, porCategoria])

  /** Perderam a semifinal e ainda nao jogaram o 3o lugar (que nasce junto com a final). */
  const esperandoTerceiro = useMemo(() => {
    if (!soFase2) return []
    const t = esperamOTerceiroLugar(session, matches)
    const comJogo = new Set(matches.filter((m) => !isPlayed(m)).flatMap(jogadorasDaPartida))
    // quem ja tem o 3o lugar marcado aparece na fila, nao aqui
    return session.player_ids.filter((id) => t.has(id) && !comJogo.has(id))
  }, [soFase2, session, matches])

  const doneCount = matches.filter(isPlayed).length

  /** "8 partidas", ou "7 a 9" quando um entra/sai deixou desigual. */
  const horario = useMemo(() => horarioDaNoite(matches), [matches])
  const jogosPorPessoa = useMemo(() => {
    const n = new Map(session.player_ids.map((id) => [id, 0]))
    for (const m of matches) for (const id of jogadorasDaPartida(m)) if (n.has(id)) n.set(id, (n.get(id) ?? 0) + 1)
    const v = [...n.values()]
    if (v.length === 0) return '—'
    const min = Math.min(...v)
    const max = Math.max(...v)
    return min === max ? `${min} partidas` : `${min} a ${max} partidas`
  }, [matches, session.player_ids])
  const finished = session.status === 'finished'
  // so com o play aberto: finalizou, a marca de novata sai
  const novatasDoPlay = useMemo(() => (finished ? new Set<string>() : novatas(data, session.id)), [finished, data, session.id])
  const grupos = session.groups ?? null
  /** A forca de cada pessoa na data do play, como ela estava ao montar os grupos. */
  const forcaDoDia = useMemo(() => ratings(data, session.date), [data, session.date])
  /** Em avaliacao (menos de 3 plays ANTES deste): a nota fica oculta para quem nao e admin. */
  const avaliacaoNoPlay = useMemo(
    () => emAvaliacao({ ...data, matches: data.matches.filter((m) => m.session_id !== session.id) }),
    [data, session.id],
  )
  /** A forca de cada dupla ANTES deste play (a da aba Dupla), para o cartao da quadra de quem so olha. */
  const duplasAntes = useMemo(
    () => forcaDeDuplas({ ...data, matches: data.matches.filter((m) => m.session_id !== session.id) }),
    [data, session.id],
  )
  // com alguem em avaliacao a forca da dupla entregaria a dela (parte da media das duas): so "🔍" para quem nao e admin
  const forcaDoTime = (time: string[]): string => {
    if (!canEdit && time.some((id) => avaliacaoNoPlay.has(id))) return '🔍'
    const d = duplasAntes.get([...time].sort().join('|'))
    return String(d?.nota ?? forcaDaDupla(notaDeForca(forcaDoDia.get(time[0]) ?? 2), notaDeForca(forcaDoDia.get(time[1]) ?? 2)))
  }
  const grupoDe = useMemo(() => {
    const map = new Map<string, number>()
    grupos?.forEach((g, i) => g.forEach((id) => map.set(id, i + 1)))
    return map
  }, [grupos])


  // sequencias que avancaram neste play (so existe depois de finalizado);
  // da maior para a menor, porque a maior e o destaque do texto e do banner
  const passos = useMemo(
    () =>
      computeStreaks(data)
        .steps.filter((x) => x.session_id === session.id && x.streak >= 2)
        .sort((a, b) => b.streak - a.streak),
    [data, session.id],
  )
  const streaksDoDia = useMemo(
    () => new Map(passos.map((x) => [x.player_id, x.streak])),
    [passos],
  )

  /** Grupo escolhido para gerar o texto e a arte; null = o play inteiro. */
  const [grupoArte, setGrupoArte] = useState<number | null>(null)
  const podiosSel = useMemo(
    () => (grupoArte === null ? podios : podios.filter((p) => p.grupo === grupoArte)),
    [podios, grupoArte],
  )
  const rowsSel = useMemo(() => {
    if (ehCampeonato) {
      return catArte === null
        ? dayRows
        : dayRows.filter((s) => categoriaDaJogadora(cats, session.groups, s.player_id) === catArte)
    }
    return grupoArte === null ? dayRows : dayRows.filter((s) => grupoDe.get(s.player_id) === grupoArte)
  }, [dayRows, grupoDe, grupoArte, ehCampeonato, catArte, cats, session.groups])
  // o destaque e a maior sequencia entre quem esta neste recorte
  const award = useMemo(() => {
    const aqui = new Set(podiosSel.flatMap((p) => p.rows.map((x) => x.player_id)))
    return passos.find((x) => aqui.has(x.player_id))
  }, [passos, podiosSel])
  const awardLevel = award ? streakLevel(award.streak) : null

  // inicios e fins guardados no proprio celular, para nao dependerem da volta
  // do banco (ver src/lib/emQuadra.ts)
  const [inicios, setInicios] = useState<Horarios>(() => loadInicios())
  const [fins, setFins] = useState<Horarios>(() => loadFins())
  /**
   * Quem ainda nao chegou: o app pula as partidas dela ate ser desmarcada.
   * Fica NO PLAY (script 22), para todos os celulares verem; sem a coluna, so
   * neste aparelho, como antes.
   */
  const [ausentesLocais, setAusentesLocais] = useState<Set<string>>(
    () => new Set(loadAusentes()[session.id] ?? []),
  )
  const ausentesNoPlay = 'ausentes' in session && avisosDoBanco.colunas.has('sessions.ausentes') === false
  // so quem ESTA no play: quem saiu pelo Entra / sai ficava "nao chegou" no aviso (17/11)
  const ausentes = useMemo(
    () => new Set([...(ausentesNoPlay ? session.ausentes ?? [] : ausentesLocais)].filter((id) => session.player_ids.includes(id))),
    [ausentesNoPlay, session.ausentes, ausentesLocais, session.player_ids],
  )
  const [marcandoAusentes, setMarcandoAusentes] = useState(false)
  function alternarAusente(id: string) {
    const ausente = !ausentes.has(id)
    mesclarNoPlay(session.id, { campo: 'ausentes', id, ausente })
    const proximos = new Set(ausentes)
    if (ausente) proximos.add(id)
    else proximos.delete(id)
    setAusentesLocais((prev) => {
      const next = new Set(prev)
      if (ausente) next.add(id)
      else next.delete(id)
      saveAusentes({ ...loadAusentes(), [session.id]: [...next] })
      return next
    })
    void replanejarPelaAtrasada(id, proximos, ausente)
  }

  /**
   * A ATRASADA E O GRUPO DELA (02/11: a Ana Pretti atrasou; no grupo de 6 em
   * quartetos a unica partida sem ela tirava tambem a Wanessa, que esperou 1
   * hora enquanto as outras 4 emendavam 3). Enquanto o grupo dela nao comecou,
   * marcar "nao chegou" remonta o rodizio do grupo para que as partidas sem ela
   * girem entre todas as presentes (`ausentes` em `gerarFila`); desmarcar antes
   * de comecar volta ao plano normal. Grupo ja comecado: so empurra as partidas
   * dela para o fim, como sempre. A fila nova e conferida (`problemasDaFila`).
   */
  async function replanejarPelaAtrasada(id: string, proximos: Set<string>, ausente: boolean) {
    if (duplasFixas || finished) return
    const gruposDoPlay = session.groups?.length ? session.groups : [session.player_ids]
    const gi = gruposDoPlay.findIndex((g) => g.includes(id))
    if (gi < 0) return
    const grupo = gruposDoPlay[gi]
    const doGrupo = matches.filter((m) => (m.fase ?? 1) === 1 && jogadorasDaPartida(m).some((x) => grupo.includes(x)))
    if (doGrupo.length === 0) return
    const nome = (i: number) => (session.groups?.length ? nomeDoGrupo(gi) : `Grupo ${i + 1}`)
    if (doGrupo.some((m) => isPlayed(m) || iniciada(m))) {
      if (ausente) await replanejarComecado(id, gi, grupo, doGrupo, proximos, nome)
      return
    }
    const fila = gerarFila({
      playerIds: grupo,
      ratings: ratings(data, session.date),
      entrosamento: ajusteDeEntrosamento(data),
      history: buildHistory(playedMatches(data).filter((m) => m.session_id !== session.id)),
      genero: generoDoPlay,
      ausentes: new Set([...proximos].filter((x) => grupo.includes(x))),
      repetem: repetemNoPlay,
    })
    if (problemasDaFila([grupo], fila, nome, generoDoPlay, repetemNoPlay).length > 0) return
    const ultima = matches.reduce((n, m) => Math.max(n, m.round), 0)
    const novas = planToMatches(session.id, fila).map((m, i) => ({ ...m, round: ultima + i + 1 }))
    const doGrupoIds = new Set(doGrupo.map((m) => m.id))
    await replaceSessionMatches(session.id, [...matches.filter((m) => !doGrupoIds.has(m.id)), ...novas])
    const onde = session.groups?.length ? `do ${nomeDoGrupo(gi)}` : 'do play'
    anotarNoPlay(
      session.id,
      novoEvento(
        'refazer',
        ausente
          ? `Fila ${onde} refeita: ${nameOf(id)} ainda não chegou — as partidas sem ela giram entre todas`
          : `Fila ${onde} refeita: ${nameOf(id)} chegou antes de começar — volta o plano normal`,
      ),
    )
    onToast(ausente ? `Fila ${onde} refeita para ninguém ficar esperando ${nameOf(id)} ⏳` : `${nameOf(id)} chegou — fila ${onde} de volta ao normal`)
  }

  /**
   * GRUPO JA COMECADO (D46): so as pendentes do grupo mudam -- jogadas e em
   * quadra ficam -- para as partidas sem ela girarem entre todas as presentes.
   * Mesmo total de cada uma, todas as duplas, noite do mesmo tamanho; a fila
   * inteira do grupo e conferida (`problemasDaFila`). Sem melhora ou sem
   * conferir: so empurra as partidas dela para o fim, como antes.
   */
  async function replanejarComecado(
    id: string,
    gi: number,
    grupo: string[],
    doGrupo: Match[],
    proximos: Set<string>,
    nome: (i: number) => string,
  ) {
    if (doGrupo.some((m) => iniciada(m) && jogadorasDaPartida(m).includes(id))) return
    const fixas = doGrupo.filter((m) => isPlayed(m) || iniciada(m))
    const pendentes = doGrupo.filter((m) => !isPlayed(m) && !iniciada(m))
    const comoPlano = (ms: { team_a: [string, string]; team_b: [string, string] }[]): PlannedMatch[] =>
      ms.map((m) => ({ team_a: m.team_a, team_b: m.team_b, grupo: 0 }))
    if (problemasDaFila([grupo], comoPlano(doGrupo), nome, generoDoPlay, repetemNoPlay).length > 0) return
    const novas = pendentesPelaAtrasada({
      ids: grupo,
      fixas,
      pendentes,
      ausentes: new Set([...proximos].filter((x) => grupo.includes(x))),
      ratings: ratings(data, session.date),
      entrosamento: ajusteDeEntrosamento(data),
      genero: generoDoPlay,
    })
    if (!novas) return
    if (problemasDaFila([grupo], comoPlano([...fixas, ...novas]), nome, generoDoPlay, repetemNoPlay).length > 0) return
    const ultima = matches.reduce((n, m) => Math.max(n, m.round), 0)
    const plano = novas.map((m) => ({ ...m, grupo: gi }))
    const criadas = planToMatches(session.id, plano).map((m, i) => ({ ...m, round: ultima + i + 1 }))
    const sai = new Set(pendentes.map((m) => m.id))
    await replaceSessionMatches(session.id, [...matches.filter((m) => !sai.has(m.id)), ...criadas])
    const onde = session.groups?.length ? `do ${nomeDoGrupo(gi)}` : 'do play'
    anotarNoPlay(
      session.id,
      novoEvento(
        'refazer',
        `Fila ${onde} refeita: ${nameOf(id)} ainda não chegou — as ${plural(pendentes.length, 'partida que faltava', 'partidas que faltavam')} giram entre todas as presentes`,
      ),
    )
    onToast(`Fila ${onde} refeita para ninguém ficar esperando ${nameOf(id)} ⏳`)
  }

  function marcarInicio(id: string, quando: string | null) {
    setInicios((prev) => {
      const next = { ...prev }
      if (quando) next[id] = quando
      else delete next[id]
      saveInicios(next)
      return next
    })
  }

  function marcarFim(id: string, quando: string | null) {
    setFins((prev) => {
      const next = { ...prev }
      if (quando) next[id] = quando
      else delete next[id]
      saveFins(next)
      return next
    })
  }

  // limpa marcacoes de inicio de partidas que ja tem placar
  useEffect(() => {
    const vivas = new Set(matches.filter((m) => !isPlayed(m)).map((m) => m.id))
    const sujas = Object.keys(inicios).filter((id) => !vivas.has(id) && matches.some((m) => m.id === id))
    if (sujas.length === 0) return
    setInicios((prev) => {
      const next = { ...prev }
      for (const id of sujas) delete next[id]
      saveInicios(next)
      return next
    })
  }, [matches, inicios])

  /**
   * O inicio guardado neste aparelho so vale por uns minutos: ele cobre a
   * volta do banco atrasada logo depois do toque. Passado isso manda o banco --
   * senao, quando OUTRO celular cancelava o inicio, este continuava mostrando a
   * partida em quadra para sempre.
   */
  const inicioLocal = (id: string): string | null => {
    const t = inicios[id]
    return t && Date.now() - Date.parse(t) < 3 * 60 * 1000 ? t : null
  }
  const iniciada = (m: Match) => !isPlayed(m) && !!(m.started_at ?? inicioLocal(m.id))

  /** Hora em que a partida entrou em quadra (banco ou celular), se estiver rolando. */
  function inicioDe(m: Match): string | null {
    if (isPlayed(m)) return null
    return m.started_at ?? inicioLocal(m.id) ?? null
  }

  const emJogo = useMemo(() => matches.filter(iniciada), [matches, inicios])
  const pendentes = useMemo(
    () => matches.filter((m) => !isPlayed(m) && !iniciada(m)),
    [matches, inicios],
  )
  const jogadas = useMemo(() => matches.filter(isPlayed), [matches])

  const ocupadas = useMemo(() => {
    const s = new Set<string>()
    for (const m of emJogo) for (const id of jogadorasDaPartida(m)) s.add(id)
    return s
  }, [emJogo])

  /**
   * Quem nao pode entrar em quadra agora: quem esta jogando e quem ainda nao
   * chegou. Para a escolha da proxima partida da no mesmo -- a partida dela
   * espera -- mas na tela sao coisas diferentes, por isso dois conjuntos.
   */
  const indisponiveis = useMemo(() => {
    const s = new Set(ocupadas)
    for (const id of ausentes) if (session.player_ids.includes(id)) s.add(id)
    return s
  }, [ocupadas, ausentes, session.player_ids])

  /** Quantas partidas cada uma ja fez hoje. */
  const jogos = useMemo(() => {
    const map = new Map<string, number>()
    for (const m of jogadas) for (const id of jogadorasDaPartida(m)) map.set(id, (map.get(id) ?? 0) + 1)
    return map
  }, [jogadas])

  /**
   * Quantas partidas SEGUIDAS cada uma acabou de jogar, contando as jogadas e
   * as que estao em quadra, na ordem em que terminaram -- dentro do grupo
   * dela: a quadra do outro grupo terminar nao e descanso para ninguem daqui.
   * E com isto que a proxima partida evita mandar alguem para a terceira.
   *
   * MAS O RELOGIO CONTA: grupo que ficou fora esperando quadra (uma quadra a
   * menos, os grupos revezando) descansou de verdade. Em 02/11 o "jogaria a 3ª
   * seguida" aparecia para quem estava parada havia meia hora. Se entre uma
   * partida dela e a seguinte (ou agora) passou mais de ~60% de uma partida, a
   * sequencia quebra. Calculado na hora de abrir a lista (o relogio anda).
   */
  const duracaoDaPartida = minutosDaPartida(session.target, regraDoPlay) * 60000
  function seguidasAgora(): Map<string, number> {
    const agora = Date.now()
    const descanso = duracaoDaPartida * 0.6
    const emQuadraAgora = new Set(emJogo.map((m) => m.id))
    const fimDe = (m: Match) => (emQuadraAgora.has(m.id) ? agora : Date.parse(m.ended_at ?? fins[m.id] ?? '') || 0)
    const ordem = [...jogadas].sort((a, b) => fimDe(a) - fimDe(b) || a.round - b.round).concat(emJogo)
    const map = new Map<string, number>()
    for (const id of session.player_ids) {
      const grupo = grupos?.find((g) => g.includes(id)) ?? session.player_ids
      const doGrupo = ordem.filter((m) => grupo.includes(m.team_a[0]))
      let seq = 0
      // quando comecaria a proxima dela: agora
      let depois = agora
      for (let i = doGrupo.length - 1; i >= 0; i--) {
        const m = doGrupo[i]
        if (!jogadorasDaPartida(m).includes(id)) break
        const fim = fimDe(m)
        if (depois - fim >= descanso) break
        seq++
        depois = fim - duracaoDaPartida
      }
      map.set(id, seq)
    }
    return map
  }

  /** Duplas que ja jogaram ou estao jogando hoje: a segunda vez vai para o fim da fila. */
  const jaFormadas = useMemo(() => {
    const set = new Set<string>()
    for (const m of [...jogadas, ...emJogo]) {
      set.add(pairKey(m.team_a[0], m.team_a[1]))
      set.add(pairKey(m.team_b[0], m.team_b[1]))
    }
    return set
  }, [jogadas, emJogo])

  /**
   * Fila de espera: 0 e quem esta fora ha mais tempo. Sem hora registrada
   * (banco antigo, outro aparelho) a jogadora conta como "jogou ha muito".
   */
  const espera = useMemo(() => {
    const ultimo = new Map<string, number>()
    for (const m of jogadas) {
      const iso = m.ended_at ?? fins[m.id] ?? null
      const t = iso ? Date.parse(iso) : 0
      for (const id of jogadorasDaPartida(m)) {
        ultimo.set(id, Math.max(ultimo.get(id) ?? 0, Number.isNaN(t) ? 0 : t))
      }
    }
    return ordemDeEspera(session.player_ids, (id) => ultimo.get(id) ?? null)
  }, [jogadas, fins, session.player_ids])

  const quadras = useMemo(
    () => quadrasAbertas(session, emJogo),
    [session, emJogo],
  )
  const emQuadra = useMemo(() => {
    const map = new Map<number, Match>()
    for (const m of emJogo) if (!map.has(m.court)) map.set(m.court, m)
    return map
  }, [emJogo])
  /**
   * CAMPEONATO: as quadras que cada categoria usa agora -- as fixas dela, e as
   * de quem ja terminou tudo (para a categoria escolhida, ou a com mais jogo).
   */
  const quadrasDaCategoria = useMemo(
    () => quadrasDaCategoriaAgora({ ...session, ausentes: [...ausentes] }, porCategoria, emQuadra, catDe),
    [session, porCategoria, emQuadra, catDe, ausentes],
  )
  /** CAMPEONATO: de qual categoria a quadra e agora (null fora do campeonato). */
  const donaDa = (q: number): number | null => {
    if (!quadrasDaCategoria) return null
    const i = quadrasDaCategoria.findIndex((qs) => qs.includes(q))
    return i < 0 ? null : i
  }
  /**
   * QUANTO FALTA A NOITE, com o play rolando. Nos modos com fases conta
   * tambem o mata-mata que ainda nem foi montado, rodada por rodada, com o alvo
   * e o desempate de cada fase; no campeonato, por categoria (elas jogam ao
   * mesmo tempo, a noite acaba com a mais longa).
   */
  /** O ritmo medido das partidas desta noite (inicio -> placar): a previsao anda nele. */
  const ritmo = useMemo(() => ritmoDaNoite(matches, regras), [matches, regras])
  const restanteDaNoite = useMemo(() => {
    const r = contaDoRestante(session, matches, regras, porCategoria, quadrasDaCategoria, Date.now(), ritmo.fator)
    return r && { ...r, categorias: r.categorias.map((c) => ({ ...c, situacao: situacaoDaCategoria(porCategoria[c.ci]) })) }
  }, [matches, session, regras, porCategoria, quadrasDaCategoria, ritmo])
  /** O total da noite (com o mata-mata ainda por montar) e onde ele comeca na barra: a mesma conta do cartao da tela inicial. */
  const aoVivo = useMemo(() => resumoAoVivo(session, matches), [session, matches])
  // a noite comeca no 1o "Partida iniciada" (placar antigo sem inicio: vale o fim dele)
  const inicioDaNoite = useMemo(() => {
    const ts = matches.map((m) => m.started_at ?? m.ended_at).filter((x): x is string => !!x)
    return ts.length ? ts.reduce((a, b) => (new Date(a) < new Date(b) ? a : b)) : null
  }, [matches])

  /** Quadra que mudou de dona: de qual categoria era e para qual foi. */
  const cessaoDa = (q: number): { de: number; para: number } | null => {
    if (!quadrasDaCategoria) return null
    const de = cats.findIndex((c) => c.quadras.includes(q))
    const para = quadrasDaCategoria.findIndex((qs) => qs.includes(q))
    // de = -1: quadra aberta a mais no meio do campeonato, de nenhuma categoria
    return para >= 0 && de !== para ? { de, para } : null
  }

  /** Sugestao de proxima partida por quadra livre, respeitando escolhas na mao. */
  /**
   * As partidas como a tela as ve: com o inicio e o fim guardados neste
   * aparelho quando o banco ainda nao devolveu (ver emQuadra.ts).
   */
  const matchesDaTela = useMemo(
    () =>
      matches.map((m) => {
        // jogada: o inicio guardado no banco (D43); rolando: o do banco ou o deste celular
        const inicio = isPlayed(m) ? m.started_at ?? null : inicioDe(m)
        const fim = m.ended_at ?? fins[m.id] ?? null
        return inicio !== m.started_at || fim !== m.ended_at ? { ...m, started_at: inicio, ended_at: fim } : m
      }),
    [matches, inicios, fins],
  )

  const estadoQuadras = useMemo(
    () => estadoDasQuadras({ ...session, ausentes: [...ausentes] }, matchesDaTela, manuais),
    [session, matchesDaTela, manuais, ausentes],
  )
  const { filas, proximas } = estadoQuadras
  const [negandoQuadra, setNegandoQuadra] = useState(0)
  const legadoQuadras = hasSupabase && !('quadras_abertas' in session)

  /**
   * Quem nao esta disponivel para esta partida: as que estao em quadra agora e
   * as que ja foram escaladas para a proxima partida de outra quadra.
   */
  function ocupadasFora(m: Match): Set<string> {
    const fora = new Set<string>()
    for (const atual of [...emJogo, ...proximas.values()]) {
      if (atual.id === m.id) continue
      for (const id of jogadorasDaPartida(atual)) fora.add(id)
    }
    return fora
  }

  /** Quem nao esta nem jogando nem escalada para nenhuma quadra. */
  const livresAgora = useMemo(() => {
    const comprometidas = new Set(ocupadas)
    for (const m of proximas.values()) for (const id of jogadorasDaPartida(m)) comprometidas.add(id)
    return session.player_ids.filter((id) => !comprometidas.has(id) && !ausentes.has(id))
  }, [ocupadas, proximas, session.player_ids, ausentes])

  /**
   * "Proximas na fila": o que sobra das filas dos grupos depois das quadras,
   * intercalado pela posicao (a 1a de cada grupo, depois a 2a...), que e a
   * ordem em que vao acontecendo.
   */
  const filaPrevista = useMemo(() => {
    const naQuadra = new Set([...proximas.values()].map((m) => m.id))
    const restos = filas.map((f) => f.filter((m) => !naQuadra.has(m.id)))
    const out: Match[] = []
    for (let k = 0; restos.some((f) => k < f.length); k++) for (const f of restos) if (f[k]) out.push(f[k])
    return out
  }, [filas, proximas])

  /**
   * As duplas que jogam duas vezes no dia, por partida.
   *
   * Nao e sobra nem defeito: quando o grupo nao fecha certo (6, 7, 10, 11
   * meninas) algumas duplas repetem DE PROPOSITO, escolhidas para que cada
   * jogadora repita a mesma quantidade -- sem isso duas do grupo jogariam uma
   * partida a mais que as outras.
   */
  const duplasRepetidas = useMemo(() => {
    const vistas = new Map<string, Match>() // dupla -> primeira partida
    const porPartida = new Map<string, Repeticao>() // partida -> duplas que repetem
    /*
     * A repeticao veio de uma troca na mao? Com diario (script 20), so quando
     * a dupla tem quem ENTROU numa troca, em uma das duas partidas: a troca so
     * muda as duplas de quem entra. O tamanho de hoje do grupo nao serve para
     * isso -- um Entra / sai muda o tamanho e viraria as repeticoes do plano
     * em "troca na mao". Sem diario (plays antigos), vale o tamanho: o plano
     * so repete dupla quando o grupo nao fecha (6, 7, 10, 11...), e num grupo
     * de 8 toda repeticao veio de uma troca (21/09).
     */
    const eventos = session.eventos ?? []
    const trocas = eventos.filter((e) => e.tipo === 'troca' && e.round !== undefined && e.entra)
    const planejada = (d: [string, string], m: Match, primeira: Match) => {
      if (eventos.length > 0) {
        return !trocas.some((t) => d.includes(t.entra as string) && (t.round === m.round || t.round === primeira.round))
      }
      const g = grupos?.find((x) => x.includes(d[0]))
      return repeticoesPorJogadora(g ? g.length : session.player_ids.length) > 0 || (!!g && vezesDoRodizio(g, repetemNoPlay) > 1)
    }
    // so a fase 1: no mata-mata do grupos-duplas a dupla e fixa e joga toda partida junta
    for (const m of matches) {
      if ((m.fase ?? 1) >= 2) continue
      for (const d of [m.team_a, m.team_b]) {
        const k = pairKey(d[0], d[1])
        const primeira = vistas.get(k)
        if (primeira && primeira.id !== m.id) {
          const nomes = `${nameOf(d[0])} + ${nameOf(d[1])}`
          const antes = porPartida.get(m.id)
          porPartida.set(m.id, { duplas: [...(antes?.duplas ?? []), nomes], planejada: (antes?.planejada ?? true) && planejada(d, m, primeira) })
        } else if (!primeira) {
          vistas.set(k, m)
        }
      }
    }
    return porPartida
  }, [matches, nameOf, grupos, session.player_ids.length, session.eventos])

  /** "Com quem eu repito?" (dono, 16/11): cada dupla que joga mais de uma vez hoje, com as partidas dela. */
  const quemRepete = useMemo(() => {
    const porPar = new Map<string, { ids: [string, string]; partidas: Match[] }>()
    for (const m of matches) {
      if ((m.fase ?? 1) >= 2) continue
      for (const d of [m.team_a, m.team_b]) {
        const k = pairKey(d[0], d[1])
        const x = porPar.get(k) ?? { ids: [d[0], d[1]] as [string, string], partidas: [] }
        x.partidas.push(m)
        porPar.set(k, x)
      }
    }
    return [...porPar.values()].filter((x) => x.partidas.length > 1)
  }, [matches])
  /** Cada dupla que repete: se estava no plano e a ordem das vezes dela (jogadas, em quadra e a fila), para o "repete 1/2". */
  const repetem = useMemo(() => {
    const naNoite = new Map(
      [...emJogo, ...[...proximas.values()].filter((m) => !emJogo.some((x) => x.id === m.id)), ...filaPrevista].map((m, i) => [m.id, i]),
    )
    const quando = (m: Match) => (isPlayed(m) ? Date.parse(m.ended_at ?? '') || 0 : Number.MAX_SAFE_INTEGER / 2 + (naNoite.get(m.id) ?? 1e6))
    return new Map(
      quemRepete.map((x) => [
        pairKey(x.ids[0], x.ids[1]),
        {
          planejada: x.partidas.every((m) => duplasRepetidas.get(m.id)?.planejada ?? true),
          ordem: [...x.partidas].sort((a, b) => quando(a) - quando(b)).map((m) => m.id),
        },
      ]),
    )
  }, [quemRepete, duplasRepetidas, emJogo, proximas, filaPrevista])

  function setScore(m: Match, a: number | null, b: number | null, tie?: number | null) {
    // lancar o placar tambem encerra a partida: a quadra fica livre de novo
    const encerrando = a !== null && b !== null
    // corrigir um placar antigo nao muda a hora em que a partida terminou:
    // senao aquelas quatro voltariam para o fim da fila de espera
    const fim = encerrando ? m.ended_at ?? fins[m.id] ?? new Date().toISOString() : null
    // a hora de inicio fica guardada (D43): da a duracao real da partida e as
    // quadras em uso da previsao. O "em quadra" e "comecou E nao tem placar".
    const inicio = encerrando ? m.started_at ?? inicios[m.id] ?? null : null
    marcarInicio(m.id, null)
    marcarFim(m.id, fim)
    // `tie` vem so quando a partida foi decidida no tie; apagar o placar limpa
    saveMatches([
      { ...m, score_a: a, score_b: b, tie: encerrando ? tie ?? null : null, started_at: inicio, ended_at: fim },
    ])
  }

  /** Botao "partida iniciada": e a partir daqui que o app sabe quem esta em quadra. */
  function iniciar(m: Match, quadra: number) {
    const agora = new Date().toISOString()
    marcarInicio(m.id, agora)
    // a escolha na mao foi cumprida: a quadra volta a seguir a fila
    if (manuais[quadra]) escolherNaMao(quadra, null)
    saveMatches([{ ...m, court: quadra, started_at: agora }])
  }

  function cancelarInicio(m: Match) {
    marcarInicio(m.id, null)
    saveMatches([{ ...m, court: 0, started_at: null }])
  }

  useWakeLock(!finished)

  // o status vai em TODAS as do podio: quem olha a arte quer saber em que
  // degrau cada uma esta, nao so a campea
  const linhaDe = (s: (typeof dayRows)[number], comStatus: boolean): PosterRow => {
    const n = comStatus ? (streaksDoDia.get(s.player_id) ?? 0) : 0
    const lvl = n >= 2 ? streakLevel(n) : null
    return {
      name: nameOf(s.player_id),
      points: s.points,
      wins: s.wins,
      losses: s.losses,
      photo: playerById(s.player_id)?.photo_url ?? null,
      streak: n,
      statusTitle: lvl?.title,
      statusEmoji: lvl?.emoji,
      statusPoints: undefined,
    }
  }

  /**
   * A ARTE COM A FOTO DO PODIO: a organizadora tira a foto na hora (ou escolhe
   * da galeria) e ela vira o fundo da arte do grupo (`buildPosterComFoto`). Um
   * grupo (ou uma categoria, no podio de duplas) por arte -- cada foto de podio
   * e de um grupo.
   */
  const duplasDaFoto = soFase2 ? soComCampea(duplasDoDia) : []
  const podeArteComFoto = soFase2 ? duplasDaFoto.length > 0 : podiosSel.length === 1
  async function gerarArteComFoto(foto: File, enquadre: Enquadre) {
    const um = podiosSel.length === 1 ? podiosSel[0] : null
    if (!soFase2 && !um) {
      onToast('Escolha um grupo para a arte com foto')
      return
    }
    setGerando(true)
    try {
      const comum = { data: dateLabel(session.date), foto, logoUrl: URL_DO_LOGO, enquadre }
      const titulos = ['Campeãs do dia', 'Vice-campeãs', '3º lugar']
      const blob = soFase2
        ? await buildPosterComFoto({
            ...comum,
            titulo: ehCampeonato && catArte !== null ? `Pódio · Categoria ${cats[catArte].nome}` : 'Pódio do dia',
            rows: [],
            duplas: duplasDaFoto
              .filter((d) => d.medalha > 0)
              .slice(0, 3)
              .map((d) => ({ nomes: [nameOf(d.a), nameOf(d.b)], rotulo: titulos[3 - d.medalha] })),
          })
        : await buildPosterComFoto({
            ...comum,
            titulo: um!.grupo === null ? 'Pódio do dia' : `Pódio · Grupo ${um!.grupo}`,
            rows: rowsSel.slice(0, 7).map((s, i) => linhaDe(s, i < um!.rows.length)),
            noPodio: um!.rows.length,
          })
      setArte({ url: URL.createObjectURL(blob), blob })
    } catch (e) {
      onToast('Não consegui montar a arte com essa foto')
      console.error(e)
    } finally {
      setGerando(false)
    }
  }

  async function gerarArteDoDia() {
    setGerando(true)
    try {
      const logo = URL_DO_LOGO
      /*
       * No grupos+duplas a arte coroa o PODIO DA CHAVE, nao os pontos.
       *
       * Cada dupla vira um bloco de duas linhas, com a mesma medalha para as
       * duas -- o mesmo desenho ja usado para os grupos, que empilha blocos e
       * continua legivel no celular.
       */
      const recorte = ehCampeonato
        ? cats.map((c, ci) => ({ c, linhas: soComCampea(duplasPorCategoria[ci] ?? []) })).filter((_, ci) => catArte === null || catArte === ci)
        : [{ c: null, linhas: soComCampea(duplasDoDia) }]
      if (soFase2 && recorte.some((r) => r.linhas.length > 0)) {
        const porId = new Map(dayRows.map((s) => [s.player_id, s]))
        const titulos = ['Campeãs do dia', 'Vice-campeãs', '3º lugar']
        const blocos = recorte.flatMap(({ c, linhas }) =>
          linhas.slice(0, 3).map((d, i) => ({
            // no campeonato cada bloco diz de que categoria e
            titulo: c ? `${c.nome} · ${titulos[i]}` : titulos[i],
            medalha: i,
            rows: [d.a, d.b]
              .map((id) => porId.get(id))
              .filter((s): s is PlayerStat => Boolean(s))
              .map((s) => linhaDe(s, true)),
          })),
        )
        const blob = await buildDayPosterGrupos(dateLabel(session.date), blocos, logo)
        setArte({ url: URL.createObjectURL(blob), blob })
        return
      }

      const um = podiosSel.length === 1 ? podiosSel[0] : null
      // o podio grande so serve para exatamente tres: com empate ou grupo
      // pequeno o podio tem outro tamanho, e aí vale o bloco empilhado
      const cabeNoPodioGrande = um !== null && (um.grupo === null || um.rows.length === 3)
      const blob = cabeNoPodioGrande
        ? await buildDayPoster(
            dateLabel(session.date),
            rowsSel.slice(0, 8).map((s, i) => linhaDe(s, i < um.rows.length)),
            logo,
            um.grupo === null ? 'RANKING DO DIA' : `RANKING DO DIA · GRUPO ${um.grupo}`,
          )
        : await buildDayPosterGrupos(
            dateLabel(session.date),
            podiosSel.map((p) => ({
              titulo: p.grupo === null ? 'Pódio do dia' : `Grupo ${p.grupo}`,
              rows: p.rows.map((s) => linhaDe(s, true)),
            })),
            logo,
          )
      setArte({ url: URL.createObjectURL(blob), blob })
    } catch (e) {
      onToast('Não consegui gerar a imagem')
      console.error(e)
    } finally {
      setGerando(false)
    }
  }

  async function salvarArte() {
    if (!arte) return
    // no campeonato o recorte e a categoria; nos grupos, o grupo
    const recorte = ehCampeonato
      ? catArte === null ? null : `Categoria ${cats[catArte].nome}`
      : grupoArte === null ? null : `Grupo ${grupoArte}`
    const sufixo = recorte ? `-${recorte.toLowerCase().replace(/\s+/g, '')}` : ''
    const arquivo = new File([arte.blob], `play-${session.date}${sufixo}.${arte.blob.type === 'image/jpeg' ? 'jpg' : 'png'}`, { type: arte.blob.type })
    const deQuem = recorte ? ` · ${recorte}` : ''
    const resultado = await baixarOuCompartilhar(arquivo, `${session.title} — ${dateLabel(session.date)}${deQuem} 🏐`)
    if (resultado === 'baixou') onToast('Imagem salva 📸')
  }

  /**
   * Refaz so o que ainda nao aconteceu: junta as duplas que ainda faltam
   * formar e monta as partidas em cima do que ja foi jogado hoje.
   */
  async function regenerarPendentes(
    sessao: PlaySession = session,
    silencioso = false,
    /** `base`: as partidas ja com a troca aplicada; `fixa`: a partida trocada, que fica. */
    opcoes: { base?: Match[]; fixa?: string; automatico?: boolean } = {},
  ) {
    const base = opcoes.base ?? matches
    const fixa = (m: Match) => iniciada(m) || m.id === opcoes.fixa
    if (duplasFixas) {
      // dupla fixa nao tem rodizio individual para acertar: so volta para a fila o
      // confronto dupla x dupla que ainda falta
      const { preservadas, novas: filaNova } = refazerDuplasFixas(sessao, base, (m) => isPlayed(m) || fixa(m))
      const ultima = preservadas.reduce((n, m) => Math.max(n, m.round), 0)
      const novas = planToMatches(session.id, filaNova).map((m, i) => ({ ...m, round: ultima + i + 1 }))
      await replaceSessionMatches(session.id, [...preservadas, ...novas])
      mesclarNoPlay(session.id, { campo: 'rounds', minimo: preservadas.length + novas.length })
      if (!silencioso && !opcoes.automatico) {
        anotarNoPlay(session.id, novoEvento('refazer', `Refazer a fila: ${novas.length} partida${novas.length === 1 ? '' : 's'} na fila`))
        onToast('Fila refeita 🔄')
      }
      return
    }
    /*
     * SO OS GRUPOS EM QUE A CONTA NAO FECHA (`precisaRefazer`). Grupo certinho
     * fica como esta: em 05/10 o Refazer foi apertado 9 vezes num play que nao
     * precisava, e cada toque desmontava o rodizio de 6 que evita alguem
     * emendar 3 -- 14 das 18 meninas emendaram.
     */
    const gruposDoPlay = sessao.groups?.length ? sessao.groups : [sessao.player_ids]
    // so a fase de grupos que ainda nao comecou, e so dos grupos que precisam:
    // o mata-mata (de qualquer categoria) e os outros grupos ficam como estao.
    // A partida de quem ja saiu do play sai junto (`orfas`)
    const { precisam, orfas, naFila, preservadas } = planoDoRefazer({
      grupos: gruposDoPlay,
      jogadoras: sessao.player_ids,
      matches: base,
      fixa,
      genero: generoDoPlay,
      repetem: gruposQueRepetem(sessao.groups, sessao.grupos_repetem),
    })
    if (precisam.length === 0 && orfas.length === 0) {
      if (!silencioso && !opcoes.automatico) onToast('A fila já está certa — nada para refazer ✅')
      return
    }
    if (naFila.length === 0 && orfas.length === 0 && !silencioso && !opcoes.automatico) {
      onToast('Não há partidas na fila para refazer')
      return
    }
    const fila = refazerFila({
      playerIds: precisam.flat(),
      groups: sessao.groups?.length ? precisam : undefined,
      // a partida EM QUADRA (e a que acabou de ser trocada) conta como
      // acontecida: ela fica, entao a fila nova nao forma aquelas duplas de novo
      jogadas: preservadas.filter((m) => isPlayed(m) || fixa(m)),
      ratings: ratings(data, session.date),
      entrosamento: ajusteDeEntrosamento(data),
      history: buildHistory(playedMatches(data).filter((m) => m.session_id !== session.id)),
      genero: generoDoPlay,
      historyWeight: 1,
      repetem: gruposQueRepetem(sessao.groups, sessao.grupos_repetem),
    })
    // a fila nova entra depois da ultima posicao ja usada, para nao haver duas
    // partidas com o mesmo numero na lista
    const ultima = preservadas.reduce((n, m) => Math.max(n, m.round), 0)
    const novas = planToMatches(session.id, fila).map((m, i) => ({
      ...m,
      round: ultima + i + 1,
    }))
    await replaceSessionMatches(session.id, [...preservadas, ...novas])
    if (silencioso) {
      // veio do Entra / sai, que ja grava a sessao nova inteira (grupos e presenca mudaram)
      await saveSession({ ...sessao, rounds: preservadas.length + novas.length })
    } else {
      // so o total e o diario: regravar a sessao inteira daqui apagaria o que
      // outro celular mudou nela (duplas, desempates, quadras de outra categoria)
      mesclarNoPlay(session.id, { campo: 'rounds', minimo: preservadas.length + novas.length })
      anotarNoPlay(
        session.id,
        novoEvento(
          'refazer',
          `${opcoes.automatico ? 'Fila refeita sozinha depois da troca' : 'Refazer a fila'}: ${novas.length} partida${novas.length === 1 ? '' : 's'} refeita${novas.length === 1 ? '' : 's'}`,
        ),
      )
    }
    if (!silencioso) {
      onToast(
        opcoes.automatico
          ? 'Fila refeita para compensar a troca 🔄'
          : `${novas.length === 1 ? 'uma partida refeita' : `${novas.length} partidas refeitas`} 🔄`,
      )
    }
  }

  /**
   * ENTRA / SAI NO MEIO DO PLAY
   *
   * O caso tipico: o play esta cheio, alguem faltou e outra pessoa quer a
   * vaga -- inclusive alguem de fora, que e cadastrada na hora. Tres jeitos
   * de encaixar quem entra:
   *
   *  - "no lugar": herda exatamente as partidas que quem saiu ainda nao jogou
   *    (e a vaga na dupla fixa, no grupos+duplas). Nada mais muda.
   *  - "grupo escolhido" / "deixar o app encaixar": entra no grupo escolhido
   *    (ou no de forca media mais proxima da sua) e a fila que ainda nao
   *    aconteceu e refeita em cima do que ja foi jogado.
   *
   * Quem esta em quadra agora nao sai: a partida iniciada precisa terminar.
   */
  /** Quem entra pelo Entra / sai sem pagamento confirmado vai para o dia do play como "não pago" (dono, 19/11). */
  function anotarPendente(entraId: string | null, substitui: string | null = null) {
    const p = entraId ? data.players.find((x) => x.id === entraId) : undefined
    if (LIGA.id !== 'feminino' || !p || situacaoDoAtleta({ ...p, pago_avulso: false }, data, session.date).liberado) return
    try {
      const r = pendentesNoPlay(data, session.id, session.date, [p.id], substitui)
      if (r.dia) saveCheckinDia(r.dia)
      r.gravar.forEach(saveCheckin)
    } catch (e) {
      onToast(`${nameOf(p.id)} entrou, mas não foi para o Financeiro: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  async function substituir(p: {
    sai: string | null
    entra: { id: string } | { nome: string } | null
    onde: 'lugar' | 'auto' | 'grupo'
    grupo: number
  }) {
    const { sai, onde, grupo } = p
    if (!sai && !p.entra) return
    if (sai && matches.some((m) => iniciada(m) && jogadorasDaPartida(m).includes(sai))) {
      onToast(`${nameOf(sai)} está em quadra agora — lance o placar antes de tirá-la`)
      return
    }

    // quem entra: cadastrada, ou criada agora (reaproveitando se o nome ja existe)
    let entra: string | null = null
    // o nome de quem entra: quem e criada agora ainda nao esta no `data`
    // quando o toast sai, entao o nome vem do que foi digitado
    let nomeDeQuemEntra = ''
    if (p.entra && 'id' in p.entra) {
      entra = p.entra.id
      nomeDeQuemEntra = nameOf(entra)
    }
    if (p.entra && 'nome' in p.entra) {
      const nome = p.entra.nome.trim()
      if (!nome) return
      nomeDeQuemEntra = nome
      const existente = data.players.find((x) => normalizar(x.name) === normalizar(nome))
      if (existente) {
        entra = existente.id
      } else {
        const nova: Player = {
          id: uid(),
          name: nome,
          photo_url: null,
          active: true,
          created_at: new Date().toISOString(),
          categoria: 'isenta',
          pago_mes: null,
          pago_avulso: false,
        }
        await savePlayer(nova)
        entra = nova.id
      }
    }
    if (entra && session.player_ids.includes(entra)) {
      onToast(`${nomeDeQuemEntra} já está neste play`)
      return
    }

    const player_ids = session.player_ids.filter((id) => id !== sai)
    if (entra) player_ids.push(entra)

    // os grupos: tira quem saiu e poe quem entrou onde foi pedido
    let groups = session.groups ? session.groups.map((g) => g.filter((id) => id !== sai)) : null
    if (groups && entra) {
      let alvo: number
      if (onde === 'lugar' && sai) {
        alvo = Math.max(0, (session.groups as string[][]).findIndex((g) => g.includes(sai)))
      } else if (onde === 'grupo') {
        alvo = grupo
      } else if (groups.some((g) => g.length < 4)) {
        // quem saiu deixou um grupo sem os quatro do rodizio: o buraco vem
        // antes da forca, senao a troca seria recusada logo abaixo
        alvo = groups.findIndex((g) => g.length < 4)
      } else {
        // o grupo cuja forca media fica mais perto da dela
        const forcas = ratings(data, session.date)
        const minha = forcas.get(entra) ?? FORCA_PADRAO
        const media = (g: string[]) =>
          g.reduce((t, id) => t + (forcas.get(id) ?? FORCA_PADRAO), 0) / Math.max(1, g.length)
        alvo = groups.reduce(
          (melhor, g, i, todos) =>
            Math.abs(media(g) - minha) < Math.abs(media(todos[melhor]) - minha) ? i : melhor,
          0,
        )
      }
      groups = groups.map((g, i) => (i === alvo ? [...g, entra as string] : g))
    }
    if (groups && groups.some((g) => g.length < 4)) {
      onToast('Um grupo ficaria com menos de 4 — coloque alguém no lugar')
      return
    }

    // SAIU SEM JOGAR NAO DEVE O PLAY; A MENSALISTA QUE VOLTA DESFAZ A FALTA (auditoria de 11/12, como na lista)
    if (LIGA.id === 'feminino' && sai && !matches.some((m) => isPlayed(m) && jogadorasDaPartida(m).includes(sai))) {
      const r = saiuSemJogar(data, session.id, sai)
      if (r.apagar) deleteCheckin(r.apagar)
      if (r.naoVeio) saveCheckin(r.naoVeio)
      if (r.conferir) onToast(`${nameOf(sai)} saiu sem jogar: confira o lançamento dela em Financeiro › Dias`)
    }
    if (LIGA.id === 'feminino' && entra) {
      const falta = `falta:play:${session.id}:${entra}`
      if (data.mensalidadeItens.some((i) => i.id === falta)) deleteItemDaMensalidade(falta)
      marcarVaga(session.date, entra, false)
      const dias = new Set(data.checkinDias.filter((d) => d.session_id === session.id).map((d) => d.id))
      for (const c of data.checkins.filter((c) => dias.has(c.dia_id) && c.substitui === entra)) saveCheckin({ ...c, substitui: null })
      // saiu sem jogar e voltou: o lancamento que virou "nao compareceu" volta a cobrar
      const volta = data.checkins.find((c) => dias.has(c.dia_id) && c.player_id === entra && !c.compareceu && c.modo === 'integral' && !c.credito_checkin)
      if (volta) saveCheckin({ ...volta, compareceu: true })
    }

    const duos = session.duos
      ? session.duos.map((d) => d.map((id) => (id === sai && entra ? entra : id)) as [string, string])
      : session.duos
    const quem = sai && entra ? `${nameOf(sai)} saiu, ${nomeDeQuemEntra} entrou` : sai ? `${nameOf(sai)} saiu` : `${nomeDeQuemEntra} entrou`
    const como = onde === 'lugar' ? 'no lugar dela' : onde === 'grupo' ? `no grupo ${grupo + 1}, fila refeita` : 'encaixe automático, fila refeita'
    const nova: PlaySession = comEvento({ ...session, player_ids, groups, duos, ausentes: session.ausentes?.filter((id) => id !== sai) ?? session.ausentes }, 'entra-sai', `Entra / sai: ${quem} (${como})`, entra ? { entra } : undefined)

    if (onde === 'lugar' && sai && entra) {
      const trocadas = matches
        .filter((m) => !isPlayed(m) && jogadorasDaPartida(m).includes(sai))
        .map((m) => trocarNaPartida(m, sai, entra as string))
      if (trocadas.length) await saveMatches(trocadas)
      await saveSession(nova)
      onToast(`${nomeDeQuemEntra} entrou no lugar de ${nameOf(sai)} 🔁`)
      return
    }

    await saveSession(nova)
    await regenerarPendentes(nova, true)
    onToast(entra ? `${nomeDeQuemEntra} entrou no play 🔁` : `${nameOf(sai as string)} saiu do play`)
  }

  async function regenerate() {
    if (doneCount > 0 && !confirm('Já existem placares lançados. Gerar novas duplas apaga todos os resultados deste play. Continuar?')) return
    // nas duplas fixas a noite recomeca com as MESMAS duplas: so a fila e refeita
    const fila = duplasFixas
      ? filaDasDuplasFixas(session)
      : gerarFila({
          playerIds: session.player_ids,
          groups: session.groups ?? undefined,
          ratings: ratings(data, session.date),
          entrosamento: ajusteDeEntrosamento(data),
          history: buildHistory(playedMatches(data).filter((m) => m.session_id !== session.id)),
          genero: generoDoPlay,
          repetem: repetemNoPlay,
        })
    await replaceSessionMatches(session.id, planToMatches(session.id, fila))
    // a noite recomeca do zero: duplas, desempates e quadras cedidas tambem
    await saveSession(
      comEvento(
        { ...session, rounds: fila.length, duos: null, desempates_grupo: null, quadras_cedidas: null },
        'refazer-tudo',
        `Refazer tudo: ${fila.length} partidas novas`,
      ),
    )
    onToast('Novas duplas geradas 🔄')
  }

  /**
   * ARRUMAR OS GRUPOS ANTES DE COMECAR
   *
   * Criado o play, as vezes alguem precisa mudar de grupo (chegou outra menina,
   * a dupla de amigas pediu, o grupo ficou forte demais) -- e o unico jeito era
   * apagar e criar de novo. Enquanto NENHUMA partida foi iniciada nem lancada,
   * os grupos se arrumam como na criacao e a fila e refeita do zero, igual ao
   * "Refazer tudo". Depois do 1º "Partida iniciada" o caminho e o Entra / sai.
   * Nas duplas fixas o grupo e a categoria das duplas: la nao aparece.
   */
  const podeArrumarGrupos = canEdit && !finished && !duplasFixas && matches.every((m) => !isPlayed(m) && !iniciada(m))
  async function salvarGrupos(groups: string[][], repetemIdx: number[]) {
    // conferido de novo aqui: outro celular pode ter iniciado uma partida
    if (matches.some((m) => isPlayed(m) || iniciada(m))) {
      onToast('O play já começou — agora só pelo 🔁 Entra / sai')
      setArrumando(null)
      return
    }
    // o rascunho saiu do play de antes: alguem entrou ou saiu (Entra / sai) em outro celular
    const noRascunho = groups.flat()
    if (noRascunho.length !== session.player_ids.length || session.player_ids.some((id) => !noRascunho.includes(id))) {
      onToast('Alguém entrou ou saiu do play enquanto você arrumava — abra o ✏️ Arrumar grupos de novo')
      setArrumando(null)
      return
    }
    const grupoDe = (gs: string[][], id: string) => gs.findIndex((g) => g.includes(id))
    const mudaram = session.player_ids.filter((id) => grupoDe(session.groups ?? [], id) !== grupoDe(groups, id))
    const grupos_repetem = repetemIdx.filter((i) => groups[i] && podeRepetirRodizio(groups[i].length)).sort()
    const repetemAntes = [...(session.grupos_repetem ?? [])].sort()
    const mudouRepete = grupos_repetem.join() !== repetemAntes.join()
    if (mudaram.length === 0 && !mudouRepete) {
      setArrumando(null)
      return
    }
    const repetem = gruposQueRepetem(groups, grupos_repetem)
    // a fila nova sai CONFERIDA (grupos, jogos de cada uma, duplas do rodizio):
    // se nao fechar, nada e gravado e o play fica como estava
    const { fila, problemas } = filaDosGruposArrumados({
      playerIds: session.player_ids,
      groups,
      nomeDoGrupo,
      ratings: ratings(data, session.date),
      entrosamento: ajusteDeEntrosamento(data),
      history: buildHistory(playedMatches(data).filter((m) => m.session_id !== session.id)),
      genero: generoDoPlay,
      repetem,
    })
    if (problemas.length) {
      onToast(`Não salvei: ${problemas[0]}`)
      return
    }
    await replaceSessionMatches(session.id, planToMatches(session.id, fila))
    const partes = [
      ...(mudaram.length ? [mudaram.map((id) => `${nameOf(id)} → ${nomeDoGrupo(grupoDe(groups, id))}`).join(', ')] : []),
      ...(mudouRepete
        ? [grupos_repetem.length ? `todas repetem uma vez em ${grupos_repetem.map((i) => nomeDoGrupo(i)).join(', ')}` : 'ninguém repete o rodízio']
        : []),
    ]
    const texto = `Grupos arrumados antes de começar: ${partes.join('; ')}`
    await saveSession(
      comEvento({ ...session, groups, grupos_repetem: grupos_repetem.length ? grupos_repetem : null, rounds: fila.length, duos: null, desempates_grupo: null, quadras_cedidas: null }, 'grupos', texto),
    )
    setArrumando(null)
    onToast('Grupos salvos e fila refeita 👥')
  }

  /** Grava o desempate decidido em quadra (substitui o do mesmo conjunto de empatadas). */
  function salvarDesempate(grupo: number, ordem: string[], como: DesempateDeGrupo['como']) {
    mesclarNoPlay(session.id, { campo: 'desempates_grupo', d: { grupo, ordem, como, at: new Date().toISOString() } })
    const nome = duplasFixas ? nomeDaDuplaFixa : nameOf
    const texto = `Desempate (${como === 'simples' ? 'simples 1x1' : 'par ou ímpar'}): ${ordem.map((id, i) => `${i + 1}ª ${nome(id)}`).join(', ')}`
    anotarNoPlay(session.id, novoEvento('desempate', texto))
    onToast('Desempate anotado ✅')
  }

  /** Montando duplas ou a proxima rodada agora: trava os botoes contra o toque duplo. */
  const [montando, setMontando] = useState(false)

  /** A proxima posicao livre na fila: depois de TODAS as partidas, de todas as categorias. */
  const proximaPosicao = () => matches.reduce((t, m) => Math.max(t, m.round), 0) + 1

  /**
   * DUPLAS FIXAS: a chave sai da classificacao das duplas da categoria (as
   * duplas ja existem desde a criacao), cortada no `duplas_mm`. Bye para as
   * melhores e melhor contra pior, como no campeonato.
   */
  async function gerarChaveDasDuplasFixas(ci: number) {
    const c = porCategoria[ci]
    if (!c) return
    const cl = classificacaoDasDuplasFixas(session, ci, matches)
    if (cl.pendente.length > 0) {
      onToast('Antes, decida o empate em quadra (simples ou par ou ímpar)')
      return
    }
    const duos = cl.linhas.map((l) => l.dupla).slice(0, Math.max(2, session.duplas_mm ?? 8))
    if (duos.length < 2) {
      onToast('Poucas duplas para o mata-mata')
      return
    }
    const { byes, jogos } = rodadaDoMataMata(duos)
    const fila = jogos.map(([a, b]) => ({ team_a: a, team_b: b, grupo: 0, fase: 2 }))
    const inicio = proximaPosicao()
    const novas = planToMatches(session.id, fila).map((m, i) => ({ ...m, round: inicio + i }))
    const daCategoria = c.cat.grupos.flatMap((g) => session.groups?.[g] ?? [])
    mesclarNoPlay(session.id, { campo: 'duos', tirar: daCategoria, por: duos })
    mesclarNoPlay(session.id, { campo: 'rounds', minimo: matches.length + novas.length })
    await saveMatches(novas)
    onToast(
      `${ehCampeonato ? `Categoria ${c.cat.nome} — ` : ''}${nomeDaRodada(duos.length)}: ${duos.length} duplas` +
        (byes.length ? `, ${byes.length} de bye 🤝` : ' 🤝'),
    )
  }

  /**
   * FORMAR AS DUPLAS de uma categoria: 1a com 1a, pela classificacao de cada
   * grupo (vitorias, pontos, saldo, confronto direto e o desempate em quadra).
   * Com empate pendente nao forma: a organizadora decide em quadra antes.
   */
  async function gerarFase2(ci: number) {
    if (duplasFixas) return gerarChaveDasDuplasFixas(ci)
    const c = porCategoria[ci]
    if (!c || c.cat.grupos.length < 2) {
      onToast('Esta categoria não tem grupos')
      return
    }
    const { colocacoes, pendentes } = colocacoesDaCategoria(session, ci, matches)
    if (pendentes.length > 0) {
      onToast('Antes, decida o empate em quadra (simples ou par ou ímpar)')
      return
    }
    const duos = duplasDaFase2(colocacoes, session.duplas_mm ?? 8)
    if (duos.length < 2) {
      onToast('Poucas duplas para o mata-mata')
      return
    }
    const { byes, jogos } = rodadaDoMataMata(duos)
    const fila = jogos.map(([a, b]) => ({ team_a: a, team_b: b, grupo: 0, fase: 2 }))
    const inicio = proximaPosicao()
    const novas = planToMatches(session.id, fila).map((m, i) => ({ ...m, round: inicio + i }))
    // so as duplas DESTA categoria, sobre o que esta no banco: outro celular
    // pode ter acabado de formar as de outra categoria
    const daCategoria = c.cat.grupos.flatMap((g) => session.groups?.[g] ?? [])
    mesclarNoPlay(session.id, { campo: 'duos', tirar: daCategoria, por: duos })
    mesclarNoPlay(session.id, { campo: 'rounds', minimo: matches.length + novas.length })
    await saveMatches(novas)
    onToast(
      `${ehCampeonato ? `Categoria ${c.cat.nome} — ` : ''}${nomeDaRodada(duos.length)}: ${duos.length} duplas` +
        (byes.length ? `, ${byes.length} de bye 🤝` : ' 🤝'),
    )
  }

  /**
   * A proxima rodada do mata-mata de uma categoria: quem nao perdeu segue, na
   * ordem de forca.
   *
   * Os byes da primeira rodada nao precisam ser guardados: quem nunca perdeu
   * esta vivo, e `duplasVivas` deduz isso das partidas ja lancadas.
   */
  async function gerarProximaRodada(ci: number) {
    const c = porCategoria[ci]
    if (!c || c.vivas.length < 2) {
      onToast('O mata-mata já tem campeã')
      return
    }
    const { jogos } = rodadaDoMataMata(c.vivas)
    const fase = c.ultimaFase + 1
    const fila: PlannedMatch[] = jogos.map(([a, b]) => ({ team_a: a, team_b: b, grupo: 0, fase }))

    /*
     * Vai sair a FINAL? Entao as duas que perderam a semi jogam o 3o lugar.
     *
     * Na mesma fase, para nao ficarem "acima" das finalistas na hora de
     * medir ate onde cada dupla chegou -- e marcada, para o app nao contar
     * essa partida como se a fase tivesse duas rodadas. Roda em paralelo com
     * a final, na quadra ao lado, entao nao alonga a noite.
     */
    if (c.vivas.length === 2) {
      const perdedoras = c.daUltimaRodada
        .filter(isPlayed)
        .map((m) =>
          ((m.score_a as number) > (m.score_b as number) ? m.team_b : m.team_a) as [string, string],
        )
      if (perdedoras.length === 2) {
        fila.push({
          team_a: perdedoras[0],
          team_b: perdedoras[1],
          grupo: 0,
          fase,
          disputa3o: true,
        })
      }
    }
    const inicio = proximaPosicao()
    const novas = planToMatches(session.id, fila).map((m, i) => ({ ...m, round: inicio + i }))
    mesclarNoPlay(session.id, { campo: 'rounds', minimo: matches.length + novas.length })
    await saveMatches(novas)
    onToast(`${ehCampeonato ? `Categoria ${c.cat.nome} — ` : ''}${nomeDaRodada(c.vivas.length)} montada 🥅`)
  }

  async function finish() {
    if (doneCount < matches.length && !confirm(`Ainda faltam ${matches.length - doneCount} partidas sem placar. Finalizar mesmo assim?`)) return
    // categoria que nao fechou a chave fica sem podio, sem fogo e sem pontos de colocacao
    if (faltaFase && !confirm(`${ehCampeonato ? 'Uma categoria ainda' : 'O play ainda'} tem fase pela frente (duplas ou próxima rodada). Sem ela não há pódio${session.pontuacao?.length ? ' nem pontos de colocação' : ''}. Finalizar mesmo assim?`)) return
    // empate no podio sem desempate: nao trava, mas as empatadas sobem juntas
    if (
      empatesAbertos.length > 0 &&
      !confirm(
        `Há empate no pódio sem desempate (${empatesAbertos.map((e) => e.ids.map(nameOf).join(' × ')).join('; ')}). Sem ele, as empatadas sobem juntas. Finalizar assim?`,
      )
    )
      return
    // reaberto para corrigir: o credito da avulsa ja foi gasto na 1a vez (gastar
    // de novo comeria o que ela pagou para o PROXIMO play)
    const jaFinalizado = (session.eventos ?? []).some((e) => e.tipo === 'reabrir')
    // o credito da avulsa vale por UM play: finalizado, ela volta a dever (e o diario guarda quem gastou: apagar o play devolve)
    const gastas = jaFinalizado ? [] : consumirAvulsos(session.player_ids, data)
    const comCreditos = gastas.length
      ? { ...session, eventos: [...(session.eventos ?? []), { ...novoEvento('creditos', 'Crédito das avulsas gasto'), ids: gastas.map((p) => p.id) }] }
      : session
    await saveSession({ ...comCreditos, status: 'finished' })
    for (const p of gastas) await savePlayer(p)
    setShowRank(true)
    onToast(jaFinalizado ? 'Play finalizado de novo, com as correções 🏆' : 'Play finalizado! Pontos somados ao ranking do mês 🏆')
  }

  /**
   * REABRIR PARA CORRIGIR: o play finalizado volta a ficar aberto, o ✏️ das
   * "Já jogadas" corrige o placar e o Finalizar fecha de novo. Ranking, pódio
   * e força sao recalculados do placar, entao nada fica para desfazer na mao;
   * so o 🔥 espera o play ser finalizado de novo (ele so conta play finalizado).
   */
  async function reabrir() {
    const mes = monthOf(session.date)
    const aviso = mesFechado(data, mes)
      ? `\n\n⚠️ ${monthLabel(mes)} já foi fechado: corrigir um placar muda o ranking final do mês.`
      : ''
    if (
      !confirm(
        `Reabrir este play para corrigir placar?\n\nO placar se corrige no ✏️ da lista "Já jogadas". Depois, toque em "Finalizar" de novo — enquanto estiver aberto, o 🔥 não conta este play.${aviso}`,
      )
    )
      return
    await saveSession(comEvento({ ...session, status: 'open' }, 'reabrir', 'Play reaberto para corrigir placar'))
    onToast('Play reaberto 🔓 Corrija no ✏️ das "Já jogadas" e finalize de novo')
  }

  /**
   * O DIARIO DO PLAY: cada intervencao na mao fica anotada na sessao, com hora
   * e quantas partidas ja tinham acontecido. Em 21/09 uma troca de jogadora
   * deixou uma dupla repetida no fim da noite e ninguem sabia dizer quando a
   * troca tinha sido feita -- o app nao guardava. Agora guarda.
   */
  function novoEvento(tipo: EventoDoPlay['tipo'], texto: string, extra?: Pick<EventoDoPlay, 'round' | 'entra'>): EventoDoPlay {
    return { at: new Date().toISOString(), tipo, texto, jogadas: matches.filter((m) => isPlayed(m)).length, ...extra }
  }
  // o 'creditos' e conta do financeiro, nao intervencao na mao
  const intervencoes = (session.eventos ?? []).filter((e) => e.tipo !== 'creditos')
  /** Adia o play aberto que ainda nao comecou (choveu): muda a data e leva junto o dia do Financeiro ligado a ele. */
  async function adiar(novaData: string) {
    const r = adiarPlay(data, session, novaData)
    if ('erro' in r) {
      onToast(r.erro)
      return
    }
    for (const d of r.dias) saveCheckinDia(d)
    for (const v of r.vagas) {
      deleteVaga(v.sai)
      saveVaga(v.entra)
    }
    await saveSession(comEvento(r.sessao, 'adiar', `Play adiado de ${dateLabel(session.date)} para ${dateLabel(novaData)}`))
    setAdiando(false)
    onToast(`Play adiado para ${dateLabel(novaData)} 📅`)
  }

  function comEvento(sessao: PlaySession, tipo: EventoDoPlay['tipo'], texto: string, extra?: Pick<EventoDoPlay, 'entra'>): PlaySession {
    return { ...sessao, eventos: [...(sessao.eventos ?? []), novoEvento(tipo, texto, extra)] }
  }

  /** Troca as ocupadas por quem esta livre, mantendo equilibrio e duplas novas. */
  function trocar(m: Match, sai: string, entra: string) {
    if (ocupadas.has(entra)) {
      onToast(`${nameOf(entra)} está em quadra agora — espere a partida dela acabar`)
      return
    }
    if (ausentes.has(entra)) {
      onToast(`${nameOf(entra)} ainda não chegou — desmarque em "⏳ Quem não chegou" quando ela aparecer`)
      return
    }
    if (duplasFixas) {
      // DUPLA FIXA: quem entra assume o lugar na DUPLA, em todas as partidas que
      // ela ainda nao jogou (se ja tinha dupla, os dois trocam). As jogadas e a em
      // quadra ficam com quem jogou.
      const pendentes = matches.filter((x) => !isPlayed(x) && (x.id === m.id || !iniciada(x)))
      const mudadas = pendentes
        .filter((x) => jogadorasDaPartida(x).some((id) => id === sai || id === entra))
        .map((x) => trocarNaPartida(trocarNaPartida(x, sai, '__troca__'), entra, sai))
        .map((x) => trocarNaPartida(x, '__troca__', entra))
      saveMatches(mudadas)
      mesclarNoPlay(session.id, { campo: 'substituir', sai, entra })
      anotarNoPlay(
        session.id,
        novoEvento('troca', `Trocar na dupla: ${nameOf(sai)} → ${nameOf(entra)} (${mudadas.length} partida${mudadas.length === 1 ? '' : 's'})`, {
          round: m.round,
          entra,
        }),
      )
      return
    }
    const nova = trocarNaPartida(m, sai, entra)
    saveMatches([nova])
    // A FILA SE ARRUMA SOZINHA: a troca deixa uma com partida a mais e outra a
    // menos; o app refaz o que ainda nao comecou daquele grupo, mantendo esta
    // partida como ficou. Antes aparecia um aviso pedindo o Refazer, e
    // ninguem quer jogar com a fila errada
    void regenerarPendentes(session, false, {
      base: matches.map((x) => (x.id === nova.id ? nova : x)),
      fixa: nova.id,
      automatico: true,
    })
    // so o diario: a troca nao mexe na sessao, e grava-la inteira daqui
    // desfaria o que outro aparelho acabou de mudar nela
    anotarNoPlay(
      session.id,
      novoEvento(
        'troca',
        `Trocar jogadora na ${m.round}ª: ${nameOf(sai)} → ${nameOf(entra)} (${nameOf(nova.team_a[0])} + ${nameOf(nova.team_a[1])} × ${nameOf(nova.team_b[0])} + ${nameOf(nova.team_b[1])})`,
        { round: m.round, entra },
      ),
    )
  }

  const editable = canEdit && !finished

  // as abas do play (dono, 09/11): so o que existe neste play. Jogando: Quadras e Fila; finalizado: so Jogadas
  const abasDoPlay: { id: 'quadras' | 'fila' | 'jogadas' | 'grupos'; rotulo: string }[] = [
    ...(!finished ? ([{ id: 'quadras', rotulo: 'Quadras' }, { id: 'fila', rotulo: `Fila · ${filaPrevista.length}` }] as const) : []),
    { id: 'jogadas', rotulo: `Jogadas · ${jogadas.length}` },
    ...(grupos && grupos.length > 1 ? ([{ id: 'grupos', rotulo: ehCampeonato ? 'Categorias' : 'Grupos' }] as const) : []),
  ]
  const abaAtiva = abasDoPlay.some((a) => a.id === aba) ? aba : abasDoPlay[0].id

  return (
    <NovatasDoPlay.Provider value={novatasDoPlay}>
      <div className="pl-topo">
        <div className="row spread" style={{ alignItems: 'center', gap: 8 }}>
          <button className="pl-voltar" onClick={onBack}>‹ Plays</button>
          <span className="row wrap" style={{ gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
            {session.ranked === false && <span className="badge avulso">avulso</span>}
            {!contaNoStatus(session) && <span className="badge avulso">sem 🔥</span>}
            <BadgeDoPlay s={session} matches={matches} />
            {editable && (
              <button className="pl-mais" aria-label="Gerenciar o play" onClick={() => setGerenciando(true)}>⋯</button>
            )}
          </span>
        </div>
        <div style={{ marginTop: 10 }}>
          <h1 className="pl-titulo">{session.title}</h1>
          <div className="small" style={{ fontWeight: 700, marginTop: 2 }}>
            {session.ranked === false ? '🎈 Play avulso' : '🏆 Vale para o ranking'}
            {contaNoStatus(session) ? '' : ' · 🧊 sem status'}
            {' · '}
            {FORMATOS.find((f) => f.valor === (duplasFixas ? 'duplas-fixas' : ehCampeonato ? 'campeonato' : (session.format ?? 'todas')))?.rotulo ?? session.format}
            {' · '}
            {soFase2 && session.pontuacao?.length
              ? 'pontos pela colocação'
              : criterioDoDia === 'vitorias'
                ? 'dia por vitórias'
                : 'dia por pontos'}
          </div>
          <div className="small muted">
            {dateLabel(session.date)} · {session.player_ids.length} jogadoras · {quadras.length} quadra{quadras.length === 1 ? '' : 's'}
            {ehCampeonato
              ? ` · ${cats.length} categorias`
              : grupos && grupos.length > 1
                ? ` · ${grupos.length} grupos`
                : ''}
            {/* no grupos+duplas cada fase tem o seu alvo; o "ate N" unico enganaria */}
            {!(soFase2 && session.alvos?.length) && ` · até ${session.target} games`}
          </div>
          {(finished || !restanteDaNoite) && (
            <div className="tiny muted" style={{ marginTop: 2 }}>
              {explicarRegra(session.target, regraDoPlay)}
            </div>
          )}
          {matches.length > 0 && (finished || !restanteDaNoite) && (
            <div className="tiny" style={{ marginTop: 6, fontWeight: 700 }}>
              🎾 Cada menina jogou <strong>{jogosPorPessoa}</strong>
              {soFase2 ? ' na fase de grupos' : ''} ·{' '}
              {horario
                ? `início ${horaLocal(horario.inicio)} · último placar ${horaLocal(horario.fim)} · total ${formatarMinutos(horario.minutos)}`
                : `total ~${duracaoEstimada(matches.length, session.courts, minutosMedios(matches))} (estimado)`}
            </div>
          )}
          {matches.length > 0 && !finished && restanteDaNoite && (
            <PainelDaNoite
              jogadas={doneCount}
              total={Math.max(aoVivo.total, matches.length)}
              jogando={emJogo.length}
              marca={aoVivo.marca}
              falta={restanteDaNoite.falta}
              minutos={restanteDaNoite.minutos}
              comecou={doneCount > 0 || emJogo.length > 0}
              soFase2={soFase2}
              ritmo={ritmo}
              minutosCalibrados={minutosMedios(matches)}
              jogosPorPessoa={jogosPorPessoa}
              inicioDaNoite={inicioDaNoite}
            />
          )}
          {/* COMO VAI A NOITE: o resumo da criacao, para consultar com o play rolando */}
          {!finished && restanteDaNoite && (
            <details className="como-vai" style={{ marginTop: 6 }}>
              <summary className="tiny" style={{ fontWeight: 700, cursor: 'pointer' }}>📋 Como vai a noite</summary>
              <div className="stack tiny" style={{ gap: 4, marginTop: 6 }}>
                {restanteDaNoite.categorias.length > 1 &&
                  restanteDaNoite.categorias.map((c) => (
                    <div key={c.nome}>
                      <strong>Categoria {c.nome}</strong> · {c.situacao}
                      {c.minutos > 0 ? ` · falta uns ${formatarMinutos(c.minutos)}` : ''}
                    </div>
                  ))}
                <div>📐 {explicarRegra(session.target, regraDoPlay)}</div>
                <div>
                  ⏱️{' '}
                  {ritmo.minutosMedidos !== null
                    ? `As partidas de hoje estão levando uns ${Math.round(ritmo.minutosMedidos)} min (medido em ${plural(ritmo.medidas, 'partida')}); a calibragem dizia ${Math.round(minutosMedios(matches))}. A previsão do fim já anda nesse ritmo e fica mais certeira a cada placar.`
                    : `Uns ${Math.round(minutosMedios(matches))} min por partida, contando os games de quem perde e o desempate${soFase2 ? ' (cada fase tem o seu alvo e o seu desempate)' : ''}. Com as primeiras partidas iniciadas e lançadas, a previsão passa a usar o ritmo de hoje.`}
                </div>
                <div>
                  🏆{' '}
                  {session.ranked === false
                    ? 'Play avulso: não soma no ranking do mês.'
                    : soFase2 && session.pontuacao?.length
                      ? `Pontos do mês pela colocação final${ehCampeonato ? ', em cada categoria' : ''}: ${session.pontuacao.join(' / ')} (campeã, vice, 3º, semifinal, quartas, grupos).`
                      : soFase2
                        ? 'O mata-mata pontua pelos games; o pódio é da chave.'
                        : 'Quem vence leva os games que fez menos os da adversária (mínimo 1). O dia é por vitórias.'}
                </div>
                <div>🔥 {!contaNoStatus(session) ? 'Play sem status: o 🔥 de todas fica como está.' : soFase2 ? 'O pódio da chave (campeã, vice e 3º) segura o status.' : grupos && grupos.length > 1 ? 'O pódio de cada grupo segura o status.' : 'O top 3 segura o status.'}</div>
              </div>
            </details>
          )}
        </div>
        <div className="ini-grupo ini-met">
          {finished || !restanteDaNoite ? (
            <div><strong>{`${doneCount}/${matches.length}`}</strong><span>Partidas</span></div>
          ) : (
            <div><strong>{pendentes.length}</strong><span>Na fila</span></div>
          )}
          <div><strong>{emJogo.length}</strong><span>Em quadra</span></div>
          <div><strong style={{ fontSize: 18, lineHeight: '29px' }}>{dayRows[0] ? nameOf(dayRows[0].player_id).split(' ')[0] : '—'}</strong><span>Líder do dia</span></div>
        </div>
        <div className="pl-qa">
          <button className="btn ghost sm" onClick={async () => {
            const ok = await shareOrCopy(
              // na ORDEM DA FILA: em quadra, as proximas das quadras e o resto da fila
              scheduleText(
                session.date,
                session.title,
                session.courts,
                [...emJogo, ...[...proximas.values()].filter((m) => !emJogo.some((x) => x.id === m.id)), ...filaPrevista],
                nameOf,
                grupos,
                { nomeDoGrupo, jogadas: doneCount },
              ),
            )
            onToast(ok ? 'Partidas copiadas 💬' : 'Não consegui copiar')
          }}>💬 Enviar partidas</button>
          <button className="btn ghost sm" onClick={() => setShowRank(true)}>🏆 Ranking do dia</button>
        </div>
      </div>

      {session.ranked === false && (
        <div className="banner info">
          🎈 <strong>Play avulso:</strong> não soma no ranking do mês e faltar não conta. Entra na força e no histórico.
        </div>
      )}
      {!contaNoStatus(session) && (
        <div className="banner info">
          🧊 <strong>Play sem status:</strong> o 🔥 de todas fica como está, e faltar não conta.
        </div>
      )}
      <div className="pl-abas" role="tablist">
        {abasDoPlay.map((a) => (
          <button key={a.id} role="tab" aria-selected={a.id === abaAtiva} className={a.id === abaAtiva ? 'on' : ''} onClick={() => setAba(a.id)}>
            {a.rotulo}
          </button>
        ))}
      </div>

      {editable && faltaFase && abaAtiva !== 'quadras' && (
        <div className="ini-grupo pl-aviso-fase" style={{ marginBottom: 14 }}>
          <button className="ini-linha ini-chev" onClick={() => { setAba('quadras'); subirAoConteudo() }}>
            <span className="ini-ic rosa" aria-hidden="true">⏭️</span>
            <span className="g"><b>Falta montar a próxima fase</b><span className="sub">toque para ir montar</span></span>
          </button>
        </div>
      )}

      {abaAtiva === 'grupos' && (
      <>
      {grupos && grupos.length > 1 && arrumando && podeArrumarGrupos && (
        <ArrumarGrupos
          grupos={arrumando}
          nomeDoGrupo={nomeDoGrupo}
          classe={(i) => classeDoGrupo(ehCampeonato ? Math.max(0, cats.findIndex((c) => c.grupos.includes(i))) + 1 : i + 1)}
          nota={(id) => notaDeForca(forcaDoDia.get(id) ?? 2)}
          genero={generoDoPlay}
          onChange={setArrumando}
          onCancelar={() => setArrumando(null)}
          podeRepetir={session.format === 'grupos'}
          repetemAntes={session.grupos_repetem ?? []}
          onSalvar={(repetem) => void salvarGrupos(arrumando, repetem)}
        />
      )}
      {grupos && grupos.length > 1 && !(arrumando && podeArrumarGrupos) && (
        <div className="card">
          <div className="row spread" style={{ alignItems: 'baseline' }}>
            <div className="section-title">👥 Grupos</div>
            {podeArrumarGrupos && (
              <button className="btn ghost sm" onClick={() => setArrumando(grupos.map((g) => [...g]))}>
                ✏️ Arrumar grupos
              </button>
            )}
          </div>
          <div className="stack">
            {grupos.map((g, i) => {
              const notas = g.map((id) => notaDeForca(forcaDoDia.get(id) ?? 2))
              const total = notas.reduce((t, x) => t + x, 0)
              const media = Math.round(total / Math.max(1, g.length))
              return (
                // no campeonato a cor e a da CATEGORIA, a mesma das quadras dela
                <div key={i} className={`grupo-box ${classeDoGrupo(ehCampeonato ? Math.max(0, cats.findIndex((c) => c.grupos.includes(i))) + 1 : i + 1)}`}>
                  <div className="grupo-nome">{nomeDoGrupo(i)} · {g.length} meninas</div>
                  <div className="tiny muted" style={{ marginBottom: 4 }}>
                    💪 força média <strong>{media}</strong>
                    {' · '}
                    {nivelDeForca(media, mediaDaForca(data)).emoji} {nivelDeForca(media, mediaDaForca(data)).titulo}
                    {' · '}
                    total <strong>{total}</strong>
                  </div>
                  <div className="tiny">
                    {g
                      .map((id, k) =>
                        `${nameOf(id)}${novatasDoPlay.has(id) ? ' 🆕' : ''} ${
                          avaliacaoNoPlay.has(id)
                            ? canEdit
                              ? `${notas[k]} ${avaliacaoCurta(avaliacaoNoPlay.get(id) ?? 0)}`
                              : avaliacaoCurta(avaliacaoNoPlay.get(id) ?? 0)
                            : notas[k]
                        }`,
                      )
                      .join(' · ')}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="tiny muted" style={{ marginBottom: 0 }}>
            Cada grupo é um rodízio próprio e tem o seu pódio (1º, 2º e 3º). Os pontos continuam
            individuais e a classificação do dia é uma só.
          </p>
          {grupos.some((g) => g.some((id) => avaliacaoNoPlay.has(id))) && (
            <p className="tiny muted" style={{ marginBottom: 0 }}>
              {'🔍 Em avaliação (menos de 3 plays): a força ainda não aparece, e o grupo dela é a recomendação do app.'}
            </p>
          )}
        </div>
      )}

      </>
      )}

      {abaAtiva === 'quadras' && editable &&
        porCategoria
          .filter((c) => c.podeGerarFase2 || c.podeGerarRodada)
          .map((c) => (
            <div key={c.ci} className="card" style={{ borderColor: 'var(--marca)' }}>
              <div className="section-title" style={{ marginTop: 0 }}>
                ⏭️ {ehCampeonato ? `Categoria ${c.cat.nome}: ainda tem fase pela frente` : 'O play ainda tem fase pela frente'}
              </div>
              <p className="tiny muted" style={{ marginTop: 0 }}>
                {c.podeGerarFase2
                  ? duplasFixas
                    ? `Todas as duplas${ehCampeonato ? ' desta categoria' : ''} já se enfrentaram. O próximo passo é montar a chave do mata-mata pela classificação — só depois disso ${ehCampeonato ? 'a categoria' : 'o play'} tem pódio.`
                    : `A fase de grupos${ehCampeonato ? ' desta categoria' : ''} acabou. O próximo passo é formar as duplas fixas (1ª com 1ª) e montar a chave do mata-mata — só depois disso ${ehCampeonato ? 'a categoria' : 'o play'} tem pódio.`
                  : `A rodada terminou e ainda há ${c.vivas.length} duplas vivas. Monte a próxima antes de encerrar.`}
              </p>
              {c.podeGerarFase2 &&
                c.desempates.map((d) => (
                  <DesempateEmQuadra
                    key={`${d.grupo}-${d.ids.join('|')}`}
                    titulo={
                      duplasFixas
                        ? `${ehCampeonato ? `Categoria ${c.cat.nome} · ` : ''}duplas`
                        : `${ehCampeonato ? `${c.cat.nome} · ` : ''}grupo ${c.cat.grupos.indexOf(d.grupo) + 1}`
                    }
                    ids={d.ids}
                    nameOf={duplasFixas ? nomeDaDuplaFixa : nameOf}
                    onSalvar={(ordem, como) => salvarDesempate(d.grupo, ordem, como)}
                  />
                ))}
              <button
                className="btn pink block"
                disabled={montando || (c.podeGerarFase2 && c.desempates.length > 0)}
                onClick={async () => {
                  // um toque so: o segundo, antes de a tela atualizar, montaria a chave duas vezes
                  if (montando) return
                  setMontando(true)
                  try {
                    await (c.podeGerarFase2 ? gerarFase2(c.ci) : gerarProximaRodada(c.ci))
                  } finally {
                    setMontando(false)
                  }
                }}
              >
                {c.podeGerarFase2
                  ? duplasFixas
                    ? `🥅 Montar a chave${ehCampeonato ? ` da ${c.cat.nome}` : ''}`
                    : `🤝 Montar as duplas e a chave${ehCampeonato ? ` da ${c.cat.nome}` : ''}`
                  : c.vivas.length === 2
                    ? '🥅 Montar final e 3º lugar'
                    : `🥅 Montar ${c.rotuloDaProxima.toLowerCase()}`}
              </button>
            </div>
          ))}

      {abaAtiva === 'quadras' && (
      <div className="card">
        <div className="row spread" style={{ alignItems: 'baseline' }}>
          <div className="section-title" style={{ whiteSpace: 'nowrap' }}>🏐 Quadras</div>
          {editable && !finished && (
            <div className="row wrap" style={{ gap: 6, justifyContent: 'flex-end' }}>
              <button
                onAnimationEnd={() => setNegandoQuadra(0)}
                className={`btn ghost sm controle-quadra${negandoQuadra ? ' quadra-negada' : ''}`}
                title="Tirar uma quadra sem uso"
                onClick={() => {
                  if (quadras.length <= 1) {
                    setNegandoQuadra((n) => n + 1)
                    onToast('O play precisa de pelo menos 1 quadra')
                    return
                  }
                  if (!estadoQuadras.livres.length) {
                    setNegandoQuadra((n) => n + 1)
                    onToast('Todas as quadras estão em jogo')
                    return
                  }
                  if (legadoQuadras && (!estadoQuadras.livres.includes(session.courts) || cats.some((c) => ehCampeonato && c.quadras.includes(session.courts)))) {
                    onToast('Para tirar esta quadra, aplique o script 33 no banco')
                    return
                  }
                  // a mesma escolha de mudarQuadra; outro celular pode mudar o resultado no banco
                  const q = legadoQuadras ? session.courts : estadoQuadras.livres[estadoQuadras.livres.length - 1]
                  mesclarNoPlay(session.id, { campo: 'tirar_quadra' })
                  anotarNoPlay(session.id, novoEvento('quadra', `Quadra ${q} tirada`))
                  onToast(`Quadra ${q} tirada`)
                }}
              >
                ➖ quadra
              </button>
              <button
                className="btn ghost sm controle-quadra"
                title="Abrir outra quadra"
                aria-label={`Abrir outra quadra: ${estadoQuadras.abrir.length} disponíveis agora`}
                onClick={() => {
                  if (!estadoQuadras.abrir.length) {
                    onToast('Nenhum jogo pronto para outra quadra agora')
                    return
                  }
                  let q = 1
                  if (legadoQuadras) q = session.courts + 1
                  else while (quadras.includes(q)) q++
                  mesclarNoPlay(session.id, { campo: 'abrir_quadra' })
                  anotarNoPlay(session.id, novoEvento('quadra', `Quadra ${q} aberta`))
                  onToast(`Quadra ${q} aberta: já sugeri a próxima partida`)
                }}
              >
                {estadoQuadras.abrir.length > 0 && <span className="selo-quadras" aria-hidden="true">{estadoQuadras.abrir.length}</span>}
                ➕ quadra
              </button>
              <button className="btn ghost sm" onClick={() => setMarcandoAusentes(true)}>
                ⏳ Quem não chegou{ausentes.size > 0 ? ` (${ausentes.size})` : ''}
              </button>
            </div>
          )}
        </div>
        {ehCampeonato && (
          <div className="stack" style={{ gap: 6, marginBottom: 10 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              {porCategoria.map((c) => (
                <span key={c.ci} className="chip off" style={{ flex: 'none', cursor: 'default' }}>
                  <strong>{c.cat.nome}</strong>
                  <span className="tiny">{situacaoDaCategoria(c)}</span>
                </span>
              ))}
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="tiny muted">Ver:</span>
              <button className={`chip ${filtroCat === null ? 'on' : 'off'}`} style={{ flex: 'none' }} onClick={() => setFiltroCat(null)}>
                Todas
              </button>
              {cats.map((c, ci) => (
                <button key={ci} className={`chip ${filtroCat === ci ? 'on' : 'off'}`} style={{ flex: 'none' }} onClick={() => setFiltroCat(ci)}>
                  {c.nome}
                </button>
              ))}
            </div>
          </div>
        )}
        {ausentes.size > 0 && (
          <div className="banner warn" style={{ marginBottom: 10 }}>
            ⏳ <strong>Ainda não {ausentes.size === 1 ? 'chegou' : 'chegaram'}:</strong>{' '}
            {[...ausentes].map(nameOf).join(', ')}. As partidas {ausentes.size === 1 ? 'dela' : 'delas'}{' '}
            ficam para depois; quando chegar, desmarque que {ausentes.size === 1 ? 'ela entra' : 'elas entram'}{' '}
            na frente.
          </div>
        )}
        {jaClassificadas.map((j) => (
          <div key={j.categoria || 'unica'} className="banner ok classificadas">
            🎟️ <strong>
              {j.categoria && `Categoria ${j.categoria}: `}
              {j.duplas.length === 1 ? 'Já está' : 'Já estão'} {j.onde}
            </strong>{' '}
            {'—'}{' '}
            {j.duplas.map((d) => `${nameOf(d[0])} + ${nameOf(d[1])}`).join(', ')}.
          </div>
        ))}
        {!finished && esperandoTerceiro.length > 0 && (
          <div className="banner info">
            🥉 <strong>{esperandoTerceiro.length === 1 ? 'Espera' : 'Esperam'} o 3º lugar</strong> — joga junto com a final:{' '}
            {esperandoTerceiro.map(nameOf).join(', ')}.
          </div>
        )}
        {jaPodemIr.length > 0 && (
          <div className="banner ok livres">
            🚪 <strong>
              {jaPodemIr.length === 1 ? 'Já pode ir' : `Já podem ir (${jaPodemIr.length})`}
            </strong>{' '}
            — sem mais partida nesta noite:{' '}
            {jaPodemIr.map((id) => nameOf(id)).join(', ')}.
          </div>
        )}
        {matches.length === 0 ? (
          <Empty>Nenhuma partida gerada.</Empty>
        ) : ehCampeonato && filtroCat !== null && porCategoria[filtroCat]?.terminou && !emJogo.some((m) => catDe(m) === filtroCat) ? (
          <Empty icon="🏆">
            A categoria {cats[filtroCat].nome} terminou — as quadras dela foram para quem ainda está jogando.
          </Empty>
        ) : (
          quadras.flatMap<{ q: number; atual?: Match }>((q) => {
            const atuais = emJogo.filter((m) => m.court === q)
            return atuais.length ? atuais.map((atual) => ({ q, atual })) : [{ q, atual: undefined }]
          }).map(({ q, atual }) => {
            const proxima = proximas.get(q)
            const m = atual ?? proxima
            const cessao = cessaoDa(q)
            // quadra cedida por categoria que ja terminou: de onde veio, para quem foi,
            // e chips para a organizadora mandar para outra (vale em todos os celulares)
            const aviso = cessao && editable && (
              <div className="tiny muted row wrap" style={{ gap: 6, margin: '0 0 6px' }}>
                <span>
                  Quadra {q} · {cessao.de < 0 ? 'quadra a mais' : `cedida pela ${cats[cessao.de].nome}`} → <strong>{cats[cessao.para].nome}</strong>
                </span>
                {porCategoria
                  .filter((c) => !c.terminou && c.ci !== cessao.para)
                  .map((c) => (
                    <button
                      key={c.ci}
                      className="chip off"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => mesclarNoPlay(session.id, { campo: 'quadras_cedidas', quadra: String(q), categoria: c.ci })}
                    >
                      para a {c.cat.nome}
                    </button>
                  ))}
              </div>
            )
            if (filtroCat !== null && quadrasDaCategoria && !quadrasDaCategoria[filtroCat]?.includes(q) && !(m && catDe(m) === filtroCat)) return null
            if (!m) {
              return (
                <div key={q}>
                {aviso}
                <QuadraEsperando
                  key={q}
                  quadra={q}
                  restam={donaDa(q) === null ? pendentes.length : pendentes.filter((x) => catDe(x) === donaDa(q)).length}
                  livres={donaDa(q) === null ? livresAgora : livresAgora.filter((id) => categoriaDaJogadora(cats, session.groups, id) === donaDa(q))}
                  editable={editable}
                  grupoDe={grupoDe}
                />
                </div>
              )
            }
            return (
              <div key={m.id}>
              {aviso}
              <MatchCard
                match={m}
                quadra={q}
                target={alvoDe(m)}
                desempate={regraDe(m)}
                rodada={rotuloDaQuadra(m)}
                editable={editable}
                forcaDoTime={forcaDoTime}
                iniciada={!!atual}
                inicio={inicioDe(m)}
                ocupadas={ocupadasFora(m)}
                jogando={ocupadas}
                // no campeonato a cor do card e a da CATEGORIA, com a letra dela
                grupo={ehCampeonato ? catDe(m) + 1 : (m.fase ?? 1) >= 2 ? undefined : grupoDe.get(m.team_a[0])}
                totalGrupos={ehCampeonato ? cats.length : (grupos?.length ?? 1)}
                nomeDaTag={ehCampeonato ? cats[catDe(m)].nome : undefined}
                repetida={(m.fase ?? 1) < 2 && duplasRepetidas.has(m.id)}
                repeteDoTime={(m.fase ?? 1) < 2 ? (t) => {
                  const r = repetem.get(pairKey(t[0], t[1]))
                  return r && { vez: r.ordem.indexOf(m.id) + 1, total: r.ordem.length, planejada: r.planejada }
                } : undefined}
                espera={espera}
                onScore={setScore}
                onIniciar={() => iniciar(m, q)}
                onCancelarInicio={() => cancelarInicio(m)}
                onTrocar={(sai, entra) => trocar(m, sai, entra)}
                onTrocarPartida={pendentes.length > 1 ? () => setEscolhendo(q) : undefined}
                // no campeonato a troca e dentro da categoria: uma menina de outra
                // categoria levaria a partida (e o rodizio) para a categoria dela
                jogadorasDoPlay={ehCampeonato ? cats[catDe(m)].grupos.flatMap((g) => session.groups?.[g] ?? []) : session.player_ids}
                mesmoGrupo={grupos?.find((g) => g.includes(m.team_a[0])) ?? null}
              />
              </div>
            )
          })
        )}
      </div>

      )}

      {abaAtiva === 'fila' && quemRepete.length > 0 && (
        <QuemRepete
          itens={quemRepete}
          noite={[
            ...emJogo,
            ...[...proximas.values()].filter((m) => !emJogo.some((x) => x.id === m.id)),
            ...filaPrevista,
          ]}
          jogadas={jogadas.length}
          emQuadra={emJogo}
          grupoDe={ehCampeonato ? categoriaDe : grupoDe}
          totalGrupos={ehCampeonato ? cats.length : (grupos?.length ?? 1)}
          nomesDosGrupos={ehCampeonato ? cats.map((c) => c.nome) : undefined}
          planejada={(m) => duplasRepetidas.get(m.id)?.planejada ?? true}
        />
      )}
      {abaAtiva === 'fila' && (
      <ListaDePartidas
        titulo="⏭️ Próximas na fila"
        vazio="Nada na fila."
        rodape="É a ordem em que elas vão entrar: cada quadra que vaga pega a primeira do grupo dela com as quatro livres. Igual em todos os celulares."
        partidas={filtroCat === null || !ehCampeonato ? filaPrevista : filaPrevista.filter((m) => catDe(m) === filtroCat)}
        antes={[...jogadas, ...emJogo, ...[...proximas.values()].filter((m) => !emJogo.some((x) => x.id === m.id))].filter(
          (m) => filtroCat === null || !ehCampeonato || catDe(m) === filtroCat,
        )}
        ausentes={ausentes}
        numerar
        jogos={jogos}
        grupoDe={ehCampeonato ? categoriaDe : grupoDe}
        totalGrupos={ehCampeonato ? cats.length : (grupos?.length ?? 1)}
        nomesDosGrupos={ehCampeonato ? cats.map((c) => c.nome) : undefined}
        repetem={repetem}
        desempateDe={regraDe}
        emQuadra={ocupadas}
        filtravel
      />

      )}

      {abaAtiva === 'jogadas' && (
      <>
      <ListaDePartidas
        titulo={`✅ Já jogadas (${jogadas.length})`}
        vazio="Nenhum placar lançado ainda."
        partidas={
          ehCampeonato
            ? // por categoria (A, B, C), a mais recente primeiro em cada uma: misturadas pelo
              // horario, o divisor de fase ficava alternando entre as categorias
              [...jogadas]
                .reverse()
                .filter((m) => filtroCat === null || catDe(m) === filtroCat)
                .sort((x, y) => catDe(x) - catDe(y))
            : [...jogadas].reverse()
        }
        faseDe={
          soFase2
            ? (m) =>
                `${ehCampeonato ? `${cats[catDe(m)].nome} · ` : ''}${
                  (m.fase ?? 1) < 2 ? '👥 Fase de grupos' : '🤝 Duplas fixas · mata-mata'
                }`
            : undefined
        }
        grupoDe={ehCampeonato ? categoriaDe : grupoDe}
        totalGrupos={ehCampeonato ? cats.length : (grupos?.length ?? 1)}
        nomesDosGrupos={ehCampeonato ? cats.map((c) => c.nome) : undefined}
        repetem={repetem}
        desempateDe={regraDe}
        emQuadra={ocupadas}
        target={session.target}
        editable={editable}
        onCorrigir={(m) => setCorrigindo(m)}
        filtravel
        porGrupo={ehCampeonato}
      />

      {intervencoes.length > 0 && (
        <div className="card">
          <div className="section-title">🛠️ Intervenções nesta noite ({intervencoes.length})</div>
          <p className="tiny muted" style={{ margin: '0 0 8px' }}>
            O que foi feito na mão, com a hora.
          </p>
          <div className="stack" style={{ gap: 6 }}>
            {[...intervencoes].reverse().map((e, i) => (
              <div key={`${e.at}-${i}`} className="fila-linha">
                <span className="fila-num">{horaLocal(e.at)}</span>
                <div className="grow">
                  <span className="fila-time">
                    {e.tipo === 'troca' ? '🔄' : e.tipo === 'entra-sai' ? '🔁' : e.tipo === 'quadra' ? '🏐' : e.tipo === 'grupos' ? '👥' : e.tipo === 'reabrir' ? '🔓' : e.tipo === 'adiar' ? '📅' : e.tipo === 'reconfigurar' ? '⚙️' : '♻️'} {e.texto}
                  </span>
                  <span className="tiny muted">
                    {e.jogadas === 0
                      ? 'antes da primeira partida'
                      : `com ${plural(e.jogadas, 'partida')} já jogada${e.jogadas === 1 ? '' : 's'}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      </>
      )}

      {/* tambem no play ja finalizado: o empate do ultimo play ainda pode ser decidido */}
      {canEdit && empatesAbertos.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--marca)' }}>
          <div className="section-title" style={{ marginTop: 0 }}>⚖️ Empate no pódio</div>
          <p className="tiny muted" style={{ marginTop: 0 }}>
            Empataram em tudo (vitórias, pontos e saldo). Quem decide é a quadra — sem desempate, as empatadas
            sobem juntas ao pódio.
          </p>
          {empatesAbertos.map((e) => (
            <DesempateEmQuadra
              key={`${e.grupo}-${e.ids.join('|')}`}
              titulo={`${e.numero === null ? 'pódio do dia' : `pódio do grupo ${e.numero}`} (${e.posicao}º lugar)`}
              ids={e.ids}
              nameOf={nameOf}
              onSalvar={(ordem, como) => salvarDesempate(e.grupo, ordem, como)}
            />
          ))}
        </div>
      )}

      {editable && (
        <button className={`btn ${faltaFase ? 'ghost' : 'teal'} block`} onClick={() => void finish()}>
          ✅ Finalizar o play e somar os pontos
        </button>
      )}

      {finished && canEdit && (
        <button className="btn ghost block" onClick={() => void reabrir()}>
          🔓 Reabrir o play para corrigir placar
        </button>
      )}

      {adiando && <AdiarPlay dataAtual={session.date} onAdiar={(d) => void adiar(d)} onClose={() => setAdiando(false)} />}

      {gerenciando && (
        <Modal title="Gerenciar o play" onClose={() => setGerenciando(false)}>
          <div className="folha-secao">Arrumar a noite</div>
          <div className="ini-grupo">
            {/* nas duplas fixas quem sai e substituido NA DUPLA: e o Trocar do cartao */}
            {!finished && !duplasFixas && (
              <button className="ini-linha ini-chev" onClick={() => { setGerenciando(false); setSubstituindo(true) }}>
                <span className="ini-ic" aria-hidden="true">🔁</span>
                <span className="g"><b>Entra / sai</b><span className="sub">trocar quem joga</span></span>
              </button>
            )}
            <button className="ini-linha ini-chev" onClick={() => { setGerenciando(false); void regenerarPendentes() }}>
              <span className="ini-ic" aria-hidden="true">🔄</span>
              <span className="g"><b>Refazer a fila</b><span className="sub">só o que falta jogar</span></span>
            </button>
            <button className="ini-linha ini-chev" onClick={() => { setGerenciando(false); void regenerate() }}>
              <span className="ini-ic" aria-hidden="true">♻️</span>
              <span className="g"><b>Refazer tudo</b><span className="sub">monta a noite de novo</span></span>
            </button>
            {/* so antes do 1o placar: com placar, mudar os grupos quebraria a conta do rodizio.
                Abre a tela de criar NO LUGAR do play, nao por cima (dono, 16/11) */}
            {!finished && doneCount === 0 && (
              <button
                className="ini-linha ini-chev"
                onClick={() => {
                  if (emJogo.length && !confirm('Há partida em quadra. Reconfigurar gera uma fila nova e ela volta a não ter começado. Continuar?')) return
                  setGerenciando(false)
                  onReconfigurar()
                }}
              >
                <span className="ini-ic" aria-hidden="true">⚙️</span>
                <span className="g"><b>Reconfigurar o play</b><span className="sub">mais meninas, outro formato ou outros grupos</span></span>
              </button>
            )}
          </div>
          {podeAdiar(session, data.matches) && (
            <>
              <div className="folha-secao">Data</div>
              <div className="ini-grupo">
                <button className="ini-linha ini-chev" onClick={() => { setGerenciando(false); setAdiando(true) }}>
                  <span className="ini-ic" aria-hidden="true">📅</span>
                  <span className="g"><b>Adiar o play</b><span className="sub">choveu? muda o dia sem montar de novo</span></span>
                </button>
              </div>
            </>
          )}
          <div className="folha-secao">Regras do play</div>
          <OpcoesDoPlay session={session} />
        </Modal>
      )}

      {marcandoAusentes && (
        <Modal title="⏳ Quem ainda não chegou?" onClose={() => setMarcandoAusentes(false)}>
          <p className="tiny muted" style={{ marginTop: 0 }}>
            As partidas dela ficam para depois; quando chegar, desmarque. Se <strong>não vem</strong>, use o 🔁 Entra / sai.
          </p>
          <div className="stack">
            {session.player_ids.map((id) => (
              <button
                key={id}
                className={`duo-row${ausentes.has(id) ? ' off' : ''}`}
                onClick={() => alternarAusente(id)}
              >
                <Avatar player={playerById(id)} size={38} />
                <span className="grow ellipsis" style={{ fontWeight: 700 }}>{nameOf(id)}</span>
                <span className="tiny" style={{ fontWeight: 700 }}>
                  {ausentes.has(id) ? '⏳ não chegou' : '✅ aqui'}
                </span>
              </button>
            ))}
          </div>
          <button className="btn pink block" style={{ marginTop: 12 }} onClick={() => setMarcandoAusentes(false)}>
            Pronto
          </button>
        </Modal>
      )}

      {substituindo && (
        <SubstituirJogadora
          session={session}
          onClose={() => setSubstituindo(false)}
          onAplicar={async (p) => {
            setSubstituindo(false)
            // QUEM SAI E MENSALISTA (dono, 07/11): as 24h, a compensacao e o pagamento da substituta
            const quemSai = p.sai ? data.players.find((x) => x.id === p.sai) : undefined
            if (LIGA.id === 'feminino' && quemSai && emDiaNaData(data, quemSai, session.date)) {
              setFaltaNoPlay(p)
              return
            }
            await substituir(p)
            anotarPendente(p.entra && 'id' in p.entra ? p.entra.id : null)
          }}
        />
      )}
      {faltaNoPlay?.sai && (
        <FaltaDaMensalistaNoPlay
          sessionId={session.id}
          date={session.date}
          sai={faltaNoPlay.sai}
          entraId={faltaNoPlay.entra && 'id' in faltaNoPlay.entra ? faltaNoPlay.entra.id : null}
          entraNome={faltaNoPlay.entra ? ('id' in faltaNoPlay.entra ? nameOf(faltaNoPlay.entra.id) : faltaNoPlay.entra.nome) : null}
          onCancelar={() => setFaltaNoPlay(null)}
          onConcluir={async ({ avisou, compensacao, pagou, comCheckin, vaga }) => {
            const p = faltaNoPlay
            setFaltaNoPlay(null)
            await substituir(p)
            const sai = p.sai as string
            if (vaga !== undefined) marcarVaga(session.date, sai, vaga)
            if (avisou && compensacao) {
              try {
                compensarFalta(sai, compensacao, session.date, `falta:play:${session.id}:${sai}`)
              } catch (e) {
                onToast(e instanceof Error ? e.message : 'Não deu para registrar a compensação.')
              }
            }
            // a substituta pagou: o lancamento dela ja sai ligado a mensalista (metade do pago vai para o caixa de eventos)
            const entraId = p.entra && 'id' in p.entra ? p.entra.id : null
            // nao pagou na hora: fica pendente no dia (com a mensalista, se ela avisou: o caixa de eventos sai quando pagar)
            if (pagou === null || !avisou) anotarPendente(entraId, avisou && vaga === undefined ? sai : null)
            if (pagou !== null && avisou) {
              if (!entraId) {
                onToast('Lance o 💰 da substituta na aba Financeiro (cadastro novo) e marque "Entrou no lugar de uma mensalista"')
                return
              }
              const dia = diaDoPlay(data, session.id, session.date)
              if (!diaJaExiste(data, dia)) saveCheckinDia(dia)
              const r = prepararPagamento(data, dia, entraId, comCheckin ? 'checkin' : 'integral', pagou)
              // com check-in: fica para a Ingryd confirmar e acertar a conta em Check-ins, como sempre (dono, 07/11)
              saveCheckin({ ...r.checkin, substitui: sai, ...(comCheckin ? { checkin_confirmado: false } : {}) })
              saveCheckinPagamento({ ...r.pagamento, valor_devido: comCheckin ? null : pagou })
              onToast(`${nameOf(entraId)} lançada como substituta (${formatarReais(pagou)}${comCheckin ? ' + check-in: confirme a conta em Check-ins' : ''})`)
            }
          }}
        />
      )}

      {corrigindo && (
        <CorrigirPlacar
          match={corrigindo}
          target={alvoDe(corrigindo)}
          desempate={regraDe(corrigindo)}
          onClose={() => setCorrigindo(null)}
          onScore={(a, b, tie) => { setScore(corrigindo, a, b, tie); setCorrigindo(null) }}
        />
      )}

      {escolhendo !== null && (
        <EscolherPartida
          quadra={escolhendo}
          partidas={pendentes}
          ocupadas={indisponiveis}
          espera={espera}
          grupoDe={ehCampeonato ? categoriaDe : grupoDe}
          totalGrupos={ehCampeonato ? cats.length : (grupos?.length ?? 1)}
          nomesDosGrupos={ehCampeonato ? cats.map((c) => c.nome) : undefined}
          seguidas={seguidasAgora()}
          jaFormadas={jaFormadas}
          onEscolher={(m) => {
            escolherNaMao(escolhendo, m.id)
            setEscolhendo(null)
          }}
          onClose={() => setEscolhendo(null)}
        />
      )}

      {arte && (
        <Modal
          title={`Play de ${dateLabel(session.date)}${grupoArte === null ? '' : ` — Grupo ${grupoArte}`}`}
          onClose={() => { URL.revokeObjectURL(arte.url); setArte(null) }}
        >
          <img src={arte.url} alt="Imagem do ranking do dia" style={{ width: '100%', borderRadius: 14 }} />
          <button className="btn pink block" style={{ marginTop: 12 }} onClick={() => void salvarArte()}>
            📲 Compartilhar / salvar imagem
          </button>
          <p className="tiny muted" style={{ marginBottom: 0 }}>
            No celular também dá para segurar o dedo na imagem e escolher <em>salvar</em>.
          </p>
        </Modal>
      )}

      {menuRank && (
        <Modal title="Ranking do dia" onClose={() => setMenuRank(false)}>
          <div className="folha-acoes">
            <button onClick={() => { setMenuRank(false); setSorteando(true) }}>
              🎲 Fazer um sorteio
              <small>Entre as atletas do play (ou um grupo), com nomes de fora se quiser</small>
            </button>
          </div>
        </Modal>
      )}
      {sorteando && (
        <Sorteador
          chave={`play:${session.id}`}
          participantes={session.player_ids.map((id) => ({ id, nome: nameOf(id), foto: data.players.find((p) => p.id === id)?.photo_url }))}
          recortes={
            ehCampeonato
              ? cats.map((c, ci) => ({ nome: `Categoria ${c.nome}`, ids: session.player_ids.filter((id) => categoriaDaJogadora(cats, session.groups, id) === ci) }))
              : (session.groups?.length ?? 0) > 1 ? session.groups!.map((g, gi) => ({ nome: `Grupo ${gi + 1}`, ids: g })) : []
          }
          colocacao={colocacaoNoSorteio}
          porGrupo={!soFase2 && (session.groups?.length ?? 0) > 1}
          onClose={() => setSorteando(false)}
        />
      )}
      {showRank && (
        <Modal
          title={`Ranking do dia — ${dateLabel(session.date)}`}
          onClose={() => setShowRank(false)}
          acao={canEdit ? <button className="btn ghost sm" aria-label="Mais opções do ranking do dia" onClick={() => setMenuRank(true)}>⋯</button> : undefined}
        >
          {empatesAbertos.length > 0 && (
            <div className="banner warn" style={{ marginBottom: 10 }}>
              ⚖️ <strong>Empate no pódio</strong>: {empatesAbertos.map((e) => e.ids.map(nameOf).join(' × ')).join('; ')}.
              {canEdit ? ' Decida no card “⚖️ Empate no pódio”, na tela do play.' : ' Ainda sem desempate: sobem juntas.'}
            </div>
          )}
          {/* o seletor de categoria manda na fase de grupos e no ranking abaixo */}
          {ehCampeonato && (
            <div className="chips-scroll" style={{ marginBottom: 3 }}>
              <button className={`chip ${catArte === null ? 'on' : 'off'}`} style={{ flex: 'none' }} onClick={() => setCatArte(null)}>
                🏆 Todas
              </button>
              {cats.map((c, ci) => (
                <button key={ci} className={`chip ${catArte === ci ? 'on' : 'off'}`} style={{ flex: 'none' }} onClick={() => setCatArte(ci)}>
                  Categoria {c.nome}
                </button>
              ))}
            </div>
          )}
          {soFase2 && (
            <ClassificacaoDosGrupos session={session} matches={matches} nameOf={nameOf} soCategoria={ehCampeonato ? catArte : null} />
          )}
          {dayRows.length === 0 ? (
            soFase2 ? null : <Empty>Nenhum placar lançado ainda.</Empty>
          ) : (
            <>
              {award && awardLevel && (
                <div className="banner warn" style={{ background: 'var(--orange-suave)', color: 'var(--orange)' }}>
                  {award.seguiuDuquesa ? (
                    <>
                      👑 <strong>{nameOf(award.player_id)}</strong> segue <strong>Duquesa da V3</strong>! Mais um
                      pódio: a coroa continua com ela.
                    </>
                  ) : award.streak >= MAX_STREAK ? (
                    <>
                      👑 <strong>{nameOf(award.player_id)}</strong> virou <strong>Duquesa da V3</strong>!
                      {' '}{award.streak} pódios seguidos: nome dourado com a coroa para sempre e o presente
                      misterioso 🎁. Segue Duquesa enquanto estiver no pódio.
                    </>
                  ) : (
                    <>
                      {awardLevel.emoji} <strong>{nameOf(award.player_id)}</strong> está {awardLevel.title}!
                      {' '}{award.streak} pódios seguidos — {MAX_STREAK - award.streak === 1 ? 'falta 1' : `faltam ${MAX_STREAK - award.streak}`} para 👑 Duquesa.
                    </>
                  )}
                </div>
              )}
              {soFase2 &&
                (ehCampeonato
                  ? cats.map((c, ci) =>
                      (catArte === null || catArte === ci) && (duplasPorCategoria[ci]?.length ?? 0) > 0 ? (
                        <div key={ci}>
                          <div className="section-title" style={{ fontSize: 13 }}>Categoria {c.nome}</div>
                          <DuplasDoDia linhas={duplasPorCategoria[ci]} colocacao={colocacaoDoDia} porColocacao={Boolean(session.pontuacao?.length)} />
                        </div>
                      ) : null,
                    )
                  : <DuplasDoDia linhas={duplasDoDia} colocacao={colocacaoDoDia} porColocacao={Boolean(session.pontuacao?.length)} />)}
              {podios.length > 1 && (
                <>
                  {/* O seletor manda em tudo: a tabela abaixo, o texto e a imagem.
                      Geral primeiro, depois cada grupo. Chips e nao `segmented`:
                      com 4 ou 5 grupos os botoes fixos nao cabem no celular. */}
                  <div className="chips-scroll" style={{ marginBottom: 3 }}>
                    <button
                      className={`chip ${grupoArte === null ? 'on' : 'off'}`}
                      style={{ flex: 'none' }}
                      onClick={() => setGrupoArte(null)}
                    >
                      📋 Geral
                    </button>
                    {podios.map((p) => (
                      <button
                        key={p.grupo}
                        className={`chip ${grupoArte === p.grupo ? 'on' : 'off'}`}
                        style={{ flex: 'none' }}
                        onClick={() => setGrupoArte(p.grupo)}
                      >
                        Grupo {p.grupo}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {podios.length > 1 && grupoArte === null && (
                <>
                  <div className="ini-sec rd-sec">
                    <h2>Geral</h2>
                    <span className="ini-nota">{dayRows.length} jogadoras</span>
                  </div>
                  <div className="ini-grupo">
                    <ClassificacaoEmLista rows={dayRows} fire={streaksDoDia} vagas={0} desempates={desempatesDoDia} partidas={partidasConfronto} />
                  </div>
                  <div className="ini-legenda">Todas juntas, pelos pontos que vão para o ranking do mês. O pódio é por grupo: toque num grupo para vê-lo com as medalhas.</div>
                </>
              )}
              {podios.length > 1 &&
                grupoArte !== null &&
                podios
                  .filter((p) => p.grupo === grupoArte)
                  .map((p) => {
                    const doGrupo = new Set(p.membros)
                    return (
                      <div key={p.grupo}>
                        <div className="ini-sec rd-sec">
                          <h2>Grupo {p.grupo}</h2>
                          <span className="ini-nota">{p.membros.length} jogadoras · pódio: {p.rows.length}</span>
                        </div>
                        <PodioDoRecorte
                          rows={dayRows.filter((s) => doGrupo.has(s.player_id))}
                          desempates={desempatesDoGrupo(desempatesDoDia, (p.grupo ?? 1) - 1)}
                          partidas={partidasConfronto}
                        />
                        <div className="ini-grupo">
                          <ClassificacaoEmLista
                            rows={dayRows.filter((s) => doGrupo.has(s.player_id))}
                            fire={streaksDoDia}
                            vagas={p.rows.length}
                            desempates={desempatesDoGrupo(desempatesDoDia, (p.grupo ?? 1) - 1)}
                            partidas={partidasConfronto}
                          />
                        </div>
                      </div>
                    )
                  })}
              {podios.length <= 1 && (
                <>
                  <PodioDoRecorte
                    rows={ehCampeonato ? rowsSel : dayRows}
                    desempates={ehCampeonato ? undefined : desempatesDoGrupo(desempatesDoDia, 0)}
                    partidas={ehCampeonato ? undefined : partidasConfronto}
                  />
                  <div className="ini-grupo">
                    <ClassificacaoEmLista
                      rows={ehCampeonato ? rowsSel : dayRows}
                      fire={streaksDoDia}
                      desempates={ehCampeonato ? undefined : desempatesDoGrupo(desempatesDoDia, 0)}
                      partidas={ehCampeonato ? undefined : partidasConfronto}
                    />
                  </div>
                </>
              )}
              {podios.length > 1 && (
                <div className="ini-legenda" style={{ marginBottom: 4 }}>
                  O texto e a imagem saem com {grupoArte === null ? 'todos os grupos' : `só o grupo ${grupoArte}`}, já escrito de qual grupo se trata.
                </div>
              )}
              <div className="ini-sec rd-sec"><h2>Compartilhar</h2></div>
              <div className="ini-grupo">
              <button
                className="ini-linha ini-chev"
                onClick={async () => {
                  // no campeonato sai um bloco por categoria, cada um carimbado
                  const texto = ehCampeonato
                    ? cats
                        .map((c, ci) => ({ c, ci }))
                        .filter(({ ci }) => catArte === null || catArte === ci)
                        // categoria que ainda nao tem resultado no mata-mata nao entra no texto
                        .filter(({ ci }) => dayRows.some((x) => categoriaDaJogadora(cats, session.groups, x.player_id) === ci))
                        .map(({ c, ci }) => {
                          const rows = dayRows.filter((x) => categoriaDaJogadora(cats, session.groups, x.player_id) === ci)
                          return dayRankingText({
                            date: session.date,
                            title: `${session.title} · Categoria ${c.nome}`,
                            rows,
                            nameOf,
                            podios: podiosDoDia(rows, null),
                            duplas: soComCampea(duplasPorCategoria[ci] ?? []),
                            streaks: streaksDoDia,
                          })
                        })
                        .join('\n\n')
                    : dayRankingText({
                        date: session.date,
                        title: session.title,
                        rows: rowsSel,
                        nameOf,
                        podios: podiosSel,
                        duplas: soFase2 ? soComCampea(duplasDoDia) : undefined,
                        streaks: streaksDoDia,
                        award,
                      })
                  const ok = await shareOrCopy(texto)
                  onToast(ok ? 'Ranking do dia copiado 💬' : 'Não consegui copiar')
                }}
              >
                <span className="ini-ic verde" aria-hidden="true">💬</span>
                <span className="g">
                  <b>Texto para o WhatsApp</b>
                  <span className="sub">
                    {ehCampeonato
                      ? catArte === null
                        ? 'de todas as categorias'
                        : `da categoria ${cats[catArte].nome}`
                      : grupoArte === null
                        ? 'do dia'
                        : `do grupo ${grupoArte}`}
                  </span>
                </span>
              </button>
              <button className={`ini-linha ini-chev${gerando ? ' off' : ''}`} disabled={gerando} onClick={() => void gerarArteDoDia()}>
                <span className="ini-ic roxo" aria-hidden="true">🏐</span>
                <span className="g">
                  <b>{gerando ? 'Montando a arte…' : 'Imagem do ranking'}</b>
                  <span className="sub">{grupoArte === null ? 'do dia' : `do grupo ${grupoArte}`}</span>
                </span>
              </button>
              {podeArteComFoto && <BotoesDeFoto lista gerando={gerando} aoEscolher={(f, enq) => void gerarArteComFoto(f, enq)} />}
              </div>
              {!podeArteComFoto && (!soFase2 || ehCampeonato) && (
                <div className="ini-legenda">
                  📷 Para a arte com a foto do pódio, escolha {soFase2 ? 'uma categoria' : 'um grupo'} acima.
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </NovatasDoPlay.Provider>
  )
}

/* ------------------------------------------------------------ partidas */

/**
 * Quem esta no PRIMEIRO play, enquanto ele esta aberto: o `Duo` (todos os
 * cartoes de partida) poe o 🆕 no nome. Play finalizado nao fornece, e a marca some.
 */
const NovatasDoPlay = createContext<Set<string>>(new Set())

/** O selo de novata, ao lado do nome. */
function TagNovata() {
  return <span className="tag-novata" title="primeiro play dela">🆕</span>
}

/**
 * Quadra vaga sem partida possivel: todas as partidas que faltam pegam
 * alguem que ja esta em quadra ou escalada para outra. Em vez de sugerir a
 * mesma menina em duas quadras, a tela diz o que esta travando e oferece
 * montar uma partida com quem esta livre.
 */
function QuadraEsperando({
  quadra,
  restam,
  livres,
  editable,
  grupoDe,
}: {
  quadra: number
  restam: number
  livres: string[]
  editable: boolean
  /** Grupo de cada jogadora, quando o play e em grupos. */
  grupoDe?: Map<string, number>
}) {
  const { nameOf } = useStore()
  const emGrupos = Boolean(grupoDe && grupoDe.size > 0)
  // quatro livres nao bastam: elas tem que ser do MESMO grupo
  const porGrupo = new Map<number, string[]>()
  if (emGrupos) {
    for (const id of livres) {
      const g = (grupoDe as Map<string, number>).get(id) ?? 0
      porGrupo.set(g, [...(porGrupo.get(g) ?? []), id])
    }
  }
  // (o pai decide: livre em grupo sem partida pendente nao adianta de nada)
  return (
    <div className="match vazia">
      <div className="match-head"><span>Quadra {quadra}</span><span>livre</span></div>
      {restam === 0 ? (
        <div className="tiny muted">
          Acabou a fila — todas as partidas já foram jogadas ou estão em quadra.
        </div>
      ) : (
        <>
          <div className="tiny muted">
            Nenhuma das {restam} partidas que faltam tem quatro meninas livres agora.
          </div>
          {livres.length > 0 ? (
            <>
              {emGrupos ? (
                <>
                  <div className="tiny" style={{ marginTop: 6 }}>
                    <strong>Livres agora:</strong>{' '}
                    {[...porGrupo.entries()]
                      .sort((x, y) => x[0] - y[0])
                      .map(([g, ids]) => `G${g}: ${ids.map(nameOf).join(', ')}`)
                      .join(' · ')}
                  </div>
                  <div className="tiny muted" style={{ marginTop: 4 }}>
                    Uma partida precisa de <strong>quatro do mesmo grupo</strong> — juntar meninas de
                    grupos diferentes não valeria para rodízio nenhum.
                  </div>
                </>
              ) : (
                <div className="tiny" style={{ marginTop: 6 }}>
                  <strong>Livres agora:</strong> {livres.map(nameOf).join(', ')}
                </div>
              )}
              {editable && (
                <div className="tiny muted" style={{ marginTop: 6 }}>
                  A quadra espera a próxima partida terminar. Se alguém <strong>foi embora</strong>, troque a jogadora no card da partida.
                </div>
              )}
            </>
          ) : (
            <div className="tiny muted" style={{ marginTop: 6 }}>
              Todas as meninas estão em quadra. Assim que um placar for lançado, esta quadra recebe
              a próxima partida.
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** Livre · escalada para a próxima de outra quadra · jogando agora. */
function Situacao({
  id,
  ocupadas,
  jogando,
}: {
  id: string
  ocupadas: Set<string>
  jogando: Set<string>
}) {
  const texto = jogando.has(id) ? 'em quadra' : ocupadas.has(id) ? 'próxima partida' : 'livre'
  const cor = jogando.has(id) ? 'var(--orange)' : ocupadas.has(id) ? 'var(--purple)' : 'var(--teal)'
  return (
    <span className="tiny nowrap" style={{ fontWeight: 800, color: cor }}>{texto}</span>
  )
}

/** A cor de um grupo, 1 a 8, repetindo da nona em diante. */
export function classeDoGrupo(grupo?: number | null): string {
  return grupo ? `g${((grupo - 1) % 8) + 1}` : ''
}

function GrupoTag({ grupo, total, nome }: { grupo?: number; total: number; nome?: string }) {
  if (!grupo || total <= 1) return null
  // no campeonato a cor e a letra sao da CATEGORIA (A, B, C...)
  return <span className={`grupo-tag ${classeDoGrupo(grupo)}`}>{nome ?? `G${grupo}`}</span>
}

function Duo({ ids, ocupadas }: { ids: [string, string]; ocupadas?: Set<string> }) {
  const { nameOf, playerById } = useStore()
  const novatasDoPlay = useContext(NovatasDoPlay)
  return (
    <>
      <Avatar player={playerById(ids[0])} size={26} />
      <Avatar player={playerById(ids[1])} size={26} />
      <span className="names">
        {ids.map((id, i) => (
          <span key={id}>
            {i > 0 && <span className="muted"> + </span>}
            <span className={`nowrap${ocupadas?.has(id) ? ' ocupada' : ''}`}>
              {nameOf(id)}
              {novatasDoPlay.has(id) && <TagNovata />}
              {ocupadas?.has(id) && ' ⏳'}
            </span>
          </span>
        ))}
      </span>
    </>
  )
}

function MatchCard({
  match,
  quadra,
  target,
  desempate,
  rodada,
  editable,
  forcaDoTime,
  iniciada,
  inicio,
  ocupadas,
  jogando,
  grupo,
  totalGrupos,
  nomeDaTag,
  repetida,
  repeteDoTime,
  espera,
  jogadorasDoPlay,
  mesmoGrupo,
  onScore,
  onIniciar,
  onCancelarInicio,
  onTrocar,
  onTrocarPartida,
}: {
  match: Match
  quadra: number
  target: number
  desempate: Regra
  /** Nome da rodada do mata-mata, quando ha. */
  rodada?: string
  editable: boolean
  /** A forca da dupla ("1512" ou "🔍"), no lugar dos botoes de placar de quem so olha. */
  forcaDoTime: (time: string[]) => string
  iniciada: boolean
  inicio: string | null
  /** Indisponiveis: jogando agora ou ja escaladas para outra quadra. */
  ocupadas: Set<string>
  /** Das indisponiveis, quem esta de fato com a partida rolando. */
  jogando: Set<string>
  grupo?: number
  totalGrupos: number
  /** Etiqueta da quadra no campeonato: a letra da categoria (A, B, C...). */
  nomeDaTag?: string
  repetida: boolean
  /** A dupla repete hoje? Vez desta partida (1/2...) e se estava no plano: contorno reluzente na caixa dela (dono, 23/11). */
  repeteDoTime?: (time: string[]) => { vez: number; total: number; planejada: boolean } | undefined
  espera: Map<string, number>
  jogadorasDoPlay: string[]
  /** As jogadoras do grupo desta partida (null = play sem grupos). */
  mesmoGrupo?: string[] | null
  onScore: (m: Match, a: number | null, b: number | null, tie?: number | null) => void
  onIniciar: () => void
  onCancelarInicio: () => void
  onTrocar: (sai: string, entra: string) => void
  onTrocarPartida?: () => void
}) {
  const { nameOf } = useStore()
  const [winner, setWinner] = useState<'a' | 'b' | null>(null)
  const [trocando, setTrocando] = useState(false)
  const noTime = jogadorasDaPartida(match)
  // com um grupo so a cor nao diz nada; com varios e o que identifica a quadra
  const corDoGrupo = totalGrupos > 1 ? classeDoGrupo(grupo) : ''
  const repA = repeteDoTime?.(match.team_a)
  const repB = repeteDoTime?.(match.team_b)
  const classeRep = (r: typeof repA) => (r ? ` repete-brilho${r.planejada ? '' : ' fora'}` : '')
  const marcaRep = (r: typeof repA, cima: boolean) =>
    r && <span className={`repete-vez-tag ${cima ? 'cima' : 'baixo'}`} aria-label={`repetição ${r.vez} de ${r.total}`}><small>repetição</small>{r.vez}/{r.total}</span>
  // o contorno da dupla que repete passa por fora do "X": o anel da bolinha acende do lado dela
  const classeDoX = `vs vs-bolinha${repA ? ` contorno-a${repA.planejada ? '' : ' fora-a'}` : ''}${repB ? ` contorno-b${repB.planejada ? '' : ' fora-b'}` : ''}`

  const modalTroca = trocando && (
    <TrocarJogadoras
      noTime={noTime}
      ocupadas={ocupadas}
      jogando={jogando}
      espera={espera}
      jogadorasDoPlay={jogadorasDoPlay}
      mesmoGrupo={mesmoGrupo}
      onTrocar={(sai, entra) => { onTrocar(sai, entra); setTrocando(false) }}
      onClose={() => setTrocando(false)}
    />
  )

  const cabecalho = (
    <div className="match-head">
      <span>
        Quadra {quadra} <GrupoTag grupo={grupo} total={totalGrupos} nome={nomeDaTag} />
        {rodada && <span className="rodada-tag">{rodada}</span>}
        {repetida && (
          <span
            className="repetida-tag"
            title="uma das duplas joga pela segunda vez, para todas fecharem com o mesmo número de partidas"
          >
            🔁
          </span>
        )}
      </span>
      {iniciada && inicio ? <AoVivo desde={inicio} /> : <AguardandoInicio />}
    </div>
  )

  // ---- so leitura ----
  if (!editable) {
    return (
      <div className={`match ${corDoGrupo}${iniciada ? ' em-quadra' : ''}`}>
        {cabecalho}
        {[match.team_a, match.team_b].map((time, i) => (
          <Fragment key={i}>
            {i === 1 && <div className={classeDoX} aria-label="contra">X</div>}
            <div className={`dupla-caixa${classeRep(i === 0 ? repA : repB)}`}>
              {marcaRep(i === 0 ? repA : repB, i === 0)}
              <Duo ids={time} />
              <span className="forca-caixa" title="força da dupla antes do play">
                <small>força</small>
                <b>{forcaDoTime(time)}</b>
              </span>
            </div>
          </Fragment>
        ))}
      </div>
    )
  }

  // ---- passo 2: como terminou (placar inteiro, do lado de quem venceu) ----
  if (winner) {
    const vencedoras = winner === 'a' ? match.team_a : match.team_b
    const perdedoras = winner === 'a' ? match.team_b : match.team_a
    return (
      <div className={`match live ${corDoGrupo}`}>
        <div className="match-head">
          <span>Quadra {quadra}</span>
          <button className="linkish" onClick={() => setWinner(null)}>‹ voltar</button>
        </div>
        <div className="team win">
          <Duo ids={vencedoras} />
          <span className="score-box">🏆</span>
        </div>
        <ComoTerminou
          alvo={target}
          regra={desempate}
          vencedora={vencedoras.map(nameOf).join(' + ')}
          perdedora={perdedoras.map(nameOf).join(' + ')}
          onLancar={(venceu, perdeu, tie) => {
            setWinner(null)
            if (winner === 'a') onScore(match, venceu, perdeu, tie)
            else onScore(match, perdeu, venceu, tie)
          }}
        />
      </div>
    )
  }

  // ---- passo 1: quem venceu ----
  return (
    <div className={`match live ${corDoGrupo}${iniciada ? ' em-quadra' : ''}`}>
      {cabecalho}

      {iniciada ? (
        <div className="row spread" style={{ marginBottom: 8 }}>
          <span className="tiny" style={{ fontWeight: 800, color: 'var(--teal)' }}>
            ▶️ Começou às {horaLocal(inicio as string)}
          </span>
          <button className="linkish" onClick={onCancelarInicio}>desfazer</button>
        </div>
      ) : (
        <button className="btn teal sm block" style={{ marginBottom: 8 }} onClick={onIniciar}>
          ▶️ Partida iniciada
        </button>
      )}

      {/*
        So da para lancar o placar depois de marcar a partida como iniciada.
        Sem isso a partida era gravada sem quadra e sem hora de inicio -- e sao
        esses dois dados que dizem quem esta em quadra e quem esta fora ha mais
        tempo. E tambem evita lancar sem querer o placar da quadra errada.
      */}
      {/* a dupla inteira e o botao (dono, 08/11): no lugar do "venceu", a forca dela, como na tela de quem so olha */}
      {(['a', 'b'] as const).map((lado) => {
        const time = lado === 'a' ? match.team_a : match.team_b
        return (
          <Fragment key={lado}>
            {lado === 'b' && <div className={classeDoX} aria-hidden="true">X</div>}
            <button
              className={`pick-team${classeRep(lado === 'a' ? repA : repB)}`}
              disabled={!iniciada}
              onClick={() => setWinner(lado)}
              aria-label={`${time.map(nameOf).join(' + ')} venceu`}
            >
              {marcaRep(lado === 'a' ? repA : repB, lado === 'a')}
              <Duo ids={time} ocupadas={iniciada ? undefined : ocupadas} />
              <span className="forca-caixa" title="força da dupla antes do play">
                <small>força</small>
                <b>{forcaDoTime(time)}</b>
              </span>
            </button>
          </Fragment>
        )
      })}
      <p className="tiny muted" style={{ margin: '8px 0 0', textAlign: 'center' }}>
        {iniciada ? (
          <>👆 Toque na <strong>dupla que venceu</strong> para lançar o placar.</>
        ) : (
          <>Toque em <strong>Partida iniciada</strong> para poder lançar o placar.</>
        )}
      </p>

      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn ghost sm grow" onClick={() => setTrocando(true)}>🔄 Trocar jogadora</button>
        {!iniciada && onTrocarPartida && (
          <button className="btn ghost sm grow" onClick={onTrocarPartida}>🔀 Trocar por outra partida</button>
        )}
      </div>
      {modalTroca}
    </div>
  )
}

/**
 * O selo do play: AO VIVO (verde, bolinha pulsando) quando ha partida iniciada ou lancada agora; aberto sem nada
 * acontecendo fica neutro. Antes era tudo amarelo, a mesma cor dos selos da lista (dono, 08/11).
 */
function BadgeDoPlay({ s, matches }: { s: PlaySession; matches: Match[] }) {
  const sit = situacaoDoPlay(s, matches, new Date())
  if (sit === 'finalizado') return <span className="badge finished">finalizado</span>
  if (sit === 'ao-vivo') return <span className="badge vivo"><i className="ponto-vivo" aria-hidden="true" />ao vivo</span>
  if (sit === 'agendado') return <span className="badge agendado">agendado</span>
  return (
    <span className="badge parado">
      <i className="ponto-vivo vermelho" aria-hidden="true" />
      {sit === 'atrasado' ? 'em atraso' : 'em andamento'}
    </span>
  )
}

/** Lista compacta de partidas (fila e já jogadas), colapsável. */
function ListaDePartidas({
  titulo,
  vazio,
  rodape,
  partidas,
  numerar,
  jogos,
  grupoDe,
  totalGrupos,
  nomesDosGrupos,
  repetem,
  emQuadra,
  faseDe,
  ausentes,
  desempateDe,
  target,
  editable,
  onCorrigir,
  filtravel,
  antes = [],
  porGrupo,
}: {
  titulo: string
  vazio: string
  /** Quem ainda nao chegou: a partida dela ganha a etiqueta e vai ficando para o fim. */
  ausentes?: Set<string>
  /** Explicacao curta embaixo da lista. */
  rodape?: string
  partidas: Match[]
  /** Numera pela posicao na lista (a ordem prevista), nao pelo campo do banco. */
  numerar?: boolean
  /** Quantas partidas cada jogadora ja fez hoje. */
  jogos?: Map<string, number>
  grupoDe: Map<string, number>
  totalGrupos: number
  /** Campeonato: `grupoDe` traz a categoria (1 = A) e a etiqueta mostra a letra. */
  nomesDosGrupos?: string[]
  /** As duplas que jogam mais de uma vez hoje (pairKey -> se estava no plano): o 🔁 vai em TODAS as vezes delas. */
  repetem?: Map<string, { planejada: boolean; ordem: string[] }>
  emQuadra: Set<string>
  /** Para separar as fases na lista: muda o rotulo, entra um divisor (grupos -> duplas fixas). */
  faseDe?: (m: Match) => string
  /** A regra do empate de cada partida, para escrever o placar do tie. */
  desempateDe?: (m: Match) => Regra
  target?: number
  editable?: boolean
  onCorrigir?: (m: Match) => void
  /** Chips por grupo e busca pelo nome ("e o grupo 2?", "quero ver as minhas"). */
  filtravel?: boolean
  /**
   * A SEQUENCIA DA NOITE: as partidas que vem antes desta lista (na fila: as
   * jogadas, as em quadra e as ja separadas para as quadras). O numero de cada
   * linha e a posicao dela na noite -- e, com um grupo escolhido, na noite do
   * grupo. Sem isto (as ja jogadas) a conta e so a ordem em que terminaram.
   */
  antes?: Match[]
  /** Numera dentro do proprio grupo/categoria mesmo sem filtro (as jogadas do campeonato ja vem separadas por categoria). */
  porGrupo?: boolean
}) {
  const { nameOf, playerById } = useStore()
  const [aberta, setAberta] = useState(false)
  const [grupoFiltro, setGrupoFiltro] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const LIMITE = 5

  // quem casa com a busca: apelido ou nome de cadastro, sem acento nem maiuscula
  const termo = normalizar(busca)
  const achadas = useMemo(() => {
    if (!filtravel || !termo) return []
    const ids = new Set(partidas.flatMap((m) => jogadorasDaPartida(m)))
    return [...ids].filter((id) =>
      [nameOf(id), playerById(id)?.name ?? ''].some((n) => normalizar(n).includes(termo)),
    )
  }, [filtravel, termo, partidas, nameOf, playerById])
  const filtradas = useMemo(() => {
    let ms = partidas
    if (filtravel && grupoFiltro !== null) ms = ms.filter((m) => grupoDe.get(m.team_a[0]) === grupoFiltro)
    if (filtravel && termo) ms = ms.filter((m) => jogadorasDaPartida(m).some((id) => achadas.includes(id)))
    return ms
  }, [partidas, filtravel, grupoFiltro, grupoDe, termo, achadas])
  const filtrando = filtravel && (grupoFiltro !== null || termo !== '')
  /*
   * O numero de cada linha. Na fila a ordem e a da lista (a ordem em que vao
   * entrar); nas jogadas, a ordem em que terminaram (o `round` e a posicao na
   * fila de quando o play foi montado: 6, 5, 1 nao dizia nada). Com um grupo
   * escolhido, conta so as do grupo: a 3a partida do grupo 2 e a 3a.
   */
  const numeroDe = useMemo(() => {
    const doEscopo = (m: Match) => grupoFiltro === null || grupoDe.get(m.team_a[0]) === grupoFiltro
    const quando = (m: Match) => Date.parse(m.ended_at ?? '') || Number.MAX_SAFE_INTEGER
    const ordem = numerar ? partidas : [...partidas].sort((a, b) => quando(a) - quando(b) || a.round - b.round)
    const mapa = new Map<string, number>()
    if (porGrupo && grupoFiltro === null) {
      const conta = new Map<number | undefined, number>()
      for (const m of antes) conta.set(grupoDe.get(m.team_a[0]), (conta.get(grupoDe.get(m.team_a[0])) ?? 0) + 1)
      for (const m of ordem) {
        const g = grupoDe.get(m.team_a[0])
        const k = (conta.get(g) ?? 0) + 1
        conta.set(g, k)
        mapa.set(m.id, k)
      }
      return mapa
    }
    let k = antes.filter(doEscopo).length
    for (const m of ordem) if (doEscopo(m)) mapa.set(m.id, ++k)
    return mapa
  }, [partidas, antes, numerar, grupoFiltro, grupoDe, porGrupo])
  // com filtro a lista mostra tudo o que casa: quem procura quer ver todas
  const visiveis = aberta || filtrando ? filtradas : filtradas.slice(0, LIMITE)
  /** Quem foi procurada: na fila, quantas partidas e qual e a proxima; nas jogadas, o V-D. */
  const resumo = (id: string) => {
    if (!filtradas.some(isPlayed)) {
      const dela = partidas.filter((m) => jogadorasDaPartida(m).includes(id))
      if (!dela.length) return 'nada na fila'
      const com = [...(repetem?.keys() ?? [])].filter((k) => k.split('|').includes(id)).map((k) => nameOf(k.split('|').find((x) => x !== id) as string))
      return `${plural(dela.length, 'partida')} na fila, a próxima é a ${numeroDe.get(dela[0].id) ?? partidas.indexOf(dela[0]) + 1}ª${com.length ? `, repete com ${com.join(' e ')}` : ''}`
    }
    let v = 0
    let d = 0
    for (const m of filtradas) {
      if (!isPlayed(m)) continue
      const naA = m.team_a.includes(id)
      if (!naA && !m.team_b.includes(id)) continue
      const venceuA = (m.score_a as number) > (m.score_b as number)
      if (naA === venceuA) v++
      else d++
    }
    return `${v}V ${d}D`
  }

  return (
    <div className="card">
      <div className="row spread">
        <div className="section-title" style={{ margin: 0 }}>{titulo}</div>
        {!filtrando && partidas.length > LIMITE && (
          <button className="btn ghost sm" onClick={() => setAberta((v) => !v)}>
            {aberta ? 'Ver menos' : `Ver todas (${partidas.length})`}
          </button>
        )}
      </div>
      {filtravel && partidas.length > 0 && (
        <div style={{ marginTop: 10 }}>
          {totalGrupos > 1 && (
            <div className="chips-scroll" style={{ marginBottom: 3 }}>
              <button
                className={`chip ${grupoFiltro === null ? 'on' : 'off'}`}
                style={{ flex: 'none' }}
                onClick={() => setGrupoFiltro(null)}
              >
                Todos
              </button>
              {Array.from({ length: totalGrupos }, (_, i) => i + 1).map((g) => (
                <button
                  key={g}
                  className={`chip ${grupoFiltro === g ? 'on' : 'off'}`}
                  style={{ flex: 'none' }}
                  onClick={() => setGrupoFiltro(g)}
                >
                  {nomesDosGrupos ? `Categoria ${nomesDosGrupos[g - 1]}` : `Grupo ${g}`}
                </button>
              ))}
            </div>
          )}
          <CampoDeBusca valor={busca} onMudar={setBusca} placeholder="Procurar pelo nome" />
          {termo && (
            <p className="tiny muted" style={{ margin: '6px 0 0' }}>
              {achadas.length === 0
                ? 'Ninguém com esse nome nestas partidas.'
                : achadas
                    .slice(0, 4)
                    .map((id) => `${nameOf(id)}: ${resumo(id)}`)
                    .join(' · ')}
            </p>
          )}
        </div>
      )}
      {partidas.length === 0 ? (
        <Empty>{vazio}</Empty>
      ) : filtradas.length === 0 ? (
        <Empty>Nenhuma partida com esse filtro.</Empty>
      ) : (
        <div className="stack" style={{ marginTop: 10 }}>
          {visiveis.map((m, i) => {
            const jogada = isPlayed(m)
            const [pa, pb] = jogada ? matchPoints(m.score_a as number, m.score_b as number) : [0, 0]
            const aWin = jogada && (m.score_a as number) > (m.score_b as number)
            // Quem ainda nao entrou em quadra nenhuma vez E esta esperando: e
            // por ela que o organizador procura. Quem esta jogando agora nao
            // conta como "ainda nao jogou", mesmo sem placar lancado.
            const novatas = jogos
              ? jogadorasDaPartida(m).filter(
                  (id) => (jogos.get(id) ?? 0) === 0 && !emQuadra.has(id),
                )
              : []
            // quando a fase muda de uma linha para a outra, um divisor diz onde
            const fase = faseDe?.(m)
            const divisor = fase && (i === 0 || faseDe?.(visiveis[i - 1]) !== fase) ? fase : null
            return (
              <div key={m.id} className={aberta && !filtrando && i >= LIMITE ? 'surge' : undefined} style={aberta && !filtrando && i >= LIMITE ? atrasoDoSurge(i - LIMITE, 12) : undefined}>
              {divisor && <div className="fase-divisor">{divisor}</div>}
              <div className="fila-item">
                <span className="fila-pos">
                  <b>{numeroDe.has(m.id) ? `${numeroDe.get(m.id)}ª` : m.round}</b>
                  <GrupoTag
                    grupo={nomesDosGrupos || (m.fase ?? 1) < 2 ? grupoDe.get(m.team_a[0]) : undefined}
                    total={totalGrupos}
                    nome={nomesDosGrupos?.[(grupoDe.get(m.team_a[0]) ?? 1) - 1]}
                  />
                </span>
                <span className="grow" style={{ minWidth: 0 }}>
                  {([m.team_a, m.team_b] as [string, string][]).map((t, lado) => {
                    const venceu = jogada && (lado === 0) === aWin
                    const rep = (m.fase ?? 1) < 2 ? repetem?.get(pairKey(t[0], t[1])) : undefined
                    const repete = rep !== undefined
                    const noPlano = rep?.planejada
                    return (
                      <span key={lado} className={`fila-time${venceu ? ' venceu' : ''}`}>
                        {t.map((id, k) => (
                          <span key={id} className={`fila-nome${!jogada && emQuadra.has(id) ? ' em-partida' : ''}`}>
                            {k > 0 && '+ '}
                            {/* uma bolinha por dupla: a 2a so ganha a dela se a parceira nao esta em quadra (dono, 17/11) */}
                            {!jogada && emQuadra.has(id) && (k === 0 || !emQuadra.has(t[0])) && <i className="ponto-vivo rosa" aria-hidden="true" />}
                            {nameOf(id)}{' '}
                          </span>
                        ))}
                        {jogada && <b>{lado === 0 ? m.score_a : m.score_b}</b>}
                        {jogada && (lado === 0 ? pa : pb) > 0 && <i> +{lado === 0 ? pa : pb}</i>}
                        {repete && (
                          <span
                            className={`fila-tag repete${noPlano ? '' : ' fora'}`}
                            title={noPlano ? 'é o que deixa todas com o mesmo número de partidas' : 'não estava no plano: veio de uma troca na mão. Refazer a fila compensa.'}
                          >
                            repete {(rep?.ordem.indexOf(m.id) ?? 0) + 1}/{rep?.ordem.length}{noPlano ? '' : ' · troca na mão'}
                          </span>
                        )}
                      </span>
                    )
                  })}
                  {(() => {
                    const esperando = ausentes ? jogadorasDaPartida(m).filter((id) => ausentes.has(id)) : []
                    const tags = [
                      m.disputa_3o && <span key="3o" className="fila-tag bronze">🥉 3º lugar</span>,
                      esperando.length > 0 && <span key="e" className="fila-tag espera">⏳ espera {esperando.map(nameOf).join(' e ')} chegar</span>,
                      jogada && m.tie != null && desempateDe && (
                        <span key="t" className="fila-tag tie-tag" title="decidida no tie">🎯 {placarDoTie(desempateDe(m), m.tie)}</span>
                      ),
                      novatas.length > 0 && (
                        <span key="n" className="fila-tag novata">
                          🆕 {novatas.length === 4 ? 'as quatro vão estrear na noite' : `${novatas.map(nameOf).join(' e ')} ${novatas.length === 1 ? 'estreia' : 'estreiam'} na noite`}
                        </span>
                      ),
                    ].filter(Boolean)
                    return tags.length > 0 ? <span className="fila-tags">{tags}</span> : null
                  })()}
                </span>
                {jogada && editable && onCorrigir && (
                  <button
                    className="btn ghost sm"
                    title={`corrigir o placar (partida até ${target} pontos)`}
                    onClick={() => onCorrigir(m)}
                  >✏️</button>
                )}
              </div>
              </div>
            )
          })}
        </div>
      )}
      {rodape && partidas.length > 0 && (
        <p className="tiny muted" style={{ marginBottom: 0 }}>{rodape}</p>
      )}
    </div>
  )
}

/**
 * QUEM REPETE COM QUEM (dono, 16/11): nos grupos que nao fecham (6, 7, 10, 11) algumas duplas jogam duas
 * vezes, e as meninas chegam perguntando com quem vao repetir. Cada dupla, o grupo e onde estao as duas partidas.
 */
function QuemRepete({
  itens,
  noite,
  jogadas,
  emQuadra,
  grupoDe,
  totalGrupos,
  nomesDosGrupos,
  planejada,
}: {
  itens: { ids: [string, string]; partidas: Match[] }[]
  /** em quadra, as separadas para as quadras e a fila, na ordem: o numero e o mesmo da lista da fila */
  noite: Match[]
  jogadas: number
  emQuadra: Match[]
  grupoDe: Map<string, number>
  totalGrupos: number
  nomesDosGrupos?: string[]
  planejada: (m: Match) => boolean
}) {
  const { nameOf } = useStore()
  const posicao = new Map(noite.map((m, i) => [m.id, jogadas + i + 1]))
  const ordenados = [...itens].sort(
    (a, b) => (grupoDe.get(a.ids[0]) ?? 0) - (grupoDe.get(b.ids[0]) ?? 0) || nameOf(a.ids[0]).localeCompare(nameOf(b.ids[0])),
  )
  const naoPlanejadas = itens.filter((x) => x.partidas.some((m, i) => i > 0 && !planejada(m))).length
  // as jogadas primeiro, depois a ordem da noite
  const ordem = (m: Match) => (isPlayed(m) ? 0 : posicao.get(m.id) ?? Number.MAX_SAFE_INTEGER)
  const onde = (m: Match) => {
    if (isPlayed(m)) return <span className="fila-tag feita">✅ já jogaram</span>
    if (emQuadra.some((x) => x.id === m.id)) return <span className="fila-tag vivo"><i className="ponto-vivo rosa" aria-hidden="true" />em partida agora</span>
    return <span className="fila-tag">na fila · {posicao.get(m.id) ?? '?'}ª</span>
  }
  return (
    <details className="ini-grupo ini-detalhe quem-repete">
      <summary className="ini-linha">
        <span className="ini-ic roxo" aria-hidden="true">🔁</span>
        <span className="g">
          <b>Quem repete com quem</b>
          <span className="sub">
            {plural(itens.length, 'dupla joga', 'duplas jogam')} duas vezes hoje
            {naoPlanejadas > 0 ? ` · ${naoPlanejadas} por troca na mão` : ' · é o que deixa todas com o mesmo número de partidas'}
          </span>
        </span>
      </summary>
      <div className="ini-corpo">
        {ordenados.map((x) => (
          <div key={x.ids.join()} className="repete-linha">
            <div className="repete-nomes">
              <span className="fila-nome">{nameOf(x.ids[0])} </span>
              <span className="fila-nome">+ {nameOf(x.ids[1])}</span>
              <GrupoTag grupo={grupoDe.get(x.ids[0])} total={totalGrupos} nome={nomesDosGrupos?.[(grupoDe.get(x.ids[0]) ?? 1) - 1]} />
            </div>
            <div className="fila-tags">
              {[...x.partidas].sort((a, b) => ordem(a) - ordem(b)).map((m, i) => (
                <span key={m.id} className="repete-vez">
                  <small>{i + 1}ª vez</small> {onde(m)}
                </span>
              ))}
            </div>
          </div>
        ))}
        <p className="tiny muted" style={{ margin: '10px 0 0' }}>
          Na lista da fila, a dupla que repete aparece com "repete 1/2" e "repete 2/2". Procurar o nome na fila também diz com quem ela repete.
        </p>
      </div>
    </details>
  )
}

/**
 * Corrige o placar de uma partida ja jogada, direto.
 *
 * Antes o botao apagava o placar e devolvia a partida para a fila -- com o
 * bloqueio de "so lanca depois de iniciar", ela ficaria presa la, parecendo
 * que sumiu. Aqui o placar e trocado sem a partida sair do lugar.
 */
function CorrigirPlacar({
  match,
  target,
  desempate,
  onScore,
  onClose,
}: {
  match: Match
  target: number
  desempate: Regra
  onScore: (a: number | null, b: number | null, tie?: number | null) => void
  onClose: () => void
}) {
  const { nameOf } = useStore()
  const [winner, setWinner] = useState<'a' | 'b' | null>(null)

  if (winner) {
    const vencedoras = winner === 'a' ? match.team_a : match.team_b
    const perdedoras = winner === 'a' ? match.team_b : match.team_a
    return (
      <Modal title="Corrigir o placar" onClose={onClose}>
        <button className="btn ghost sm" style={{ marginBottom: 10 }} onClick={() => setWinner(null)}>
          ‹ trocar quem venceu
        </button>
        <ComoTerminou
          alvo={target}
          regra={desempate}
          vencedora={vencedoras.map(nameOf).join(' + ')}
          perdedora={perdedoras.map(nameOf).join(' + ')}
          onLancar={(venceu, perdeu, tie) =>
            winner === 'a' ? onScore(venceu, perdeu, tie) : onScore(perdeu, venceu, tie)
          }
        />
      </Modal>
    )
  }

  return (
    <Modal title="Corrigir o placar" onClose={onClose}>
      <p className="tiny muted" style={{ marginTop: 0 }}>
        Placar atual: <strong>{match.score_a} x {match.score_b}</strong>. Escolha quem venceu.
      </p>
      <button className="pick-team" onClick={() => setWinner('a')}>
        <Duo ids={match.team_a} />
        <span className="pick-tag">venceu</span>
      </button>
      <div className="vs">X</div>
      <button className="pick-team" onClick={() => setWinner('b')}>
        <Duo ids={match.team_b} />
        <span className="pick-tag">venceu</span>
      </button>
    </Modal>
  )
}

/**
 * Troca de jogadora em duas etapas, com linhas grandes.
 * Antes era um toque no nome dentro da partida -- no celular, com nome
 * comprido, o nome era cortado e nao dava para acertar o dedo nele.
 */
function TrocarJogadoras({
  noTime,
  ocupadas,
  jogando,
  espera,
  jogadorasDoPlay,
  mesmoGrupo,
  onTrocar,
  onClose,
}: {
  noTime: string[]
  ocupadas: Set<string>
  jogando: Set<string>
  espera: Map<string, number>
  jogadorasDoPlay: string[]
  mesmoGrupo?: string[] | null
  onTrocar: (sai: string, entra: string) => void
  onClose: () => void
}) {
  const { nameOf, playerById } = useStore()
  const [sai, setSai] = useState<string | null>(null)

  // quem e de outro grupo entra no rodizio errado: vai para o fim da lista,
  // com etiqueta, e so deve ser usada quando nao ha ninguem do grupo livre
  const deOutroGrupo = (id: string) => Boolean(mesmoGrupo && !mesmoGrupo.includes(id))
  // no misto, quem e do mesmo genero de quem sai vem primeiro: troca homem por
  // homem e a dupla continua mista
  const deOutroGenero = (id: string) =>
    EH_MISTO && !!sai && !!playerById(sai)?.genero && playerById(id)?.genero !== playerById(sai)?.genero
  const candidatas = jogadorasDoPlay
    .filter((id) => !noTime.includes(id))
    .sort((a, b) => {
      const ga = (deOutroGenero(a) ? 2 : 0) + (deOutroGrupo(a) ? 1 : 0)
      const gb = (deOutroGenero(b) ? 2 : 0) + (deOutroGrupo(b) ? 1 : 0)
      const oa = ocupadas.has(a) ? 1 : 0
      const ob = ocupadas.has(b) ? 1 : 0
      // do mesmo grupo primeiro, depois livres, e entre elas quem esta fora ha mais tempo
      return ga - gb || oa - ob || (espera.get(a) ?? 0) - (espera.get(b) ?? 0)
    })

  if (!sai) {
    return (
      <Modal title="Quem sai da partida?" onClose={onClose}>
        <div className="banner warn" style={{ marginBottom: 10 }}>
          Muda <strong>só esta partida</strong>. Se alguém <strong>saiu de vez</strong> ou <strong>chegou agora</strong>,
          use o <strong>🔁 Entra / sai</strong>, que arruma a fila inteira.
        </div>
        <div className="stack">
          {noTime.map((id) => (
            <button key={id} className="duo-row" onClick={() => setSai(id)}>
              <Avatar player={playerById(id)} size={38} />
              <span className="grow ellipsis" style={{ fontWeight: 700 }}>{nameOf(id)}</span>
              {ocupadas.has(id) && <Situacao id={id} ocupadas={ocupadas} jogando={jogando} />}
            </button>
          ))}
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={`Quem entra no lugar de ${nameOf(sai)}?`} onClose={onClose}>
      <button className="btn ghost sm" style={{ marginBottom: 10 }} onClick={() => setSai(null)}>
        ‹ escolher outra
      </button>
      {candidatas.length === 0 ? (
        <Empty icon="👯">Todas as jogadoras já estão nesta partida.</Empty>
      ) : (
        <div className="stack">
          {candidatas.map((id) => (
            // quem esta em quadra agora nao pode entrar em outra partida: a
            // linha fica visivel (para se saber onde ela esta), mas nao entra
            <button
              key={id}
              className="duo-row"
              disabled={jogando.has(id)}
              title={jogando.has(id) ? `${nameOf(id)} está em quadra agora` : undefined}
              onClick={() => onTrocar(sai, id)}
            >
              <Avatar player={playerById(id)} size={38} />
              <span className="grow ellipsis" style={{ fontWeight: 700 }}>
                {nameOf(id)}
                {deOutroGrupo(id) && (
                  <span className="tiny" style={{ color: 'var(--yellow)', fontWeight: 700, display: 'block' }}>
                    ⚠️ de outro grupo — ela fica com uma partida a mais no grupo dela
                  </span>
                )}
                {deOutroGenero(id) && (
                  <span className="tiny" style={{ color: 'var(--yellow)', fontWeight: 700, display: 'block' }}>
                    ⚠️ outro gênero — a dupla deixa de ser mista
                  </span>
                )}
              </span>
              <Situacao id={id} ocupadas={ocupadas} jogando={jogando} />
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}

/** Escolher na mao qual partida da fila entra nesta quadra. */
function EscolherPartida({
  quadra,
  partidas,
  ocupadas,
  espera,
  grupoDe,
  totalGrupos,
  nomesDosGrupos,
  seguidas,
  jaFormadas,
  onEscolher,
  onClose,
}: {
  quadra: number
  partidas: Match[]
  /** Quantas seguidas cada uma acabou de jogar: entrar agora seria a terceira? */
  seguidas?: Map<string, number>
  /** Duplas que ja jogaram hoje: esta partida e a segunda vez de uma delas? */
  jaFormadas?: Set<string>
  ocupadas: Set<string>
  espera: Map<string, number>
  grupoDe: Map<string, number>
  totalGrupos: number
  /** Campeonato: `grupoDe` traz a categoria (1 = A) e a etiqueta mostra a letra. */
  nomesDosGrupos?: string[]
  onEscolher: (m: Match) => void
  onClose: () => void
}) {
  const { nameOf } = useStore()
  const ordenadas = [...partidas].sort((a, b) => {
    const la = jogadorasDaPartida(a).every((id) => !ocupadas.has(id)) ? 0 : 1
    const lb = jogadorasDaPartida(b).every((id) => !ocupadas.has(id)) ? 0 : 1
    const ea = jogadorasDaPartida(a).reduce((t, id) => t + (espera.get(id) ?? 0), 0)
    const eb = jogadorasDaPartida(b).reduce((t, id) => t + (espera.get(id) ?? 0), 0)
    return la - lb || ea - eb || a.round - b.round
  })

  return (
    <Modal title={`Trocar a partida da quadra ${quadra} por qual?`} onClose={onClose}>
      <p className="tiny muted" style={{ marginTop: 0 }}>
        A fila já escolhe sozinha; troque só se precisar. Em cima, as que têm as quatro livres há mais tempo.
      </p>
      <div className="stack">
        {ordenadas.slice(0, 30).map((m) => {
          const presas = jogadorasDaPartida(m).filter((id) => ocupadas.has(id))
          const terceira = jogadorasDaPartida(m).filter((id) => (seguidas?.get(id) ?? 0) >= 2)
          const repetida =
            jaFormadas?.has(pairKey(m.team_a[0], m.team_a[1])) || jaFormadas?.has(pairKey(m.team_b[0], m.team_b[1]))
          return (
            <button key={m.id} className="duo-row" onClick={() => onEscolher(m)} disabled={presas.length > 0}>
              <span className="fila-num">
                {m.round}
                <GrupoTag
                  grupo={nomesDosGrupos || (m.fase ?? 1) < 2 ? grupoDe.get(m.team_a[0]) : undefined}
                  total={totalGrupos}
                  nome={nomesDosGrupos?.[(grupoDe.get(m.team_a[0]) ?? 1) - 1]}
                />
              </span>
              <span className="grow" style={{ minWidth: 0 }}>
                {(repetida || terceira.length > 0) && (
                  <span className="tiny" style={{ color: 'var(--yellow)', fontWeight: 700, display: 'block' }}>
                    {repetida ? '🔁 dupla repetida — melhor deixar para o fim' : ''}
                    {repetida && terceira.length > 0 ? ' · ' : ''}
                    {terceira.length > 0 ? `⚠️ ${terceira.map(nameOf).join(' e ')} ${terceira.length > 1 ? 'jogariam' : 'jogaria'} a 3ª seguida` : ''}
                  </span>
                )}
                <span className="fila-time">{nameOf(m.team_a[0])} + {nameOf(m.team_a[1])}</span>
                <span className="fila-time">{nameOf(m.team_b[0])} + {nameOf(m.team_b[1])}</span>
                {presas.length > 0 && (
                  <span className="tiny" style={{ color: 'var(--orange)' }}>
                    ⏳ {presas.map(nameOf).join(', ')} em quadra
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}


/**
 * A jogadora foi escolhida para o play mas esta devendo.
 *
 * Em vez de so bloquear, resolve na hora: confirma o pagamento ou corrige a
 * categoria -- porque quase sempre o bloqueio e cadastro errado (a convidada
 * que virou mensalista e ninguem trocou), nao inadimplencia de verdade. Mandar
 * a pessoa ate a aba Meninas e voltar faria perder a lista ja montada.
 */
function ResolverCadastro({
  jogadora,
  hoje,
  onClose,
  onLiberada,
  onPendencia,
}: {
  jogadora: Player
  /** O dia do play (montado para outro dia, a mensalidade e a daquele dia). */
  hoje?: string
  onClose: () => void
  onLiberada: (p: Player) => void
  /** Entra no play sem pagar: o pagamento fica pendente no Financeiro (dono, 19/11). */
  onPendencia?: (p: Player) => void
}) {
  const { data, savePlayer } = useStore()
  const sit = situacaoDoAtleta(jogadora, data, hoje)
  const atual = categoriaDe(jogadora)

  async function pagar() {
    const p = confirmarPagamento(jogadora)
    await savePlayer(p)
    onLiberada(p)
  }

  async function mudarPara(c: Categoria) {
    // trocar de categoria zera o pagamento; virando convidada ja fica liberada
    // virando mensalista, o resto da fila (espera_mensalista) sai: ela nao esta mais esperando
    const p: Player = { ...jogadora, categoria: c, pago_mes: null, pago_avulso: false, ...(c === 'mensalista' ? { espera_mensalista: null } : {}) }
    await savePlayer(p)
    if (situacaoDoAtleta(p, data, hoje).liberado) onLiberada(p)
    else onClose()
  }

  return (
    <Modal title={jogadora.nickname?.trim() || jogadora.name} onClose={onClose}>
      <div className="banner err" style={{ marginTop: 0 }}>
        🔴 <strong>{sit.rotulo}.</strong> {sit.comoResolver}
      </div>

      {/* o "confirmar pagamento" antigo saiu (dono, 24/11): marcava pago sem gravar dinheiro; fica so fora do feminino */}
      {!onPendencia && (
        <button className="btn pink block" style={{ marginTop: 12 }} onClick={() => void pagar()}>
          ✅ Confirmar pagamento e escalar
        </button>
      )}
      {onPendencia && (
        <>
          <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => onPendencia(jogadora)}>
            ⏳ Escalar e anotar o pagamento como pendência
          </button>
          <p className="tiny muted" style={{ marginTop: 6 }}>Ela joga e aparece "não pago" no dia do play em Financeiro › Dias.</p>
        </>
      )}

      <div className="section-title" style={{ fontSize: 13, marginTop: 14 }}>
        Ou corrija a categoria
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {/* virar mensalista e com o Pix, em Financeiro › Atletas › Forma de pagamento (dono, 24/11) */}
        {CATEGORIAS.filter((c) => c.valor !== atual && !(c.valor === 'mensalista' && LIGA.id === 'feminino')).map((c) => {
          // mesma regra do Financeiro: mensalista so se couber no limite e na vez da fila
          const trancada = c.valor === 'mensalista' && LIGA.id === 'feminino' && !cabeMensalista(data, jogadora)
          return (
            <button
              key={c.valor}
              className="btn ghost block sm"
              disabled={trancada}
              onClick={() => void mudarPara(c.valor)}
            >
              {c.rotulo} — {trancada ? '🔒 sem vaga: limite cheio ou vaga da lista de espera (veja Financeiro › Mensalistas)' : c.explica}
            </button>
          )
        })}
      </div>

      <button className="btn ghost block sm" style={{ marginTop: 12 }} onClick={onClose}>
        Deixar de fora deste play
      </button>
    </Modal>
  )
}


/** Em uma frase: quantas duplas entram, quem fica de fora e onde comeca. */
function descreverFase2(grupos: string[][], duplasMM: number): string {
  const gente = grupos.reduce((t, g) => t + g.length, 0)
  const possiveis = Math.floor(gente / 2)
  const duplas = Math.min(possiveis, Math.max(2, duplasMM))
  const foraDoMataMata = gente - duplas * 2
  if (duplas < 2) return 'Poucas jogadoras para o mata-mata.'

  // com o total fora da potencia de 2, as melhores passam de bye
  let cabe = 1
  while (cabe < duplas) cabe *= 2
  const byes = cabe - duplas
  // o artigo vem junto do nome: "comeca em a semifinal" nao existe
  const nome =
    cabe === 2 ? 'na final' : cabe === 4 ? 'na semifinal' : cabe === 8 ? 'nas quartas' : `em ${cabe} duplas`
  const jogos = duplas - 1 // mata-mata: cada jogo elimina uma dupla

  return (
    `${duplas} duplas no mata-mata` +
    (foraDoMataMata > 0
      ? ` — as ${foraDoMataMata} piores da fase de grupos ficam de fora.`
      : ' — todo mundo entra.') +
    ` Começa ${nome}` +
    (byes > 0 ? `, com ${byes === 1 ? 'uma dupla passando' : `${byes} duplas passando`} de bye.` : '.') +
    ` São ${jogos} jogos até a campeã.`
  )
}


/**
 * O mata-mata do dia: o podio e a campanha de cada dupla.
 *
 * A ordem sai de `rankDuplasDoDia`, a mesma que decide quem segura o 🔥 --
 * um podio na tela que nao bate com o que vale para a sequencia seria bug
 * esperando para ser reportado.
 */
function DuplasDoDia({
  linhas,
  colocacao,
  porColocacao,
}: {
  linhas: DuplaDoDia[]
  /** Com tabela de colocacao, os pontos que cada uma leva (no lugar dos do placar). */
  colocacao?: Map<string, number>
  /** O play pontua por colocacao: antes de a categoria fechar, ainda nao ha pontos. */
  porColocacao?: boolean
}) {
  const { nameOf, playerById } = useStore()
  const pontosDa = (d: DuplaDoDia): number | string =>
    porColocacao ? (colocacao?.get(d.a) ?? '—') : d.points
  if (linhas.length === 0) return null

  const medalhas = ['🥇', '🥈', '🥉']
  const podio = linhas.slice(0, DUPLAS_NO_PODIO)
  // so ha podio quando a FINAL foi jogada: antes disso as medalhas por posicao
  // davam ouro e prata para quem estava na semifinal (12/10, no teste da organizacao)
  const temCampea = linhas.some((d) => d.medalha === 3)
  const situacao = (d: DuplaDoDia) => (d.viva ? 'segue na chave' : `caiu ${d.saiuEm}`)

  return (
    <>
      {!temCampea ? (
        <div className="banner info" style={{ marginBottom: 8 }}>
          🏆 <strong>Chave em andamento</strong> — o pódio aparece quando a final for lançada.
        </div>
      ) : (
      <>
      <div className="ini-sec rd-sec"><h2>Pódio do dia</h2></div>
      <div className="ini-grupo">
        {podio.map((d, i) => (
          <div key={d.key} className={`ini-linha podio-dupla-linha p${i + 1}`}>
            <span style={{ fontSize: 22 }}>{medalhas[i]}</span>
            <Avatar player={playerById(d.a)} size={32} />
            <Avatar player={playerById(d.b)} size={32} />
            <span className="g">
              <b>
                <NomesDaDupla a={d.a} b={d.b} nomeDe={nameOf} />
              </b>
              <span className="sub">
                {d.medalha === 3
                  ? 'dupla campeã do dia'
                  : d.medalha === 2
                    ? 'vice-campeã do dia'
                    : d.medalha === 1
                      ? 'venceu a disputa de 3º'
                      : `caiu ${d.saiuEm}`}{' '}
                · {d.wins}V {d.losses}D
              </span>
            </span>
            <b className="ini-pts">{pontosDa(d)}<small> pts</small></b>
          </div>
        ))}
      </div>
      <div className="ini-legenda">Quem está nestas três duplas segura a sequência 🔥 do dia.</div>
      </>
      )}

      <div className="ini-sec rd-sec"><h2>Todas as duplas do mata-mata</h2></div>
      <div className="ini-grupo">
        {linhas.map((d, i) => (
          <div key={d.key} className="ini-linha" style={{ minHeight: 56 }}>
            <span className={`rd-pos${temCampea && i < 3 ? ` top${i + 1}` : ''}`}>{i + 1}</span>
            <Avatar player={playerById(d.a)} size={28} />
            <Avatar player={playerById(d.b)} size={28} />
            <span className="g">
              <b>
                <NomesDaDupla a={d.a} b={d.b} nomeDe={nameOf} />
              </b>
              <span className="sub">
                {d.wins}V {d.losses}D · saldo {d.saldo > 0 ? `+${d.saldo}` : d.saldo < 0 ? `−${-d.saldo}` : 0}
                {!temCampea && ` · ${situacao(d)}`}
              </span>
            </span>
            <b className="ini-pts">{pontosDa(d)}<small> pts</small></b>
          </div>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>
        A ordem é até onde a dupla chegou; vitórias e saldo desempatam dentro da mesma fase.
      </p>
    </>
  )
}

/**
 * Placar digitado na mao, para o que os botoes nao cobrem.
 *
 * A conferencia nao e enfeite: um placar impossivel (um 8x5 num tie de 7)
 * entraria no ranking e no calculo de forca como se fosse real, e ninguem
 * notaria depois. Por isso o botao so libera quando o placar fecha com a
 * regra, e a frase diz qual seria o certo.
 */
/**
 * COMO TERMINOU? -- o placar inteiro em cada botao, do lado de quem venceu.
 *
 * Antes eram duas perguntas pelo lado da PERDEDORA ("quantos games ela fez?",
 * depois "quantos pontos no tie?"), com botoes misturando so o numero dela e o
 * placar inteiro -- e na quadra todo mundo pensa "foi 5x4, tie 7x5". Agora: os
 * placares possiveis pela regra (4x0 ... 5x3, 5x4 🎯); tocou no do tie, a
 * linha do tie aparece logo abaixo (7x0 ... 7x5, 8x6...). O ✏️ digita qualquer
 * placar, para o tie que se arrastou alem dos botoes.
 */
function ComoTerminou({
  alvo,
  regra,
  vencedora,
  perdedora,
  onLancar,
}: {
  alvo: number
  regra: Regra
  /** "Ana + Bia" */
  vencedora: string
  perdedora: string
  onLancar: (doVencedor: number, doPerdedor: number, tieDoPerdedor: number | null) => void
}) {
  const [noTie, setNoTie] = useState<{ venceu: number; perdeu: number } | null>(null)
  const [digitando, setDigitando] = useState<'games' | 'tie' | null>(null)

  function escolher(venceu: number, perdeu: number) {
    // decidida no tie: o tie tem placar proprio, pergunta antes de gravar
    if (decidiuNoTie(alvo, regra, perdeu)) {
      setNoTie({ venceu, perdeu })
      setDigitando(null)
      return
    }
    onLancar(venceu, perdeu, null)
  }

  return (
    <div>
      <div className="ask" style={{ marginTop: 0 }}>
        Como terminou? <span className="muted">(placar de <strong>{vencedora}</strong>)</span>
      </div>
      <div className="games-row">
        {gamesDoPerdedor(alvo, regra).map((n) => {
          const venceu = gamesDoVencedor(alvo, regra, n)
          const tie = decidiuNoTie(alvo, regra, n)
          const marcado = noTie?.perdeu === n
          return (
            <button
              key={n}
              className={`game-btn${tie ? ' no-tie' : ''}${marcado ? ' marcado' : ''}`}
              title={tie ? `empatou em ${n}x${n} e foi para o tie: fica ${venceu}x${n}` : `${venceu}x${n}`}
              onClick={() => escolher(venceu, n)}
            >
              {/* o do tie mostra o EMPATE que levou a ele: "7x6" fazia parecer que o 7 veio antes */}
              {tie ? `${n}x${n} → tie` : `${venceu}x${n}`}
            </button>
          )
        })}
        <button className="game-btn manual" onClick={() => setDigitando(digitando === 'games' ? null : 'games')}>
          ✏️
        </button>
      </div>

      {digitando === 'games' && (
        <PlacarManual
          vencedora={vencedora}
          perdedora={perdedora}
          valida={(a, b) => placarDeGamesValido(alvo, regra, a, b)}
          explica={(a, b) => explicarGamesInvalido(alvo, regra, a, b)}
          onCancelar={() => setDigitando(null)}
          onConfirmar={(venceu, perdeu) => escolher(venceu, perdeu)}
        />
      )}

      {noTie && (
        <>
          <div className="ask">
            🎯 Foi para o tie no {noTie.perdeu}x{noTie.perdeu}: quem venceu o tie venceu a partida (fica{' '}
            {noTie.venceu}x{noTie.perdeu}). <strong>Placar do tie</strong>{' '}
            <span className="muted">(de {vencedora})</span>:
          </div>
          <div className="games-row">
            {pontosDoPerdedorNoTie(regra).map((p) => (
              <button
                key={p}
                className="game-btn"
                onClick={() => onLancar(noTie.venceu, noTie.perdeu, p)}
              >
                {placarDoTie(regra, p)}
              </button>
            ))}
            <button className="game-btn manual" onClick={() => setDigitando(digitando === 'tie' ? null : 'tie')}>
              ✏️
            </button>
          </div>
          {digitando === 'tie' && (
            <PlacarManual
              vencedora="Venceu o tie"
              perdedora="Perdeu o tie"
              valida={(a, b) => tieValido(regra, a, b)}
              explica={(a, b) => explicarTieInvalido(regra, a, b)}
              onCancelar={() => setDigitando(null)}
              onConfirmar={(_v, perdeu) => onLancar(noTie.venceu, noTie.perdeu, perdeu)}
            />
          )}
        </>
      )}
    </div>
  )
}

function PlacarManual({
  vencedora,
  perdedora,
  valida,
  explica,
  onConfirmar,
  onCancelar,
}: {
  vencedora: string
  perdedora: string
  valida: (a: number, b: number) => boolean
  explica: (a: number, b: number) => string | null
  onConfirmar: (doVencedor: number, doPerdedor: number) => void
  onCancelar: () => void
}) {
  const [aTexto, setA] = useState('')
  const [bTexto, setB] = useState('')
  const a = Number(aTexto)
  const b = Number(bTexto)
  const preenchido = aTexto.trim() !== '' && bTexto.trim() !== ''
  const ok = preenchido && valida(a, b)
  const erro = preenchido ? explica(a, b) : null

  return (
    <div className="placar-manual">
      <div className="row" style={{ gap: 8 }}>
        <label className="field grow" style={{ marginBottom: 0 }}>
          <span className="ellipsis">{vencedora}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            value={aTexto}
            onChange={(e) => setA(e.target.value)}
          />
        </label>
        <label className="field grow" style={{ marginBottom: 0 }}>
          <span className="ellipsis">{perdedora}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            value={bTexto}
            onChange={(e) => setB(e.target.value)}
          />
        </label>
      </div>

      {erro && (
        <p className="tiny" style={{ color: 'var(--danger)', marginTop: 8, marginBottom: 0 }}>
          {erro}
        </p>
      )}

      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn ghost grow sm" onClick={onCancelar}>Cancelar</button>
        <button className="btn pink grow sm" disabled={!ok} onClick={() => onConfirmar(a, b)}>
          Confirmar {ok ? `${a}x${b}` : ''}
        </button>
      </div>
    </div>
  )
}


/**
 * "✏️ Arrumar grupos" do play ainda nao comecado: o mesmo toque-e-move da
 * criacao (livre, mesmo deixando um grupo com menos de 4 no meio da arrumacao);
 * so o Salvar grava e refaz a fila.
 */
function ArrumarGrupos({
  grupos,
  nomeDoGrupo,
  classe,
  nota,
  genero,
  onChange,
  onCancelar,
  podeRepetir,
  repetemAntes,
  onSalvar,
}: {
  grupos: string[][]
  nomeDoGrupo: (i: number) => string
  classe: (i: number) => string
  nota: (id: string) => number
  genero?: Generos
  onChange: (g: string[][]) => void
  onCancelar: () => void
  podeRepetir: boolean
  repetemAntes: number[]
  onSalvar: (repetem: number[]) => void
}) {
  const { nameOf } = useStore()
  const [movendo, setMovendo] = useState<string | null>(null)
  const [repetem, setRepetem] = useState<number[]>(repetemAntes)
  function mover(id: string, para: number) {
    onChange(moverNoRascunho(grupos, id, para))
    setMovendo(null)
  }
  const curto = grupos.some((g) => g.length < 4)
  return (
    <div className="card">
      <div className="section-title">✏️ Arrumar grupos</div>
      <div className="stack">
        {grupos.map((g, i) => {
          const media = Math.round(g.reduce((t, id) => t + nota(id), 0) / Math.max(1, g.length))
          return (
            <div key={i} className={`grupo-box ${classe(i)}`}>
              <div className="grupo-nome">{nomeDoGrupo(i)} · {g.length} meninas</div>
              {podeRepetir && !genero && (
                <TodasRepetem
                  jogadoras={g.length}
                  ligado={repetem.includes(i)}
                  onChange={(v) => setRepetem((r) => (v ? [...r.filter((x) => x !== i), i] : r.filter((x) => x !== i)))}
                />
              )}
              <div className="tiny muted" style={{ marginBottom: 6 }}>💪 força média <strong>{media}</strong></div>
              {g.length < 4 && (
                <em className="hint aviso" style={{ marginBottom: 6 }}>
                  ⚠️ Precisa de pelo menos 4 para ter rodízio — mova alguém para cá
                </em>
              )}
              {genero && g.length >= 4 && !grupoMisto(g, genero) && (
                <em className="hint aviso" style={{ marginBottom: 6 }}>
                  ⚠️ Sem o mesmo número de cada gênero: o rodízio deste grupo sai com duplas livres
                </em>
              )}
              <div className="row wrap" style={{ gap: 6 }}>
                {g.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`chip ${movendo === id ? 'on' : ''}`}
                    onClick={() => setMovendo(movendo === id ? null : id)}
                  >
                    {nameOf(id)}
                    <span className="tiny muted" style={{ fontWeight: 600 }}>{nota(id)}</span>
                  </button>
                ))}
              </div>
              {movendo && !g.includes(movendo) && (
                <button type="button" className="btn ghost sm block" style={{ marginTop: 8 }} onClick={() => mover(movendo, i)}>
                  ↪️ Mover {nameOf(movendo)} para cá
                </button>
              )}
            </div>
          )
        })}
      </div>
      <em className="hint">
        {'Toque numa menina e escolha o grupo dela. Ao salvar, a fila do play é montada de novo — dá para arrumar só enquanto nenhuma partida foi iniciada.'}
      </em>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <button className="btn ghost grow" onClick={onCancelar}>Cancelar</button>
        <button className="btn pink grow" disabled={curto} onClick={() => onSalvar(repetem)}>
          ✅ Salvar e refazer a fila
        </button>
      </div>
    </div>
  )
}

/** "Todas repetem uma vez": o grupo joga o rodizio duas vezes. So aparece onde o rodizio fecha sem ninguem repetir. */
export function TodasRepetem({ jogadoras, ligado, onChange }: { jogadoras: number; ligado: boolean; onChange: (v: boolean) => void }) {
  if (!podeRepetirRodizio(jogadoras)) return null
  // compacto (dono, 17/11: o cartao ficou grande demais): uma linha so, com quantos jogos vira
  return (
    <label className="row tiny" style={{ gap: 6, cursor: 'pointer', margin: '0 0 6px', alignItems: 'center' }}>
      <input type="checkbox" checked={ligado} onChange={(e) => onChange(e.target.checked)} style={{ margin: 0 }} />
      <span>
        <strong>🔁 Todas repetem uma vez</strong>
        <span className="muted">{` · ${jogosDoRodizio(jogadoras)} → ${jogosDoRodizio(jogadoras, false, 2)} jogos cada`}</span>
      </span>
    </label>
  )
}

/** O modal do entra/sai: quem sai, quem entra e onde entra. */
/**
 * A MENSALISTA SAI DO PLAY (Entra / sai; dono, 07/11): avisou com 24h? -> como compensar -> a substituta
 * vai pagar pelo play, e quanto? (metade do que ela pagar vai para o caixa de eventos). So depois disso o
 * Entra / sai e aplicado, junto com o resto.
 */
function FaltaDaMensalistaNoPlay({
  sessionId,
  date,
  sai,
  entraId,
  entraNome,
  onCancelar,
  onConcluir,
}: {
  sessionId: string
  date: string
  sai: string
  entraId: string | null
  entraNome: string | null
  onCancelar: () => void
  onConcluir: (r: { avisou: boolean; compensacao: 'credito' | 'checkin' | null; pagou: number | null; comCheckin?: boolean; vaga?: boolean }) => void
}) {
  const { data, nameOf } = useStore()
  const { tem: temVaga } = useVagaDeMensalista()
  const [passo, setPasso] = useState<'avisou' | 'compensar' | 'pagamento' | 'vaga'>('avisou')
  const [avisou, setAvisou] = useState(false)
  const [compensacao, setCompensacao] = useState<'credito' | 'checkin' | null>(null)
  const dia = diaDoPlay(data, sessionId, date)
  const [comCheckin, setComCheckin] = useState(false)
  const [texto, setTexto] = useState(String(dia.valor_cheio))
  const valor = lerValor(texto)
  // o check-in tambem paga (a V3 abate): entra na conta do caixa de eventos
  const doCheckin = comCheckin ? Math.max(0, dia.valor_cheio - dia.valor_com_checkin) : 0
  return (
    <Modal title={`${nameOf(sai)} sai do play`} onClose={onCancelar}>
      <div className="stack">
        {passo === 'avisou' && (
          <>
            <p style={{ margin: 0 }}><strong>{nameOf(sai)} é mensalista. Ela avisou com 24h de antecedência?</strong></p>
            <button className="btn teal block" onClick={() => setPasso('compensar')}>Sim, avisou</button>
            <button
              className="btn danger block"
              onClick={() => (temVaga ? (setAvisou(false), setPasso('vaga')) : onConcluir({ avisou: false, compensacao: null, pagou: null }))}
            >
              Não avisou
            </button>
          </>
        )}
        {passo === 'compensar' && (
          <EscolherCompensacao
            playerId={sai}
            dataDoPlay={date}
            onEscolher={(t) => {
              setCompensacao(t)
              setAvisou(true)
              // com o script 45 nao se marca a substituta: pergunta se a vaga abre (quem pagar preenche)
              if (temVaga) setPasso('vaga')
              else if (entraNome) setPasso('pagamento')
              else onConcluir({ avisou: true, compensacao: t, pagou: null })
            }}
          />
        )}
        {passo === 'vaga' && (
          <PerguntaDaVaga nome={nameOf(sai)} onResposta={(vaga) => onConcluir({ avisou, compensacao: avisou ? compensacao : null, pagou: null, vaga })} />
        )}
        {passo === 'pagamento' && entraNome && (
          <>
            <p style={{ margin: 0 }}>
              <strong>{entraNome} vai pagar pelo play?</strong>
              <br />
              <span className="small muted">Metade do que ela pagar vai para o 🎉 caixa de eventos; a outra metade cobre o crédito de {nameOf(sai)}.</span>
            </p>
            <label className="toggle-card row">
              <input
                type="checkbox"
                checked={comCheckin}
                onChange={(e) => {
                  setComCheckin(e.target.checked)
                  setTexto(String(e.target.checked ? dia.valor_com_checkin : dia.valor_cheio))
                }}
              />
              <span className="grow">
                <strong>Vai fazer check-in</strong>
                <span className="tiny muted" style={{ display: 'block' }}>depois você confirma e escolhe a conta em Check-ins, como sempre</span>
              </span>
            </label>
            <label className="field">
              <span>{comCheckin ? 'Valor no Pix (além do check-in)' : 'Valor que ela vai pagar'}</span>
              <input className="input" inputMode="decimal" value={texto} onChange={(e) => setTexto(e.target.value)} />
            </label>
            {valor !== null && valor >= 0 && <span className="hint">🎉 {formatarReais((valor + doCheckin) / 2)} para o caixa de eventos.</span>}
            {!entraId && <span className="hint aviso">Cadastro novo: depois, lance o 💰 dela na aba Financeiro.</span>}
            <button className="btn teal block" disabled={valor === null || valor < 0 || (!comCheckin && valor === 0)} onClick={() => onConcluir({ avisou: true, compensacao, pagou: valor, comCheckin })}>
              Vai pagar {valor !== null ? formatarReais(valor) : ''}{comCheckin ? ' + check-in' : ''}
            </button>
            <button className="btn ghost block" onClick={() => onConcluir({ avisou: true, compensacao, pagou: null })}>Não vai pagar</button>
          </>
        )}
        <button className="btn ghost block" onClick={onCancelar}>Cancelar (não tira ninguém)</button>
      </div>
    </Modal>
  )
}

function SubstituirJogadora({
  session,
  onClose,
  onAplicar,
}: {
  session: PlaySession
  onClose: () => void
  onAplicar: (p: {
    sai: string | null
    entra: { id: string } | { nome: string } | null
    onde: 'lugar' | 'auto' | 'grupo'
    grupo: number
  }) => void
}) {
  const { data, nameOf } = useStore()
  const [sai, setSai] = useState<string>('')
  const [modo, setModo] = useState<'ninguem' | 'cadastrada' | 'nova'>('cadastrada')
  const [entraId, setEntraId] = useState<string>('')
  const [nome, setNome] = useState('')
  const [onde, setOnde] = useState<'lugar' | 'auto' | 'grupo'>('lugar')
  const [grupo, setGrupo] = useState(0)

  const grupos = session.groups ?? []
  const emFase2 = Boolean(session.duos?.length)
  const noPlay = new Set(session.player_ids)
  const fora = [...data.players]
    .filter((p) => p.active && !noPlay.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const entra = modo === 'ninguem' ? null : modo === 'nova' ? nome.trim() : entraId
  const temEntra = Boolean(entra)
  const temSai = Boolean(sai)

  // "no lugar" precisa de alguem saindo E alguem entrando; na fase 2 (duplas
  // fixas) e o unico jeito, porque a fila nao e mais um rodizio
  const podeLugar = temSai && temEntra
  const podeRefazer = !emFase2 && (temSai || temEntra)
  const ondeValido =
    onde === 'lugar' ? podeLugar : onde === 'grupo' ? podeRefazer && grupos.length > 1 && temEntra : podeRefazer
  const pronto = (temSai || temEntra) && (temEntra ? ondeValido : podeRefazer)

  return (
    <Modal title="🔁 Entra / sai" onClose={onClose}>
      <div className="field">
        <span>Quem sai</span>
        <select className="select" value={sai} onChange={(e) => setSai(e.target.value)}>
          <option value="">ninguém sai — só entra alguém</option>
          {session.player_ids.map((id) => (
            <option key={id} value={id}>{nameOf(id)}</option>
          ))}
        </select>
      </div>

      <div className="field" style={{ marginTop: 12 }}>
        <span>Quem entra</span>
        <div className="chips-scroll">
          {(
            [
              ['cadastrada', '👤 Já cadastrada'],
              ['nova', '➕ Alguém de fora'],
              ['ninguem', '🚪 Ninguém — só sai'],
            ] as const
          ).map(([v, r]) => (
            <button
              key={v}
              type="button"
              className={`chip ${modo === v ? 'on' : 'off'}`}
              style={{ flex: 'none' }}
              onClick={() => setModo(v)}
            >
              {r}
            </button>
          ))}
        </div>
        {modo === 'cadastrada' && (
          <select className="select" style={{ marginTop: 8 }} value={entraId} onChange={(e) => setEntraId(e.target.value)}>
            <option value="">escolha…</option>
            {fora.map((p) => (
              <option key={p.id} value={p.id}>{p.nickname?.trim() || p.name}</option>
            ))}
          </select>
        )}
        {modo === 'nova' && (
          <>
            <input
              className="input"
              style={{ marginTop: 8 }}
              placeholder="Nome de quem entra"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <em className="hint" style={{ marginTop: 6 }}>
              Entra no cadastro agora, como isenta e com a força inicial padrão — dá para ajustar
              depois no perfil.
            </em>
          </>
        )}
      </div>

      {temEntra && (
        <div className="field" style={{ marginTop: 12 }}>
          <span>Onde ela entra</span>
          <div className="stack" style={{ gap: 6 }}>
            <label className={`fase-box${!podeLugar ? ' off' : ''}`} style={{ gap: 8 }}>
              <input type="radio" checked={onde === 'lugar'} disabled={!podeLugar} onChange={() => setOnde('lugar')} />
              <span>
                <strong>No lugar de quem saiu</strong>
                <br />
                <span className="tiny muted">herda as partidas que ainda não foram jogadas; nada mais muda</span>
              </span>
            </label>
            <label className={`fase-box${!podeRefazer ? ' off' : ''}`} style={{ gap: 8 }}>
              <input type="radio" checked={onde === 'auto'} disabled={!podeRefazer} onChange={() => setOnde('auto')} />
              <span>
                <strong>Deixar o app encaixar</strong>
                <br />
                <span className="tiny muted">
                  {grupos.length > 1 ? 'vai para o grupo de força mais parecida, e ' : ''}a fila que ainda
                  não aconteceu é refeita com ela
                </span>
              </span>
            </label>
            {grupos.length > 1 && (
              <label className={`fase-box${!podeRefazer ? ' off' : ''}`} style={{ gap: 8 }}>
                <input type="radio" checked={onde === 'grupo'} disabled={!podeRefazer} onChange={() => setOnde('grupo')} />
                <span className="grow">
                  <strong>Escolher o grupo</strong>
                  {onde === 'grupo' && (
                    <select className="select" style={{ marginTop: 6 }} value={grupo} onChange={(e) => setGrupo(Number(e.target.value))}>
                      {grupos.map((g, i) => (
                        <option key={i} value={i}>
                          {nomeDoGrupoNoPlay(session, i)} · {g.length} jogadoras
                        </option>
                      ))}
                    </select>
                  )}
                </span>
              </label>
            )}
          </div>
          {emFase2 && (
            <em className="hint" style={{ marginTop: 6 }}>
              As duplas fixas já estão formadas: aqui só dá para entrar no lugar de quem sai.
            </em>
          )}
        </div>
      )}

      {!temEntra && temSai && emFase2 && (
        <div className="banner warn" style={{ marginTop: 8 }}>
          Com as duplas fixas formadas, alguém precisa entrar no lugar dela — senão a dupla fica sem par.
        </div>
      )}

      <div className="row" style={{ gap: 8, marginTop: 14 }}>
        <button className="btn ghost grow" onClick={onClose}>Cancelar</button>
        <button
          className="btn pink grow"
          disabled={!pronto}
          onClick={() =>
            onAplicar({
              sai: sai || null,
              entra: modo === 'ninguem' ? null : modo === 'nova' ? { nome } : { id: entraId },
              onde,
              grupo,
            })
          }
        >
          Aplicar
        </button>
      </div>
    </Modal>
  )
}
