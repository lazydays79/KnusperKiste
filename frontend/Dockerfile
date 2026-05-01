# syntax=docker/dockerfile:1.7
# web-frontend.md §Container-Image: multi-stage build, both stages on
# Alpine to stay aligned with the backend image.

FROM node:22-alpine AS build
WORKDIR /app

# Enable pnpm via Corepack and pin the major version.
RUN corepack enable && corepack prepare pnpm@11 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm typecheck && pnpm lint && pnpm build


FROM nginx:1.27-alpine AS runtime

# Strip the default config; we ship our own.
RUN rm /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# Container runs as the non-root nginx user from the base image.
USER nginx

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
