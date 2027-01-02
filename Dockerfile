# The optional server. Build from the repository root: docker build -t ezpc .
# Node 22 at one exact image. Dependabot proposes the next one.
FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e
ENV NODE_ENV=production
WORKDIR /app
COPY server/package.json server/package-lock.json server/
RUN npm ci --prefix server --omit=dev --ignore-scripts
COPY . .
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
CMD ["node", "server/index.mjs"]
