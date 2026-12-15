# One image for TimeTrivia: the service and the built app, with the bank of cards built into it.
# Node runs the service's TypeScript directly (type stripping), so only the app is built.

# --- the app ---
FROM node:24-slim AS app
WORKDIR /repo
COPY package.json package-lock.json ./
COPY app/package.json app/
COPY shared/package.json shared/
COPY server/package.json server/
RUN npm ci --workspace app --workspace shared
COPY shared shared
COPY content/cards.jsonl content/
COPY app app
RUN npm run build --workspace app

# --- the service ---
FROM node:24-slim
ENV NODE_ENV=production \
    SERVICE_PORT=4832
WORKDIR /repo
COPY package.json package-lock.json ./
COPY app/package.json app/
COPY shared/package.json shared/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server && npm cache clean --force
COPY server/src server/src
COPY --from=app /repo/app/dist app/dist
USER node
EXPOSE 4832
CMD ["node", "server/src/main.ts"]
