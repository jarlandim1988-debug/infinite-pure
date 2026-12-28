# Infinite Pure
Jogo de festa online: minigames aleatórios, cada vez mais rápidos. Quem fizer mais pontos ganha.

- **Colocar no ar:** no GitHub, abra Settings > Pages, escolha "Deploy from a branch", `main` e `/ (root)`.
- **Rodar no PC:** `python3 -m http.server` nesta pasta e abra `http://localhost:8000`.
- **Testar regras:** `npm test`.
- **Testar partida online:** `node tests/e2e.mjs <node_modules com "peer"> <pasta das capturas>`.
- **Testar treino, missões e skins:** `node tests/solo.mjs <pasta das capturas>`.

`vendor/peerjs.min.js` é o PeerJS 1.5.5 (licença MIT, ao lado).
