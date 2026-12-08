#!/usr/bin/env bash
# Guarda todo en GitHub y genera (y sube) la imagen de Docker del frontend de MUSHUC TICKET.
#
#   ./build.sh                      commit con la fecha como mensaje
#   ./build.sh "arreglo de pagos"   commit con ese mensaje
#   SUBIR_IMAGEN=no ./build.sh      solo construye la imagen, no la sube a Docker Hub
#
# La imagen queda como djmarret1992/mushuc-ticket-frontend:dev_<commit> (lo mismo que
# "docker build -t djmarret1992/mushuc-ticket-frontend:dev_$(git rev-parse --short HEAD) .")
#
# OJO: este proyecto salio de una copia de TicketsWeb. NO usar la imagen ticke-frontend
# ni el repo de TicketsEcuador: pisaria la pagina de Tickets Ecuador en produccion.
# Por eso el script se detiene si el "origin" de git no es un repositorio de Mushuc.
# y tambien como :latest. El tag se toma DESPUES del commit, asi la imagen
# corresponde exactamente a lo que quedo en GitHub.
#
# Docker Hub: la primera vez haz "docker login" (queda guardado). Si prefieres,
# exporta DOCKER_USER y DOCKER_PASSWORD antes de correrlo. Nunca escribas la
# contrasena en este archivo: se sube a GitHub.
set -euo pipefail
cd "$(dirname "$0")"

IMAGEN="djmarret1992/mushuc-ticket-frontend"
MENSAJE="${1:-$(date +%Y-%m-%d_%H:%M:%S)}"
RAMA="$(git rev-parse --abbrev-ref HEAD)" 

if [ "$RAMA" = "HEAD" ]; then
  echo "ERROR: no estas en una rama (HEAD suelto). Cambia a una rama con 'git checkout <rama>'." >&2
  exit 1
fi
echo "==> Rama: $RAMA"

# 0) Seguro: el origin debe ser el repositorio de Mushuc (no el de Tickets Ecuador)
ORIGEN="$(git remote get-url origin 2>/dev/null || true)"
if ! echo "$ORIGEN" | grep -qi "mushuc"; then
  echo "ERROR: el origin de git es '$ORIGEN' y no parece el repositorio de Mushuc Ticket." >&2
  echo "       Cambialo con: git remote set-url origin <url-del-repo-de-mushuc>" >&2
  echo "       (No se sube nada para no pisar el proyecto de Tickets Ecuador.)" >&2
  exit 1
fi

# 1) Guardar en GitHub
git add -A
if git diff --cached --quiet; then
  echo "==> No hay cambios nuevos: se usa el ultimo commit"
else
  git commit -m "$MENSAJE"
fi
if ! git push -u origin "$RAMA"; then
  echo "ERROR: no se pudo subir a GitHub (quiza hay cambios en GitHub que no tienes: haz 'git pull' y vuelve a correrlo)." >&2
  echo "       No se genero la imagen." >&2
  exit 1
fi

# 2) Imagen de Docker con el commit que quedo en GitHub
TAG="dev_$(git rev-parse --short HEAD)"
if [ -n "${DOCKER_USER:-}" ] && [ -n "${DOCKER_PASSWORD:-}" ]; then
  # Login antes del build: evita el limite de descargas anonimas de Docker Hub (429)
  echo "$DOCKER_PASSWORD" | docker login -u "$DOCKER_USER" --password-stdin docker.io
fi
echo "==> Construyendo $IMAGEN:$TAG"
docker build -t "$IMAGEN:$TAG" .
docker tag "$IMAGEN:$TAG" "$IMAGEN:latest"

# 3) Subir a Docker Hub
if [ "${SUBIR_IMAGEN:-si}" != "no" ]; then
  docker push "$IMAGEN:$TAG"
  docker push "$IMAGEN:latest"
else
  echo "==> SUBIR_IMAGEN=no: la imagen quedo solo en este equipo"
fi

echo
echo "Listo. tag: $TAG"
echo "En el docker-compose del servidor: image: $IMAGEN:$TAG"
