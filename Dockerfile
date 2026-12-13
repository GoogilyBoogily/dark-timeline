FROM node:24-alpine AS build
WORKDIR /work
RUN npm install --global pnpm@12.29.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
FROM nginx:alpine
COPY --from=build /work/apps/explorer/dist /usr/share/nginx/html
COPY docs/nginx.conf /etc/nginx/conf.d/default.conf
