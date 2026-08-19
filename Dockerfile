FROM node:alpine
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



