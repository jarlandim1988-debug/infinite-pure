# Infinite Pure
Jogo de festa online em 3D: vinte e nove minigames aleatórios e um modo de corrida de kart. Quem fizer mais pontos ganha.

**Jogar:** https://jarlandim1988-debug.github.io/infinite-pure/

- **Rodar no PC:** `python3 -m http.server` nesta pasta e abra `http://localhost:8000`.
- **Testar regras:** `npm test`.
- **Testar treino, missões e skins:** `node tests/solo.mjs <pasta das capturas>`.
  Com `corrida` no fim, testa uma corrida inteira; no `e2e`, os dois últimos argumentos são a porta e o modo.
- **Testar partida online:** `node tests/e2e.mjs <node_modules com "peer"> <pasta das capturas>`.
- **Testar botões do celular:** `node tests/touch.mjs <pasta das capturas> [porta] [jogos] [tamanho %] [largura] [altura]`.
- **Testar configurações:** `node tests/settings-ui.mjs <pasta das capturas>`.
- **Ver personagens e arenas:** abra `tests/sheet.html` e `tests/arenas.html` no servidor local.
- **Ver a corrida:** `tests/pista.html?pista=0&anda=1` (pistas de 0 a 4, com robôs ao vivo) e `tests/karts.html`.
- Ao mudar `js/`, `css/` ou `vendor/`, aumente o `?v=` no `index.html`.

`vendor/` tem PeerJS 1.5.5, three.js 0.187 e bandeiras do flag-icons (licença MIT, ao lado de cada um).
