import { useEffect, useMemo, useState } from 'react'
import { Modal, Stepper, shareOrCopy } from './ui'
import { mensagemDeErro } from './GestaoDaLista'
import {
  chavePixDe,
  dataEmSaoPaulo,
  estaAberta,
  horaDoPlay,
  inicioEmSaoPaulo,
  juntarSemRepetir,
  mensagemDeAtualizacao,
  mensagemDoLink,
  novoCodigo,
  padraoDaLista,
  preIncluidas,
  mensalistasDeFora,
  previaDosNomes,
  problemaDaLista,
  urlDaLista,
  type Lista,
} from '../lib/listaDePresenca'
import { avisosDoBanco } from '../data/supabaseRepo'
import { baseDoApp, esquecerCopiaDaApagada, lerCopiaDaApagada, useLista } from '../lib/useLista'
import { useStore } from '../lib/store'
import { plural, todayISO, uid } from '../lib/types'

/**
 * CRIAR (OU EDITAR) A LISTA DE PRESENCA POR LINK. O play em si (quem joga,
 * formato, grupos) e montado depois, a partir da lista.
 *
 * Editando, e o mesmo formulario sem as mensalistas (elas entram so ao criar).
 * `reabrir`: a lista fechou pelo prazo, e reabrir exige um prazo novo.
 */
export default function CriarLista({
  editar,
  reabrir,
  onCancel,
  onPronta,
  onToast,
}: {
  editar?: Lista
  reabrir?: boolean
  onCancel: () => void
  onPronta: (l: Lista) => void
  onToast: (m: string) => void
}) {
  const { data, repo, playerById, nameOf } = useStore()
  const padrao = padraoDaLista(todayISO())
  const [titulo, setTitulo] = useState(editar?.titulo ?? 'Play de Todas')
  const [dia, setDia] = useState(editar ? dataEmSaoPaulo(editar.play_em) : padrao.data)
  const [hora, setHora] = useState(editar ? horaDoPlay(editar.play_em) : padrao.hora)
  // reabrindo, o prazo sugerido e a hora do play (fica aberta ate comecar)
  const prazo = editar ? (reabrir ? editar.play_em : editar.fecha_em) : null
  const [fechaDia, setFechaDia] = useState(prazo ? dataEmSaoPaulo(prazo) : padrao.fechaData)
  const [fechaHora, setFechaHora] = useState(prazo ? horaDoPlay(prazo) : padrao.fechaHora)
  const [vagas, setVagas] = useState(editar?.vagas ?? padrao.vagas)
  const [texto, setTexto] = useState(editar?.texto ?? '')
  const [comMensalistas, setComMensalistas] = useState(true)
  // D41: os nomes da lista apagada ha menos de 30 min, neste celular; desmarcado (pode ter sido apagada por nomes falsos)
  const [copia] = useState(() => (editar ? null : lerCopiaDaApagada()))
  const [trazer, setTrazer] = useState(false)
  const [busy, setBusy] = useState(false)
  const mensalistas = useMemo(() => (editar ? [] : preIncluidas(data, dia)), [data, dia, editar])
  const deFora = useMemo(() => (editar ? [] : mensalistasDeFora(data, dia)), [data, dia, editar])

  // a hora do play mudou: o prazo padrao acompanha so enquanto ninguem mexeu nele
  const [mexeuNoPrazo, setMexeuNoPrazo] = useState(!!editar)
  useEffect(() => {
    const meioDia = Date.parse(`${dia}T12:00:00Z`)
    if (mexeuNoPrazo || !Number.isFinite(meioDia)) return
    const vespera = new Date(meioDia - 86400000).toISOString().slice(0, 10)
    setFechaDia(vespera)
  }, [dia, mexeuNoPrazo])

  // o rascunho e o problema dele a cada toque: a mensagem aparece embaixo das datas e o botao trava
  const quandoISO = (d: string, h: string) => {
    try {
      return d && h ? inicioEmSaoPaulo(d, h) : ''
    } catch {
      return '' // ano digitado com 5 algarismos etc.: data invalida
    }
  }
  const lista: Lista = {
    id: editar?.id ?? '',
    codigo: editar?.codigo ?? '',
    titulo: titulo.trim(),
    play_em: quandoISO(dia, hora),
    fecha_em: quandoISO(fechaDia, fechaHora),
    vagas,
    texto: texto.trim() || null,
    fechada: reabrir ? false : (editar?.fechada ?? false),
    session_id: editar?.session_id ?? null,
    created_at: editar?.created_at ?? '',
  }
  // editando uma lista que ja fechou (sem reabrir), o play e o prazo podem estar no passado
  const jaFechada = !!editar && !reabrir && !estaAberta(editar, new Date())
  const problema = problemaDaLista(lista, jaFechada ? new Date(0) : new Date())

  async function salvar() {
    if (problema) {
      onToast(problema)
      return
    }
    if (!editar) Object.assign(lista, { id: uid(), codigo: novoCodigo(), created_at: new Date().toISOString() })
    setBusy(true)
    try {
      await repo.salvarLista(lista, !editar)
    } catch (e) {
      onToast(avisosDoBanco.tabelas.has('listas') ? 'Antes, rode o script 31-lista-de-presenca.sql no Supabase' : mensagemDeErro(e))
      setBusy(false)
      return
    }
    const daMensalista = (id: string) => ({ nome: playerById(id)?.name ?? id, player_id: id, origem: 'mensalista' as const, garantida: true })
    if (!editar && trazer && copia) {
      // um por vez, esperando o banco, com a ordem da apagada (a mensalista nova entra depois da ultima garantida)
      const fila = juntarSemRepetir(copia.nomes, comMensalistas ? mensalistas.map(daMensalista) : [], copia.sairam)
      let falharam = 0
      for (const [i, n] of fila.entries()) {
        try {
          await repo.incluirNaLista([{ ...n, lista_id: lista.id, ordem: i + 1 }])
        } catch (e) {
          console.warn('nome não entrou na lista nova:', n.nome, e)
          falharam++
        }
      }
      if (falharam === 0) esquecerCopiaDaApagada()
      else onToast(`A lista foi criada, mas ${plural(falharam, 'nome')} não ${falharam === 1 ? 'entrou' : 'entraram'}. Adicione à mão.`)
    } else if (!editar && comMensalistas && mensalistas.length > 0) {
      try {
        await repo.incluirNaLista(
          mensalistas.map((id, i) => ({ ...daMensalista(id), lista_id: lista.id, ordem: i + 1 })),
        )
      } catch (e) {
        // a lista existe: a organizadora adiciona a mao
        onToast(`A lista foi criada, mas as mensalistas não entraram (${mensagemDeErro(e)}). Adicione à mão.`)
      }
    }
    setBusy(false)
    onPronta(lista)
  }

  return (
    <div className="card lista-pagina">
      <div className="row spread">
        <div className="section-title" style={{ margin: 0 }}>
          {editar ? (reabrir ? '🔓 Reabrir a lista' : '✏️ Editar a lista') : '📋 Lista de presença por link'}
        </div>
        <button className="btn ghost sm" onClick={onCancel}>Cancelar</button>
      </div>
      {!editar && (
        <p className="small muted" style={{ margin: '0 0 12px' }}>
          Cada atleta coloca o nome pelo link e o app guarda a ordem de chegada. Depois você monta o play a partir da lista.
        </p>
      )}
      {reabrir && (
        <div className="banner warn" style={{ margin: '10px 0 12px' }}>O prazo já passou: escolha até quando a lista fica aberta.</div>
      )}
      <div className="stack">
        {copia && (
          <label className="toggle-card row" style={{ gap: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={trazer} onChange={(e) => setTrazer(e.target.checked)} />
            <span className="grow" style={{ minWidth: 0 }}>
              <strong>📋 Trazer {copia.nomes.length === 1 ? 'o nome' : `os ${copia.nomes.length} nomes`} da lista apagada às {horaDoPlay(copia.apagada_em)}</strong>
              <span className="small" style={{ display: 'block', overflowWrap: 'anywhere' }}>{previaDosNomes(copia.nomes.map((n) => n.nome))}</span>
              <span className="tiny muted" style={{ display: 'block' }}>
                Quem tinha colocado o nome pelo link volta, mas para sair vai precisar pedir à organização.
              </span>
            </span>
          </label>
        )}
        <label className="field">
          <span>Nome do play</span>
          <input className="input" value={titulo} maxLength={60} onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <div className="lista-dupla">
          <label className="field">
            <span>Dia do play</span>
            <input className="input" type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
          </label>
          <label className="field">
            <span>Hora</span>
            <input className="input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
        </div>
        <div className="lista-dupla">
          <label className="field">
            <span>A lista fecha em</span>
            <input className="input" type="date" value={fechaDia} onChange={(e) => { setMexeuNoPrazo(true); setFechaDia(e.target.value) }} />
          </label>
          <label className="field">
            <span>Às</span>
            <input className="input" type="time" value={fechaHora} onChange={(e) => { setMexeuNoPrazo(true); setFechaHora(e.target.value) }} />
          </label>
        </div>
        <AvisoDoDiaDeCobranca dia={dia} />
        {problema && (
          <div className="banner err" role="alert" style={{ margin: 0 }}>
            {problema}
          </div>
        )}
        <div className="field">
          <span>Vagas</span>
          <Stepper value={vagas} min={1} max={100} onChange={setVagas} />
        </div>
        <label className="field">
          <span>Texto curto (opcional)</span>
          <textarea className="input" rows={2} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex.: chegue 15 min antes para o aquecimento" />
        </label>
        {!editar && (
          <label className="toggle-card row" style={{ gap: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={comMensalistas} onChange={(e) => setComMensalistas(e.target.checked)} />
            <span className="grow">
              <strong>Já incluir as mensalistas em dia ({mensalistas.length})</strong>
              <span className="tiny muted" style={{ display: 'block' }}>
                Entram no topo, com a vaga garantida, na ordem de quem renovou primeiro. Quem não pagou a tempo coloca o nome pelo link.
              </span>
              {/* quem e mensalista e nao entrou, com o motivo: sem isso parecia que a lista tinha falhado (dono, 20/11) */}
              {deFora.length > 0 && (
                <span className="tiny" style={{ display: 'block', marginTop: 6, color: 'var(--orange)' }}>
                  Não entram: {deFora.map((x) => `${nameOf(x.id)} (${x.motivo})`).join(', ')}. Acerte no Financeiro ou adicione à mão depois.
                </span>
              )}
            </span>
          </label>
        )}
        <button className="btn pink block" disabled={busy || !!problema} onClick={() => void salvar()}>
          {busy ? 'Salvando…' : editar ? 'Salvar' : '📋 Criar a lista'}
        </button>
      </div>
    </div>
  )
}

/** O link e a mensagem pronta para o grupo (ao criar, e no "🔗 Mensagem do link"). */
export function MensagemDoLink({
  lista,
  titulo = '🔗 Mensagem do link',
  onAbrir,
  onClose,
  onToast,
}: {
  lista: Lista
  titulo?: string
  onAbrir?: () => void
  onClose: () => void
  onToast: (m: string) => void
}) {
  // le a lista de novo (e ouve o canal dela): a mensagem sai com as vagas, as datas e os nomes de AGORA, nunca a copia
  // de quando a tela abriu (dono, 18/11: a Ingryd aumentou as vagas, a Pamela entrou e a mensagem nao mostrava)
  const { lista: atual } = useLista({ codigo: lista.codigo })
  const { nameOf, data } = useStore()
  const l = atual?.lista ?? lista
  const url = urlDaLista(baseDoApp(), l.codigo)
  const pix = chavePixDe(data.ajustes)
  const msg = atual ? mensagemDeAtualizacao(l, atual.nomes, nameOf, url, new Date(), pix) : mensagemDoLink(l, url, pix)
  return (
    <Modal title={titulo} onClose={onClose}>
      <div className="stack lista-pagina">
        <div className="lista-msg">{msg}</div>
        <button className="btn pink block" onClick={async () => { if (await shareOrCopy(msg)) onToast('Mensagem pronta para colar no grupo 📋') }}>
          📤 Compartilhar a mensagem
        </button>
        <button className="btn ghost block" onClick={async () => { if (await shareOrCopy(url)) onToast('Link copiado') }}>
          🔗 Só o link
        </button>
        {onAbrir && <button className="btn ghost block" onClick={onAbrir}>📋 Abrir a lista</button>}
      </div>
    </Modal>
  )
}

/**
 * O DIA DE COBRANCA DA LISTA (dono, 18/11): a Ingryd nao sabia que a lista cria o dia sozinha e criava antes em
 * Financeiro › Dias. O 💰 usa o dia solto da data (`diaDaLista`) ou cria um no primeiro lancamento; isto diz qual.
 */
function AvisoDoDiaDeCobranca({ dia }: { dia: string }) {
  const { data } = useStore()
  if (!dia) return null
  const dm = `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
  const naData = data.checkinDias.filter((d) => d.date === dia)
  const soltos = naData.filter((d) => !d.session_id)
  if (soltos.length > 1) {
    return <div className="banner warn" style={{ margin: 0 }}>Há {soltos.length} dias de cobrança em {dm} no Financeiro e o 💰 não sabe qual usar. Apague o que sobra em Financeiro › Dias antes de cobrar.</div>
  }
  if (soltos.length === 1) return <div className="banner info" style={{ margin: 0 }}>📅 Os pagamentos desta lista vão para o dia {dm} que já existe no Financeiro.</div>
  if (naData.length > 0) {
    return <div className="banner warn" style={{ margin: 0 }}>O dia {dm} do Financeiro já é de um play criado. Os pagamentos desta lista vão para um dia de cobrança novo, só dela.</div>
  }
  return <div className="banner info" style={{ margin: 0 }}>📅 Não precisa criar o dia no Financeiro: o dia de cobrança de {dm} é criado sozinho quando a 1ª avulsa entrar nas confirmadas, e cada avulsa já aparece lá como "não pago" até o 💰.</div>
}
