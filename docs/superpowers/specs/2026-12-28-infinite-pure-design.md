# Infinite Pure: design

Status: aprovado, com a retirada do modo Infinito. "Pedido" = o usuário disse. "Proposta" = escolha do Claude, pode mudar.

## Intenção
- Pedido: jogo caótico de minigames; a cada rodada sai um minigame aleatório; quem fizer mais pontos ganha; cada vez mais difícil; com amigos online; entrada por site com código de sala; quem cria a sala escolhe o número de partidas, no máximo 10.
- Proposta: entrar deve levar segundos, sem conta e sem instalar nada.

## Fora da primeira versão
Contas, ranking mundial, chat, salas públicas, som gravado e o minigame "Empurra!" (sensível demais a atraso).

O jogo fracassa se for difícil de entrar, se o minigame precisar de explicação longa ou se a conexão decidir quem ganha.

## Abordagens
1. **Site estático com conexão direta entre aparelhos (escolhida pelo usuário).** Sem conta para os amigos e sem servidor pago. Algumas redes bloqueiam; a sala acaba se o anfitrião sair.
2. Página dentro do Claude: publicação simples, mas amigos precisariam de conta e convite.
3. Roblox: online pronto, mas exige montar e testar no Roblox Studio.

## Fluxo
1. **Início:** nome, bonequinho, "Criar sala", "Entrar com código", "Treinar com robôs".
2. **Sala de espera:** código de 4 letras, link para copiar, lista de jogadores. O anfitrião escolhe a duração e começa. De 2 a 8 jogadores.
3. **Rodada:** roleta (2 s), ordem gigante (1,5 s), minigame (5 a 15 s), placar (3 s), próxima.
4. **Fim:** pódio e "Jogar de novo" com a mesma sala.

## Duração
- Pedido: o anfitrião escolhe de 1 a 10 partidas. Cada "partida" é um minigame (uma rodada). Não há modo infinito.
- Valor inicial: 5. Todos veem "Rodada 3 de 5".

## Regras
- Não há vidas nem eliminação: todos jogam todas as rodadas.
- Pontos por colocação: 1º 100, 2º 70, 3º 50, demais 30; quem falha recebe 0. Empatados recebem o mesmo valor.
- Vence quem tiver mais pontos; no empate, quem venceu mais rodadas; se persistir, vitória dividida.
- O mesmo minigame não sai duas vezes seguidas.
- No treino há 3 robôs; eles não entram em salas online.

## Minigames
| Nome | O que fazer | Falha quando | Colocação |
|---|---|---|---|
| Desvia! | mover para os lados e fugir do que cai | é atingido | tempo vivo |
| Batata-bomba! | tocar para passar a bomba ao próximo | está com ela na explosão | os outros empatam em 1º |
| Não aperta! | apertar só no verde; há sinais falsos | aperta antes ou não aperta | tempo de reação |
| Pega tudo! | mover e pegar moedas, evitar falsas | termina com 0 ou menos | moedas |
| Esmaga! | apertar o mais rápido possível | não atinge o mínimo | total de toques |

Se só restar um jogador conectado, a bomba vai e volta de um robô.

## Dificuldade
- Velocidade 6% maior por rodada; o tempo de reação exigido também encolhe.
- A cada 2 rodadas entra um modificador, e eles se acumulam: controles invertidos, tela girando, gelo no chão, tudo gigante. Depois dos 4, só a velocidade sobe.
- A tela girando fica suave para quem pediu menos movimento no aparelho.

## Conexão
- O aparelho do anfitrião sorteia rodadas, soma pontos e manda o estado. Todos recebem a mesma semente, então veem os mesmos objetos.
- Cada aparelho mede o resultado do próprio jogador e envia. Isso evita injustiça por atraso, mas permite trapaça; aceitável entre amigos.
- Na Batata-bomba, o anfitrião decide quem está com a bomba.
- Resultado que não chega em 3 s após o fim conta como falha.
- Quem cai sai da partida com os pontos guardados. Novos jogadores entram só entre partidas.
- Se o anfitrião sair, aparece um aviso e o placar final.
- Código errado, sala cheia e rede bloqueada têm mensagens próprias.

## Visual e controles
- Colorido e exagerado: fundos chapados que mudam por minigame, letras enormes, bonecos com contorno grosso, tremor e confete. Tudo desenhado por código.
- Celular: arrastar e tocar. PC: setas e espaço.
- Efeitos sonoros simples gerados pelo navegador, com botão de mudo.

## Como é feito (proposta)
- Site estático em HTML, CSS e JavaScript, com Canvas; sem etapa de compilação.
- PeerJS (WebRTC) para conectar, usando o serviço público gratuito dele para o encontro inicial.
- Hospedagem no GitHub Pages, na conta do usuário.
- Regras, sorteio e pontuação separados da tela, com testes automáticos; fluxo testado com vários navegadores.
- O teste online de verdade, em redes diferentes, precisa ser feito pelo usuário com um amigo.

## A cargo de quem constrói
Nomes de arquivos, formato das mensagens, desenho dos bonecos e ajuste fino de velocidades.

## Versão 2: mais minigames, missões e skins
- Pedido: mais minigames e missões para ganhar skins.
- Novos: Pula!, Equilibra!, Conta aí!, Acha o diferente!, Na mosca!. São 10 no total; em 10 rodadas, cada um sai uma vez.
- 12 missões (`js/missions.js`), cada uma libera uma skin visível para todos na sala. O treino também conta, menos em "Turma reunida".
- O progresso fica no navegador, sem conta: não passa para outro aparelho.
- Salas da versão 1 e 2 não se misturam. Ao publicar mudanças em `js/` ou `css/`, aumente o `?v=` no `index.html`.

## Versão 3: tudo em 3D
- Pedido: minigames em 3D no estilo Mario Party com os cinco personagens da imagem enviada, e skins extras.
- Personagens: Banana Ninja, Cacto Furioso, Inventô, Gato do Caos e Pinguim Chefe. A personalidade muda a animação, não a força: todos têm as mesmas chances.
- Modelos feitos por código (`js/heroes.js`, `js/props.js`), arenas em `js/arenas.js`, palco e câmera em `js/stage.js`. three.js 0.187 empacotado em `vendor/three.js` a partir de `vendor/three-entry.js`.
- Todos aparecem na mesma arena. Cada aparelho envia a posição cerca de 10 vezes por segundo; o resultado continua sendo medido no aparelho de cada um, e ninguém empurra ninguém.
- O personagem pode repetir na sala; cada jogador tem uma cor só sua.
- Os robôs jogam de verdade (`js/bots.js`).
- 19 missões e 19 skins. Aparelho lento baixa a nitidez e as sombras sozinho.

## Versão 4: tutorial, corrida e bandeiras
- Pedido: tela antes da partida com comandos e objetivos, um modo de corrida e um minigame de adivinhar bandeiras.
- Tutorial antes de cada rodada (`GUIDE` em `js/arenas.js`): objetivo, dica, comandos de PC e celular e demonstração ao vivo. Começa quando todos apertam Pronto, ou em 20 s.
- Modo Corrida: o anfitrião escolhe na sala. Três pistas (`js/track.js`, `js/race.js`), 3 voltas, kart que acelera sozinho, turbo e casca de banana. Quando o primeiro chega, os outros têm 20 s; quem não termina pontua pelo caminho andado.
- Bandeiras!: 60 países (`js/flags.js`); os mais difíceis aparecem nas rodadas finais. Imagens de flag-icons (MIT) em `vendor/flags`.

## Versão 5: botões no celular e mais minigames
- Pedido: botões para celular e mais minigames.
- Botões (`TOUCH` em `js/arenas.js`, `touchPad` em `js/app.js`): direcional para andar, ◀ ▶ para equilibrar e dirigir, FREIO e um botão grande de ação. Só aparecem em tela de toque; tocar na arena continua funcionando.
- Novos: Cor certa!, Batatinha 1, 2, 3!, Memória! e Faz a conta!. São 15 minigames, além da corrida.

## Versão 6: configurações, 30 minigames e 31 skins
- Pedido: configurações para mudar o tamanho dos botões, mais skins e muito mais minigames.
- Configurações (`js/settings.js`): tamanho de 60% a 160%, visibilidade, lado, vibração, volume e qualidade 3D. Abrem no início e no tutorial, e ficam guardadas no navegador.
- Com o celular em pé, a arena sobe para não ficar atrás dos botões (`reserve` em `js/app.js`).
- 15 minigames novos: regras em `js/games2.js`, arenas e textos em `js/arenas2.js`, peças comuns em `js/kit.js`.
- 12 skins novas (20 a 31), cada uma com sua missão. Quem já tinha a Lenda dourada continua com ela.

## Versão 7: 12 personagens
- Pedido: mais personagens. Novos: Capivara Zen, Dino Bravo, Tubarão Radical, Morango Rock, Galinha Pirada, Panda Gamer e Sapo Rapper, cada um com sua comemoração. Todos liberados desde o início e com as mesmas chances.
- Para criar outro: um item em `HEROES`, uma função em `BUILD`, um valor nas listas por personagem de `js/heroes.js` e `BUDDIES` em `js/rules.js`.

## Versão 8: sem eventos aleatórios
- Pedido: tirar os eventos aleatórios. As partidas não sorteiam mais controles invertidos, câmera maluca, gelo no chão nem tudo gigante; só a velocidade sobe. O suporte continua no código (`MODS`), mas `buildMatch` sempre manda `mods: []`.
- A missão da skin Congelado virou "Termine 3 corridas na pista Pico Gelado"; o progresso antigo vale.

## Versão 9: sem Capitais!
- Pedido: tirar o minigame Capitais!. São 29 minigames, além da corrida.
