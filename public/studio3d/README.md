# Ilhama Studio 3D – Fase 01

Laboratório de corpo independente: /studio3d/.

- Three.js r160 vendorizado com licença MIT, sem CDN.
- Corpo técnico segmentado, 17 bones, 38 malhas; articulações de cabeça, tronco, braços, pernas e pés.
- Y para cima, +Z para frente, origem no chão; 1,646 m de altura do protótipo, oito ângulos de 45 graus, câmera ortográfica.
- Postura de calibração A com matrizes inversas do esqueleto; postura parada para inspeção.
- Sem animações, peças equipáveis, salvamento no jogo ou alterações nos assets atuais. Não é uma malha skinned contínua; o próximo passo, após aprovação visual, é consolidar a geometria e pesos de deformação.
- Teste local: node --test server/studio3d-body.test.js
