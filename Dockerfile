# Multi-stage image for one of the three apps. Build with:
#   docker build --build-arg APP=aloha -t destin-aloha .
# APP = aloha | rent-boats | admin
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /repo

FROM base AS build
ARG APP=aloha
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @destin/${APP} build

FROM base AS run
ARG APP=aloha
ENV NODE_ENV=production APP=${APP}
COPY --from=build /repo /repo
RUN useradd --system --uid 1001 destin && mkdir -p /data/media && chown -R destin /data
USER destin
EXPOSE 3000
CMD ["sh", "-c", "cd apps/$APP && exec node_modules/.bin/next start -p 3000"]
