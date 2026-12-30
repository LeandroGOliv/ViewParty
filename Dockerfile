# The whole app in one image: the server also delivers the web app.
FROM node:24.24.0-alpine AS build
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY e2e/package.json e2e/
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY apps apps
RUN pnpm build && pnpm --filter @viewparty/server deploy --prod --legacy /out

FROM node:24.24.0-alpine
ENV NODE_ENV=production PORT=3000 WEB_FOLDER=/app/web
# The app does not need the package managers of this image, and they bring flaws of their own.
RUN rm -rf /usr/local/lib/node_modules /opt/yarn-* \
  && cd /usr/local/bin && rm -f npm npx corepack yarn yarnpkg
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules node_modules
COPY --from=build /src/apps/server/dist dist
COPY --from=build /src/apps/web/dist web
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/api/health"]
CMD ["node", "dist/index.js"]
