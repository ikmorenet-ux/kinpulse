# KinPulse Cloud Dockerfile
FROM node:22-alpine

WORKDIR /app

# Copy package definition and code
COPY package.json ./
COPY server.js ./
COPY verify_engine.mjs ./
COPY public/ ./public/

# Environment defaults
ENV NODE_ENV=production
ENV PORT=3456
ENV HOST=0.0.0.0
ENV DB_PATH=/data/kinpulse.db

# Persistent SQLite directory
RUN mkdir -p /data

EXPOSE 3456

# Mount volume for SQLite persistence
VOLUME ["/data"]

CMD ["node", "server.js"]
