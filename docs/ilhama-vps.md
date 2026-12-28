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
