FROM node:24-slim AS construir
WORKDIR /app
RUN npm install -g pnpm@11.1.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production ANFITRION=0.0.0.0 PUERTO=5201
COPY package.json ./
COPY comun ./comun
COPY servidor ./servidor
COPY --from=construir /app/dist ./dist
RUN mkdir datos && chown node:node datos
USER node
VOLUME /app/datos
EXPOSE 5201
CMD ["node", "--disable-warning=ExperimentalWarning", "servidor/index.ts"]
