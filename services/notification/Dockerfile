FROM python:3.14-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY notification notification
USER 1000
EXPOSE 8080
CMD ["uvicorn", "notification.api:app", "--host", "0.0.0.0", "--port", "8080", "--no-access-log", "--ws", "none"]
