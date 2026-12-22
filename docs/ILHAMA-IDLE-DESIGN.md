# Ilhama Idle — referências funcionais e proposta inicial
Data: 22/12/2026. Síntese dos prints de referência do Huntera enviados pelo usuário. Documento de planejamento, não implementação ou aprovação de balanceamento. Identidade, artes, ícones, textos e layout final próprios do Ilhama. Não publicar os prints, dados de jogadores ou sprites de terceiros.

## Direção
MMORPG idle mobile/web, com mundo visível em pixel art e ações automáticas. TFS como base de testes; cidade central original e mapas independentes de caçada, conforme decisão posterior do usuário. Não exigir movimentação manual durante as caçadas. O servidor governa ações e progresso; o cliente exibe o estado real.

## HUD e navegação
- Retrato, nome, vocação, nível, HP, MP, XP, stamina, capacidade, equipamentos, gold e Ilhama Coins.
- Retrato: HUD compacto no topo, mapa ao centro, ações sobre o mapa, chat recolhível e quatro abas inferiores (Inventário, Caçar, Loja, Mais).
- Paisagem: HUD à esquerda, atalhos superiores, mapa central, painel de ações expansível à direita e atalhos inferiores. Adaptar por CSS, sem reiniciar sessão ao girar a tela.
- Nomes e barras dos personagens e criaturas; câmera acompanha o personagem. Dados de teste claramente identificados.
- Cidade: circulação de jogadores e NPCs; acesso a serviços e seleção de aventura. Em caça, painel de XP/h, saldo/h, saldo acumulado, duração, criaturas derrotadas e estimativa de próximo nível. Evitar projeções enganosas quando a amostra for pequena.

## Fluxo de caça
Cidade → catálogo de regiões → detalhes/preparação → tamanho do grupo de criaturas (cauteloso, ousado, agressivo como referências funcionais) → iniciar solo ou abrir sala → deslocamento automático ao portal com opção de cancelar → caça automática → saída/retorno → relatório.
- Catálogo com busca, favoritos, último local, roteiros, salas, grupos; requisitos por região e melhores resultados pessoais.
- Preparação com criaturas, loot possível, risco, requisitos e estratégia; níveis e quantidades devem ser definidos no Ilhama.
- Estados explícitos: cidade, preparação, deslocamento, caçada, retorno. Não permitir duas aventuras simultâneas.
- Menu contextual de caça: barra de ações, bestiário, detalhes, analisador, loot da sessão, trocar caçada, condições de saída, sair. Em cidade, opções de iniciar.
- Roteiros e grupos ficam para fase posterior. A continuidade com cliente fechado segue a regra aprovada Free/Premium ao final deste documento; demais limites ainda dependem de definição.

## Action Bar
- Slots configuráveis, ícone, ativação, cooldown e indicador de recurso insuficiente; expansão sem bloquear a visualização do mapa.
- Editor de ações: categorias magias, runas, itens; pesquisa, ações bloqueadas por nível/vocação, descrição, custo, intervalo e prévia do efeito quando disponível.
- Regras propostas: HP/MP abaixo de limite, alvo próprio/aliado, quantidade de criaturas próximas, lista de criaturas a ignorar. Permitir configurar prioridade, habilitar/desabilitar, salvar e cancelar.
- Motor no servidor valida requisitos, cooldown compartilhado/individual, mana, custos e inventário; regras de cura prioritárias são proposta para testes, não valores finais.
- Não copiar nomes ou números de balanceamento do jogo de referência.

## Demais módulos observados
Inventário/equipamentos/mochila/capacidade/imbuements; loja NPC e premium separadas; leilão; enciclopédia com catálogo, bestiário, bosses e auto-loot; aventuras (caçadas, bosses, missões, arena, torre, treino online/offline); histórico de mortes, forja, proteções, proficiência e árvore de talentos; amigos, guildas, ranking e chat. A implementação deve ser incremental; comércio real e monetização não fazem parte do primeiro protótipo.

## Primeiro protótipo navegável
1. Shell responsivo em retrato e paisagem, HUD e mapa de laboratório/arte original, navegação e chat recolhível.
2. Catálogo e preparação de caçadas, fluxo de ida/retorno e painel da sessão com estados demonstrativos claramente rotulados.
3. Editor de ações com regras persistentes de demonstração e cooldowns simulados, sem fingir integração TFS.
4. Integração com autenticação e estado autoritativo de personagem/caçada na engine; validar em ambiente isolado antes de publicar.
5. Inventário e demais módulos.

## Referências ainda úteis
Prints do analisador de caçada, loot da sessão, condições de saída, detalhes de caçada e atributos/habilidades do personagem. Detalhes de equipamento e criação de personagem/vocação completariam a fase de inventário e cadastro. Não são bloqueadores da interface inicial.

## Estado técnico
O TFS de referência e seu leitor experimental passaram pelos testes de laboratório, com MariaDB e consulta HTTP. O mapa global real ainda não foi inicializado. Render permanece suspenso. Este documento não muda código de jogo, dados ou hospedagem.

## Complemento de referências — analisador, loot e controle da caçada
22/12/2026. Descrição funcional dos prints; valores e aparência não são especificações finais.
- Analisador: duração, estimativa do próximo nível, abas sessão/dano recebido/dano causado, abates, XP, gold, gastos, saldo, métricas por hora (XP efetiva/bruta), suprimentos, equipamentos consumidos e loot discriminados por quantidade e valor. Definir avaliação do loot e custos sem dupla contabilização. Reset de métricas não altera recompensas reais; opacidade opcional.
- Detalhes: região, favorito, recordes pessoais de XP/h e saldo/h, criaturas e descrição.
- Bestiário flutuante: acompanhamento de criaturas selecionadas e progresso individual, sem sair do mapa.
- Action Bar: conjuntos de ações, alvo/seguir líder, postura, distância em SQM, kite, prioridade reordenável, condições por ação (sempre, quantidade de alvos, HP/MP). Editor de magias, runas e itens com custo, cooldown, requisitos e alvo. Motor autoritativo no servidor.
- Loot da sessão: grade de itens e quantidades, coleta individual. A referência indica expiração de 15 minutos; prazo do Ilhama ainda não definido. Resgate atômico no servidor, validar propriedade, capacidade e evitar duplicação.
- Em paisagem, painel de ações expansível à direita, HUD à esquerda, mapa ao centro, atalhos inferiores e chat compacto; em retrato, HUD superior e ações sobre o mapa.
- Pendências de referência: condições de saída, atributos, grupos, detalhes de equipamento e criação de personagem.

## Ordem de coleta de referências escolhida pelo usuário
A partir de agora, seguir a ordem de navegação da interface, começando pela mochila no canto inferior esquerdo e seu Depot (depósito). Registrar cada tela e suas interações antes de implementar. Depósito e inventário devem ser módulos distintos, com movimentação de itens validada pelo servidor. Regras de acesso, categorias, limites e funções específicas serão detalhadas conforme os prints. Não alterar engine, mapa, banco ou hospedagem nesta etapa.

## Inventário — referências por ordem de navegação (22/12/2026)
Os prints do menu inferior esquerdo mostram esta sequência: Depot, Forja, Imbuements, Despachar loot, Blessings, Natal (evento sazonal), Mochila. São referências funcionais, não uma obrigação de copiar nomenclatura, ícones, valores ou eventos.

### Depot
- Duas abas: Armazém e Baú da conta. Armazém com categorias horizontais de itens, busca, ordenação, grade de slots e quantidades.
- Bolsa e mochila visíveis na mesma tela para transferências.
- Baú da conta compartilhado entre personagens da mesma conta; slots disponíveis e bloqueados, expansão, saldo de gold com limite, depósito e retirada. A referência mostra quatro slots iniciais, expansão por gold e capacidade de gold ampliável. Valores próprios do Ilhama ainda a definir.
- Transferência por toque ou arrastar, conforme referência. Proposta técnica: validar propriedade, acesso ao depósito, pilhas, capacidade, saldo e concorrência no servidor, preservando identificadores únicos e atributos de itens. Não duplicar itens.

### Forja
- Quatro abas: Fusão, Transferência, Conversão, Histórico.
- Fusão: lista de itens elegíveis agrupados por tipo/classe/tier e quantidade; selecionar duas cópias do mesmo tipo e tier; prévia do nível seguinte.
- Transferência: doador tier 2+ e receptor tier 0 da mesma classe na referência; doador consumido e receptor recebe tier do doador menos um, com custo em gold. Exibir claramente itens consumidos e resultado antes de confirmar.
- Conversão: recursos de forja em etapas, conversão automática opcional, expansão de limite e saldos; histórico datado de operações e custos.
- Regras finais, nomes, taxas e custos do Ilhama pendentes. Operações atômicas e confirmação antes de consumir itens. Sem compras com dinheiro real no protótipo.

### Imbuements (encantamentos)
- Santuário acessado pelo menu de inventário. Saldo de gold no cabeçalho, lista de equipamentos elegíveis com ícone, tier do item quando aplicável, status equipado e slots vazios/ocupados; referência mostra arma, armadura, botas e mochila.
- Fluxo: escolher equipamento → escolher slot → escolher grau (Basic, Intricate, Powerful) → escolher efeito compatível. Navegação de volta aos equipamentos e fechamento do painel.
- Efeitos da referência, em % do grau básico/intermediário/poderoso:
  - Arma: conversão de dano físico em fogo, terra, gelo, energia ou morte: 10/25/50.
  - Recuperação de HP a partir do dano causado: 5/10/25.
  - Recuperação de MP a partir do dano causado: 3/5/8.
  - Crítico: opção visível parcialmente; valores não demonstrados.
  - Armadura: recuperação de HP 5/10/25; resistência a dano de morte 2/5/10; resistência a terra, fogo, gelo, energia e sagrado 3/8/15.
- Esses percentuais são observações do jogo de referência, não balanceamento aprovado para o Ilhama.
- Diferenciar classe de efeito e grau de encantamento do tier da forja. Catálogo por tipo de equipamento/slot. Proposta técnica: efeito, materiais, custo, duração, restrições de acumulação, confirmação, remoção/renovação e histórico; validar tudo no servidor. Custos, materiais, duração e tela de confirmação não estão demonstrados nestes sete prints; ficam pendentes.
- Próxima referência na ordem: Despachar loot. Depois Blessings, evento sazonal (opcional) e Mochila. 

### Despachar loot — durante a hunt
- Conforme explicado pelo usuário, o despacho permite liberar espaço da mochila durante uma caçada, inclusive quando ela lota, sem precisar interromper a hunt para ir à cidade. Prever acionamento automático configurável além do despacho manual; o gatilho exato, permissões e custos no Ilhama ainda serão definidos.
- Tela de referência: lista de itens atualmente na mochila, agrupados com ícone, nome, quantidade, valor unitário e total de venda quando aplicável. Cada item tem opções Vender, Depot e Guild, conforme disponibilidade, ou fica desmarcado. Tocar no item alterna entre destinos possíveis, depois desmarca; também é possível selecionar o destino diretamente. Só itens marcados são despachados e as preferências permanecem salvas.
- Rodapé com quantidade total marcada, gold e confirmação/cancelamento. O print mostra um exemplo de 110 itens e 2.990 gp; não assumir se todo o valor é tarifa ou receita sem verificar. Na implementação, discriminar receita de venda, eventual tarifa e saldo líquido antes de confirmar.
- Proposta Ilhama: política por item (não despachar, vender, enviar ao armazém, enviar ao depósito da guilda); executar quando mochila atingir limite configurável de slots/capacidade, respeitando permissões e espaço no destino. Itens não marcados permanecem, equipamentos em uso não entram no despacho. Caso não seja possível liberar espaço, avisar e aplicar condição de saída definida pelo jogador.
- Servidor realiza transferências/vendas atomicamente, com idempotência, verificação de propriedade, quantidade, saldo, preços e capacidade; registrar resultados no analisador de caça sem duplicar gold ou loot. Não presumir que guilda/automação completa já existem.
- Próxima referência na ordem do menu: Blessings (bênçãos).

### Blessings (bênçãos)
- Menu Inventário → Blessings abre o painel do templo. Referência mostra contador 5/5, cinco bênçãos principais ativas (indicadores de confirmação) e duas adicionais bloqueadas por uma missão. Nomes, requisitos e quantidade final do Ilhama ainda serão definidos.
- Cada bênção principal anuncia redução de 8% da perda de experiência, habilidade e nível mágico na próxima morte do personagem. Esse é um valor observado, não balanceamento aprovado; a regra de acumulação e eventual proteção de equipamentos não são demonstradas por completo.
- Opções independentes: comprar automaticamente e pedir confirmação para entrar numa hunt sem bênçãos. Saldo em Gold, estado protegido e atalho para a loja. A referência também mostra compra remota na loja por moedas premium (4 por bênção) e indicação de bênção já adquirida. Não implementar monetização real nesta fase; valores, moedas e condições de compra do Ilhama permanecem em aberto.
- Proposta técnica: armazenar bênçãos por personagem, validar desbloqueios e saldo no servidor; aplicar e consumir proteção conforme regras definidas na derrota, registrar perda efetiva e proteção utilizada no histórico. Compra automática opcional, com custo informado e sem duplicação; quando não puder renovar, avisar e respeitar configuração de entrada na caça. Não cobrar nem alterar saldo sem ação/autorização configurada pelo jogador.
- Próximas referências do menu: evento sazonal (opcional) e Mochila.

### Mochila / Inventário
- Tela principal de inventário acessada pelo menu inferior esquerdo → Mochila. Cabeçalho com título e fechar; barra inferior de navegação permanece disponível.
- Parte superior dividida em Equipamentos e Imbuements. Disposição de equipamentos em três colunas: amuleto, arma e anel à esquerda; capacete, armadura, calça e botas no centro; mochila, escudo e um slot adicional à direita. A função exata do slot adicional e do botão AUTO abaixo dele não foi confirmada pelo print.
- Ícones dos equipamentos mostram tier quando aplicável e pequenas barras de estado/carga em alguns itens. Não assumir que representam durabilidade sem confirmar. Painel de imbuements mostra equipamentos compatíveis e respectivos slots de encantamento, com opção Destacar.
- Barra de capacidade em oz separa equipamento de armazenamento. Distinguir peso carregado, capacidade máxima e capacidade restante no Ilhama; o significado exato do número da referência ainda precisa ser confirmado.
- Bolsa separada com 10 slots visíveis na referência; mochila com grade responsiva de itens, quantidades por pilha, slots vazios e marcadores de canto dourado em determinados itens. A relação dos marcadores com o despacho de loot é uma hipótese a confirmar. Saldo de Gold no rodapé.
- Proposta Ilhama: tocar para abrir detalhes do item e ações compatíveis (equipar/desequipar, mover, usar, dividir pilha, configurar destino); arrastar como alternativa quando conveniente. Validar peso, espaço, requisitos, identidade e propriedade no servidor; manter inventário sincronizado com depot, loot, forja e encantamentos. Número de slots, tipos de bolsa e comportamento AUTO ainda não definidos.
- Estado da coleta: Depot, Forja, Imbuements, Despachar loot, Blessings e Mochila documentados. Evento sazonal de Natal deixado como opcional, sem detalhamento. Próxima aba inferior na ordem: Caçar. Aproveitar as referências de aventuras e combate já registradas, complementando as telas restantes.

## Caçar — revisão do catálogo, roteiros e grupos
22/12/2026. Referência funcional dos seis prints recebidos.
- Navegação Aventuras: Caçadas, Bosses, Quests, Arena, Torre e Treino. Em Caçadas: Catálogo, Favoritos, Roteiro, Encontrar time e Salas abertas.
- Catálogo em grade de duas colunas no retrato, com busca, atalho para última caçada, total de regiões disponíveis, criatura(s), estrela de favorito e recordes pessoais de XP/h e saldo Gold/h; indicar ausência de recorde e distinguir lucro de prejuízo. A referência mostra 111 regiões, não uma meta obrigatória do Ilhama.
- Favoritos: lista filtrável das regiões marcadas; estado vazio com botão para voltar ao catálogo. Persistir por personagem como proposta.
- Roteiro: referência exige entre 5 e 10 regiões, em sequência numerada, cada qual com intensidade independente (cautelosa, ousada ou agressiva) e opção de remover. O personagem percorre uma volta completa em cada região, passa à seguinte e repete o ciclo até encerrar. Contador e botão iniciar. Limites e definição de volta no Ilhama ainda a validar; prever interrupção segura e condições de saída.
- Encontrar time: fila automática com escolha entre time completo (uma de cada vocação, partida automática explicitamente informada) ou formação flexível (confirmação antes de partir). Preferência de despesas: ratear, cada um paga seus custos, ou indiferente; ratear somente com concordância de todos. Selecionar uma ou mais regiões aceitas com busca por local/criatura, resumo das escolhas e entrar na fila.
- Salas abertas: lista de salas públicas elegíveis, criatura/região, intensidade, ocupação (referência até quatro participantes), anfitrião, vocação, faixa de níveis e botão entrar. Abrir sala pela preparação da caçada.
- Dentro da sala: região, visibilidade, anfitrião, vagas, configurações, consulta de monstros/loot, integrantes com vocação e nível, estado pronto/preparando, contador de prontos, lugares vazios, conversa do grupo, botão Pronto e opção sair. Não confundir a sala manual com a fila automática. Condições de início pelo anfitrião e opções privadas ainda não demonstradas.
- Proposta técnica: fila e sala no servidor, validar compatibilidade de vocação/nível/região, disponibilidade e concordância de custos, ingresso atômico sem ultrapassar vagas, saída/cancelamento e desconexão. Não iniciar duas aventuras simultaneamente. Chat de grupo com moderação, denúncia e bloqueio. Identidade e parâmetros próprios; não reproduzir nomes de jogadores, artes nem prints no repositório.
- Referência ainda pendente: condições de saída automática; detalhes das configurações de sala e roteiros de bosses podem ser complementados se desejado. Nenhum código de jogo foi alterado nesta atualização.

### Bosses — revisão das referências
- Aventuras → Bosses: três subcategorias visíveis (Bosses diários, Invasões e Recompensas). Lista de bosses com ícone, estado de acesso e quantidade de salas; destaque diário com contador de tempo e botão para abrir detalhes.
- Atalhos para salas de roteiros, criar roteiro de bosses e Bosstiary. A existência dos atalhos foi observada; suas regras internas ainda não foram demonstradas.
- Detalhes: nome/ícone, estado liberado ou bloqueado, tempo restante quando aplicável, nível mínimo versus nível atual, stamina necessária, disponibilidade de entrada diária, requisitos de abates por criatura com progresso individual, modalidade solo/grupo e prévia de loot.
- Exemplo observado no print: nível mínimo 250, 10 minutos de stamina e dois requisitos de 2.500 abates. São parâmetros de referência, não valores aprovados para Ilhama. O efeito preciso do destaque diário também não foi demonstrado.
- Lista de recompensas possíveis em grade com ícones e nomes. Não confundir prévia de loot com recompensa já adquirida.
- Lista de salas abertas, estado vazio, opção de sala privada apenas por convite, botão abrir sala desabilitado quando requisitos não atendidos.
- Proposta técnica: validar requisitos, stamina, entrada/cooldown diário e disponibilidade de grupo no servidor; controlar convites e vagas; registrar conclusão, recompensas e progresso do bestiário de bosses de forma idempotente. Regras de reset, distribuição de loot, bônus diário, invasões e resgate de recompensas permanecem a definir. Não copiar nomes, artes ou balanceamento do Huntera.
- Próximas referências: abas Invasões e Recompensas, se disponíveis; depois Quests. Nenhum código de jogo ou hospedagem alterados.

### Quests — revisão das referências
- Catálogo de quests com ícone, nome, requisitos (nível ou abates de criaturas), quantidade de missões concluídas, barra de progresso e número de salas abertas.
- Detalhes da quest: descrição, nível requerido, lista de missões individuais e prévia das recompensas. Uma quest pode conter uma ou várias missões.
- Ao selecionar uma missão, exibir objetivo, salas abertas e opção de abrir uma sala pública ou privada por convite.
- Recompensas: distinguir recompensas garantidas (incluindo visuais/outfits quando aplicável) de uma recompensa a escolher entre várias alternativas. A forma exata de escolha/resgate ainda precisa ser confirmada.
- Sala da missão: anfitrião, participantes, vocação, nível, estado de prontidão, vagas, contador de prontos, convite pelo nome do personagem e botão começar. A referência mostra seletores separados de conjuntos da Action Bar para o percurso (Run) e o boss, com opção de manter a barra atual. Não confundir esses conjuntos com as regras de uma caçada comum.
- Proposta Ilhama: missões encadeadas, progresso persistente por personagem, requisitos verificados no servidor, controle de acesso e prontidão das salas, recompensas entregues uma única vez conforme as regras de cada missão. Nomes, nível, abates, quantidade de vagas, possibilidade de repetir e balanceamento ainda a definir. Não reproduzir nomes de quests, artes, jogadores ou textos originais da referência.
- Próxima referência na ordem: Arena. Registro documental, sem implementação.

### Arena — revisão das referências
- Catálogo de arenas com dificuldade progressiva, nível recomendado, taxa de entrada em Gold e indicador de conclusão.
- Detalhes: descrição, nível recomendado, quantidade de bosses, taxa de entrada e limite de tempo por boss. Exemplo da primeira arena da referência: nível recomendado 30, dez bosses em sequência, 1.000 gp e cinco minutos por boss. Valores não aprovados para Ilhama.
- Escada de adversários numerados, com ícones e nomes, e mesa do vencedor com prévia dos itens. A referência distingue recompensa já recebida; repetir uma arena concluída não concede nova recompensa, mas continua cobrando a taxa.
- Proposta: progresso e recompensas por personagem, validação de entrada e custos pelo servidor, controle de tempo e avanço das etapas, concessão única de recompensa. Definir regras de derrota, interrupção, repetição e escolha do prêmio. Identidade e balanceamento próprios.

### Torre — referências iniciais
- Conforme o print anterior da Torre Arcana: desafio por andares com ondas progressivamente mais fortes e boss a cada dez andares.
- Interface com andar atual, barra de progresso até o próximo baú, indicador de recorde/progresso, linha vertical de andares, botão de resgatar recompensas pendentes e botão enfrentar o andar atual.
- A referência mostra contador 20/20 ao lado da entrada; significado e regra de renovação não confirmados. Outra aventura ativa bloqueia o início do desafio.
- Proposta Ilhama: salvar progresso por personagem, avanço por conclusão de andar, recompensas de marcos com resgate único, validar acesso e impedir aventuras simultâneas. Definir ondas, número de andares, frequência dos bosses, recompensas e eventuais limites de tentativas. Não assumir os parâmetros da referência como definitivos.
- Os dois prints adicionais enviados após Arena ainda não puderam ser inspecionados; este registro se baseia no print anterior da Torre já visível na conversa. Complementar quando acessíveis.
- Próxima aba na ordem: Treino. Registro documental; nenhum código de jogo, banco ou hospedagem modificado.

### Treino — revisão das referências
- Aventuras → Treino: seleção de habilidade (espada, machado, clava, distância, escudo e nível mágico). Separar treino com equipamento de exercício, treino online em boneco básico e treino offline.
- Treino com equipamento: item compatível com a habilidade e, quando aplicável, vocação; acesso ao pátio/boneco da cidade, consumo de cargas e progresso. Atalhos para loja da cidade (Gold) e loja de treino. A referência mostra produtos com 500, 1.800 e 14.400 cargas; preços observados em moeda virtual: 25, 90 e 720 respectivamente. A versão de 14.400 equivale a oito de 1.800 no mesmo espaço. Não são preços ou parâmetros aprovados para o Ilhama; não implementar compra com dinheiro real nesta fase.
- Catálogo de exercícios: espada, machado, clava, arco, escudo, rod para druid e wand para sorcerer, conforme habilidade/vocação. Detalhes do produto mostram ícone ampliado, descrição, cargas, preço e botão comprar.
- Treino online básico: referência indica dobro do ritmo de golpes da hunt, enquanto conectado; botão iniciar independente do treino com equipamento. Treino offline: selecionar habilidade, metade do ritmo online, máximo de 12 horas por sessão na referência. Esses ritmos e limites não são definitivos. Não exigir acesso diário nem incentivar permanência prolongada conectada no Ilhama.
- Opção de treino automático após dois minutos de inatividade na cidade: na referência, personagem vai ao boneco e utiliza primeiro equipamento de treino da mochila, consumindo cargas; atividade do usuário reinicia contador. Proposta Ilhama: opção desativada inicialmente, escolha explícita do equipamento, aviso de consumo, cancelamento e limite de sessão configurável. Não consumir cargas ou moedas sem autorização.
- Servidor registra sessão, habilidade, tempo decorrido, cargas e ganho de progresso, impede treino e aventura simultâneos, valida requisitos e encerra quando limite/cargas forem atingidos. Reconexão idempotente e progresso offline calculado com limite e relógio do servidor. Regras e nomes próprios.
- Cinco prints de treino inspecionados. Referências principais das seis abas de Aventuras documentadas. Condições de saída de hunt e detalhes de invasões/recompensas de bosses seguem pendentes, sem bloquear revisão da Loja. Nenhuma implementação ou alteração de hospedagem.

## Loja — revisão das dez referências (22/12/2026)
- Painel com seletor de modalidade de comércio, saldo de Gold e moedas virtuais, indicadores de recursos/tempo, seletor de categoria, busca e lista de produtos. Cada produto apresenta ícone, nome, descrição, preço e estado de aquisição quando aplicável. Detalhes e confirmação de compra conforme referência anterior de equipamento de treino.
- Categorias observadas, em ordem: Promoções, Pacotes Iniciais, Tempo de Premium, Treino, Valiosos, Outfits, Montarias, Caçada, Blessings, Services, Natal e Suas compras. As duas últimas constam no seletor; telas internas não demonstradas neste lote.
- Promoções: referência mostra ofertas agrupadas por cosméticos e montarias, preços original e reduzido, percentual e prazo. Para Ilhama, apresentar preços claros, sem pressão para gastar; não reproduzir estratégias de urgência ou incentivos de compra.
- Pacotes iniciais: agrupamento de tempo premium, equipamento de exercício à escolha e recursos de caça. Composição completa de cada pacote não visível. Proposta: kits iniciais acessíveis por progresso no jogo.
- Premium: referência apresenta opções de 7, 30, 90 e 360 dias, para a conta, com benefícios anunciados de XP, segundo slot de Prey, outfits, treino offline, analisador, despacho durante caça e sessões sem limite. Registrar os demais benefícios e preços como observação, não aprovação. A regra de continuidade da Hunt com cliente fechado foi aprovada separadamente (ver seção ao final). Não implementar pagamento real nesta fase.
- Treino: catálogo e cargas já detalhados na seção Treino; reutilizar a mesma definição de item e regras de elegibilidade.
- Valiosos (categoria da loja): referência mostra Gold Token negociável internamente e utilizável como alternativa a materiais de imbuements. Não confundir com a modalidade de comércio Valiosos (mercador). Conversões e regras próprias pendentes, sem saque em dinheiro real.
- Outfits: visuais permanentes com addons na referência; guarda-roupa e estado de aquisição. Montarias: coleção cosmética; a referência informa bônus uniforme de +10 de velocidade, não um valor aprovado. Prévia e equipar por personagem; escopo de aquisição conta/personagem ainda a definir.
- Caçada: referência mostra recursos de Prey para escolher criatura, manter ou alterar bônus, slot permanente adicional e pergaminho de experiência temporário cujo tempo pausa na cidade. O exemplo do pergaminho anuncia +50% por uma hora de caça. Não aprovar números nem implementar rerolls pagos; proposta de escolhas determinísticas com recursos obtidos no jogo. Prey será detalhado no menu Mais.
- Blessings: catálogo remoto com indicação de proteção já adquirida ou requisito de missão; integrar ao módulo Templo já documentado.
- Services: referência mostra serviço de mudança de nome, utilizado pela lista de personagens. Proposta técnica: nome único, validação e moderação, confirmação, preservar ID estável e vínculos do personagem.
- Natal: categoria sazonal opcional, adiada. Suas compras: histórico indicado no seletor, conteúdo ainda não demonstrado. Proposta: recibos de operações virtuais com data, item, quantidade e saldo.
- Arquitetura proposta: catálogo central versionado, regras de elegibilidade e escopo de aquisição, validação de saldo, capacidade e propriedade no servidor, entrega atômica idempotente e histórico. Protótipo somente com moeda de teste, sem pagamentos reais, compras aleatórias pagas ou conversão para dinheiro real.
- Próximas referências: modalidades NPC, Valiosos e Leilão (já há prints iniciais, mas revisão detalhada pode complementar), depois menu Mais. Registro documental; sem alterações na engine, banco ou hospedagem.

### Ilhama Coins — referência de aquisição
- Os quatro prints mostram um fluxo separado, acessado pelo botão de adição de moedas da loja, com três etapas: termos, seleção de pacote e pagamento. A última etapa não foi demonstrada.
- Termos: informações sobre uso exclusivo das moedas no jogo, segurança da conta, políticas e opção de aceitar ou recusar. O Ilhama deverá ter seus próprios termos, sujeitos a revisão jurídica antes de qualquer atividade comercial; não copiar as cláusulas do jogo de referência nem presumir que chamar uma compra de contribuição altera obrigações legais.
- Pacotes: grade de quantidades com preço explícito, seleção e botão continuar. A referência exibe oito pacotes e meios de pagamento distintos. Não adotar os preços ou meios de pagamento como decisões do Ilhama.
- Proposta para a fase inicial: saldo virtual de teste, histórico de créditos e gastos, prévia de quantidade e confirmação de operações, sem cobrança ou integração financeira. Moeda restrita ao jogo, sem saque, negociação externa ou conversão em dinheiro real. Qualquer eventual monetização exigirá avaliação posterior, proteção de menores, autorização adequada, limites de gastos, transparência e revisão jurídica.
- Não publicar imagens, endereços de e-mail, dados de conta ou textos legais de terceiros. Nenhum pagamento, checkout real ou alteração de saldo foi realizado. Próxima referência: NPC, Valiosos e Leilão.

### Comércio NPC — compra e venda
- Cinco prints complementam a modalidade NPC do seletor de comércio. Cabeçalho com saldos, abas Comprar e Vender, filtros horizontais por categoria, busca e grade de itens com seleção destacada.
- Comprar: catálogo de mercadorias do comerciante, incluindo equipamentos, consumíveis conforme categoria e itens de exercício compráveis com Gold. Vender: itens negociáveis que o personagem possui, com quantidades disponíveis. Marcadores dourados em alguns ícones: significado exato não confirmado.
- Ao selecionar item, painel inferior mostra categoria, nome, prévia ampliada, preço unitário em Gold, quantidade possuída quando aplicável, controle de quantidade por slider, botões menos/mais e valor total atualizado; botão Comprar ou Vender. Exemplos observados: 11 espadas curtas a 10 gp somam 110 gp; armadura a 1.200 gp; equipamento de exercício prolongado a 10 milhões de gp. Valores de referência, não preços aprovados para o Ilhama.
- A referência anterior indica consulta em modo somente leitura durante a caça e negociação na cidade. Despacho de loot é uma operação separada, sujeita a regras próprias.
- Proposta técnica: catálogo e preços autoritativos no servidor, validação de acesso à cidade, disponibilidade, quantidade inteira positiva, Gold, capacidade e propriedade; impedir venda acidental de equipamento em uso ou protegido, preservar atributos individuais de itens e atualizar inventário e saldo atomicamente, sem duplicação. Mostrar preço total antes da confirmação. Integrar ao histórico econômico e regras do despacho.
- Não publicar sprites ou prints de terceiros. Nenhum código de jogo alterado. Próxima modalidade: Valiosos (mercador), depois Leilão.

### Comércio Valiosos — troca por recursos especiais
- Três prints complementam a modalidade Valiosos do seletor de comércio, distinta da categoria Valiosos da loja de Coins e do NPC comum.
- Catálogo em grade com filtros horizontais por categoria e busca. Seleção destaca o item e abre painel inferior com categoria, nome, prévia ampliada, recurso exigido, custo unitário, quantidade (slider e botões menos/mais), custo total e botão Comprar.
- A aquisição utiliza itens/moedas especiais do jogo em vez de Gold. A referência mostra armas por 250 Silver Tokens e uma armadura por 100 Silver Tokens; valores apenas observados, não aprovados para Ilhama. Rodapé com inventário de diferentes recursos e respectivas quantidades. Origem e regras específicas de todos os recursos não demonstradas.
- Itens indisponíveis aparecem escurecidos; botão de compra desabilitado quando o jogador não possui recursos suficientes. Referência anterior indica consulta durante a caça e negociação na cidade.
- Proposta Ilhama: recursos especiais obtidos por atividades do jogo, catálogo próprio de trocas e equipamentos, requisito e custo claros, verificação de saldo de materiais e capacidade pelo servidor, consumo e entrega atômicos, histórico e proteção contra duplicação. Definir obtenção, preços, limites e elegibilidade posteriormente. Não vincular recursos a dinheiro real nesta fase.
- Próxima modalidade: Leilão. Registro documental, sem alterações no código ou hospedagem.

### Leilão — mercado entre jogadores
- Sete prints complementam a modalidade Leilão. Trata-se de mercado de ofertas a preço definido, não de disputa por lances. Catálogo com busca, categorias com contagem, filtros Todos os itens / Itens que você tem / Ofertas de venda / Ordens de compra, ordenação por nome ou nível. Cada variante de tier é negociada separadamente; exibir ícone, nome, tier e nível requerido.
- Detalhes do item: quantidade possuída, contador de ofertas ativas (limite de 20 na referência), abas Ofertas, Minhas ofertas e Histórico. Livro de ofertas separado em ordens de compra e ofertas de venda, com comprador/vendedor (nome ou anônimo), quantidade, preço unitário, total e ação de negociação. Ordens de compra em preço decrescente e ofertas de venda em preço crescente nos exemplos. Criar ordem de compra ou oferta de venda; aceitar uma oferta existente. Não assumir regras de preenchimento parcial, prazo, taxas ou anonimato além do observado.
- Minhas ofertas: lista de operações abertas com tipo, item, quantidade, preço unitário e coluna de término parcialmente visível. Histórico: data, resultado, item e quantidade; mostra negociações de vários itens mesmo quando um item específico está selecionado. Proposta: permitir cancelar ofertas próprias, mostrar prazo, taxas e saldo líquido antes da confirmação, histórico completo e estado de execução.
- A referência também oferece troca de moedas virtuais por Gold no mesmo livro de ofertas. Para o protótipo do Ilhama, somente ativos fictícios obtidos dentro do jogo, sem pagamentos reais, saque ou negociação externa; eventual integração de Coins fica sujeita a decisão posterior.
- Proposta técnica: reservar Gold em ordens de compra e itens em ofertas de venda, validar propriedade e variante do item, executar trocas atomicamente com controle de concorrência e idempotência, devolver reservas não usadas ao cancelar/expirar, evitar duplicação e registrar trilha de auditoria. Limites, taxas, duração, liquidação parcial e destino dos itens comprados a definir. Não presumir que já estejam implementados.
- Não reproduzir nomes de jogadores, saldos pessoais, sprites ou imagens de terceiros. Referências principais de comércio concluídas (Loja, Coins, NPC, Valiosos e Leilão). Próximo botão inferior: Mais, iniciando por Personagem. Registro documental apenas.

### RMT — referência de comércio com dinheiro real (fora do escopo inicial)
- Nove prints mostram uma modalidade distinta do leilão interno: RMT (Real Money Trading), com abas Ofertas, Gold, Vender, Minhas ofertas, Histórico e configurações de recebimento.
- Interface observada: catálogo com busca e categorias, lista de itens à esquerda, cartões de ofertas à direita, identificação do item e vendedor, valores e confirmação prévia da compra. A referência exibe opções em Coins, reais via PIX e ativos digitais; também apresenta cadastro de recebimento, limite de anúncios e informação sobre taxas.
- A existência dessas telas não comprova funcionamento, elegibilidade, condições legais ou segurança das transações. Não reproduzir dados pessoais, formulários de identificação financeira, preços, imagens ou nomes de jogadores.
- Escopo Ilhama: registrar RMT exclusivamente como referência de produto, separado do mercado interno. Não implementar nem ativar pagamentos reais, carteiras digitais, saques, cadastro financeiro ou conversão de ativos do jogo em dinheiro. Qualquer reconsideração futura exigirá avaliação jurídica, de privacidade, segurança, proteção de menores e conformidade com prestadores de pagamento por responsáveis habilitados.
- O protótipo permanece restrito ao comércio de ativos fictícios com moeda exclusivamente interna, sem valor resgatável. Registro documental apenas, sem mudanças no código, banco ou hospedagem.

### Mais — Personagem e Outfit (7 prints)
**Personagem — painel consolidado de atributos**
- Cabeçalho com retrato do personagem (incluindo montaria quando em uso), nome, nível, vocação, vida e mana máximas, velocidade e capacidade de carga em oz.
- Atributos e skills: Fist, Club, Sword, Axe, Distance, Shielding e Magic Level. Cada linha tem ícone, nível base, bônus adicional destacado separadamente quando presente, percentual de progresso e barra para o próximo nível.
- Progresso no Bestiary: entradas concluídas/total, percentual e bônus de experiência, dano e loot de boss.
- Ofensiva: intervalo de dano, chance crítica, recuperação de vida e mana por dano (leech), bônus de tier e Bestiary. Defensiva: armadura e defesa.
- Forja: indicadores percentuais Onslaught, Ruse, Momentum e Transcendence; os prints não estabelecem as fórmulas desses efeitos.
- Proteções separadas por físico, fogo, gelo, terra, energia, morte e sagrado. Bônus de loot de boss discriminado por Bestiary, eventos, transmissão e seguidor na Twitch, com total; integrações externas são apenas observação, não requisito aprovado.
- Proposta técnica: calcular atributos efetivos no servidor a partir de vocação, nível, skills, equipamentos, forja, imbuements, proficiência e outros bônus aplicáveis; usar os mesmos resultados no combate e na interface. Fórmulas, regras de combinação, limites e balanceamento do Ilhama a definir. Não copiar valores de um personagem da referência como padrão.

**Outfit — guarda-roupa e montarias**
- Menu de personalização com abas Outfits e Montarias, campo de busca, filtro de adquiridos, catálogo em grade, opção de modelo masculino/feminino na aba de roupas e indicação de itens disponíveis na loja ou por gold.
- Prévia ampliada do personagem com roupa e montaria selecionadas, botão de girar a visualização, opção de usar/desusar montaria (inclui A Pé), dois controles de addons marcados Em breve na referência.
- Quatro canais de cor independentes: Cabeça, Corpo, Pernas e Pés; cada canal tem amostra da cor atual e usa uma paleta em grade. A cor selecionada é destacada e a prévia reflete a combinação. Rodapé mostra outfit e montaria em seleção, com botão Salvar.
- Na referência, todas as montarias concedem +10 de velocidade, diferenciando-se visualmente. Há uma opção de aquisição por gold (Donkey, 25.000 gp no print) e outras pela loja. Esses números são observações, não balanceamento aprovado do Ilhama.
- Proposta: manter cosméticos independentes dos equipamentos de combate; usar arte própria e máscaras de cor por região do sprite, com composição da montaria e orientação na prévia. Salvar no personagem apenas escolhas autorizadas pela coleção/desbloqueios, validar no servidor, permitir voltar sem alterar a aparência. Definir posteriormente bônus de montaria, formas de aquisição, addons e paleta.
- Registro documental de design; sem copiar sprites, textos descritivos ou dados pessoais dos jogadores e sem alterar código, banco ou hospedagem.

### Mais — Proficiência de armas (2 prints complementares)
- Catálogo de armas em grade, com busca por nome, contagem filtrada/total (65 espadas de 251 armas no exemplo), filtros Todas, Espada, Machado, Clava, Distância e Varinha. Cartões exibem ícone, estrelas e barra de progresso; arma selecionada e arma empunhada têm destaque.
- Detalhes da arma: nome, categoria, nível exigido para uso, nível de proficiência, indicação de empunhada e quantidade de perks escolhidos. A proficiência é distinta do nível do personagem, da skill geral da categoria e do tier da forja.
- A referência mostra quatro níveis de proficiência para uma espada, com XP acumulada e meta de domínio (7.575.711/8.000.000, aproximadamente 94,7%, mesmo estando no nível 4/4). O domínio completo pode ser uma meta separada do último desbloqueio de perk; os prints não demonstram o limiar do nível 4 nem a origem ou fórmula exata da XP.
- Exemplos observados de desbloqueio: nível 1 a 1.750 XP, +1 de defesa de arma/escudo; nível 2 a 25.000 XP, +1 de skill de espada; nível 3 a 100.000 XP, alternativas visíveis de +5% de chance de crítico nos ataques automáticos e +15 de mana por abate. A interface destaca a escolha, mas a descrição da alternativa contém um estado ambíguo; não inferir que ambas sejam simultaneamente aplicadas. O bônus do nível 4 não está legível.
- Perks só produzem efeito enquanto a arma correspondente estiver empunhada, conforme rodapé da referência. Botão Limpar perks; custo, confirmação e efeitos da limpeza na XP não demonstrados.
- Proposta Ilhama: manter progresso por personagem e tipo de arma (ID de catálogo, não por cópia física), independente da skill geral; conceder XP de proficiência por atividade de combate elegível, validada no servidor. Permitir uma escolha de bônus por nível desbloqueado, com regras configuráveis por arma. Ao trocar equipamento, recalcular perks efetivos; limpar escolhas sem perder XP como proposta a confirmar. Não assumir que todo item terá quatro níveis ou que os valores de referência serão adotados.
- Persistir XP, escolhas e desbloqueios; impedir concessão duplicada por evento e validar pré-requisitos. Usar os atributos efetivos no painel Personagem e no motor de combate. Definir futuramente fontes de XP, limiares, custos, efeitos de domínio e balanceamento.
- Registro documental apenas; não copiar nomes de itens, sprites ou dados de jogadores para o jogo, nem alterar código, banco ou hospedagem.

### Mais — Roda do Destino (8 prints, incluindo resumo repetido)
- Árvore de talentos radial em quatro quadrantes, dividida em anéis e fatias selecionáveis, com ícones, estados de preenchimento, bloqueios e destaque da seleção. Quatro talentos maiores ficam na periferia. A referência mostra uma configuração de Knight; não presumir que as demais vocações tenham os mesmos efeitos.
- Contador de pontos de promoção: exemplo 208 alocados de 249, com 41 restantes (coerente com o contador no título). Origem dos pontos e nível inicial não comprovados; não fixar fórmula a partir de um único personagem.
- Controles de seleção: -Máx, -1, +1, +Máx; clique direito para preencher/esvaziar na referência desktop. Adaptar todos os controles para toque no Ilhama. Barra de pontos de cada fatia, exemplos 50/50, 31/75, 0/150, 0/200. Restrições visíveis: completar fatia vizinha antes de abrir outra e atingir determinados totais de pontos (exemplo 375).
- Três categorias: dedicação (atributos incrementais por ponto); convicção (bônus liberado ao completar fatia, alguns com estágios I e II); revelação (talentos maiores por investimento no quadrante, com estágios). Separar de proficiência de armas, imbuements e forja.
- Dedicação observada: +1 mana/ponto, +3 vida/ponto, +5 capacidade/ponto, ou +3 vida e +1 mana/ponto. Exemplo 31 pontos concedem +93 HP. Resumo observado: +468 HP, +50 mana, +0 capacidade e 0,16% de mitigação; são valores do personagem de referência, não padrões do Ilhama.
- Convicção: recuperação de vida/mana, habilidades de arma, alterações em magias (dano, cura, área, quantidade de alvos, custo de mana e recarga). Exemplo de fatia completa 50/50: +50 mana e primeiro estágio de melhoria de ataque frontal (+40% dano); estágio II amplia área. Outra fatia libera +1 de espada/machado/clava quando completa. Exemplo de talento de cura: +10% cura, +20% com escudo. Resumo apresenta ativos/inativos e níveis.
- Revelação: quatro ramos com contadores independentes (exemplos 0/250, 52/250, 156/250); resumo indica estágios com bônus de dano e cura de +4/+9/+20. Um talento aumenta dano conforme HP do alvo diminui e reduz dano recebido conforme HP próprio diminui, com efeito defensivo maior ao usar escudo. Valores exatos, limites e interação entre estágios serão balanceados; não deduzir fórmula completa.
- Salvar confirma alocação; Descartar abandona mudanças pendentes; Resetar esvazia a roda salva por 1.000.000 gold na referência. Interface indica que pontos já salvos permanecem; não pressupor redistribuição gratuita. Resumo reúne todas as categorias e efeitos efetivos.
- Proposta Ilhama: árvore radial original por vocação, pontos persistidos por personagem, pré-requisitos e capacidades definidos por catálogo, prévia local e validação autoritativa de orçamento/conectividade no servidor. Salvar atomicamente; reset com confirmação, custo configurável e devolução dos pontos; não permitir saldo negativo, efeitos duplicados ou alocações inválidas. Integrar atributos e efeitos ao motor de combate, painel Personagem e barra de ações. Definir origem dos pontos, estágio máximo, regras de perda de nível e valores próprios posteriormente.

### Mais — Deaths / Histórico de mortes (1 print)
- Lista das últimas 20 mortes do personagem no jogo, com registro mais recente destacado, horário relativo, criatura responsável, local, nível antes/depois e quantidade de blessings. Há coluna adicional parcialmente cortada com indício de perdas de itens; conteúdo completo não demonstrado.
- Registros expansíveis para consultar eventos finais de combate e botão para rever a última morte. O print não mostra a tela de reprodução, duração ou formato; não assumir que seja vídeo ou replay completo.
- Proposta Ilhama: registrar no servidor o evento de derrota do personagem, instante, origem, área, nível e XP anteriores/posteriores, proteções e perdas efetivamente aplicadas. Histórico paginado ou limitado a 20 na interface, com detalhes de combate em formato de log e opção futura de revisão visual se houver dados suficientes. Persistir junto à transação de penalidades, sem duplicar perdas. Regras por modo de jogo, retenção, acesso e penalidades ainda a definir.
- Ambos são registros documentais de referência funcional; não copiar artes, nomes exclusivos ou dados pessoais, nem alterar código, banco ou hospedagem.

### Mais — Prey / Bônus de caçada (6 prints)
- Sistema de bônus temporário vinculado a uma espécie de criatura e a um slot do personagem, separado de bestiário, proficiência, talentos e bônus gerais de XP.
- Cabeçalho com saldo de recursos Prey (limite mostrado de 1.000), gold, opção Destacar e fechar. O funcionamento detalhado de Destacar não aparece nos prints.
- Três slots visíveis: dois disponíveis no personagem de referência e terceiro bloqueado, com indicação de desbloqueio permanente na loja. A referência anterior de Premium associa o segundo slot ao premium. Para o Ilhama, desbloqueio por progressão no jogo é uma proposta, não uma decisão aprovada.
- Slot em seleção: grade de nove criaturas (3 × 3), destaque da criatura selecionada, confirmação da escolha, atualização gratuita da lista quando disponível e opção de selecionar uma criatura diretamente. Ao trocar a lista, a interface pode exibir o bônus anterior como mantido. Frequência da lista gratuita, regras de seleção e distribuição de criaturas não comprovadas.
- Slot ativo: sprite/nome da criatura, tipo e intensidade do bônus, escala visual de até dez estrelas, tempo restante (exemplo 2h), barra de duração e opções de renovar/alterar o bônus e manter a criatura. Os prints mostram bônus de loot de 31% (chance de uma rolagem adicional de loot por abate, não aumento garantido de 31% de todos os drops) e bônus de XP de 37%. Não assumir valores máximos, fórmula de estrelas, demais tipos de bônus ou regra de consumo do tempo fora da caçada.
- A referência também exibe alterações aleatórias de bônus por recurso e opções automáticas. Registrar a existência dessas funções apenas como observação; não reproduzir rerolls pagos, monetização de aleatoriedade ou consumo automático de recursos pagos.
- Proposta Ilhama: escolher criatura e bônus de forma determinística, com recursos conquistados jogando, duração configurável, progressão transparente e sem pagamento real. Persistir slots, criatura, tipo/intensidade do bônus, duração, estado e preferências. Validar a espécie do abate e a vigência no servidor, evitar aplicação duplicada e apresentar o XP/loot adicional no analisador. Definir posteriormente limites, critérios de desbloqueio, consumo do tempo, combinação de bônus e balanceamento; não assumir que a duração de 2h será adotada.
- Registro documental apenas, sem implementação, alterações de banco ou deploy; usar nomes, ícones e arte próprios.

### Mais — Amigos e Guild (8 prints)
**Amigos**
- Janela minimizável e fechável, abas Friends e Ignorados, busca por personagem e botão Adicionar.
- Listas separadas de online e offline com contadores, indicador de presença, nome, vocação abreviada e level; rodapé com total de amigos e online.
- Proposta Ilhama: solicitações de amizade com aceite, remoção, bloqueio/ignorar, controles de privacidade e presença; convites de party sujeitos a consentimento e bloqueios. Não expor informações privadas nem exigir contato externo. Denúncia e moderação nas interações. As regras de aceite e a tela de ignorados não foram demonstradas.

**Guild**
- Cabeçalho com brasão, nome, tier, cargo do jogador, descrição, bônus coletivo (exemplo de Tier II com +4,5% XP), botão Explorar guilds. Rodapé fixo com saldo de gold do banco coletivo, depósito e fechar.
- Sete abas: Visão geral, Membros, Chat da guild, Oferendas, Itens, Expedições e Gerenciar.
- Visão geral: membros atuais/capacidade, membros online, pontos acumulados, expedições concluídas, barras de progresso e próximo desbloqueio de vaga. Exemplo 9/10 membros, 166 pontos e 2/3 expedições concluídas. Vaga 11 exige 165 pontos e 1.800.000 gold do banco, liberada pelo líder; não assumir consumo dos pontos nem curva de custos.
- Membros: convite, busca, filtro só online, nome/vocação, cargo, level, contribuição, gold doado e status. Cargos observados líder, sublíder e membro. Menu contextual por toque prolongado ou botão direito para mensagem, promoção, rebaixamento e expulsão, conforme permissões.
- Chat: canal exclusivo, mensagens com horário e identificação do remetente, campo de envio e histórico rolável. Proposta: moderação, denúncia, bloqueio efetivo, filtros de segurança, limitação de spam e proteção de dados; não exigir contato fora do jogo.
- Oferendas: altares coletivos com receitas de materiais, contadores possuídos/necessários e barras de progresso. Bônus para toda guild com potência dependente do tier; exemplo +4,5% velocidade ou +7,5% gold dropado, duração de 72 horas após ativação. Indicador de altares ativos (0/2 no exemplo) e reinício; detalhes do consumo/ativação e periodicidade exata não demonstrados.
- Itens: banco compartilhado em grade com quantidade por item, total de produtos e tipos, seção de itens pessoais relacionados às oferendas e demais itens disponíveis. Integração proposta com Despachar loot para depósito autorizado na guild. Regras de retirada e acesso ainda a definir.
- Expedições: objetivos coletivos de abates em qualquer mundo conforme a referência, lista de criaturas elegíveis e atalhos para caçadas, tier, estado, barra, reinício e opção Destacar. Exemplo três expedições, 1.500 abates por objetivo, pontos por marcos de 25% (+1), 50% (+1) e 100% (+3), total 5 por expedição. Não inferir requisitos de progressão entre tiers ou fuso do reinício.
- Gerenciar: convidar membros, habilitar/desabilitar candidaturas, requisitos por nível/vocação, descrição de recrutamento, títulos de ranks, histórico e saída da guild. Tela de exploração/criação e processo de aprovação não aparecem em detalhe.
- Proposta técnica Ilhama: entidades de guild, membros/ranks, convites/candidaturas, tesouraria, itens, logs de auditoria, expedições por período, progresso/abates elegíveis, marcos únicos, altares/receitas e buffs com expiração. Validar permissões e pertencimento no servidor; depósitos e liberações de vagas atômicos, idempotência de contribuições e recompensas, regras claras para saída/expulsão, proteção de recursos e moderação. Contribuições voluntárias de recursos virtuais; não reproduzir exigências particulares de guilds nem pressão por participação.
- Números, tiers, nomes, bônus, horários, limites e custos são exemplos observados ou parâmetros pendentes, não aprovações de balanceamento. Não copiar nomes de jogadores, conversas privadas, brasões ou artes; identidade própria. Registro documental, sem implementação, alterações de banco ou deploy.

### Wiki / Cyclopedia — Itens, Bestiary e Bosstiary (7 prints)
- Janela integrada com três abas principais: Itens, Bestiary, Bosstiary. Usar identidade visual e catálogo próprios do Ilhama. Os números a seguir são exemplos da referência, não metas definitivas nem comprovação de regras não exibidas.

**Itens**
- Catálogo com ícone, nome, categoria, descrição quando disponível, peso em oz, ataque, defesa, armadura conforme aplicável, criaturas que fornecem o item, atalho para leilão.
- Filtros horizontais por categoria com contagem (referência 1.338 itens, 19 munições); visualização em lista ou grade, busca por nome, paginação e ordenação por nome A–Z/Z–A, maior ataque, defesa, armadura ou peso.
- Preferência individual de auto loot nos itens elegíveis e destino persistente por item; exemplo Vender e Não despachar; integrar os destinos já documentados (Depot e Guild quando elegíveis) ao Despachar loot. Coleta e despacho são decisões distintas; não despachar conserva o item coletado. A tela mostra produtos de criatura sem checkbox de auto loot, portanto elegibilidade e comportamento padrão a definir. Atalho de mercado e referências cruzadas para criaturas.
- Exemplos: abyss hammer 47 ataque, 21 defesa, 55 oz, dropado por Grimeleech, Hand of Cursed Fate, Phantasm; amber staff 43 ataque, 25 defesa, 35 oz. Não usar tais nomes/atributos como catálogo original automaticamente.

**Bestiary**
- Filtros por família de criatura (ex. anfíbio, aquático, verme); contagem de entradas (270 na referência), grade/lista, ordenação por maior percentual de progresso, paginação e botão Destacar.
- Card de criatura com sprite, nome, estrelas de fases concluídas, contagem de abates na fase atual e barra de progresso. Detalhe apresenta total histórico, fase atual, restante, percentual, navegação entre fases e benefício de cada fase; atalhos Ver hunts e Acompanhar (integrar ao painel de acompanhamento durante caçada).
- Exemplo Spider: total 16.495, duas estrelas, fase 3 com 8.995/10.000 (89% exibido), faltam 1.005; recompensa da fase +1% XP permanente. Separar total acumulado de progresso da fase; não inferir os limites das outras fases, abrangência de cada bônus ou regra de acumulação.
- Atributos principais: HP, XP concedida, dano corpo a corpo, intervalo de ataque e velocidade. Resistências/tipos de dano em barras percentuais (referência físico 100%, fogo 120%, terra 100%, energia 100%); interpretar multiplicador elemental de forma explícita no Ilhama e confirmar fórmula antes de implementar.
- Proposta: recompensas permanentes por marcos, relacionadas ao painel Personagem; registrar abates elegíveis e conceder cada recompensa uma única vez, com dados autoritativos no servidor.

**Bosstiary**
- Contadores de pontos e abates de boss, resumo Top 3, ajuda contextual, cards de bosses diários com sprite, total de abates, abates restantes para próxima estrela e três estrelas. Exemplo primeira estrela exige 5 abates; demais limites não mostrados.
- A referência mostra bônus de drop de 1,7x / 2,5x / 3,3x associados a uma, duas e três estrelas, respectivamente, mediante pontos e gold. Custos e fórmulas não exibidos. Registrar somente como observação; para Ilhama, preferir recompensas previsíveis por marcos e evitar mecanismos pagos de sorte ou rerrolagem.
- Configuração por boss: Padrão (bônus selecionado para sala/roteiro quando desbloqueado), Run e Boss (presets de barra, exemplo Manter minha barra); seleção específica da sessão tem precedência conforme a referência. Referência informa cobrança no início da run. Não implementar cobrança sem definição explícita do modelo e regras.
- A referência também mostra Bad Luck: contagem independente por boss que aumenta a chance de recompensa subsequente após abates. Incremento, teto e reset não apresentados. Para o Ilhama, considerar garantia de recompensa por progresso acumulado, sem pagamentos para aumentar chance.
- Integrações: catálogo de criaturas e bosses, caçadas/salas/roteiros, painel de acompanhamento, atributos do personagem, inventário, leilão e regras de loot. Separar definições globais de progresso por personagem e preferências individuais. Usar eventos idempotentes e validar requisitos do servidor.
- Registro documental apenas: sem alteração de jogo, banco ou deploy. Balanceamento, recompensas, regras de desbloqueio e nomes finais pendentes.

### Rank / Highscores — classificação de personagens (7 prints)
- Janela de classificação mundial com categorias horizontais roláveis, ícones e destaque da categoria selecionada. Categorias observadas: Level, Magic Level, Fist Fighting, Club Fighting, Sword Fighting, Axe Fighting, Distance Fighting, Shielding e Kills de boss.
- Filtro independente de vocação: Todas as vocações, Knight, Paladin, Sorcerer e Druid. Manter categoria selecionada quando mudar a vocação; recalcular posição dentro do filtro. Proposta Ilhama: agrupar promoções na vocação correspondente.
- Tabela com posição, nome do personagem, título honorífico quando existente, level e valor da categoria selecionada; no ranking de level não duplicar a coluna. Diferenciar visualmente os três primeiros (ouro, prata e bronze). Área central rolável, cabeçalho e rodapé acessíveis no celular.
- Ordenação decrescente pela métrica escolhida. A referência mostra cinco páginas, com navegação primeira/anterior/próxima/última, indicação de página e resumo da categoria/vocação. Quantidade total e tamanho de página não confirmados; não copiar nomes nem valores de personagens da referência.
- Proposta Ilhama: ranking consultado no servidor sobre progresso real persistido, incluindo personagens offline elegíveis; ordenar level por experiência acumulada em caso de empate, skills pelo progresso base (sem bônus temporários) e depois por identificador estável; aplicar paginação consistente, excluir personagens administrativos/de teste e excluídos. Validar filtros permitidos e retornar apenas dados públicos do personagem. Atualização periódica/cache e índices conforme volume; frequência, desempates finais, regras de elegibilidade e tamanho de página a definir.
- Integrações: Personagem, vocações/promoções, skills/treino, experiência/caçadas, Bosstiary e títulos. Sugestão de acesso ao perfil público a partir do nome (não confirmado nos prints).
- Registro documental apenas; não implementar nem publicar ranking fictício.

### Caçadas — complemento de preparação e criação de grupos (7 prints)
- Catálogo: cards de duas colunas, criaturas, favoritos, recordes separados Solo/Party (XP/h e GP/h), busca, última caçada e número de salas abertas. Os números e nomes da referência não constituem conteúdo aprovado do Ilhama.
- Detalhe da região: favorito, adicionar ao roteiro, abas Preparação e Loot possível; tamanho do pull selecionável entre Cauteloso, Ousado e Agressivo, criaturas do pull, descrição e recordes pessoais separados Solo/Party. Número de criaturas e critérios de cálculo de recordes ainda a definir.
- Loot possível: ícone, nome, raridade (exemplos incomum, semi-raro, raro), slots de imbuement quando aplicável, checkbox Pegar independente do seletor Despachar, atalhos Valor NPC, Peso, Exportar e Importar. Integrar preferências persistentes com Wiki, mochila e despacho já documentados; destinos Vender, Depot, Guild e Não despachar. Não recolher itens desmarcados; não despachar itens não autorizados. Formato de importação/exportação e natureza dos atalhos Valor NPC/Peso ainda não confirmados; validar importações no servidor.
- Rodapé de preparação: região e intensidade escolhida, botões Abrir uma sala (intensidade) e Iniciar caçada (solo).
- Sala criada: anfitrião identificado, seletor de visibilidade pública (proposta: alternativa privada por convite), até quatro lugares conforme referência, anfitrião inicialmente pronto, convite pelo nome, configurações da sala, monstros e loot, membros com vocação/nível/estado, contador de prontos, assentos vazios, conversa do grupo e opção Sair da sala. O anfitrião pode iniciar sozinho sem esperar completar quatro lugares (botão Começar (1)); sala não é obrigação de ter party.
- Salas abertas: lista de salas públicas elegíveis, imagem da criatura, região, intensidade, ocupação, anfitrião, vocações presentes, menor e maior nível dos integrantes, botão Entrar. Ao entrar como convidado, mostrar estado Preparando e botão Pronto; demais estados atualizados em tempo real. Anfitrião vê Começar, convidado vê Pronto. Os prints não demonstram o interior de Configurações da sala nem a condição exata de início com convidados.
- Proposta Ilhama: autorizar início pelo anfitrião quando todos os participantes estiverem prontos; alterações relevantes de configuração invalidam a prontidão; validar no servidor nível/acesso, disponibilidade, bloqueios, capacidade, permissões e estado da aventura; ingresso e início atômicos, impedir duplicação de sessões e lotação indevida; limpar/transferir liderança ao sair conforme regra a definir. Preferências de loot individuais; distribuição de experiência, loot, custos, regras de desconexão e bônus de composição dependem de balanceamento. Chat com bloqueio, denúncia, moderação e controles de privacidade.
- Apenas complemento documental, sem implantação. Usar arte, nomes e parâmetros próprios/licenciados.

### Mais — Party e convites diretos (3 prints complementares)
- Menu Mais contém atalho Party, separado de Caçar e Amigos. A janela Party aparece sobre o mundo escurecido, mantém navegação inferior e possui fechamento no cabeçalho. Fechar a janela não deve equivaler a sair do grupo (proposta).
- Lista de amigos: menu contextual de um amigo com Enviar mensagem, Convidar para a party e Remover dos amigos. Proposta mobile: toque prolongado ou botão contextual acessível; convite com aceite/recusa, expiração, bloqueios, limite de frequência e validação no servidor. Os prints não mostram o diálogo do destinatário.
- Painel de grupo: nome, sigla da vocação, nível, indicador de liderança, barras de HP (vermelha), MP (azul) e stamina (verde/água), com tempo de stamina restante por membro. Mostrar dados reais autorizados e atualizados em tempo real; distinguir desconexão de zero de vida. A referência mostra dois membros; manter proposta anterior de até quatro para caçadas, sem inferir limite universal da party.
- Ações por integrante: ícones de estrela e X junto ao outro membro são visíveis; sugerem transferência de liderança e remoção, mas seus efeitos não foram demonstrados. Proposta: somente líder pode transferir liderança ou remover outro membro, mediante confirmação; qualquer membro pode sair. Definir transferência automática quando líder sai e regras durante aventura.
- Custos: painel mostra estado Cada um paga o seu, botão Ratear custos da hunt e botão Sair da party. Integrar o estado ao matchmaking e salas de caçada; proposta de rateio somente após consentimento de todos, com registro autoritativo de despesas elegíveis e sem saldo negativo. Fórmula, itens elegíveis, momento de acerto e mudança durante uma sessão não demonstrados; não fixar esses parâmetros sem validação.
- Distinguir grupo social persistente enquanto ativo (Party) de sala de preparação de uma aventura: possibilidade de convidar amigos antes de selecionar região, proposta de reutilizar a party para criar/entrar em sala compatível e iniciar em conjunto, sem duplicar participantes ou sessões. Não inferir persistência após logout, regras de XP compartilhada ou divisão de loot a partir desses prints.
- Segurança: aceitar convites explicitamente, respeitar ignorados/bloqueados, disponibilizar denúncia e controles de privacidade; não armazenar nomes, chats nem imagens de jogadores reais na documentação. Complemento documental, sem alteração de código ou implantação.

### Regra aprovada — Hunt automática com cliente fechado (Free e Premium)
- Decisão expressa do usuário: o Ilhama é um MMORPG idle baseado nos fluxos de referência apresentados; hunts automáticas executadas no servidor. Free Account: após 15 minutos com o jogo fechado, sair da Hunt e desconectar o personagem. Premium Account: permanece na Hunt mesmo com o jogo fechado, até morrer ou encerrar a sessão voluntariamente; não se aplica o limite de 15 minutos de cliente desconectado.
- Proposta técnica: contar a ausência de conexão autenticada pelo relógio do servidor, usando heartbeat e tolerância de rede; reconectar antes do limite cancela a contagem e retoma a mesma sessão, sem duplicar recompensas. Ao completar 15 minutos, encerrar a sessão Free de forma idempotente, persistir progresso e loot legítimos e marcar o personagem desconectado. Premium continua a simulação autoritativa mesmo sem navegador, sem depender de timers do frontend. A presença de conexão e o estado de atividade são distintos.
- Aplicar combate, consumo de suprimentos, XP, loot e stamina conforme regras reais da sessão; morte encerra a caçada e gera registro. Não criar imunidade offline, duplicação de sessões ou recompensas retroativas não simuladas. Regras de stamina esgotada, capacidade cheia, expiração de premium durante a hunt, manutenção, grupos e retorno à cidade precisam de decisão específica. Esta aprovação não implica outros benefícios premium, cobrança ou integração com pagamento real.
- Testes de aceitação propostos: Free reconecta antes de 900 s e mantém a sessão; Free desconectado por 900 s encerra exatamente uma vez; Premium desconectado por mais de 900 s mantém sessão válida; reconexão não duplica ganhos; morte encerra em ambos os tipos de conta; servidor não depende da aba aberta. Registrar regra no planejamento, sem afirmar implementação ou implantação.

### Outfit — referência Premium
- O usuário apresentou dois exemplos adicionais identificados como Outfit Premium. Considerá-los referências de personalização, em conjunto com o guarda-roupa documentado anteriormente.
- Proposta para Ilhama: distinguir visuais gratuitos, visuais disponíveis com Premium ativo e visuais desbloqueados permanentemente; indicar a condição de acesso na grade, permitir prévia e validar a permissão no servidor ao equipar. Os visuais devem ter arte própria, sem copiar sprites de terceiros.
- Lista de outfits, condições de aquisição, addons, comportamento após expirar Premium e preços permanecem a definir; não inferir aprovação de cobrança ou de outros benefícios. Nenhuma implementação de gameplay ou pagamento nesta atualização documental.

## Decisão aprovada — cidade única e hunts independentes
22/12/2026. Substituir a adaptação do mapa global por uma cidade compartilhada, com templo de renascimento, banco, depot, comércio, forja, treino, guilda e acesso às aventuras. Cada hunt terá mapa próprio, acessado pelo catálogo; solo ou grupo. Gerar mapas originais pequenos antes de desenhar a arte definitiva. O protótipo usa quatro regiões separadas no OTBM, não instâncias privadas reais; estas exigem alocação e isolamento de sessões no servidor. O layout de teste contém uma cidade 48×48 protegida e três hunts 24×24 com rota em circuito e pontos de entrada. Não contém NPCs, criaturas, teleporte, combate ou arte final. A regra Free/Premium e as demais decisões anteriores continuam válidas. A cidade e os nomes de hunt são provisórios para o laboratório.
