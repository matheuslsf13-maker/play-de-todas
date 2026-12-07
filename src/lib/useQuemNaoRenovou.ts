import { useEffect, useRef } from 'react'
import { LIGA } from '../liga'
import { dadosFrescos, useStore } from './store'
import { naoRenovaram } from './vagasDeMensalista'

/**
 * DIA 6, QUEM NAO RENOVOU VIRA AVULSA SOZINHA (dono, 24/11): antes era o "Passar para avulsa" do cartao das
 * vagas. So grava logada e depois da 1a carga do banco (o cache do celular pode nao ter o Pix de quem pagou).
 * "Depois da 1a carga" nao basta: a aba aberta dorme dias e acorda com os dados de quando leu o banco (Ingryd, 07/12:
 * o computador acordou com os dados de 05/12 a tarde e passou para avulsa quem renovou na noite do dia 5). So grava
 * com o banco lido ha menos de 1 minuto.
 * A divida ou o credito da ficha ficam (aba Mensalistas, ex-mensalistas); para voltar: Forma de pagamento.
 */
export function useQuemNaoRenovou() {
  const { data, canEdit, carregadoEm, savePlayer } = useStore()
  const feitas = useRef(new Set<string>())
  useEffect(() => {
    if (LIGA.id !== 'feminino' || !canEdit || !dadosFrescos(carregadoEm)) return
    for (const p of naoRenovaram(data)) {
      if (feitas.current.has(p.id)) continue
      feitas.current.add(p.id)
      void savePlayer({ ...p, categoria: 'avulsa', espera_mensalista: null, pago_mes: null, pago_avulso: false })
    }
  }, [data, canEdit, carregadoEm, savePlayer])
}
