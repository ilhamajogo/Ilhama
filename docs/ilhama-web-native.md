# Ilhama native web


## Interface compacta nativa (teste Android)

A interface principal de jogo reutiliza o UIMap e as hotkeys originais, com mapa preenchendo o gameRootPanel, HUD compacto e janelas sob demanda. O renderizador Canvas de diagnóstico fica acessível por botão separado, sem substituir o mapa comprovadamente visível. O login nativo permanece; a interface de recuperação pode ser carregada com ?classic=1. Não é ainda um frontend Canvas independente nem comprovação de escala/oclusão no dispositivo. O pacote WASM anterior permanece nesta publicação para isolar a mudança visual.


## HUD 2 — primeira etapa visual

Topo com nome, vocação, nível, HP/MP proporcionais, stamina em minutos, ouro total (banco + equipado) e widgets nativos de outfit e equipamentos. Menu inferior com ícones do OTClient e ações nativas; Caçar abre a lista de batalha, não um sistema automático novo. Chat em faixa de acesso, não ainda uma prévia de mensagens. Hotkeys nativas preservadas. O enquadramento usa limite de tiles do servidor e tenta uma dimensão maior em retrato, sem alterar a mecânica nem a área informada pelo servidor. Moeda premium, indicadores de hunt e personalização de slots ficam para etapas seguintes. Requer validação visual Android.