# Cómo ponerla online

El sitio se publica con GitHub Pages (gratis con repositorio público). GitHub junta las funciones todos los días a las 8:23 y vuelve a publicar, sin depender de ninguna compu.

1. Crear un repositorio **público** vacío en GitHub, por ejemplo `continuado`.
2. Subir esta carpeta a la rama `main`.
3. En el repositorio: Settings > Pages > Source: **GitHub Actions**.
4. En Actions, abrir "Cartelera" y tocar **Run workflow**. En un par de minutos queda en `https://USUARIO.github.io/continuado/`.

## Dominio propio

1. Registrar el dominio en nic.ar (`.com.ar` o `.ar`).
2. nic.ar no maneja los registros DNS del sitio: delegarlo a un servicio de DNS, por ejemplo Cloudflare (tiene plan gratis).
3. Ahí cargar los registros que indica GitHub en su ayuda ("Managing a custom domain for your GitHub Pages site").
4. En Settings > Pages > Custom domain, poner el dominio y activar **Enforce HTTPS**.
5. Correr "Cartelera" una vez más: links, mapa del sitio e imagen para compartir toman el dominio solos.

## Probarla en la compu

`node scripts/armar.mjs` deja el sitio listo en `_site/`.
