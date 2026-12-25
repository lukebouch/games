FROM node:26.15.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY vite.config.ts release.ts tsconfig.json Dockerfile ./
COPY shared shared
COPY kit kit
COPY engine engine
COPY games games
RUN npm run build

FROM node:26.15.1-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared shared
COPY kit kit
COPY engine engine
COPY games games
COPY --from=build /app/dist dist
USER node
EXPOSE 3000
CMD ["node", "shared/server/main.ts"]
