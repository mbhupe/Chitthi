
FROM python:3.12-slim

# Keep Python output visible in container logs.
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install Python dependencies.
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application.
COPY main.py .

# Create a directory for persistent database storage.
RUN mkdir -p /app/data

# FastAPI listens on port 8000.
EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

