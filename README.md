# Carga Frágil 🚚🎂

Um jogo de entregas sobre rodas em pixel art! Você é um gatinho entregador dirigindo um caminhãozinho por colinas, neve e dunas — e precisa levar a encomenda **inteira** até a casa do cliente. Acelere, equilibre, voe nas rampas… e pouse com carinho.

## Links para Jogar

- **[Jogar](https://tonicjunior.github.io/game-car)** — menu com Solo, Multiplayer e Garagem
- **[Solo direto](https://tonicjunior.github.io/game-car/?single)** — vai direto para a escolha de fases
- **Convite de amigo**: `https://tonicjunior.github.io/game-car/?sala=CODIGO` abre o multiplayer já conectando ao código

## 📂 Links do Projeto

[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?logo=github)](https://github.com/tonicjunior/game-car)
[![Investir](https://img.shields.io/badge/Investir%20no%20projeto-Informa%C3%A7%C3%B5es-4CAF50)](https://nubank.com.br/cobrar/3upen/672bafe3-8951-4aae-8e53-d86628e67a1a)

## Como Jogar

| Ação | Teclado | Mouse / Toque |
| --- | --- | --- |
| Acelerar | `Espaço`, `→`, `D`, `W` | Segure em qualquer lugar da tela ou no pedal verde |
| Frear / ré | `←`, `A`, `S` | Pedal vermelho |
| Girar no ar | Acelerar = empina para trás · Frear = inclina para frente | idem |
| Pausar | `Esc` ou `P` | Botão de pausa |
| Reiniciar (solo) | `R` | Menu de pausa |
| Menus e resultados | Setas escolhem, `Enter` confirma | Clique / toque |

No menu de pausa dá para desligar o **tremor da câmera** (acessibilidade).

- **Equilíbrio**: a bolha do nível mostra como a carga está na caçamba. Se ela escorregar e tocar o chão, ou se o caminhão capotar, você volta ao último checkpoint.
- **Carga frágil**: pousos fortes racham a encomenda. Três rachaduras e ela quebra!
- **Voo perfeito**: passe mais de 0,8 s no ar e pouse suave para ganhar moedas bônus.
- **Estrelas**: entregar, entregar sem quebrar nada e entregar dentro do tempo-alvo.

## Modos

- **Solo** — 3 mundos com dificuldade crescente, cada um com sua carga:
  - 🌸 **Campo Florido** — Bolo de Morango
  - ❄️ **Pico Nevado** — Presente de Natal (chão escorregadio!)
  - 🌵 **Dunas do Sol** — Ovos Caipiras (rampas maiores)
  - O seu melhor tempo vira um **fantasma** que corre com você na próxima tentativa.
- **Multiplayer P2P** — corrida em tempo real na mesma pista (sorteada pelo anfitrião):
  1. Digite um apelido.
  2. Desafie alguém da lista de jogadores online **ou** mande seu código de 5 letras / link para um amigo.
  3. O outro aceita, os dois carregam a pista e largam juntos na contagem. Quem entregar primeiro vence. Dá para pedir **revanche**.
- **Garagem** — gaste as moedas coletadas para comprar novas cores de caminhão.

## Técnico

- **Phaser 3.80** (renderização) + **Matter.js** (física) com passo fixo de 60 Hz, igual em qualquer monitor.
- **PeerJS** para a conexão P2P; a lista de jogadores usa a API de cadastro (`/cadastro`, `/buscar`, `/delete`).
- Toda a arte (caminhão, gatinho, cargas, cenários, logo) é **pixel art gerada por código** — não há arquivos de imagem.
- Efeitos sonoros e música chiptune são **sintetizados com WebAudio**.
- Progresso, moedas, cores e recordes ficam salvos no `localStorage`.

```
index.html          página + overlay do lobby (HTML/CSS)
src/config.js       constantes, mundos, cores, física do caminhão, save
src/art.js          geração da pixel art
src/audio.js        efeitos, motor e música
src/ui.js           botões, painéis, transições e cenário de fundo
src/terrain.js      geração do terreno por semente, física e decoração
src/vehicle.js      caminhão (física + visual) e oponente/fantasma
src/net.js          PeerJS + API de lobby
src/lobby.js        telas do lobby multiplayer
src/scenes/*.js     Boot, Menu, Fases, Garagem e Jogo
```

## Como Rodar

Sirva a pasta por HTTP (por exemplo `npx serve .` ou a extensão Live Server do VS Code) e abra no navegador. Precisa de internet para a fonte, o PeerJS e o multiplayer.

## Licença

Este projeto está licenciado sob a [MIT License](LICENSE).
