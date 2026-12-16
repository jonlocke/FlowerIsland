# Flower Island production image (WORK-205): compile the bundle with npm ci +
# npm run build, then serve dist/ with the dependency-free static server in
# scripts/staticServer.mjs.

# Build stage: install dependencies and compile the production bundle.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY scripts/ scripts/
COPY public/ public/
COPY src/ src/
RUN npm run build

# Runtime stage: serve the built game on port 5176. The server binds to
# GAME_BIND_ADDRESS (default 0.0.0.0); set it to restrict the interface.
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV GAME_BIND_ADDRESS=0.0.0.0
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node scripts/staticServer.mjs ./scripts/staticServer.mjs
COPY --chown=node:node scripts/mpRelay.mjs ./scripts/mpRelay.mjs
USER node
EXPOSE 5176
CMD ["node", "scripts/staticServer.mjs"]
