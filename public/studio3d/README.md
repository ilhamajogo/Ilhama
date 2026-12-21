# Ilhama Studio 3D — Fase 02

- /studio3d/ exibe o corpo masculino estilizado v2, inspirado na matriz parada original. /studio3d/technical.html preserva a Fase 01.
- Superfície implícita com união suave, triangulação de tetraedros e compartilhamento de vértices: uma malha de corpo conectada, 17 ossos com pesos normalizados; traços faciais são malhas presas à cabeça.
- Rosto e acabamento são aproximações paramétricas originais, ainda não equivalentes à arte 2D. Shorts são cor da superfície, não equipamento removível.
- Câmera ortográfica, 8 direções, rotação livre, referência original por ângulo, visualização de esqueleto e arame.
- Malha gerada no navegador, pode exigir alguns segundos de processamento inicial em celular. Sem animações, equipamentos, publicação no jogo ou mudanças aos personagens ativos.
- Teste: node --test server/studio3d-body.test.js server/studio3d-body-v2.test.js
