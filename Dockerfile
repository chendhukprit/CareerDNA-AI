FROM node:24-bookworm-slim AS build
WORKDIR /client
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
COPY frontend/public ./public
RUN npm run build

FROM python:3.12-slim
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
    && update-ca-certificates && test -s /etc/ssl/certs/ca-certificates.crt \
    && rm -rf /var/lib/apt/lists/*
COPY frontend/backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m career && mkdir /data && chown career /data
COPY frontend/src/skills.json /app/src/skills.json
COPY frontend/backend/opportunities.py frontend/backend/verification.py frontend/backend/skills.py frontend/backend/*.sql ./
COPY frontend/backend/database_copy.py frontend/backend/pdf_worker.py frontend/backend/setup_ocr.py ./
RUN python setup_ocr.py
COPY frontend/backend/storage.py frontend/backend/accounts.py frontend/backend/state_validation.py frontend/backend/app.py frontend/backend/mentor.py frontend/backend/recovery.py frontend/backend/sources.py frontend/backend/live.py frontend/backend/wsgi.py ./
COPY --from=build /client/dist /app/dist
ENV DATABASE_PATH=/data/career.sqlite HTTPS_ONLY=1 PYTHONDONTWRITEBYTECODE=1 \
    PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt
USER career
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-8000} --timeout 45 --workers 1 --threads 4 wsgi:app"]
