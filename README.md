# App de gastos · Argentina

Etapa 1 · Validación de fuentes. El objetivo es una aplicación web que registre movimientos aunque el teléfono esté apagado. Hoy se puede investigar la cobertura de Mercado Pago desde una terminal. Todavía no hay sincronización continua, cuentas conectadas, base de datos ni interfaz web.

## Prueba de siete días con Mercado Pago

**[Guía paso a paso para Windows y PowerShell 7](docs/testing/mercado-pago-windows.md)** · [Matriz privada de contraste](docs/testing/matriz-mp.md) · [Control de publicación](docs/security/publicacion.md)

El asistente usa una variable de entorno temporal solo en el proceso Node. No se necesita crear .env en Windows. Para compartir una salida técnica usá exclusivamente el JSON de `diagnose`. La CLI no contiene operaciones de pagos ni transferencias. La emisión de credenciales de producción no confirma la cobertura de la cuenta personal.

## Primer uso

Necesitás Node.js 24.12 o posterior de la serie 24 y npm 11. Desde la raíz del repositorio ejecutá lo siguiente.

```sh
npm ci
npm run check
npm run mp -- demo
npm run mp -- --help
```

La demostración analiza dos filas inventadas sin conectarse. Para probar una cuenta propia seguí [Credenciales y ejecución](docs/security/credenciales.md) y el [plan de validación](docs/testing/validacion.md). Nunca pegues tokens ni reportes en el chat, issues o commits.

## Desarrollo

- `apps/cli` contiene la interfaz técnica. `packages/integrations` contiene el cliente HTTP de reportes y el contrato de correo. `packages/parsers` analiza CSV en memoria.
- `npm run check` ejecuta TypeScript estricto, Biome y Vitest. `npm run format` aplica las correcciones de formato y organización de imports. CI instala con el lockfile, valida y ejecuta la demo sin secretos.
- [Informe de resultados](docs/testing/resultados.md) · [Matriz de cobertura](docs/integrations/cobertura.md) · [Próximas etapas](ROADMAP.md)
- [Mercado Pago](docs/integrations/mercado-pago.md) · [Graph](docs/integrations/graph.md) · [BBVA y Ualá](docs/integrations/bancos.md)
- [Arquitectura y modelo](docs/architecture/modelo.md) · [Decisiones](docs/architecture/decisiones.md) · [Amenazas](docs/security/amenazas.md) · [Guía de trabajo](AGENTS.md)
