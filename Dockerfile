FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 LOKY_MAX_CPU_COUNT=1
COPY backend/requirements*.txt backend/
RUN pip install --no-cache-dir -r backend/requirements-web.txt && useradd --create-home demo && mkdir data && chown demo data
COPY backend/ backend/
COPY src/ src/
COPY models/best_model.joblib models/
COPY --from=ui /ui/dist frontend/dist/
USER demo
EXPOSE 10000
CMD ["sh", "-c", "exec python -m uvicorn backend.web:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
