import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { StoreProvider } from './lib/store'
import { aplicarTemaSalvo } from './lib/tema'
import './styles.css'
import './inicio.css'

// antes de montar a tela, para nao piscar claro e depois escurecer
aplicarTemaSalvo()

// service worker: deixa o app instalavel no celular e abrir mesmo sem sinal
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // a versao vai na URL: quando muda, o navegador troca o service worker e
    // o cache antigo e descartado, em vez de servir uma versao velha para sempre
    void navigator.serviceWorker.register(
      `${import.meta.env.BASE_URL}sw.js?v=${__VERSAO__}`,
      { scope: import.meta.env.BASE_URL },
    )
  })
  /*
   * VERSAO NOVA PUBLICADA -> a aba que volta a ser usada recarrega (07/12): uma aba aberta ha dias seguia rodando o
   * codigo antigo, ate o conserto ja publicado. Ao voltar para a tela (no maximo 1 vez a cada 5 min), compara o
   * script do index.html da rede com o desta pagina. A fila de escritas fica no aparelho e sobrevive ao recarregar.
   */
  let conferiuEm = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - conferiuEm < 5 * 60_000) return
    conferiuEm = Date.now()
    const meu = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
    if (!meu) return
    // `?versao=`: o service worker deixa passar direto para a rede (sem cache)
    fetch(`${import.meta.env.BASE_URL}?versao=${conferiuEm}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => {
        if (html.includes('type="module"') && !html.includes(meu)) location.reload()
      })
      .catch(() => {}) // sem sinal: fica a versao que esta
  })
}

/*
 * QUAL PLAY ABRIR: a raiz do site e sempre o Play de Todas (dono, 08/11). A tela
 * "Qual play voce quer abrir?" e o redirecionamento pela escolha guardada sairam;
 * o masculino e o misto so abrem pelo endereco deles (/masculino/, /mista/).
 */
function Entrada() {
  return (
    <StoreProvider>
      <App />
    </StoreProvider>
  )
}

// o app assumiu: a tela de resgate do index.html sai de cena
clearTimeout((window as unknown as { __bootTimer?: number }).__bootTimer)
document.getElementById('boot')?.remove()

createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <Entrada />
  </React.StrictMode>,
)
