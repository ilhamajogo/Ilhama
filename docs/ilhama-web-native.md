# Ilhama Web Native — fase 1

Branch experimental. Não promover ao serviço principal até cumprir os critérios abaixo.

## Arquitetura

- Canary C++/Lua e MariaDB permanecem as autoridades de mundo, combate, movimento, IA, respawn, magias, quests, inventário, loot, progressão e persistência. Nada disso será recriado em JavaScript.
- O OTClient WebAssembly existente continua responsável por autenticação, protocolo 15.25, criptografia, decodificação, recursos de aparência e modelo de mundo. Referência upstream da compilação existente: opentibiabr/otclient@bce8cd213cf2e309137f3be5d4431a562626971c.
- O gateway existente mantém a conexão WebSocket/TCP e o controle de acesso, sem um protocolo de combate paralelo.
- O novo frontend web consome os dados decodificados pelo cliente nativo. O adaptador de fase 1 é somente leitura, local ao navegador, com amostras de 250 ms. Não envia logs, não executa comandos de combate e não substitui o loop do jogo. Não expõe credenciais, nomes de personagens ou mensagens de chat.
- A primeira visualização Canvas 2D é exclusivamente diagnóstica: IDs de objetos e marcadores de criaturas reais em 9x9 tiles no piso atual. Não é a renderização final, não inventa tiles nem representa aparência completa. PixiJS e a composição de sprites, montarias, camadas, efeitos e animação serão integrados após validar os dados reais e a compatibilidade da GPU. O renderer original será preservado como referência.

## Critérios de avanço

1. Build e testes do contrato; conferir que o Lua nativo é sintaticamente válido.
2. Entrar com conta de teste autorizada em ambiente isolado; confirmar tiles não vazios, posição, IDs de objetos e outfits correspondentes ao cliente original. Comparar movimento em tempo real com outro cliente conectado. Sem credenciais de produção em CI.
3. Investigar mapa preto: se tiles reais chegam mas framebuffer nativo permanece preto, isolar renderização; se tiles estão ausentes, investigar protocolo/decodificação antes da interface.
4. Extrair recursos autorizados e validar composição visual de um tile, personagem, roupa, montaria, monstro e efeito com referência nativa. Nenhum conteúdo de jogo gerado artificialmente.
5. Conectar controles HTML a uma interface nativa restrita, encaminhando intenções ao OTClient e ao Canary (sem simular dano, colisão ou cooldowns). Interpolação visual não altera estado de jogo. O servidor determina ataques, cadência, movimento, magias e resultados em tempo real, nunca por turnos.
6. HUD responsivo e menus sobrepostos; validar Android real, teclado e desktop. Teste multiplayer, reconexão, inventário, combate, quests e persistência.
7. Só promover a versão quando os testes de jogabilidade forem aprovados.

## Teste local

`node --test tools/ilhama-gateway/native-world.test.cjs`

Instalar o gateway conforme sua documentação, mantendo a proteção de acesso e apontando para um ambiente de teste. No navegador, o botão "Mundo nativo" é disponibilizado após instalar os recursos e iniciar o cliente. O cliente original ainda é usado para entrar e mover. A interface de diagnóstico não é o novo jogo pronto.

## Fase 2A — prova visual com recursos nativos

O adaptador lê ThingType e os IDs de sprite originais pelo OTClient fixado. Para itens estáticos de uma camada e um único padrão, chama o exportador PNG nativo e monta as imagens localmente no navegador. Não implementa LZMA nem protobuf em duplicidade. Limites: dois exports por amostra, 256 sprites por sessão, 64 KiB por PNG, chunks de 512 bytes. Os PNGs temporários são apagados. O Canvas 2D desenha apenas sprites de 32×32; itens maiores, variantes, múltiplas camadas e criaturas continuam explicitamente marcados como incompletos. Nenhuma imagem de substituição é gerada. A prova depende de teste real de login, decodificação e exportação no Android. O PixiJS final ainda não está integrado.

## Fase 2B — composição parcial a partir do código nativo

Regras verificadas no OTClient fixado: ThingType::getSpriteIndex, Item::updatePatterns, Creature::setDirection, Tile::draw e ThingType::draw. Seleção de padrões por coordenada para itens comuns estáticos; composição de camadas estáticas; sprites maiores alinhadas pelo canto inferior direito com deslocamento nativo; ordenação parcial ground/bottom/common invertido/creature/top. Criaturas estáticas de uma camada, sem addons, máscaras, montarias ou efeitos, podem usar a direção nativa. Não há animação nem substituição artificial. Elevação, ordem entre pisos, efeitos, variantes especiais, outfits coloridos e walk phases ainda não são equivalentes ao renderer original. A validação de exportação e login real segue pendente.

## Fase 2C — outfits e montarias (prova estática)

A paleta vem de getOutfitColor do OTClient, não de cores inventadas. Máscaras amarelo/vermelho/verde/azul aplicadas por multiplicação RGB aos pixels do sprite base. Seleção dos addons pelo bitmask original e montagem por direção e z-pattern nativos. Mounts de uma camada são compostos antes do rider. É uma pose parada de fase 0, não a fase real de animação; máscaras de dimensões incompatíveis e aparências com recursos não suportados continuam como marcador. A composição em Canvas ainda precisa de comparação com screenshots reais do renderer nativo. O teste Lua executa a seleção de frames com fixtures controladas; não é teste de login nem de assets reais.

## Fase 3A — bindings nativos de animação

A compilação experimental aplica um patch mínimo ao upstream fixado: reutiliza Creature::getCurrentAnimationPhase, Thing::getPatternX/Y/Z, Creature::getWalkOffset/getDrawOffset e Item::calculateAnimationPhase. O adaptador consome fases de rider e mount separadamente, variantes reais dos itens e offsets nativos, sem criar relógio de caminhada ou lógica de combate em JavaScript. A leitura diagnóstica passa a 100 ms; não equivale a FPS de jogo. A compilação anterior mantém somente a prova estática. O pipeline independente gera um artefato WASM e não promove para produção. A renderização com múltiplos pisos, ordem de criaturas em caminhada e efeitos continua incompleta. É necessário compilar, instalar o artefato em ambiente privado e validar em sessão real antes de considerar animações prontas.

## Fase 3B — efeitos e projéteis nativos

A nova compilação expõe os efeitos ativos de cada tile, a fase e o padrão obtidos do próprio Effect::draw (extraídos para um helper compartilhado) e os projéteis ativos do piso com deslocamento baseado no mesmo relógio usado por Missile::draw. O Canvas compõe os efeitos após criaturas e antes dos objetos superiores e os projéteis após os tiles. Nenhum cálculo de ataque, dano, alcance, cadência ou loot é feito pelo frontend. Limitações: leitura diagnóstica de 100 ms pode perder efeitos curtos, ainda não há textos de dano, iluminação, opacidade/shaders ou múltiplos pisos; o patch C++ precisa compilar e ser validado no cliente real. A nova build é isolada e não substitui a produção.


## Fase 3C — números de combate nativos

O adaptador lê exclusivamente os textos numéricos existentes na coleção AnimatedText do OTClient, com sua posição, RGB e progressão do relógio nativo. O helper C++ usa os parâmetros originais de deslocamento e fade; não altera o caminho de desenho original. Não deduz dano ou cura de diferenças de HP e não envia comandos ao Canary. A fonte e o posicionamento no Canvas são diagnósticos; a amostragem de 100 ms pode omitir textos breves. A validação inclui fixtures Lua/JS, mas compilação WASM, teste com recursos reais e sessão multiplayer continuam necessários.

## Teste privado antecipado

O serviço separado ilhama-native-test usa o pacote WebAssembly anterior verificado, com o bridge de diagnóstico atualizado. O endereço de login é reescrito sem alterar offsets do arquivo .data. Sem a nova compilação não há suporte aos bindings novos de animação/efeitos/textos. O teste serve para comprovar login, tiles e exportação das sprites estáticas no Android. O gateway está separado; o Canary e login existentes são compartilhados, portanto usar personagem de teste. A chave privada deve ficar apenas no ambiente Render, nunca no Git. Não promover para main nem declarar jogabilidade validada a partir do healthcheck.
