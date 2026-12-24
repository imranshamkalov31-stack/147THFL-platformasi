FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends wget unzip ca-certificates tar python3 make g++ && rm -rf /var/lib/apt/lists/*

# Install latest PocketBase (linux_amd64)
RUN set -eu; \
    PB_URL="$(wget -qO- https://api.github.com/repos/pocketbase/pocketbase/releases/latest \
      | grep -oE 'https://github.com/pocketbase/pocketbase/releases/download/[^"]+linux_amd64\.zip' \
      | head -n 1)"; \
    test -n "$PB_URL"; \
    wget -qO /tmp/pocketbase.zip "$PB_URL"; \
    unzip -q /tmp/pocketbase.zip pocketbase -d /usr/local/bin; \
    chmod +x /usr/local/bin/pocketbase; \
    rm -f /tmp/pocketbase.zip

# Install latest Litestream (linux_amd64 / x86_64)
RUN set -eu; \
    LS_URL="$(wget -qO- https://api.github.com/repos/benbjohnson/litestream/releases/latest \
      | grep -oE 'https://github.com/benbjohnson/litestream/releases/download/[^"]+linux-(amd64|x86_64)\.tar\.gz' \
      | head -n 1)"; \
    test -n "$LS_URL"; \
    wget -qO /tmp/litestream.tar.gz "$LS_URL"; \
    tar -xzf /tmp/litestream.tar.gz -C /usr/local/bin litestream; \
    chmod +x /usr/local/bin/litestream; \
    rm -f /tmp/litestream.tar.gz

WORKDIR /app

COPY package.json ./
RUN npm install --legacy-peer-deps

COPY . .
RUN chmod +x /app/start.sh && mkdir -p /app/pb_data && npm run build

ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

CMD ["/bin/sh", "/app/start.sh"]
