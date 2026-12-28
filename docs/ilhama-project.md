# Ilhama — desenvolvimento do mundo próprio

## Decisões do projeto
- Canary C++/Lua permanece o servidor autoritativo: movimento, combate em tempo real, ataques, cooldowns, magias, vocações, monstros, loot, persistência e multiplayer. Não substituir por simulação em JavaScript nem combate por turnos.
- Reutilizar a biblioteca de criaturas, vocações, magias e itens compatíveis e autorizados; selecionar o conteúdo ativo. Criar mapa, histórias, progressão, economia e interface próprios.
- Uma única cidade central com templo, banco, depot, comércio, treinamento, entradas de hunts, quests, bosses e arena PvP. Mundo aberto ao redor; expansão incremental.
- A conta identifica o jogador por e-mail e senha; uma conta pode ter vários personagens. Fluxo desejado: início → login/cadastro → lista de personagens → criar personagem (nome, vocação) ou selecionar → entrar na cidade.
- Usar GitHub e Render existentes durante desenvolvimento; migração para VPS somente depois de validar o ambiente e preservar dados.

## Etapas e critérios
1. Entrada: página inicial Ilhama com Entrar e Criar conta. Entrar abre o cliente nativo após autorização de teste; cadastro redireciona ao MyAAC existente. Não armazenar credenciais no navegador nem substituir autenticação Canary. O acesso privado continua ativo durante desenvolvimento.
2. Integrar criação de personagem autenticada com MyAAC/MariaDB e seleção nativa. Validar nomes, vocações e posições iniciais de acordo com o datapack efetivo; usar proteção CSRF, consultas parametrizadas e limites de tentativas. Não criar duplicata de banco ou sistema de senhas.
3. Construir mapa próprio em arquivo separado; validar OTBM, itens, town ID e templo antes de ativar. Usar datapack próprio selecionado por configuração, preservar biblioteca original e desativar conteúdo global que dependa de coordenadas antigas. Não sobrescrever mapa ativo ou contas existentes.
4. Construir cidade e áreas externas; ativar NPCs, monstros, quests, bosses e PvP a partir da lógica nativa. Configurar respawns e regras próprias. Testar dois jogadores reais, ataque, morte, loot, salvamento e relogin.
5. Polimento visual mobile e métricas reais de hunt. Testes de carga com CPU, RSS, latência e banco. Backup e restauração testados antes de migrar.

## Estado inicial
A página de entrada é a primeira mudança. Cadastro ainda usa MyAAC separado; integração de criação de personagens e mapa próprio não estão concluídos. O ambiente atual continua usando o datapack global até uma migração validada, sem apagar dados de jogadores. As configurações atuais não são uma garantia de capacidade da VPS.
