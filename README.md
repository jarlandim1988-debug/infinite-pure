# Infinite Pure

Jogo de festa 3D para jogar com os amigos no navegador, no celular ou no computador: **36 minigames**, **corrida de kart em 5 pistas** e um modo que mistura tudo.

**Jogar:** https://jarlandim1988-debug.github.io/infinite-pure/

## Como funciona

- **Salas online:** quem cria a sala recebe um código de 4 letras. Cabem 8 jogadores, e robôs completam as vagas. Os aparelhos conversam direto entre si (WebRTC, com PeerJS); não há servidor de jogo.
- **Ninguém fica na mão:** se a internet de alguém cai, a pessoa volta com os mesmos pontos. Se quem criou a sala sai, outro jogador assume e a partida continua. Quem chega atrasado entra na rodada seguinte.
- **Pontos:** 100, 70, 50, 35, 25, 20, 15 e 10, do 1º ao 8º. Quem falha ganha metade do valor do lugar dele. A última rodada vale o dobro.
- **Empurrões:** em 12 jogos dá para dar encontrões. Cada aparelho calcula o próprio personagem e avisa os outros.
- **Progresso:** moedas, nível, loja, prêmio do dia, missões e recordes ficam guardados só no navegador de cada um. Não existe compra com dinheiro de verdade.

## Por dentro

Sem etapa de build: são módulos JavaScript que o navegador abre direto.

| Pasta ou arquivo | O que faz |
|---|---|
| `js/rules.js`, `js/host.js` | regras, sorteio, pontos e o anfitrião, que manda na partida |
| `js/net.js`, `js/session.js` | conexão, volta depois de queda e troca de dono |
| `js/games.js`, `js/games2.js`, `js/brawl.js`, `js/kart.js` | lógica dos minigames, sem nada de tela |
| `js/arenas*.js`, `js/race.js`, `js/scenery.js`, `js/props.js`, `js/crowd.js` | desenho 3D de cada jogo |
| `js/heroes.js`, `js/trails.js`, `js/karts.js` | personagens, skins, danças, rastros e karts |
| `js/play.js`, `js/home.js`, `js/lobby.js`, `js/results.js`, `js/app.js` | telas |
| `js/profile.js`, `js/catalog.js`, `js/missions.js` | moedas, loja, recompensas e missões |
| `js/audio.js`, `audio/`, `tools/sons.py` | música, efeitos e narrador |

**Minigame novo:** crie a lógica (um objeto com `update`, `snap` e `result`), a arena (`{ name, hint, goal, tip, arena }`), o piloto do robô em `js/bots.js` e ponha o nome em `GROUPS` e `DURATION` de `js/rules.js`.

**Publicar:** rode `python3 tools/versao.py <número seguinte>` e envie para `main`. Versões diferentes não entram na mesma sala.

## Testes

```
npm test                                                  # regras, jogos, anfitrião, perfil e personagens
node tests/solo.mjs <capturas> 8300 0 1                   # joga todos os minigames no celular simulado
node tests/e2e.mjs <node_modules com peer> <capturas> 8123 partida   # ou troca, queda, corrida
```

## Créditos

Música, efeitos e narração gerados com [ElevenLabs](https://elevenlabs.io). Bandeiras de [flag-icons](https://github.com/lipis/flag-icons) (MIT). 3D com [three.js](https://threejs.org) (MIT) e conexão com [PeerJS](https://peerjs.com) (MIT).
