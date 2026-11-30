export type Player = {
  id: string
  /**
   * SO NO APP MISTO, so em memoria (nunca gravado): de qual campeonato a pessoa
   * veio -- 'F' do Play de Todas (public), 'M' do Play de Terca (masculino).
   */
  genero?: 'F' | 'M'
  /**
   * SO NO APP MISTO, so em memoria: desde quando ela esta no misto (o dia da
   * "foto" da forca do campeonato, em `misto.atletas`). Sem isto, a foto ainda
   * nao foi tirada e a forca inicial mostrada e a do campeonato de agora.
   */
  misto_desde?: string
  /**
   * SO NO APP MISTO, so em memoria: quantas partidas ela tem no proprio
   * campeonato. Quem tem forca la ja aparece na forca do misto, mesmo antes do
   * primeiro play misto.
   */
  jogos_de_casa?: number
  name: string
  photo_url: string | null
  active: boolean
  created_at: string
  /**
   * Como ela aparece na quadra: nos rankings, nas partidas, nos textos e nas
   * artes. Vazio quer dizer "usa o nome do cadastro".
   *
   * `name` e o nome de cadastro, completo -- serve para nao confundir duas
   * Anas na hora de conferir a lista. `nickname` e o que o grupo chama.
   */
  nickname?: string | null
  /** Outras grafias que a lista do grupo ja usou para essa jogadora. */
  aliases?: string[]
  /**
   * Como ela paga: `mensalista`, `avulsa`, `convidada` ou `isenta`.
   * Ver `src/lib/mensalidade.ts` -- e la que mora a regra de quem pode entrar.
   */
  categoria?: string | null
  /** Mensalista: ate que mes esta paga (AAAA-MM). */
  pago_mes?: string | null
  /** Avulsa: credito de UMA participacao, gasto quando o play e finalizado. */
  pago_avulso?: boolean | null
  /** Lista de espera para virar mensalista (script 35): quando pediu; nulo = nao esta na espera. */
  espera_mensalista?: string | null
  /**
   * De onde o Elo parte para esta pessoa (escala de 1500). Vazio = 1500, o
   * meio da escala. Quem organiza pode ajustar no cadastro quando ja sabe o
   * nivel -- ver `ratings()`.
   */
  forca_inicial?: number | null
  /**
   * PAUSAS na mao (vai ficar um tempo fora): enquanto uma esta aberta (`ate`
   * nulo) ela some do ranking da forca. As faltas continuam derrubando a nota,
   * como as de todo mundo. Fechar a pausa traz ela de volta ao ranking (script 24).
   */
  pausas?: {
    de: string
    ate: string | null
    /** Despausada por entrar neste play: se ele for apagado, a pausa volta. */
    play?: string | null
  }[] | null
  /**
   * "Despausar" na mao depois da pausa automatica por faltas: so as
   * faltas DEPOIS desta data contam para tirar de novo do ranking da forca.
   */
  reativada_em?: string | null
}

export type SessionStatus = 'open' | 'finished'

/**
 * Formato do dia:
 *  - 'todas'  : rodizio unico, cada uma faz dupla com cada uma das outras;
 *  - 'grupos' : o mesmo rodizio, mas dentro de grupos formados por nivel.
 *               Os pontos continuam individuais e o ranking do dia e unico.
 */
export type PlayFormat = 'todas' | 'grupos' | 'grupos-duplas'

export type TipoDeEvento = 'troca' | 'entra-sai' | 'refazer' | 'refazer-tudo' | 'quadra' | 'desempate' | 'grupos' | 'reabrir' | 'creditos' | 'adiar' | 'reconfigurar'

export type EventoDoPlay = {
  /** Hora da intervencao (ISO). */
  at: string
  tipo: TipoDeEvento
  /** Frase pronta, ja com nomes: "Trocar jogadora na 12ª: Vanessa → Beatriz". */
  texto: string
  /** Quantas partidas do play ja estavam jogadas naquele momento. */
  jogadas: number
  /** A partida mexida, quando houver (posicao na fila). */
  round?: number
  /** Na troca: quem entrou (so as duplas dela mudam -- e o que separa a repeticao da troca da do plano). */
  entra?: string
  /** 'creditos': as avulsas que o Finalizar deixou sem credito (apagar o play devolve; nao aparece nas intervencoes). */
  ids?: string[]
}

/**
 * Uma categoria do campeonato (A, B, C...): os grupos dela, como indices em
 * `PlaySession.groups`, e as quadras fixas dela.
 */
export type Categoria = { nome: string; grupos: number[]; quadras: number[] }

/**
 * Desempate decidido EM QUADRA no fim da fase de grupos, quando duas ou mais
 * empataram em tudo (vitorias, pontos, saldo e confronto direto): a
 * organizadora marca como foi e a ordem em que ficaram.
 */
export type DesempateDeGrupo = { grupo: number; ordem: string[]; como: 'simples' | 'par-impar'; at: string }

/**
 * Uma mudanca PONTUAL na sessao, aplicada sobre o que esta no banco agora (e
 * nao sobre a copia do aparelho). No campeonato cada categoria pode ter a sua
 * organizadora: gravar a sessao inteira a partir de um celular atrasado
 * apagaria as duplas, os desempates e as quadras cedidas das outras.
 */
export type MesclaDoPlay =
  /** troca as duplas de quem esta em `tirar` (a categoria) pelas novas */
  | { campo: 'duos'; tirar: string[]; por: [string, string][] }
  /** grava um desempate, no lugar do anterior do mesmo grupo e conjunto */
  | { campo: 'desempates_grupo'; d: DesempateDeGrupo }
  /** manda uma quadra para uma categoria */
  | { campo: 'quadras_cedidas'; quadra: string; categoria: number }
  /** o total de partidas so cresce: fica o maior */
  | { campo: 'rounds'; minimo: number }
  /** quantas quadras o play tem: so as escritas antigas da fila (antes da D44) */
  | { campo: 'courts'; valor: number }
  /**
   * ABRE UMA QUADRA (D44), aplicada sobre o banco: dois celulares abrindo ao
   * mesmo tempo abrem duas, se houver jogos prontos. Usa o menor numero livre
   * e manda a quadra para a categoria com jogo pronto (campeonato).
   */
  | { campo: 'abrir_quadra' }
  /** TIRA UMA QUADRA LIVRE (D44); reavalia no banco e mantem pelo menos uma. */
  | { campo: 'tirar_quadra' }
  /** se o play soma no ranking do mes / se mexe no status 🔥 */
  | { campo: 'ranked'; valor: boolean }
  | { campo: 'conta_status'; valor: boolean }
  | { campo: 'conta_falta'; valor: boolean }
  /** quem ainda nao chegou: marca ou desmarca UMA menina */
  | { campo: 'ausentes'; id: string; ausente: boolean }
  /** a partida escolhida na mao para uma quadra (null = volta a sugestao do app) */
  | { campo: 'escolhas'; quadra: string; matchId: string | null }
  /**
   * DUPLAS FIXAS: `entra` assume o lugar de `sai` na dupla (se `entra` ja tinha
   * dupla, os dois trocam). Quem sai continua na presenca e no grupo, porque as
   * partidas que ja jogou continuam dela.
   */
  | { campo: 'substituir'; sai: string; entra: string }

/** Um "Play de Todas": um dia de jogos. */
export type PlaySession = {
  id: string
  date: string // YYYY-MM-DD
  title: string
  /** Quantas quadras ABERTAS o play tem agora (os numeros estao em `quadras_abertas`). */
  courts: number
  /**
   * OS NUMEROS das quadras abertas (D44, script 33): tirar a quadra 2 nao
   * renumera a 4. Nulo (play antigo, ou banco sem o 33) = 1..courts. Sempre
   * com `courts` elementos; leia por `quadrasAbertas` (src/lib/quadras.ts).
   */
  quadras_abertas?: number[] | null
  /** IDs ja aplicados: reenvio offline nao repete um toque (script 33). */
  quadras_operacoes?: string[] | null
  /**
   * Quantas partidas o play tem no total.
   * A coluna do banco se chama `rounds` de quando o play era organizado em
   * rodadas; hoje as partidas sao uma fila unica (ver DECISOES.md).
   */
  rounds: number
  target: number // pontos para vencer a partida (padrao 4)
  player_ids: string[]
  status: SessionStatus
  created_at: string
  format?: PlayFormat
  /** No modo em grupos, quem esta em cada grupo (o grupo 1 e o de nivel mais alto). */
  groups?: string[][] | null
  /**
   * O que decide o ranking DO DIA: `pontos` (como sempre foi) ou `vitorias`
   * (quem venceu mais; os pontos so desempatam). Fica gravado no play para o
   * podio de um dia ja anunciado nunca mudar de criterio. Ausente = pontos.
   * O ranking do MES e sempre por pontos.
   */
  criterio_dia?: 'pontos' | 'vitorias' | null
  /**
   * O que fazer quando as duas duplas chegam em `target - 1` (o 3x3):
   * `nenhum`, `vantagem` (vai a 2), `vantagem-tie7` ou `vantagem-tie10`.
   * Ver `src/lib/desempate.ts`. Ausente = `nenhum`, como os plays antigos.
   */
  desempate?: string | null
  /**
   * No formato `grupos-duplas`, o desempate de CADA fase:
   * [grupos, duplas fixas, semifinal, final]. Ausente = `desempate` em todas.
   */
  desempates?: string[] | null
  /**
   * No formato `grupos-duplas`, as duplas fixas da fase 2 ja formadas, na
   * ordem de forca. Nulo enquanto a fase 1 nao terminou.
   */
  duos?: [string, string][] | null
  /**
   * O diario das intervencoes feitas na mao durante o play (troca de
   * jogadora, entra/sai, refazer, quadra a mais...), com hora e quantas
   * partidas ja tinham sido jogadas. E o que responde "quando isso mudou?"
   * depois -- o app nao adivinha, ele anota (script 20).
   */
  eventos?: EventoDoPlay[] | null
  /**
   * Quantas duplas entram no mata-mata. Padrao 8 (= 16 jogadoras, quartas de
   * final). Com mais gente, as piores colocadas na fase de grupos ficam de
   * fora; com menos, todas entram e as melhores passam de bye.
   */
  duplas_mm?: number | null
  /**
   * No formato `grupos-duplas`, quantos games fecham a partida em cada fase:
   * [grupos, duplas fixas, semifinal, final]. Ausente = usa `target` em todas.
   */
  alvos?: number[] | null
  /** Indices de `groups` que jogam o rodizio duas vezes ("todas repetem uma vez", script 39). */
  grupos_repetem?: number[] | null
  /** Historico: hoje o tie sempre vai a 2, entao isto e sempre `true`. */
  desempate_vai2?: boolean | null
  /**
   * O play vale para o campeonato? `false` = play avulso: as partidas contam
   * no historico e no equilibrio das duplas, mas nao somam pontos no ranking
   * do mes nem mexem nas sequencias. Ausente conta como `true` (plays antigos).
   */
  ranked?: boolean
  /**
   * O play mexe no status 🔥? `false` = o play nao existe para o status: quem
   * sobe ao podio nao soma e quem fica fora ou falta nao perde (um play de
   * aniversario, um play emprestado). Independe de `ranked`. Ausente = segue o
   * `ranked`, como era antes da opcao existir (script 26).
   */
  conta_status?: boolean | null
  /**
   * Faltar a este play conta como falta? (dono, 16/11; script 37). Conta = a falta baixa a forca (da 2a seguida)
   * e, com o status ligado, faz perder a sequencia 🔥. Ausente = a regra de antes: conta so se o play vale
   * para o mes e para o status (`contaFalta` em streaks.ts).
   */
  conta_falta?: boolean | null
  /**
   * CAMPEONATO: as categorias (A, B, C...), cada uma com os seus grupos e as
   * suas quadras fixas. Ausente = uma categoria so, com todos os grupos e
   * todas as quadras -- e o grupos+duplas de sempre (script 21).
   */
  categorias?: Categoria[] | null
  /**
   * DUPLAS FIXAS DESDE O INICIO (script 28): as duplas da noite, formadas na
   * criacao do play. Com isto preenchido, a fase 1 de cada categoria e dupla
   * contra dupla (todas contra todas) e a classificacao das duplas monta o
   * mata-mata; `duos` continua sendo so a chave, preenchida depois.
   */
  duplas_definidas?: [string, string][] | null
  /**
   * PLAY MISTO (script 29, so no schema `misto`): as duplas do rodizio sao
   * sempre homem + mulher. Escolhido a cada play; sem isso, duplas livres.
   */
  duplas_mistas?: boolean | null
  /**
   * Pontos do mes POR COLOCACAO no grupos+duplas/campeonato:
   * [campea, vice, 3o, semifinal, quartas ou antes, fase de grupos].
   * Ausente = a regra antiga (diferenca de games no mata-mata + bye), para
   * nenhum ranking passado mudar.
   */
  pontuacao?: number[] | null
  /** Os desempates decididos em quadra no fim da fase de grupos. */
  desempates_grupo?: DesempateDeGrupo[] | null
  /**
   * Quadras de categoria que ja terminou, cedidas na mao: quadra -> indice da
   * categoria que recebe. Sem escolha, vai para quem tem mais partidas por jogar.
   */
  quadras_cedidas?: Record<string, number> | null
  /**
   * Quem esta na lista mas ainda nao chegou (o "⏳ Quem nao chegou"). Era so
   * do aparelho; em 05/10 uma organizadora marcou e o outro celular nao viu
   * (script 22).
   */
  ausentes?: string[] | null
  /** A partida escolhida na mao para cada quadra ("Trocar esta partida por outra"): quadra -> id. */
  escolhas?: Record<string, string> | null
}

export type Match = {
  id: string
  session_id: string
  /**
   * Posicao na fila de partidas do dia (1, 2, 3...).
   * A coluna do banco se chama `round` por historia; nao ha mais rodadas.
   */
  round: number
  /** Quadra em que a partida aconteceu. 0 = ainda nao entrou em quadra. */
  court: number
  team_a: [string, string]
  team_b: [string, string]
  score_a: number | null
  score_b: number | null
  /**
   * Pontos que o PERDEDOR fez no tie, quando a partida foi decidida nele.
   *
   * So o perdedor: os do vencedor saem da regra, que e sempre a mesma -- chega
   * no alvo do tie, ou abre dois. Nulo quando nao houve tie.
   */
  tie?: number | null
  /**
   * Formato `grupos-duplas`: 1 = fase de grupos, 2 = duplas fixas,
   * 3 = semifinal, 4 = final. Ausente conta como 1.
   */
  fase?: number
  /**
   * A disputa de 3o lugar, entre as duas que perderam a semifinal.
   *
   * Fica na MESMA fase da final e roda em paralelo com ela, na quadra ao
   * lado -- por isso nao alonga a noite. Precisa de marca propria porque
   * senao a fase da final teria duas partidas, e o app usa esse numero para
   * saber qual rodada e (1 jogo = final, 2 = semifinal).
   */
  disputa_3o?: boolean | null
  /**
   * Quando a partida entrou em quadra. Null = ainda nao comecou (ou foi
   * jogada antes da D43, quando o placar apagava o inicio). Fica guardado
   * depois do placar: "em quadra" e comecou E ainda nao tem placar.
   */
  started_at?: string | null
  /** Quando o placar foi lancado. Alimenta o "quem esta fora ha mais tempo". */
  ended_at?: string | null
}

/**
 * Escolha da jogadora no fechamento do mes, quando ela esta em chamas:
 * sacar o bonus acumulado agora (e zerar a sequencia) ou continuar apostando
 * para valer mais la na frente.
 */
export type StreakChoice = {
  id: string // `${player_id}:${month}`
  player_id: string
  month: string // YYYY-MM do mes que fechou
  action: 'sacar' | 'continuar'
  streak: number // sequencia no momento da decisao
  bonus: number // bonus acumulado em jogo
  created_at: string
}

/**
 * Fechamento de mes feito na mao pela organizadora ("finalizar o mes").
 * Sem isso o mes so fecha quando o calendario vira, o que atrapalha testes e
 * impede fechar no ultimo play do mes, que e quando a premiacao acontece.
 */
export type MonthClosure = {
  id: string // o proprio mes, YYYY-MM
  month: string // YYYY-MM
  closed_at: string
}

/* -------------------------------------------------------------------------
   CHECK-INS

   O play e pago com um check-in do app de passe (Wellhub ou TotalPass) mais
   uma parte em dinheiro, ou com o valor cheio sem check-in. Cada CONTA de
   passe da 12 check-ins por mes; as aulas da arena consomem parte deles, e o
   que sobra vale para os plays. Quem esgota a conta faz o check-in em nome de
   outra pessoa -- uma conta secundaria, cadastrada aqui.

   Dinheiro (quanto pagou, quanto deve, o caixa) fica em tabelas que so quem
   esta logada le: a chave anon do app e publica, e RLS e a unica cerca.
   ------------------------------------------------------------------------- */

/** Onde o check-in e feito: Arena V3, Itaparica Beach, GW Lider... e o que vier. */
export type CheckinLocal = {
  id: string
  nome: string
  ativo: boolean
  /** Ordem de exibicao (a semente usa 1, 2, 3). */
  ordem: number
  /**
   * Arenas com a mesma afiliacao se cobrem: o que as aulas cobram alem da
   * cota numa pode sair da cota da outra, na mesma conta (V3 e Itaparica).
   * Nulo = a arena nao divide check-in com nenhuma outra (GW).
   */
  afiliacao?: string | null
}

export type TipoDeConta = 'wellhub' | 'totalpass' | 'outro'

/**
 * Um plano de passe (Wellhub Gold, Gold+, TotalPass...). A cota e POR LOCAL:
 * `cotas` mapeia o id do local para quantos check-ins por mes o plano da ali;
 * local ausente (ou 0) e local que o plano nao aceita. `app` e o que a arena
 * ve no relatorio (Wellhub / TotalPass).
 */
export type Plano = {
  id: string
  nome: string
  app: TipoDeConta
  cotas: Record<string, number>
  ativo: boolean
  ordem: number
}

/**
 * Aulas por semana que a conta faz num local: consomem a cota daquele local.
 * Quando cobram mais do que o plano da ali (3 aulas = 16, plano da 12), o que
 * passa e coberto por OUTRA conta da menina (`excedente` = id dela) ou pago em
 * dinheiro (`excedente` = 'dinheiro'); sem isso a tela avisa que nao fecha.
 */
export type AulaDaConta = { local_id: string; por_semana: number; excedente?: string | null }

export const EXCEDENTE_EM_DINHEIRO = 'dinheiro'
/** `excedente` = 'local:<id>': o que passa vai para OUTRA arena da mesma conta (V3 e Itaparica se cobrem). */
export const EXCEDENTE_PARA_LOCAL = 'local:'

/**
 * Uma conta de passe: a principal (a propria menina) ou uma secundaria (o
 * marido, por exemplo). A principal so e gravada quando alguem edita as aulas
 * ou o padrao dela; enquanto isso a tela usa uma principal "virtual". O id da
 * principal e determinístico (`principal:<player_id>`) para dois aparelhos
 * editando ao mesmo tempo cairem na mesma linha.
 */
export type CheckinConta = {
  id: string
  player_id: string
  /** Vazio na principal (e o nome da propria menina). */
  nome: string
  principal: boolean
  /** O app da conta. Derivado do plano ao salvar; fica para as contas antigas e para o relatorio. */
  tipo: TipoDeConta
  /** Legado (antes dos planos): aulas por semana na arena padrao. `aulas` vazio + isto = migra na leitura. */
  aulas_semana: number | null
  /** O plano de passe; nulo = "sem plano" (aceita todo local com 12, como era antes). */
  plano_id: string | null
  /** As aulas por local, que consomem a cota daquele local. */
  aulas: AulaDaConta[]
  /** Arena onde essa conta costuma fazer o check-in: vira o palpite ao lancar. */
  local_padrao_id: string | null
  ativo: boolean
  created_at: string
}

/** Um dia de check-in: normalmente o dia de um play, criado na mao. */
export type CheckinDia = {
  id: string
  date: string // YYYY-MM-DD
  /** O play daquele dia, quando ha um. */
  session_id: string | null
  titulo: string | null
  /** Quanto custa sem check-in. */
  valor_cheio: number
  /** A parte em dinheiro quando usa check-in. */
  valor_com_checkin: number
  created_at: string
}

export type CheckinModo = 'checkin' | 'integral'

/** O lancamento de uma menina num dia: o que e publico (sem dinheiro). */
export type Checkin = {
  id: string
  dia_id: string
  /** Sem chave estrangeira de proposito: o relatorio da arena sobrevive a um cadastro apagado. */
  player_id: string
  /** Nulo = conta principal da propria menina. */
  conta_id: string | null
  local_id: string | null
  modo: CheckinModo
  /** Pagou e nao foi: o devido e zero e o que pagou vira credito. */
  compareceu: boolean
  /** A arena confirmou o check-in (a coluna "Check-in Confirmado" da planilha). */
  checkin_confirmado: boolean
  /**
   * Nao veio, mas FEZ o check-in no app: a arena recebeu por ele, entao vira
   * um check-in de credito naquela arena (script 25).
   */
  credito_checkin?: boolean | null
  /** Veio usando o check-in de credito deste lancamento (nao gasta cota nova). */
  credito_de?: string | null
  /** Dia em que o check-in foi feito, quando nao e o do play (script 42; nulo = o dia do play). */
  data_checkin?: string | null
  /**
   * SUBSTITUTA (script 35, dono 07/11): a avulsa entrou no lugar desta mensalista (que faltou avisando).
   * Metade do que ela pagou vai para o caixa de eventos; a outra metade cobre o credito dela.
   */
  substitui?: string | null
  created_at: string
}

/** A parte em dinheiro do lancamento -- so quem esta logada le. */
export type CheckinPagamento = {
  /** O proprio id do lancamento. */
  checkin_id: string
  valor_pago: number
  /** Preco combinado diferente do dia (a menina que paga 45 quando o dia e 50). Nulo = o do dia. */
  valor_devido: number | null
  pagamento_confirmado: boolean
  observacao: string | null
  /** Quando o "pagamento confirmado" foi marcado (script 45). Ordena quem preenche a vaga de mensalista. */
  confirmado_em?: string | null
}

export type CategoriaDeCaixa = 'extra' | 'aluguel' | 'brinde' | 'confraternizacao' | 'outra'

/**
 * O caixa da organizacao: receitas extras (o valor avulso de um play fora do
 * calendario) e todas as saidas (brindes, aluguel...). A receita dos plays
 * NAO entra aqui: ela e a soma dos pagamentos dos lancamentos.
 */
export type LancamentoDeCaixa = {
  id: string
  date: string // YYYY-MM-DD
  descricao: string
  categoria: CategoriaDeCaixa
  tipo: 'entrada' | 'saida'
  /** O que saiu (ou entrou) de verdade. No aluguel, o que foi pago no Pix. */
  valor: number
  /**
   * ALUGUEL DA V3 (script 35, dono 07/11): pago no plano mensal (5% de desconto; a economia vai para o
   * caixa de eventos), o valor que a V3 cobrou no plano e quantos check-ins do mes anterior ela abateu.
   */
  plano_mensal?: boolean | null
  valor_cobrado?: number | null
  checkins_abatidos?: number | null
  /** Desconto do aluguel (script 40, fracao: 0.05 = 5%); a economia vai para a caixinha. Nulo = antigo (mensal 5%, avulso 0). */
  desconto?: number | null
  /**
   * Saida paga com o 🎉 caixa de eventos (script 37, dono 16/11): o caixa cobre ate o que tem na data; o que
   * passar fica como despesa comum da categoria, no caixa geral (`saidasDosEventos` em checkins.ts).
   */
  do_eventos?: boolean | null
  /**
   * Transferencia entre o caixa geral e a 🎉 caixinha (script 38, dono 17/11): nao e receita nem despesa.
   * Saida = "Transferir do caixa" (guarda na caixinha); entrada = "Devolver ao caixa" (a caixinha libera).
   */
  transferencia?: boolean | null
  created_at: string
}

/**
 * Um acerto no saldo da menina fora de um play: ela pagou depois o que
 * faltava, a organizacao devolveu um credito, perdoou uma divida... `valor`
 * e o efeito no saldo dela (+ a favor dela: pagou ou ganhou credito; - contra:
 * devolveram ou tiraram credito). `dinheiro` diz se dinheiro de verdade
 * mudou de mao -- so esses entram no caixa; um perdao nao entra.
 */
export type Acerto = {
  id: string
  /** Sem FK de proposito, como os lancamentos: o caixa nao muda se um cadastro for apagado. */
  player_id: string
  date: string // YYYY-MM-DD
  valor: number
  dinheiro: boolean
  descricao: string
  created_at: string
  /**
   * CHECK-IN QUE PAGOU DIVIDA DE PLAY (script 41, dono 18/11): a conta e a arena do check-in feito para
   * quitar; entra na cota e no relatorio da arena pela data. Nulos = acerto comum.
   */
  conta_id?: string | null
  local_id?: string | null
  /** O check-in de credito (um `Checkin` de "nao veio") usado para pagar a divida: nao gasta cota. */
  credito_de?: string | null
}

/**
 * MENSALIDADE (desde a de dezembro/2026, script 34): o cabecalho da ficha de
 * uma atleta num mes, com os valores congelados (mudar o preco nao muda mes
 * passado). Sem cabecalho gravado, valem os padroes (fichaDaMensalidade.ts).
 */
export type Mensalidade = {
  id: string
  player_id: string
  mes: string // YYYY-MM: a mensalidade (o ciclo vai do dia 6 do mes anterior ao dia 5 deste)
  valor_cheio: number
  valor_checkin: number
  max_checkins: number
  created_at: string
}

export type TipoDeItemDaMensalidade = 'checkin' | 'dinheiro' | 'abatimento'

/** Um comprovante da mensalidade: um check-in direcionado a ela, um Pix, ou um abatimento. */
export type ItemDaMensalidade = {
  id: string
  /** Sem FK de proposito, como os lancamentos: juntar cadastros e so trocar o id. */
  player_id: string
  /** A mensalidade que este item paga (YYYY-MM). */
  mes: string
  tipo: TipoDeItemDaMensalidade
  /** Data do check-in / do Pix (nao a do registro): e ela que decide prazo e receita. */
  date: string
  /** Dinheiro ou abatimento; nulo no check-in (vale `valor_checkin` da ficha). */
  valor: number | null
  /** Check-in: nulo = conta principal dela. */
  conta_id: string | null
  local_id: string | null
  confirmado: boolean
  observacao: string | null
  created_at: string
}

/**
 * UM AJUSTE DA ORGANIZACAO (script 35): chave -> valor. Ex.: 'limite_mensalistas' -> 12.
 * Uma tabela so para as configuracoes que valem para todo mundo (nao por aparelho).
 */
export type Ajuste = { id: string; valor: unknown; updated_at: string }

/** Um sorteio feito (script 43): a lista (`play:<id>`, `mes:AAAA-MM`, `historico`), quem ganhou e quando. */
export type Sorteado = { id: string; chave: string; player_id: string | null; nome: string; em: string }

/**
 * VAGA DE MENSALISTA (script 45): a mensalista saiu e "alguem vai jogar no lugar dela".
 * id = `vaga:<data do play>:<player_id dela>`. Quem preenche e calculado (`vagasDoPlay` em checkins.ts).
 */
export type VagaDeMensalista = { id: string; date: string; player_id: string; created_at: string }

export type AppData = {
  players: Player[]
  sessions: PlaySession[]
  matches: Match[]
  choices: StreakChoice[]
  closures: MonthClosure[]
  checkinLocais: CheckinLocal[]
  checkinContas: CheckinConta[]
  checkinDias: CheckinDia[]
  checkins: Checkin[]
  checkinPagamentos: CheckinPagamento[]
  caixa: LancamentoDeCaixa[]
  checkinAcertos: Acerto[]
  mensalidades: Mensalidade[]
  mensalidadeItens: ItemDaMensalidade[]
  ajustes: Ajuste[]
  checkinPlanos: Plano[]
  sorteios: Sorteado[]
  vagas: VagaDeMensalista[]
}

export const emptyData = (): AppData => ({
  players: [], sessions: [], matches: [], choices: [], closures: [],
  checkinLocais: [], checkinContas: [], checkinDias: [], checkins: [], checkinPagamentos: [], caixa: [],
  checkinAcertos: [], checkinPlanos: [], mensalidades: [], mensalidadeItens: [], ajustes: [], sorteios: [], vagas: [],
})

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function todayISO(): string {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

export function monthOf(dateISO: string): string {
  return dateISO.slice(0, 7) // YYYY-MM
}

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-')
  const name = MONTHS[Number(m) - 1] ?? m
  return `${name[0].toUpperCase()}${name.slice(1)} de ${y}`
}

export function dateLabel(dateISO: string): string {
  const [y, m, d] = dateISO.split('-')
  return `${d}/${m}/${y}`
}

/**
 * "1 partida" / "3 partidas".
 *
 * O "(s)" entre parenteses e o jeito preguicoso de resolver plural, e aparece
 * em texto que a organizadora le no meio do play. Quando o plural nao e so
 * juntar um "s" (jogadora/jogadoras funciona; mulher/mulheres nao), passe o
 * segundo argumento.
 */
export function plural(n: number, uma: string, varias?: string): string {
  // 'jogador' -> 'jogadores' (o masculino passa por aqui)
  return `${n} ${n === 1 ? uma : (varias ?? (/[rz]$/.test(uma) ? uma + 'es' : uma + 's'))}`
}
