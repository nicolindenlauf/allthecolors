# syntax=docker/dockerfile:1
# The app is static: Node builds it (pnpm, at the version package.json's packageManager names),
# nginx serves it. The context is this folder or, with BUILD_CONTEXT a Git URL, the repository.

FROM node:26-alpine AS build
WORKDIR /app
# Node 25+ ships without Corepack: pnpm comes from npm, at the pinned version.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
