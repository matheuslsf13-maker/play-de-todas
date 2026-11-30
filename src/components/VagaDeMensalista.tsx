import { LIGA } from '../liga'
import { avisosDoBanco } from '../data/supabaseRepo'
import { useStore } from '../lib/store'

/**
 * VAGA DE MENSALISTA (script 45, dono 30/11): a mensalista sai e a organizadora diz se ela e substituida por uma
 * pagante. "Sim" abre uma vaga naquele play; quem paga o play preenche, pela ordem do pagamento confirmado
 * (`vagasDoPlay` em checkins.ts). Sem o script 45 (`tem` falso) vale a regra antiga (a substituta marcada).
 */
export function useVagaDeMensalista() {
  const { repo, data, saveVaga, deleteVaga } = useStore()
  const tem = LIGA.id === 'feminino' && !(repo.kind === 'supabase' && avisosDoBanco.tabelas.has('vagas_de_mensalista'))
  const marcar = (date: string, playerId: string, sim: boolean) => {
    if (!tem) return
    const id = `vaga:${date}:${playerId}`
    const ja = data.vagas.some((v) => v.id === id)
    if (sim && !ja) saveVaga({ id, date, player_id: playerId, created_at: new Date().toISOString() })
    if (!sim && ja) deleteVaga(id)
  }
  return { tem, marcar }
}

/** "Substituir por uma pagante?" (dono, 30/11) — Sim abre a vaga, Não não. */
export function PerguntaDaVaga({ nome, ocupada, onResposta }: { nome: string; ocupada?: boolean; onResposta: (sim: boolean) => void }) {
  return (
    <>
      <p style={{ margin: 0 }}>
        <strong>Substituir {nome} por uma pagante?</strong>
        <br />
        <span className="small muted">
          A primeira não mensalista que pagar o play fica com a vaga dela, e metade do valor do play vai para a 🎉 caixinha.
        </span>
      </p>
      <button className="btn teal block" disabled={ocupada} onClick={() => onResposta(true)}>Sim, substituir por pagante</button>
      <button className="btn ghost block" disabled={ocupada} onClick={() => onResposta(false)}>Não substituir</button>
    </>
  )
}
