# Personagens modulares — Ilhama

Aparência masculina e feminina: mesma escala, iluminação, qualidade visual e animações, sem diferenças de habilidades. Base anatômica vestida com roupa neutra opaca mínima. Roupa inicial de pano. As folhas de personagem já desenhadas com roupa completa são referências: não podem ser usadas como base modular sem adaptação.

- 64 × 96 px por quadro; 320 × 96 px por atlas direcional.
- Cada direção tem pose parada + 4 passos. Mesmo pivô nos pés (32,88), tamanho e pose para cada camada.
- PNG transparente; não incluir sombra de chão nas roupas, nem renderizar corpo inteiro em cada item.
- Cada item possui ícone independente e camada para cada corpo/direção. Peças que passam por trás e na frente do corpo precisam de subcamadas; o compositor inicial usa uma camada por slot e será refinado com a arte.
- O servidor deverá validar posse, compatibilidade e troca, persistir slots e enviar somente IDs de aparência aos outros jogadores; os sprites são resolvidos no cliente. Nenhum atributo ou item é concedido pelo cliente.
- O catálogo é planejamento: todos os itens e animais permanecem planejados até que os respectivos PNGs sejam preparados e testados. Nenhuma mudança na produção.
