# Ilhama Web — Alfa 0.1

Nova base do MMORPG para navegador. O servidor HTTP é original, independente do código antigo. Node 22+, sem dependências npm. `npm test` e `npm start`.

Nesta etapa: página responsiva, `/health`, consulta `/api/engine/status` ao protocolo de status TFS 8.60, cache de dez segundos e testes TCP locais. Não há login, caça, protocolo de jogo ou engine C++ executando ainda. Para conexão real, defina `TFS_STATUS_HOST` e `TFS_STATUS_PORT` no servidor web; nunca aceite o destino do cliente.

O pacote fornecido é `global+8.0.rar`, SHA-256 `0dcdf6ff28bb3328ef595374b5f665f65042e8a922c3998cdb853d5a06e7f69a`. Código indica TFS 1.3, protocolo 8.60, MySQL/MariaDB, C++11, Boost, Crypto++, PugiXML e Lua/LuaJIT. Não distribuímos o pacote nem mapas, sprites ou scripts de licença não verificada. Cabeçalhos da engine indicam GPL v2 ou posterior: conferir procedência, licença completa e obrigações antes de incorporar código. Executáveis e DLLs fornecidos não foram executados. Falta validar compilação Linux isolada e preparar dados de mundo originais. O arquivo não inclui key.pem; será necessário configurar uma chave própria de teste. Revisar esquema SQL e scripts antes de qualquer importação.

Plano: engine Linux e banco MariaDB de teste isolados; comunicação real com gateway; autenticação nova; personagem; primeiro mapa e loop de caça; testes mobile. O PostgreSQL antigo não é a base nativa dessa engine. Backups do projeto anterior ficam nas branches `backup/ilhama-antigo/*`. Não misturar dados antigos com novos.
