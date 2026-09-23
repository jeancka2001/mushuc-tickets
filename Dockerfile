# Node 20 LTS fijo. Con "node:alpine" (sin version) se toma Node 26, donde se
# elimino Buffer.SlowBuffer; eso rompe buffer-equal-constant-time (dep de
# jsonwebtoken) durante el postinstall de @progress/kendo-licensing y npm install
# falla. No subir de la 20 sin verificar esa cadena de dependencias.
# Se descarga desde el espejo publico de AWS ECR (docker.io estaba devolviendo
# 429 Too Many Requests incluso logueado) -- misma imagen exacta, otro registro.
FROM public.ecr.aws/docker/library/node:20-alpine
WORKDIR /app

COPY package*.json ./

RUN npm install --force

COPY . .  

RUN npm run build

# Sirve la build de produccion en vez del servidor de desarrollo (react-scripts start).
# El dev server no esta pensado para producción: sin este cambio queda corriendo su
# websocket de hot-reload (falla siempre detras de un proxy/puerto mapeado) y libs viejas
# como slick-carousel se comportan distinto en su modo desarrollo.
RUN npm install -g serve

EXPOSE 3000

CMD ["serve", "-s", "build", "-l", "3000"]



