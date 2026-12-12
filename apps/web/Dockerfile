FROM node:24-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter web
COPY apps/web apps/web
WORKDIR /app/apps/web
ARG API_URL
ENV API_URL=$API_URL
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
