# Brandy

Cartelera de cines alternativos de Buenos Aires. Para verla: abrir `index.html`.

- Actualizar datos: `node scripts/actualizar.mjs` (reescribe `datos/cartelera.json` y `datos/cartelera.js`).
- Salas (dirección, entradas, notas): `datos/cines.json`. Ubicación y transporte: `datos/geo.json`.
- Correcciones y frases por película: `datos/arreglos.json`.
- Para subirla a un hosting alcanza con `index.html`, `estilo.css`, `app.js` y `datos/cartelera.js`.
- Si una sala no responde, se conservan sus funciones anteriores y el pie de la página lo avisa.

## Pósters y títulos originales

- `posters/<id>.jpg` reemplaza al póster que manda la sala. `posters.tar` trae los primeros 48 en un paquete.
- El título original va en `orig`, dentro de `datos/arreglos.json`.
