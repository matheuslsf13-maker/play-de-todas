/* Service worker de SAIDA do playdetodas.com.br (dono, 14/12/2026): o Play de Todas mudou para
   quadrafacil.net/playdetodas. O celular com o app antigo instalado busca /sw.js para se atualizar e recebe
   este: apaga os arquivos guardados (nesta origem so existiu o Play de Todas) e se desinstala. Nao recarrega
   ninguem: quem abre ja recebe a pagina de aviso da rede, e o app antigo que ficou aberto recarrega sozinho
   ao voltar para a tela (confere o index.html da rede, main.tsx). */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k)
    await self.registration.unregister()
  })())
})
