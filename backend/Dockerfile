# =============================================================================
# Étape 3 : Dockerfile Backend (Python + Flask)
# =============================================================================
FROM python:3.11-slim

# Empêche Python de générer des .pyc et force le flush immédiat des logs
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Installation des dépendances Python (mise en cache optimale des couches Docker)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copie du code source de l'API REST
COPY app.py .

# Port interne exposé sur le réseau Docker Compose
EXPOSE 5000

# Démarrage du serveur WSGI Gunicorn avec logs d'accès vers stdout
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--threads", "4", "--access-logfile", "-", "app:app"]
