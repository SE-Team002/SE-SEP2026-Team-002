# MentorLink: one container that serves the React app, the API and live chat.
# Built for Google Cloud Run (also runs anywhere Docker does).
#
#   docker build -t mentorlink .
#   docker run -p 8080:8080 --env-file backend/.env -e FLASK_ENV=production mentorlink

# ---- 1. Build the React frontend -------------------------------------------
FROM node:20-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- 2. Python backend with the embedding model built in --------------------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app/backend

# CPU-only PyTorch first (~200 MB instead of the ~3 GB GPU build; Cloud Run
# has no GPU), so sentence-transformers reuses it instead of pulling CUDA.
RUN pip install torch --index-url https://download.pytorch.org/whl/cpu
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt

# Download the sentence-transformers model once, at build time, so the app
# loads it from disk on start instead of fetching it from the internet.
ENV EMBEDDING_MODEL_PATH=/app/models/all-MiniLM-L6-v2
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2').save('/app/models/all-MiniLM-L6-v2')"

COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist

ENV FLASK_APP=run.py \
    FLASK_ENV=production \
    FRONTEND_DIST=/app/frontend/dist \
    HF_HUB_OFFLINE=1 \
    TRANSFORMERS_OFFLINE=1 \
    PORT=8080
EXPOSE 8080

# Apply database migrations, then start one gunicorn worker. One worker keeps
# live chat, reminders and rate limits in a single process; threads handle
# concurrent requests and WebSocket connections.
CMD ["sh", "-c", "flask db upgrade && exec gunicorn --worker-class gthread --workers 1 --threads 50 --timeout 0 --bind 0.0.0.0:${PORT} run:app"]
