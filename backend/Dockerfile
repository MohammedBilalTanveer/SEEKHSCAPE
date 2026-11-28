FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app
RUN mkdir -p /app/data && useradd --create-home appuser && chown -R appuser /app
USER appuser

# Render injects PORT; Docker Compose leaves it unset, so 8000 is used locally.
# `exec` makes uvicorn PID 1 so SIGTERM from Docker/Render triggers a graceful shutdown. No --reload.
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8000}\" --proxy-headers --forwarded-allow-ips='*' --timeout-graceful-shutdown 20"]
