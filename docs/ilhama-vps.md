# VPS Ilhama: conexão privada inicial

A instalação WFree existente possui Debian 13, Docker, rede ilhama-net e contêineres ilhama-db, ilhama-game e ilhama-login. Não alterar os contêineres nem migrar dados do Render.

Depois de atualizar a cópia local com git pull --ff-only, executar como administrador autorizado:
```sh
sh /opt/ilhama/repo/tools/ilhama-gateway/vps-stage.sh
```

O script constrói apenas o gateway, gera uma chave aleatória em arquivo privado e vincula a porta 10000 a 127.0.0.1. Não exibe segredos. Verifica conectividade TCP com o jogo e login e diagnóstico HTTP. Não é um teste de jogabilidade. O domínio .invalid é deliberado, não um endereço público; não há cliente gráfico instalado nesse estágio. Registro local retorna 503, nunca redireciona para o banco Render. Não abrir portas de MariaDB, login ou jogo ao público.

Próxima etapa: definir domínio HTTPS controlado pelo usuário (o bundle atual exige origem curta o suficiente para manter offsets), emitir TLS, preparar bundle e recursos autorizados com checksums e conectar o gateway por proxy reverso. Instalar cadastro local com esquema e vocações compatíveis com data-canary, sem credenciais compartilhadas com Render. O instalador agora aceita explicitamente origem HTTPS de VPS com ILHAMA_VPS_MODE=1; o padrão Render permanece inalterado. Antes de liberar jogadores, testar login, personagem, spawn, combate, persistência, segurança e memória. O script não habilita acesso público nem altera a interface Render.

### Diagnóstico HTTP
O login-server instalado na VPS retorna HTTP 501 com `{"status":"not implemented"}` para `cacheinfo`, mas retornou HTTP 200 e código de erro 3 para uma requisição de login sem credenciais, conforme teste manual. O gateway reconhece a resposta estruturada do cacheinfo como alcance da rota, sem realizar tentativas periódicas de autenticação. Isso não comprova login válido, criação de personagens ou jogabilidade.

### Publicação controlada — gateway privado

A branch `ilhama-vps-deploy` é a única origem da publicação automática. Não segue main automaticamente e não afeta o Render. A instalação exige autorização do responsável pela VPS; qualquer pessoa com acesso de escrita à branch de publicação pode modificar o código Node executado dentro do contêiner, portanto limitar o acesso de escrita no GitHub.

Após baixar e revisar a alteração, instalar uma única vez:
```sh
git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-enable-deploy.sh
```

O timer consulta a branch a cada três minutos. O controlador instalado no host não é alterado pelo timer. Não executa scripts remotos, não faz checkout, não instala dependências de novas versões e não reconstrói imagens. Obtém somente server.cjs e browser-files.cjs, valida sintaxe sem rede e usa uma imagem local fixa com usuário não-root, sem Docker socket, com filesystem somente leitura e limites de recursos. Verifica conectividade, login HTTP e a manutenção do bloqueio de cadastro/login sem autorização. Restaura o contêiner anterior em caso de falha e não repete uma revisão rejeitada.

Para consultar a instalação: `systemctl status ilhama-vps-deploy.timer --no-pager` e `journalctl -u ilhama-vps-deploy.service -n 25 --no-pager`. Para suspender novas publicações: `systemctl disable --now ilhama-vps-deploy.timer`.

Escopo intencional: somente gateway de teste privado. Não altera cliente gráfico, mapa, banco, login, HTTPS ou dependências. Não abre portas públicas. Não oferece acesso SSH ou terminal ao ChatGPT. O diagnóstico continua sendo um teste de alcance, não de autenticação real. O proprietário pode revisar a branch e decidir quando publicá-la. A automação deve ser revista antes de disponibilizar um ambiente de produção.

### Cliente gráfico e identidade VorviK
O portal passa a exibir VorviK; nomes técnicos de serviços, caminhos e repositório ficam estáveis. A origem pública é https://vorvik.duckdns.org. O instalador de cliente usa o bundle WebAssembly já publicado e os recursos 15.25 com SHA-256 fixo; não compila o motor do jogo. Executar uma vez após revisar o código: `git -C /opt/ilhama/repo pull --ff-only && sh /opt/ilhama/repo/tools/ilhama-gateway/vps-install-client.sh`. O script prepara uma imagem de cliente e mantém os contêineres de banco, jogo e login intactos. A chave de teste permanece privada. Cadastro local ainda não disponível; imagem original da logo e login real ainda não validados. A automação continua limitada aos dois arquivos JS do gateway, não atualiza a imagem automaticamente.
