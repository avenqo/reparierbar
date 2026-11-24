FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Optional: Link zum Quellcode im Fuß der Seite (AGPL), z. B. --build-arg QUELLCODE_URL=https://github.com/…
ARG QUELLCODE_URL=
ENV VITE_QUELLCODE_URL=$QUELLCODE_URL
RUN npm run build

FROM nginx:1.29-alpine
# Ziel für /api, /admin usw.; im Compose-Stack der Dienst "backend"
ENV BACKEND_URL=http://backend:3000
COPY deploy/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
