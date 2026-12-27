# Ilhama no Render — stack Canary completa

Este repo é o servidor **Canary (OpenTibiaBR)** em C++. O arquivo `render.yaml` na raiz define a infraestrutura completa como Blueprint do Render.

## Serviços criados pelo Blueprint

| Serviço | Tipo | Imagem / origem | Plano | Disco |
|---|---|---|---|---|
| `ilhama-db` | private service | `docker.io/library/mariadb:11.4` | 1 CPU / 2 GB | 10 GB em `/var/lib/mysql` |
| `ilhama-game` | private service | `ghcr.io/opentibiabr/canary:latest` | 2 CPU / 8 GB | 20 GB em `/data` |
| `ilhama-login` | private service | `docker.io/opentibiabr/login-server:latest` | 0.5 CPU / 512 MB | — |
| `ilhama-site` | web service | `docker/quickstart/myaac/Dockerfile` do repo | 0.5 CPU / 512 MB | — |

Todos na região **Oregon** — a rede privada do Render só conecta serviços da mesma região/workspace.

## Como aplicar (workspace pago)

1. No Dashboard do Render, abra o workspace pago onde está o serviço `ilhama` atual.
2. **New → Blueprint** e selecione este repo (`ilhamajogo/Ilhama`, branch `main`, arquivo `render.yaml`).
3. O Render mostra o plano com os 4 serviços. Confira planos/discos e clique em **Apply**.
4. Na tela de valores pendentes:
   - `MARIADB_PASSWORD` e `MARIADB_ROOT_PASSWORD` são **geradas automaticamente** — anote a senha do banco.
   - `CANARY_DB_PASSWORD` (jogo), `MYSQL_PASS` (login) e `CANARY_DB_PASSWORD` (site) usam `sync: false` — cole **a mesma senha** gerada para o MariaDB nos três.
   - `MYAAC_ADMIN_PASSWORD`: defina a senha do admin do site.
5. Aguarde os deploys. Ordem natural: o jogo espera o banco ficar saudável (`depends_on` no compose original; no Render o Canary tenta conectar e sobe o schema na primeira vez).

## Custo estimado (preços oficiais render.com/pricing)

- `ilhama-db`: $25/mês + disco 10 GB ($2,50)
- `ilhama-game`: $135/mês + disco 20 GB ($5)
- `ilhama-login`: $7/mês
- `ilhama-site`: $7/mês
- **Total ≈ $182/mês**

## Limitação importante — portas do jogo

O Render só expõe **HTTP/HTTPS** pela internet (web services) e os private services só são acessíveis **dentro da rede privada do Render**. As portas TCP do jogo (7171 login, 7172 game, 7173 status) **não ficam acessíveis para jogadores fora do Render**.

Ou seja: este Blueprint sobe o stack completo para **teste e administração interna**. Para jogadores externos, o mesmo stack roda numa VPS usando `docker/docker-compose.yml` deste repo, onde as portas 7171/7172 são públicas.

## Site antigo (VorviK)

O serviço web atual em `ilhama.onrender.com` continua no ar com o último deploy bom, mesmo após o repo ter sido trocado. Para ele parar de tentar buildar o Canary a cada push, desligue o auto-deploy dele (Settings → Auto-Deploy → Off) ou suspenda/apague o serviço.
