# Cómo subir Mapa Comodoro a internet

La aplicación ya está unificada para correr en un **único servidor Node.js** que sirve el frontend PWA (`client/dist`), la API REST (`/api/*`), las imágenes subidas (`/uploads/*`) y el canal en tiempo real WebSocket (`/ws`).

## Opción recomendada: Render.com (o Railway)

1. Subí la carpeta `mapa-comodoro` a un repositorio de **GitHub**.
2. En [Render.com](https://render.com) → **New +** → **Blueprint** (o **Web Service**) y elegí tu repositorio:
   - **Build Command:** `npm install && npm --prefix client install && npm run build`
   - **Start Command:** `npm start`
   - **Variables de entorno:**
     - `NODE_ENV=production`
     - `AUTH_SECRET=<clave aleatoria larga>`
3. *(Opcional para que los datos y fotos no se borren al reiniciar en planes con disco)*: agregá un **Persistent Disk** montado en `/var/data/mapa-comodoro` y configurá:
   - `DATA_DIR=/var/data/mapa-comodoro/data`
   - `UPLOADS_DIR=/var/data/mapa-comodoro/uploads`

## Instalarla en el celular (PWA)

Una vez publicada con HTTPS:
- **Android (Chrome):** tocá el menú `⋮` → **"Instalar aplicación"** o **"Agregar a la pantalla principal"**.
- **iPhone (Safari):** tocá **Compartir** → **"Agregar a inicio"**.

## Probar modo producción en tu PC

```bash
npm run build
npm start
```

Luego abrí `http://localhost:4000` en tu navegador.
