# =============================================================================
# Étape 4 : Dockerfile Frontend (Nginx + HTML/CSS/JavaScript)
# =============================================================================
FROM nginx:1.27-alpine

# Remplacement de la configuration Nginx par notre reverse proxy vers http://backend:5000
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copie des fichiers statiques de l'application Web dans le répertoire Nginx
COPY index.html /usr/share/nginx/html/index.html
COPY style.css /usr/share/nginx/html/style.css
COPY app.js /usr/share/nginx/html/app.js

# Port HTTP interne du conteneur Nginx
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
