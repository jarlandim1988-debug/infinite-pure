# Infinite Pure
Jogo de festa online em 3D: dez minigames aleatórios, cada vez mais rápidos. Quem fizer mais pontos ganha.

**Jogar:** https://jarlandim1988-debug.github.io/infinite-pure/

- **Rodar no PC:** `python3 -m http.server` nesta pasta e abra `http://localhost:8000`.
- **Testar regras:** `npm test`.
- **Testar treino, missões e skins:** `node tests/solo.mjs <pasta das capturas>`.
- **Testar partida online:** `node tests/e2e.mjs <node_modules com "peer"> <pasta das capturas>`.
- **Ver personagens e arenas:** abra `tests/sheet.html` e `tests/arenas.html` no servidor local.
- Ao mudar `js/`, `css/` ou `vendor/`, aumente o `?v=` no `index.html`.

`vendor/` tem PeerJS 1.5.5 e three.js 0.187 (licença MIT, ao lado).
