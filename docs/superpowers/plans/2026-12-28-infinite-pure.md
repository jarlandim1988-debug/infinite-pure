# Infinite Pure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (execução nativa).

**Goal:** jogo de festa online, 1 a 10 minigames aleatórios, entrada por código de sala.
**Architecture:** o anfitrião roda `Host` (regras e tempo) e todos, inclusive ele, rodam o mesmo cliente que reage a mensagens. Lógica dos minigames separada do desenho.
**Tech Stack:** HTML/CSS/JS (módulos ES), Canvas, PeerJS 1.5.5 em `vendor/`, `node --test`, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-28-infinite-pure-design.md`

## Review Focus
- O anfitrião troca de aplicativo para mandar o código: a sala precisa sobreviver.
- Alguém cai com a batata-bomba na mão: a bomba passa adiante.
- Resultado inválido, repetido ou de outra rodada é ignorado.
- Nome com HTML ou vazio aparece como texto seguro.
- Na dificuldade máxima, Desvia! ainda é possível de vencer.

## Tasks
- [x] 1. `js/rules.js`: `rng`, `buildMatch(seed, rounds)`, `scoreRound(results)`, `finalRank(players)`, `makeCode()`, `cleanName()`. Teste: `tests/rules.test.mjs`
- [x] 2. `js/games.js`: `createGame(round) -> {update(dt,input), done, result()}`. Teste: `tests/games.test.mjs`
- [x] 3. `js/host.js`: `Host` com `add/remove/setRounds/start/receive/toLobby`. Teste: `tests/host.test.mjs`
- [x] 4. `js/net.js`: `openRoom`, `joinRoom` com mensagens de erro próprias
- [x] 5. `js/art.js`, `js/view.js`, `js/sound.js`, `js/app.js`, `index.html`, `css/style.css`
- [x] 6. `tests/e2e.mjs`: três navegadores, sala, partida completa, queda, sala inexistente; captura de telas
