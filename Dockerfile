FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY scripts/ scripts/
COPY public/ public/
COPY src/ src/
RUN mkdir -p dist feedback node_modules/.vite && chown node:node /app dist feedback node_modules/.vite
USER node
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
