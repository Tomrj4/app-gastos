# Proponer cambios

Este es un proyecto personal. Las propuestas externas se revisan individualmente. Consultá la [hoja de ruta](ROADMAP.md) y discutí cambios de alcance antes de implementarlos. El repositorio público no concede por sí solo una licencia general de reutilización.

1. Usá Git, Node.js 24.12 o posterior de la serie 24 y npm 11. Creá una rama específica y ejecutá `npm ci`.
2. Mantené TypeScript estricto, separá el transporte del análisis y validá entradas externas. Justificá dependencias, conservá el lockfile y usá importes exactos.
3. Agregá pruebas con datos sintéticos y transporte simulado. Nunca incluyas credenciales, correos, capturas o reportes financieros reales. Para vulnerabilidades seguí [SECURITY.md](SECURITY.md).
4. Ejecutá `npm run security:git`, `npm run check` y `npm run mp -- demo`. Para cambios en scripts usá también `pwsh -NoProfile -File scripts/Test-MpReport.ps1`. Revisá los cambios de `npm run format` antes de confirmarlos.
5. En el PR explicá el problema, el cambio, las pruebas y sus límites. Actualizá la documentación si cambia el comportamiento. Evitá mezclar cambios funcionales y de presentación.
