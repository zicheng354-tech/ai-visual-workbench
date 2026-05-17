FROM node:22-bookworm-slim
WORKDIR /app

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV APP_BASE_PATH=/token/
RUN npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8789
ENV APP_BASE_PATH=/token

EXPOSE 8789
CMD ["npx", "tsx", "server/start.ts"]
