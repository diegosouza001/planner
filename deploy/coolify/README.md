# Deploy no Coolify

A imagem (`Dockerfile` na raiz) roda dois processos num container só, via `scripts/start.mjs`:

- **API** (`server/index.js`) em `127.0.0.1:3000`, só dentro do container;
- **App web** (Next.js standalone, `web/`) em `0.0.0.0:3001`, que repassa `/api` para a API.

O Coolify (Traefik) aponta o domínio para a porta **3001** e cuida do HTTPS.

O build baixa as ferramentas de escritório (WordCraft, GridCraft, DeckCraft, PdfCraft) do GitHub,
conferidas por SHA-256: o servidor precisa de internet durante o build.

## Opção A (recomendada): Docker Compose

1. **New Resource → Public/Private Repository** → `diegosouza001/planner`, branch `main`.
2. **Build Pack:** `Docker Compose`.
3. **Docker Compose Location:** `/docker-compose.coolify.yml`.
4. Em **Domains** do serviço `planner`, coloque o domínio (ex.: `https://planner.seudominio.com`).
   A porta 3001 já vem do arquivo (`SERVICE_FQDN_PLANNER_3001`).
5. **Deploy.**

Os volumes nomeados (`planner-data`, `planner-backups`, `planner-modules`, `planner-documents`)
ficam entre os redeploys.

## Opção B: Dockerfile

1. Mesmo repositório, **Build Pack:** `Dockerfile`.
2. **Ports Exposes:** `3001`.
3. **Persistent Storage:** adicione volumes com destino `/data` e `/backups`
   (opcional: `/app/modules`, `/documents`).
4. **Environment Variables:**

   ```
   NODE_ENV=production
   BASE_URL=https://planner.seudominio.com
   SESSION_SECURE=true
   TRUST_PROXY=1
   ```

5. **Deploy.**

## Segredos e banco

- Se `SESSION_SECRET` e `DB_ENCRYPTION_KEY` não estiverem definidos, o app os gera no primeiro
  start em `/data/.secrets/`. **O banco (`/data/yuvomi.db`) é criptografado com essa chave:**
  sem o volume `/data` inteiro (banco + `.secrets`), os dados não abrem. Faça backup dos dois.
- Para gerenciar os segredos você mesmo, defina-os em Environment Variables
  (`openssl rand -base64 48`) **antes** do primeiro deploy e nunca os troque depois.
- As outras variáveis opcionais (Google, Microsoft, OIDC, SMTP...) estão em `.env.example`.

## Levar o banco local para a VPS

Copie `data/yuvomi.db` **e** `data/.secrets/` para o volume `/data` com o container parado.
Banco sem a chave correspondente não abre.

## Conferir

- Healthcheck da imagem: `GET /api/v1/version` na porta 3001 (testa Next e API juntos).
- Logs do container mostram as duas partes: as linhas JSON da API e `▲ Next.js`.
