# App Gastos

[![Validaciones](https://github.com/Tomrj4/app-gastos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Tomrj4/app-gastos/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6)
![Node.js](https://img.shields.io/badge/Node.js-24-397544)
![Estado](https://img.shields.io/badge/Estado-validación_técnica-555555)

Proyecto personal de una plataforma web para gestionar las finanzas personales en Argentina. Busca automatizar el registro, el procesamiento y el análisis de movimientos mediante integraciones autorizadas con bancos y billeteras digitales.

**La CLI analiza CSV y comprueba resúmenes mensuales en PDF de Mercado Pago sin conexión.** Verifica los totales y el saldo después de cada movimiento. El titular [validó el lector](docs/testing/resultados.md) con un PDF oficial. Falta comprobar la CLI completa en Windows con ese documento.

## El problema

El proyecto nació de una dificultad cotidiana. Registrar cada gasto a mano exige constancia y, cuando la información está repartida entre varias entidades, es fácil perder continuidad. Al ponerse al día también aparecen duplicados. Una transferencia entre cuentas propias figura en ambos extremos y una compra con tarjeta puede volver a contarse al pagar el resumen.

## La solución propuesta

La estrategia combina captura automática por APIs oficiales y correo autorizado con importación manual de resúmenes. Un servicio futuro sincronizará las fuentes autorizadas incluso con el teléfono apagado. Unificará formatos, detectará duplicados, conciliará transferencias propias y clasificará ingresos y gastos. La aplicación web adaptable a celulares permitirá consultar movimientos, tarjetas y cuotas, distinguiendo el gasto de la fecha de pago.

## Estado del desarrollo

| Etapa         | Alcance                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Implementado  | Monorepositorio, cliente de terminal (CLI) de reportes, análisis de CSV y PDF en memoria, diagnóstico anonimizado, pruebas y controles de publicación |
| En validación | Descarga por API verificada por el titular con el mismo CSV del panel. Faltan la generación por API y el contraste de cobertura personal              |
| Planificado   | Microsoft Graph, sincronización programada, persistencia, conciliación, categorización, panel web y aplicación web progresiva (PWA)                   |

## Integraciones

| Fuente                                                    | Mecanismo y evidencia actual                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Mercado Pago](docs/integrations/mercado-pago.md)         | Cliente para la API oficial de reportes. El reporte cubre dinero en cuenta y deja brechas en compras financiadas |
| [BBVA](docs/integrations/bancos.md)                       | Avisos por correo. Falta confirmar el acceso autorizado al detalle de consumos                                   |
| [Ualá](docs/integrations/bancos.md)                       | Transferencias y resúmenes por correo. Sigue abierta la cobertura de QR y prepaga                                |
| [Microsoft Outlook y Hotmail](docs/integrations/graph.md) | Contrato de correo definido. Lectura incremental con consentimiento delegado pendiente                           |

App Gastos es independiente. No tiene afiliación, certificación, patrocinio ni respaldo oficial de estas entidades.

## Arquitectura

Las cajas verdes de borde continuo muestran el código disponible. Las de borde discontinuo representan fuentes por validar y componentes futuros.

```mermaid
flowchart TD
  MP["API de Mercado Pago · descarga verificada"] --> CLI["Cliente de reportes"]
  PDF["Resumen mensual local"] --> CLI
  CLI --> CSV["CSV, validación del PDF y diagnóstico"]
  MP --> Sync["Sincronización programada"]
  Mail["Avisos bancarios vía Graph"] --> Sync
  Sync --> Norm["Procesamiento y normalización"]
  Norm --> Dedup["Deduplicación"]
  Dedup --> Match["Conciliación"]
  Match --> Cat["Categorización"]
  Cat --> DB["Persistencia"]
  DB --> Web["Aplicación web"]
  classDef actual fill:#dcfce7,stroke:#15803d,color:#14532d,stroke-width:2px
  classDef futuro fill:#f1f5f9,stroke:#64748b,color:#1e293b,stroke-dasharray:5 4
  class CLI,CSV,PDF actual
  class MP,Mail,Sync,Norm,Dedup,Match,Cat,DB,Web futuro
```

[Modelo financiero](docs/architecture/modelo.md) · [Decisiones de arquitectura](docs/architecture/decisiones.md)

## Tecnologías

**En uso** · Node.js 24, TypeScript estricto, npm workspaces, Fetch, Zod, PapaParse, PDF.js, Vitest, Biome, PowerShell y GitHub Actions para integración continua.

**Previstas** · React, Vite, Tailwind CSS y Redux Toolkit para la interfaz. Express sobre Node.js, PostgreSQL y Drizzle ORM para el servidor y la persistencia. Microsoft Graph para correo.

## Desafíos técnicos

- **Abordados.** Validar respuestas de la API, leer CSV con distintos separadores y convertir importes compatibles a centavos enteros sin perder precisión. La CLI señala formatos ambiguos y limita el tamaño de las descargas.
- **Pendientes.** Medir la cobertura real, recuperar sincronizaciones interrumpidas sin repetir operaciones (idempotencia) y conciliar fuentes sin fusionar dos compras distintas por coincidir en fecha e importe.

## Seguridad y privacidad

El proyecto prioriza fuentes autorizadas y permisos mínimos. La CLI no pide contraseñas bancarias y procesa los archivos en memoria. Las pruebas usan datos ficticios. Mantené las credenciales y los datos financieros reales fuera del código, los issues y los registros públicos.

[Política de seguridad](SECURITY.md) · [Privacidad](PRIVACY.md) · [Cómo contribuir](CONTRIBUTING.md)

## Probar la CLI

Necesitás Git, Node.js 24.12 o posterior de la serie 24 y npm 11. En Windows podés usar `npm.cmd` en lugar de `npm`. Git usa LF al materializar los archivos de texto, incluso con `core.autocrlf=true`.

```sh
git clone https://github.com/Tomrj4/app-gastos.git
cd app-gastos
npm ci
npm run security:git
npm run check
npm run mp -- demo
```

La demo analiza dos filas ficticias. `local` recibe la ruta absoluta de un CSV. `statement` recibe un PDF de **Resumen de cuenta en pesos** con texto extraíble. Ambos funcionan sin token y sin guardar movimientos.

```powershell
$pdf = Read-Host 'Ruta absoluta del PDF local, sin comillas'
& .\scripts\Invoke-MpReport.ps1 -CommandArgs @('statement',$pdf)
& .\scripts\Invoke-MpReport.ps1 -CommandArgs @('diagnose','statement',$pdf)
```

Solo el segundo JSON se puede compartir tras revisarlo. Consultá la [guía de Windows](docs/testing/mercado-pago-windows.md) para instalar, interpretar las alertas y distinguir la prueba del PDF de las consultas a la API.

## Próximos pasos

Primero, [validar Mercado Pago en Windows](docs/testing/mercado-pago-windows.md) y completar en privado la [matriz de cobertura](docs/testing/matriz-mp.md). Después, evaluar las fuentes de correo y la sincronización. La [hoja de ruta](ROADMAP.md) incluye una futura demo web con datos sintéticos.

## Autoría

[Tomás Roquinaj](https://github.com/Tomrj4) · Proyecto personal e independiente.
