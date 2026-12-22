# Ilhama Idle — referências funcionais e proposta inicial
Data: 22/12/2026. Síntese dos prints de referência do Huntera enviados pelo usuário. Documento de planejamento, não implementação ou aprovação de balanceamento. Identidade, artes, ícones, textos e layout final próprios do Ilhama. Não publicar os prints, dados de jogadores ou sprites de terceiros.

## Direção
MMORPG idle mobile/web, com mundo visível em pixel art e ações automáticas. TFS como base de testes; mapa global original pretendido, sujeito à autorização de uso e validação técnica. Não exigir movimentação manual durante as caçadas. O servidor governa ações e progresso; o cliente exibe o estado real.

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
- Roteiros e grupos ficam para fase posterior. Definir se sessões continuam desconectadas; não assumir caça ilimitada offline.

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
