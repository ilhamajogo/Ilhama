# Ilhama native web


## Interface compacta nativa (teste Android)

A interface principal de jogo reutiliza o UIMap e as hotkeys originais, com mapa preenchendo o gameRootPanel, HUD compacto e janelas sob demanda. O renderizador Canvas de diagnóstico fica acessível por botão separado, sem substituir o mapa comprovadamente visível. O login nativo permanece; a interface de recuperação pode ser carregada com ?classic=1. Não é ainda um frontend Canvas independente nem comprovação de escala/oclusão no dispositivo. O pacote WASM anterior permanece nesta publicação para isolar a mudança visual.
