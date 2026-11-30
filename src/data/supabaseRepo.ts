import { supabase } from '../lib/supabase'
import { LIGA } from '../liga'
import type {
  Acerto,
  Mensalidade,
  Ajuste,
  Sorteado,
  VagaDeMensalista,
  ItemDaMensalidade,
  Plano,
  AppData,
  Checkin,
  CheckinConta,
  CheckinDia,
  CheckinLocal,
  CheckinPagamento,
  LancamentoDeCaixa,
  Match,
  MonthClosure,
  EventoDoPlay,
  MesclaDoPlay,
  PlaySession,
  Player,
  StreakChoice,
} from '../lib/types'
import type { Repo } from './repo'
import { desdeDaListaDoMomento, escolherListaDoMomento, type Lista, type ListaCompleta, type NomeNaLista, type RespostaDaLista } from '../lib/listaDePresenca'
import { aplicarMescla } from '../lib/campeonato'
import { semInvisiveis } from '../lib/roster'
import { mudarQuadra } from '../lib/quadras'
import { calcularElo } from '../lib/stats'
import { emptyData } from '../lib/types'

/**
 * O APP MISTO nao tem jogadores proprios: le os do Play de Todas (`public`, 'F')
 * e os do Play de Terca (`masculino`, 'M'), e o CADASTRO (nome, apelido, foto)
 * continua de la. O resto e do misto e mora em `misto.atletas` (script 30):
 *
 *  - a FORCA INICIAL e a forca do campeonato puxada UMA vez -- a "foto",
 *    tirada quando a pessoa aparece no misto pela primeira vez. Dali em diante
 *    so os jogos do misto mexem; o campeonato nao mexe mais (o dono quis o
 *    misto independente, 14/10);
 *  - inativar e pausar no misto sao do misto.
 *
 * Nada do misto volta para os campeonatos, e nada deles entra mais no misto.
 */
const TEM_MENSALIDADE = LIGA.id === 'feminino'
const EH_MISTO = LIGA.id === 'misto'
const SCHEMA_DO_GENERO = { F: 'public', M: 'masculino' } as const

/** A linha de `misto.atletas`: o que e so do misto. */
type AtletaDoMisto = {
  player_id: string
  forca_inicial: number | null
  active: boolean
  pausas: Player['pausas'] | null
  reativada_em: string | null
  created_at?: string
}

/** Quem ja existe no campeonato: gravar alguem novo pelo misto cria o cadastro inteiro la. */
const jaNoCampeonato = new Set<string>()

async function jogadoresDosDoisCampeonatos(): Promise<Player[]> {
  const sb = client()
  const atletas = await sb.from('atletas').select('*')
  // sem o script 30 o misto segue abrindo, so que ainda sem forca propria
  if (atletas.error) {
    console.warn('misto.atletas indisponível:', atletas.error.message)
    avisosDoBanco.tabelas.add('atletas')
  } else {
    avisosDoBanco.tabelas.delete('atletas')
  }
  const doMisto = new Map(((atletas.data ?? []) as AtletaDoMisto[]).map((a) => [a.player_id, a]))
  const fotos: AtletaDoMisto[] = []

  const lados = await Promise.all(
    (['F', 'M'] as const).map(async (g) => {
      const esquema = sb.schema(SCHEMA_DO_GENERO[g])
      const [players, sessions, matches] = await Promise.all([
        esquema.from('players').select('*').order('name'),
        esquema.from('sessions').select('*'),
        esquema.from('matches').select('*'),
      ])
      const err = players.error || sessions.error || matches.error
      if (err) throw err
      const jogadores = (players.data ?? []) as Player[]
      // a forca de casa: o mesmo calculo do campeonato dela, com os plays de la
      const casa = { ...emptyData(), players: jogadores, sessions: (sessions.data ?? []) as PlaySession[], matches: (matches.data ?? []) as Match[] }
      const { nota } = calcularElo(casa)
      const jogos = new Map<string, number>()
      for (const m of casa.matches) {
        if (m.score_a === null || m.score_b === null) continue
        for (const id of [...m.team_a, ...m.team_b]) jogos.set(id, (jogos.get(id) ?? 0) + 1)
      }
      return jogadores.map((p): Player => {
        jaNoCampeonato.add(p.id)
        const daCasa = Math.round(nota(p.id))
        const m = doMisto.get(p.id)
        if (!m) fotos.push({ player_id: p.id, forca_inicial: daCasa, active: p.active, pausas: null, reativada_em: null })
        return {
          ...p,
          genero: g,
          jogos_de_casa: jogos.get(p.id) ?? 0,
          // sem foto ainda (ninguem logado abriu o misto desde que ela chegou),
          // vale a forca de casa de agora; com foto, a foto e mais nada
          forca_inicial: m ? m.forca_inicial : daCasa,
          active: m ? m.active : p.active,
          pausas: m?.pausas ?? undefined,
          reativada_em: m?.reativada_em ?? undefined,
          misto_desde: m?.created_at,
        }
      })
    }),
  )

  // A FOTO, UMA VEZ: quem chegou ao misto ganha a linha com a forca de casa de
  // hoje. So logada (a anon nao escreve), e `ignoreDuplicates`: a linha que ja
  // existe nunca e regravada -- nem por dois celulares abrindo ao mesmo tempo.
  if (!atletas.error && fotos.length > 0 && (await sb.auth.getSession()).data.session) {
    const { error } = await sb.from('atletas').upsert(fotos, { onConflict: 'player_id', ignoreDuplicates: true })
    if (error) console.warn('não consegui guardar a força inicial do misto:', error.message)
  }
  return lados.flat().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

/**
 * Algo nao coube no banco porque uma migracao ainda nao rodou.
 *
 * Nao e reativo de proposito: quem le e a aba de atletas, que re-renderiza
 * a cada escrita -- entao o aviso aparece exatamente quando a tentativa
 * acontece, que e a hora em que ele importa.
 */
export const avisosDoBanco = {
  pagamento: false,
  colunas: new Set<string>(),
  /** Tabelas que o banco ainda nao tem (migracao por rodar): a aba que depende delas desliga a edicao. */
  tabelas: new Set<string>(),
}

/** Le uma coluna `numeric` do PostgREST, que pode vir como string. */
function numero(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : (v as number)
  return Number.isFinite(n) ? n : 0
}

function client() {
  if (!supabase) throw new Error('Supabase nao configurado')
  return supabase
}

/**
 * O nome da coluna que o banco nao reconheceu, quando foi esse o problema.
 *
 * O PostgREST fala de dois jeitos, conforme o erro venha do cache de schema
 * ou do proprio Postgres:
 *
 *   Could not find the 'desempate' column of 'sessions' in the schema cache
 *   column sessions.desempate does not exist
 */
function colunaQueFaltou(msg?: string): string | null {
  if (!msg) return null
  const cache = msg.match(/Could not find the '([^']+)' column/)
  if (cache) return cache[1]
  const pg = msg.match(/column (?:[\w.]+\.)?"?([\w]+)"? does not exist/)
  if (pg) return pg[1]
  // violacao de restricao: a coluna existe mas nao aceita o valor
  const check = msg.match(/violates check constraint "\w*?_(\w+)_check"/)
  if (check) return check[1]
  return null
}

/**
 * Grava tirando so o que o banco nao aceita, uma coluna por vez.
 *
 * Tirar o bloco inteiro de uma vez -- como era antes -- faz o app perder
 * dados que o banco aceitaria de boa vontade, e em silencio. Aqui cada
 * tentativa devolve o nome de UMA coluna, ela sai, e o resto entra.
 */
async function upsertTolerante<T extends object>(
  tabela: string,
  dados: T | T[],
  /** Outro schema que o da liga (o misto grava jogadores no campeonato de cada um). */
  esquema?: 'public' | 'masculino',
): Promise<void> {
  // sem as chaves undefined: o upsert em lista manda `columns=` com TODAS as chaves, e uma coluna que nao
  // existe neste schema (duplas_mistas fora do misto) virava o aviso "o banco ainda nao tem estas colunas" (06/11)
  const lista: Record<string, unknown>[] = (Array.isArray(dados) ? dados : [dados]).map((d) =>
    Object.fromEntries(Object.entries(d as object).filter(([, v]) => v !== undefined)),
  )
  if (lista.length === 0) return

  for (let tentativa = 0; tentativa < 12; tentativa++) {
    const { error } = await (esquema ? client().schema(esquema) : client()).from(tabela).upsert(lista)
    if (!error) return
    const coluna = colunaQueFaltou(error.message)
    if (!coluna || !(coluna in lista[0])) throw error
    for (const item of lista) delete item[coluna]
    avisosDoBanco.colunas.add(`${tabela}.${coluna}`)
    if (/^(categoria|pago_mes|pago_avulso)$/.test(coluna)) avisosDoBanco.pagamento = true
  }
  throw new Error(`Nao consegui gravar em ${tabela} depois de varias tentativas`)
}

/*
 * LISTA DE PRESENCA (script 31): so o Play de Todas tem as tabelas. No Play de
 * Terca e no Play Mista nada e consultado e o recurso some. No feminino, sem o
 * script rodado, a leitura tolerante tambem esconde tudo (`avisosDoBanco`).
 */
const TEM_LISTA = LIGA.id === 'feminino'

type ErroDoBanco = { code?: string; message?: string }

/** A tabela (ou a funcao) ainda nao existe: o script 31 nao rodou. */
function faltaOScript(e: ErroDoBanco): boolean {
  return ['PGRST205', 'PGRST202', '42P01', '42883'].includes(e.code ?? '') ||
    /Could not find the (table|function)|does not exist/.test(e.message ?? '')
}

/** Leitura tolerante: sem tabela, marca o aviso e devolve `vazio`. */
function lerDaLista<T>(r: { data: unknown; error: ErroDoBanco | null }, vazio: T): T {
  if (r.error) {
    if (!faltaOScript(r.error)) throw r.error
    avisosDoBanco.tabelas.add('listas')
    return vazio
  }
  avisosDoBanco.tabelas.delete('listas')
  return r.data as T
}

/** As colunas numericas podem vir como texto (bigint e float pelo PostgREST). */
function lerNome(n: NomeNaLista): NomeNaLista {
  return { ...n, chegada: numero(n.chegada), ordem: n.ordem === null ? null : numero(n.ordem) }
}

let inscricoesDaLista = 0

async function comNomes(lista: Lista | null): Promise<ListaCompleta | null> {
  if (!lista) return null
  const r = await client().from('lista_nomes').select('*').eq('lista_id', lista.id).order('chegada')
  const nomes = lerDaLista<NomeNaLista[] | null>(r, null)
  if (!nomes) return null
  return { lista: { ...lista, vagas: numero(lista.vagas) }, nomes: nomes.map(lerNome) }
}

async function rpcDaLista(funcao: string, args: Record<string, string>): Promise<RespostaDaLista> {
  const { data, error } = await client().rpc(funcao, args)
  if (error) {
    if (faltaOScript(error)) return { ok: false, motivo: 'sem_tabela' }
    throw error
  }
  return data as RespostaDaLista
}

export const supabaseRepo: Repo = {
  kind: 'supabase',
  async load(): Promise<AppData> {
    const sb = client()
    // o misto nao tem check-ins (o dinheiro e de cada campeonato): nem pergunta
    const semCheckins = EH_MISTO ? Promise.resolve({ data: [], error: null }) : null
    const [players, sessions, matches, choices, closures, locais, contas, dias, checkins, pagamentos, caixa, acertos, planos, fichas, itens, ajustes, colunaTransferencia, colunaDoCheckinNaDivida, sorteios, vagas] =
      await Promise.all([
        EH_MISTO
          ? jogadoresDosDoisCampeonatos().then((data) => ({ data, error: null }), (error) => ({ data: null, error }))
          : sb.from('players').select('*').order('name'),
        sb.from('sessions').select('*').order('date', { ascending: false }),
        sb.from('matches').select('*'),
        sb.from('streak_choices').select('*'),
        sb.from('month_closures').select('*'),
        semCheckins ?? sb.from('checkin_locais').select('*').order('ordem'),
        semCheckins ?? sb.from('checkin_contas').select('*'),
        semCheckins ?? sb.from('checkin_dias').select('*').order('date', { ascending: false }),
        semCheckins ?? sb.from('checkins').select('*'),
        // estas duas so quem esta logada le: para anon voltam vazias, sem erro
        semCheckins ?? sb.from('checkin_pagamentos').select('*'),
        semCheckins ?? sb.from('caixa').select('*'),
        semCheckins ?? sb.from('checkin_acertos').select('*'),
        semCheckins ?? sb.from('checkin_planos').select('*').order('ordem'),
        TEM_MENSALIDADE ? sb.from('mensalidades').select('*') : { data: [], error: null },
        TEM_MENSALIDADE ? sb.from('mensalidade_itens').select('*') : { data: [], error: null },
        TEM_MENSALIDADE ? sb.from('ajustes').select('*') : { data: [], error: null },
        // a coluna do script 38: sem ela, transferir para a caixinha fica desligado (ver saveCaixa)
        semCheckins ?? sb.from('caixa').select('transferencia').limit(1),
        // as do script 41: sem elas, pagar divida de play com check-in fica desligado (a arena nao seria gravada)
        semCheckins ?? sb.from('checkin_acertos').select('local_id, conta_id, credito_de').limit(1),
        // o historico do sorteio (script 43); sem a tabela, o sorteio guarda so neste aparelho
        TEM_MENSALIDADE ? sb.from('sorteios').select('*') : { data: [], error: null },
        // as vagas de mensalista (script 45); sem a tabela, a pergunta "alguém vai jogar no lugar?" some
        TEM_MENSALIDADE ? sb.from('vagas_de_mensalista').select('*') : { data: [], error: null },
      ])
    if (colunaDoCheckinNaDivida.error) avisosDoBanco.colunas.add('checkin_acertos.local_id')
    else avisosDoBanco.colunas.delete('checkin_acertos.local_id')
    if (colunaTransferencia.error) avisosDoBanco.colunas.add('caixa.transferencia')
    else avisosDoBanco.colunas.delete('caixa.transferencia')
    const err = players.error || sessions.error || matches.error
    if (err) throw err
    // estas tabelas sao mais novas: se ainda nao foram criadas, o app segue
    // funcionando sem elas em vez de nao abrir
    if (choices.error) console.warn('streak_choices indisponível:', choices.error.message)
    if (closures.error) console.warn('month_closures indisponível:', closures.error.message)
    // as dos check-ins: alem do aviso, a aba desliga a edicao ate o script rodar
    // (uma escrita contra tabela inexistente travaria a fila para sempre)
    const doCheckin: [string, { error: { message: string } | null }][] = [
      ['checkin_locais', locais], ['checkin_contas', contas], ['checkin_dias', dias],
      ['checkins', checkins], ['checkin_pagamentos', pagamentos], ['caixa', caixa], ['checkin_acertos', acertos],
      ['checkin_planos', planos], ['mensalidades', fichas], ['mensalidade_itens', itens], ['ajustes', ajustes],
      ['sorteios', sorteios], ['vagas_de_mensalista', vagas],
    ]
    for (const [nome, r] of doCheckin) {
      if (r.error) {
        console.warn(`${nome} indisponível:`, r.error.message)
        avisosDoBanco.tabelas.add(nome)
      } else {
        avisosDoBanco.tabelas.delete(nome)
      }
    }
    return {
      players: (players.data ?? []) as Player[],
      sessions: (sessions.data ?? []) as PlaySession[],
      matches: (matches.data ?? []) as Match[],
      choices: (choices.data ?? []) as StreakChoice[],
      closures: (closures.data ?? []) as MonthClosure[],
      checkinLocais: (locais.data ?? []) as CheckinLocal[],
      // as colunas novas (plano_id, aulas) podem nao existir antes do script 18
      checkinContas: ((contas.data ?? []) as CheckinConta[]).map((c) => ({
        ...c,
        plano_id: c.plano_id ?? null,
        aulas: Array.isArray(c.aulas) ? c.aulas : [],
      })),
      checkinDias: ((dias.data ?? []) as CheckinDia[]).map((d) => ({
        ...d,
        valor_cheio: numero(d.valor_cheio),
        valor_com_checkin: numero(d.valor_com_checkin),
      })),
      checkins: (checkins.data ?? []) as Checkin[],
      checkinPagamentos: ((pagamentos.data ?? []) as CheckinPagamento[]).map((p) => ({
        ...p,
        valor_pago: numero(p.valor_pago),
        valor_devido: p.valor_devido === null || p.valor_devido === undefined ? null : numero(p.valor_devido),
      })),
      caixa: ((caixa.data ?? []) as LancamentoDeCaixa[]).map((c) => ({ ...c, valor: numero(c.valor), valor_cobrado: c.valor_cobrado == null ? null : numero(c.valor_cobrado) })),
      checkinAcertos: ((acertos.data ?? []) as Acerto[]).map((a) => ({ ...a, valor: numero(a.valor) })),
      mensalidades: ((fichas.data ?? []) as Mensalidade[]).map((m) => ({
        ...m, valor_cheio: numero(m.valor_cheio), valor_checkin: numero(m.valor_checkin),
      })),
      mensalidadeItens: ((itens.data ?? []) as ItemDaMensalidade[]).map((i) => ({
        ...i, valor: i.valor === null ? null : numero(i.valor),
      })),
      ajustes: (ajustes.data ?? []) as Ajuste[],
      sorteios: (sorteios.data ?? []) as Sorteado[],
      vagas: (vagas.data ?? []) as VagaDeMensalista[],
      checkinPlanos: ((planos.data ?? []) as Plano[]).map((p) => ({
        ...p,
        cotas: Object.fromEntries(Object.entries(p.cotas ?? {}).map(([k, v]) => [k, numero(v)])),
      })),
    }
  },
  async savePlayer(p: Player) {
    if (EH_MISTO) {
      // o cadastro vai para o campeonato da pessoa; forca inicial, inativar e
      // pausar vao para o misto -- e NUNCA para o campeonato, senao pausar
      // alguem no misto pausaria la tambem
      const {
        genero, jogos_de_casa: _jogos, misto_desde: _desde,
        forca_inicial, active, pausas, reativada_em, ...cadastro
      } = p
      if (!genero) throw new Error('No Play Mista, todo atleta precisa ser do feminino ou do masculino')
      // alguem novo, criado aqui: o campeonato recebe o cadastro inteiro (o
      // nivel escolhido e o ponto de partida dela la tambem)
      const novo = !jaNoCampeonato.has(p.id)
      await upsertTolerante('players', novo ? { ...cadastro, forca_inicial, active } : cadastro, SCHEMA_DO_GENERO[genero])
      jaNoCampeonato.add(p.id)
      const doMisto: AtletaDoMisto = {
        player_id: p.id,
        forca_inicial: forca_inicial ?? null,
        active,
        pausas: pausas ?? null,
        reativada_em: reativada_em ?? null,
      }
      // sem o script 30 nao ha onde guardar: gravar travaria a fila de envio
      if (avisosDoBanco.tabelas.has('atletas')) return
      await upsertTolerante('atletas', doMisto)
      return
    }
    await upsertTolerante('players', p)
  },
  async deletePlayer(id: string) {
    // apagar alguem e coisa do campeonato dela: o misto so le
    if (EH_MISTO) throw new Error('No Play Mista não dá para apagar atleta: apague no app do campeonato dele')
    const { error } = await client().from('players').delete().eq('id', id)
    if (error) throw error
  },
  async saveSession(s: PlaySession) {
    const atual = await client().from('sessions').select('id').eq('id', s.id).maybeSingle()
    if (atual.error) throw atual.error
    // Edicoes do play nao regravam o retrato antigo das quadras de outro celular.
    const { courts, quadras_abertas: _abertas, quadras_operacoes: _ops, ...resto } = s
    await upsertTolerante('sessions', atual.data ? resto : { ...resto, courts })
  },
  async mesclarNoPlay(sessionId: string, mescla: MesclaDoPlay, operacao = crypto.randomUUID()) {
    // le a sessao como esta no banco AGORA e grava so a coluna mexida: um
    // celular atrasado nao apaga o que outro fez (duplas de outra categoria,
    // desempates, quadras cedidas)
    const sb = client()
    if (mescla.campo === 'abrir_quadra' || mescla.campo === 'tirar_quadra') {
      for (let tentativa = 0; tentativa < 8; tentativa++) {
        const atual = await sb.from('sessions').select('*').eq('id', sessionId).maybeSingle()
        if (atual.error) throw atual.error
        if (!atual.data) return
        const s = atual.data as PlaySession
        if (s.quadras_operacoes?.includes(operacao)) return
        const partidas = await sb.from('matches').select('*').eq('session_id', sessionId)
        if (partidas.error) throw partidas.error
        const legado = !('quadras_abertas' in s)
        if (legado) avisosDoBanco.colunas.add('sessions.quadras_abertas')
        const nova = mudarQuadra(s, partidas.data as Match[], mescla.campo, operacao, legado)
        const colunas: (keyof PlaySession)[] = legado ? ['courts'] : ['courts', 'quadras_abertas', 'quadras_operacoes']
        for (const c of ['quadras_cedidas', 'escolhas'] as const) {
          if (JSON.stringify(nova[c]) !== JSON.stringify(s[c])) colunas.push(c)
        }
        let escrita = sb.from('sessions').update(Object.fromEntries(colunas.map((c) => [c, nova[c]]))).eq('id', sessionId)
        for (const c of colunas) {
          const valor = s[c]
          escrita = valor == null ? escrita.is(c, null) : escrita.eq(c,
            Array.isArray(valor) ? `{${valor.join(',')}}` : typeof valor === 'object' ? JSON.stringify(valor) : valor)
        }
        const r = await escrita.select('id').maybeSingle()
        if (r.error) throw r.error
        if (r.data) return
        // Outro celular ganhou: rele a sessao e reaplica o toque, nunca o total antigo.
      }
      throw new Error('As quadras mudaram em outro celular. Vou tentar novamente.')
    }
    const atual = await sb.from('sessions').select('*').eq('id', sessionId).maybeSingle()
    if (atual.error) throw atual.error
    if (!atual.data) return
    // quase toda mescla mexe numa coluna so; a troca de jogador numa dupla fixa
    // mexe nas duplas, na chave, na presenca e nos grupos de uma vez
    const colunas: (keyof PlaySession)[] =
      mescla.campo === 'substituir' ? ['duplas_definidas', 'duos', 'player_ids', 'groups'] : [mescla.campo]
    const faltando = colunas.filter((c) => !(c in atual.data))
    if (faltando.length) {
      // sem o script da coluna ela nao existe: fica so na tela deste aparelho
      for (const c of faltando) avisosDoBanco.colunas.add(`sessions.${String(c)}`)
      return
    }
    const nova = aplicarMescla(atual.data as PlaySession, mescla)
    const { error } = await sb
      .from('sessions')
      .update(Object.fromEntries(colunas.map((c) => [c, nova[c]])))
      .eq('id', sessionId)
    if (error) throw error
  },
  async anotarNoPlay(sessionId: string, evento: EventoDoPlay) {
    // so a coluna do diario, lida na hora: gravar a sessao inteira a partir da
    // copia deste aparelho desfaria o que outro aparelho acabou de mudar
    // (uma quadra aberta, outra anotacao)
    const sb = client()
    const atual = await sb.from('sessions').select('eventos').eq('id', sessionId).maybeSingle()
    if (atual.error) {
      // sem o script 20 a coluna nao existe: o diario so nao fica gravado
      if (/eventos/.test(atual.error.message)) {
        avisosDoBanco.colunas.add('sessions.eventos')
        return
      }
      throw atual.error
    }
    if (!atual.data) return
    const eventos = Array.isArray(atual.data.eventos) ? atual.data.eventos : []
    const { error } = await sb.from('sessions').update({ eventos: [...eventos, evento] }).eq('id', sessionId)
    if (error) throw error
  },
  async deleteSession(id: string) {
    const sb = client()
    const m = await sb.from('matches').delete().eq('session_id', id)
    if (m.error) throw m.error
    const { error } = await sb.from('sessions').delete().eq('id', id)
    if (error) throw error
  },
  async saveMatches(ms: Match[]) {
    await upsertTolerante('matches', ms)
  },
  async deleteMatchesOfSession(sessionId: string) {
    const { error } = await client().from('matches').delete().eq('session_id', sessionId)
    if (error) throw error
  },
  async uploadPhoto(playerId: string, file: File) {
    const sb = client()
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${playerId}/${Date.now()}.${ext}`
    const up = await sb.storage.from('photos').upload(path, file, { upsert: true, cacheControl: '3600' })
    if (up.error) throw up.error
    const { data } = sb.storage.from('photos').getPublicUrl(path)
    return data.publicUrl
  },
  async saveChoice(choice: StreakChoice) {
    const { error } = await client().from('streak_choices').upsert(choice)
    if (error) throw error
  },
  async saveClosure(closure: MonthClosure) {
    const { error } = await client().from('month_closures').upsert(closure)
    if (error) throw error
  },
  async deleteClosure(month: string) {
    const { error } = await client().from('month_closures').delete().eq('month', month)
    if (error) throw error
  },
  // ---- check-ins (as cascatas e os "set null" sao do banco; ver 15-checkins.sql)
  async saveCheckinLocal(local: CheckinLocal) {
    await upsertTolerante('checkin_locais', local)
  },
  async deleteCheckinLocal(id: string) {
    const { error } = await client().from('checkin_locais').delete().eq('id', id)
    if (error) throw error
  },
  async saveCheckinConta(conta: CheckinConta) {
    await upsertTolerante('checkin_contas', conta)
  },
  async deleteCheckinConta(id: string) {
    const { error } = await client().from('checkin_contas').delete().eq('id', id)
    if (error) throw error
  },
  async saveCheckinDia(dia: CheckinDia) {
    await upsertTolerante('checkin_dias', dia)
  },
  async deleteCheckinDia(id: string) {
    const { error } = await client().from('checkin_dias').delete().eq('id', id)
    if (error) throw error
  },
  async saveCheckin(checkin: Checkin) {
    await upsertTolerante('checkins', checkin)
  },
  async deleteCheckin(id: string) {
    const { error } = await client().from('checkins').delete().eq('id', id)
    if (error) throw error
  },
  async saveCheckinPagamento(pagamento: CheckinPagamento) {
    await upsertTolerante('checkin_pagamentos', pagamento)
  },
  async deleteCheckinPagamento(checkinId: string) {
    const { error } = await client().from('checkin_pagamentos').delete().eq('checkin_id', checkinId)
    if (error) throw error
  },
  async saveCaixa(lancamento: LancamentoDeCaixa) {
    // a transferencia NAO pode cair na tolerancia: sem a coluna ela viraria uma despesa/receita comum
    if (lancamento.transferencia) {
      const { error } = await client().from('caixa').upsert(lancamento)
      if (!error) return
      if (!colunaQueFaltou(error.message)) throw error
      // sem o script 38 nao ha onde gravar: fica so neste aparelho (gravar travaria a fila de envio)
      avisosDoBanco.colunas.add('caixa.transferencia')
      return
    }
    await upsertTolerante('caixa', lancamento)
  },
  async deleteCaixa(id: string) {
    const { error } = await client().from('caixa').delete().eq('id', id)
    if (error) throw error
  },
  async saveMensalidade(ficha) {
    await upsertTolerante('mensalidades', ficha)
  },
  async saveAjuste(ajuste) {
    await upsertTolerante('ajustes', ajuste)
  },
  async saveSorteado(s) {
    await upsertTolerante('sorteios', s)
  },
  async deleteSorteados(chave) {
    const { error } = await client().from('sorteios').delete().eq('chave', chave)
    if (error) throw error
  },
  async saveVaga(v) {
    await upsertTolerante('vagas_de_mensalista', v)
  },
  async deleteVaga(id) {
    const { error } = await client().from('vagas_de_mensalista').delete().eq('id', id)
    if (error) throw error
  },
  async saveItemDaMensalidade(item) {
    await upsertTolerante('mensalidade_itens', item)
  },
  async deleteItemDaMensalidade(id) {
    const { error } = await client().from('mensalidade_itens').delete().eq('id', id)
    if (error) throw error
  },
  async juntarMensalidades(origem, destino) {
    if (!TEM_MENSALIDADE) return
    const { error } = await client().rpc('juntar_mensalidades', { origem, destino })
    // Antes do script 34 nao ha fichas para mover e o juntar antigo continua funcionando.
    if (error && !(error.code === 'PGRST202' && avisosDoBanco.tabelas.has('mensalidades') &&
      avisosDoBanco.tabelas.has('mensalidade_itens'))) throw error
  },
  async saveAcerto(acerto: Acerto) {
    await upsertTolerante('checkin_acertos', acerto)
  },
  async deleteAcerto(id: string) {
    const { error } = await client().from('checkin_acertos').delete().eq('id', id)
    if (error) throw error
  },
  async savePlano(plano: Plano) {
    await upsertTolerante('checkin_planos', plano)
  },
  async deletePlano(id: string) {
    const { error } = await client().from('checkin_planos').delete().eq('id', id)
    if (error) throw error
  },
  async deletePhoto(url: string) {
    const marca = '/storage/v1/object/public/photos/'
    const i = url.indexOf(marca)
    if (i < 0) return // foto de outra origem: nada a apagar aqui
    const path = decodeURIComponent(url.slice(i + marca.length).split('?')[0])
    const { error } = await client().storage.from('photos').remove([path])
    if (error) console.warn('não consegui apagar a foto antiga:', error.message)
  },
  async carregarLista(ref) {
    if (!TEM_LISTA) return null
    const q = client().from('listas').select('*')
    const r = await ('codigo' in ref
      ? q.eq('codigo', ref.codigo.trim().toLowerCase())
      : 'sessionId' in ref
        ? q.eq('session_id', ref.sessionId).limit(1)
        : q.eq('id', ref.id)
    ).maybeSingle()
    return comNomes(lerDaLista<Lista | null>(r, null))
  },
  async listaDoMomento() {
    if (!TEM_LISTA) return null
    const agora = new Date()
    // toda lista aberta tem o play no futuro (fecha antes dele): estas bastam para escolher
    const r = await client()
      .from('listas')
      .select('*')
      .gt('play_em', desdeDaListaDoMomento(agora))
      .order('play_em')
      .limit(20)
    const listas = lerDaLista<Lista[] | null>(r, []) ?? []
    return comNomes(escolherListaDoMomento(listas, agora) ?? null)
  },
  async listasRecentes(limite) {
    if (!TEM_LISTA) return []
    const r = await client().from('listas').select('*').order('created_at', { ascending: false }).limit(limite)
    return lerDaLista<Lista[] | null>(r, []) ?? []
  },
  async colocarNaLista(codigo, nome, aparelho) {
    if (!TEM_LISTA) return { ok: false, motivo: 'sem_tabela' }
    return rpcDaLista('lista_colocar', { p_codigo: codigo, p_nome: nome, p_aparelho: aparelho })
  },
  async tirarDaLista(nomeId, aparelho) {
    if (!TEM_LISTA) return { ok: false, motivo: 'sem_tabela' }
    return rpcDaLista('lista_tirar', { p_nome_id: nomeId, p_aparelho: aparelho })
  },
  // as escritas da organizadora esperam o banco (nada de fila): erro vira aviso na tela
  async salvarLista(lista, nova) {
    // created_at fica com o relogio do servidor (o default), nao o do celular
    const { created_at: _, ...semHora } = lista
    if (nova) {
      const { error } = await client().from('listas').insert(semHora)
      if (error) throw error
      return
    }
    // update, nunca upsert: a tela antiga de outro celular recriaria a lista apagada (vazia, link velho valendo)
    const { error, count } = await client().from('listas').update(semHora, { count: 'exact' }).eq('id', lista.id)
    if (error) throw error
    if (count !== 1) throw new Error('Esta lista não existe mais.')
  },
  async incluirNaLista(nomes) {
    if (nomes.length === 0) return
    // o nome copiado do cadastro (ou da lista apagada) pode vir com o invisivel colado do WhatsApp
    const { error } = await client().from('lista_nomes').insert(nomes.map((n) => ({ ...n, nome: semInvisiveis(n.nome).trim() })))
    if (error) throw error
  },
  async mexerNoNome(id, campos) {
    const { error } = await client().from('lista_nomes').update(campos).eq('id', id)
    if (error) throw error
  },
  async trocarNaLista(a, b) {
    const { error } = await client().rpc('lista_trocar', { p_a: a, p_b: b })
    if (error) throw error
  },
  async apagarLista(id) {
    // lista_nomes e lista_aparelhos vao junto pela cascata (script 31); 0 linhas = nao apagou
    // so a que nao virou play (D39): a tela de outro celular pode nao saber que o play foi montado
    const { error, count } = await client().from('listas').delete({ count: 'exact' }).eq('id', id).is('session_id', null)
    if (error) throw error
    if (count !== 1) throw new Error('A lista não foi apagada')
  },
  ouvirLista(listaId, cb) {
    if (!TEM_LISTA) return () => {}
    const sb = client()
    // canal so desta lista: o geral (`subscribe`) nao ouve estas tabelas, e o
    // app da organizadora nao recarrega inteiro a cada nome que chega
    // nome unico por inscricao: o supabase-js devolve o canal de MESMO nome que ainda esta saindo (a pagina da
    // lista fecha e o cartao abre na hora), e o cartao ficava ouvindo um canal morto -- sem atualizar ao vivo
    const ch = sb
      .channel(`lista-${listaId}-${++inscricoesDaLista}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lista_nomes', filter: `lista_id=eq.${listaId}` }, cb)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listas', filter: `id=eq.${listaId}` }, cb)
      .subscribe()
    return () => {
      void sb.removeChannel(ch)
    }
  },
  subscribe(cb: () => void) {
    const sb = client()
    // no misto os jogadores moram nos dois campeonatos (e nao no schema dele),
    // e as tabelas dos check-ins nao existem
    const ouvir: [string, string][] = [
      ...(EH_MISTO
        ? ([['public', 'players'], ['masculino', 'players'], ['misto', 'atletas']] as [string, string][])
        : ([[LIGA.schema, 'players']] as [string, string][])),
      ...(TEM_MENSALIDADE ? ['mensalidades', 'mensalidade_itens', 'ajustes', 'sorteios', 'vagas_de_mensalista'].map((t): [string, string] => ['public', t]) : []),
      ...['sessions', 'matches', 'streak_choices', 'month_closures'].map((t) => [LIGA.schema, t] as [string, string]),
      ...(EH_MISTO
        ? []
        : ['checkin_locais', 'checkin_contas', 'checkin_dias', 'checkins', 'checkin_pagamentos', 'caixa', 'checkin_acertos', 'checkin_planos'].map(
            (t) => [LIGA.schema, t] as [string, string],
          )),
    ]
    let ch = sb.channel(`tempo-real-${LIGA.id}`)
    for (const [schema, table] of ouvir) ch = ch.on('postgres_changes', { event: '*', schema, table }, cb)
    ch.subscribe()
    return () => {
      void sb.removeChannel(ch)
    }
  },
}
