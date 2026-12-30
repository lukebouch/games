# Only for putting the page on Cloudflare (scripts/deploy.sh). Not Alpine, which Wrangler's own server doesn't run on.
FROM node:26.15.1-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /edge
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force
COPY publish.ts worker.ts coordinator.ts wrangler.jsonc _headers ./
ENTRYPOINT ["node", "publish.ts"]
