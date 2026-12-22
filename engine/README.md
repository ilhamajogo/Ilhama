# Preparação isolada TFS 8.60 — etapa 0.2

O RAR fornecido contém TFS 1.3 (protocolo 8.60), CMake legado, scripts e um dump SQL com dados de terceiros. Nenhum arquivo do pacote foi publicado neste repositório. Os cabeçalhos C++ indicam GPL v2 ou posterior; falta confirmar a procedência e a licença completa. Não executar o EXE/DLL, não publicar o mapa nem importar o dump original.

## Compilação (receita ainda não validada em Docker)
Em uma máquina Linux com Docker, colocar somente CMakeLists.txt, cmake/ e src/ de uma cópia de código-fonte revisada em engine/tfs-source/. Na pasta engine, executar docker build -f Dockerfile.build -t ilhama-tfs-build . . A imagem compila; não inicia o servidor. O CMake local detectou o compilador e C++11, mas parou na falta de Crypto++. A rede do ambiente de teste não resolve o repositório Debian e Docker não está instalado. Dependências e compatibilidade do compilador ainda precisam ser verificadas.

## MariaDB (teste isolado, ainda não iniciado)
compose.test.yml define MariaDB 10.11, volume próprio, rede interna e nenhum acesso público. Senhas novas de teste devem ser definidas no ambiente, nunca no GitHub. Não usar o banco PostgreSQL antigo. Não carregar automaticamente nenhum SQL.

prepare_schema.py gera um candidato a esquema vazio a partir do formato exato de znote_schema.sql. Testado com o dump fornecido: 27 tabelas TFS, 22 instruções de chaves estrangeiras e um marcador db_version=20. Nenhum INSERT original de conta, personagem, inventário ou mapa é copiado; tabelas Znote e triggers originais ficam de fora. Revisar defaults, constraints e triggers necessários antes de importar. A versão 20 é do dump e não garante compatibilidade com o servidor; revisar migrações 20–25 antes da primeira inicialização. O resultado não é um esquema aprovado para produção. Não publicar o dump ou o SQL derivado.

## Próximo marco
Compilar binário Linux, revisar e testar esquema/migrações, preparar mapa e scripts originais autorizados, gerar chave RSA de teste no ambiente privado conforme o protocolo, iniciar TFS em rede isolada e testar a consulta de status 7171 pelo gateway web. A interface web atual não representa um mundo jogável; ainda não há engine conectada. O Render antigo permanece suspenso até configurar hospedagem adequada.