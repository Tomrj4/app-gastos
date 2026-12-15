# Revisión preventiva del repositorio público

Al 15 de diciembre de 2026 el remoto consultado tenía una rama main y no informaba etiquetas. Los dos commits previos disponibles solo incluían README.md. Se revisaron el historial Git disponible y la copia de trabajo con Gitleaks 8.30.1 local, con redacción de resultados. No se detectaron secretos. No se recibió ni se usó un Access Token real.

## Antes de publicar

Desde la raíz, sin credenciales cargadas y antes de subir cambios, ejecutá:

```powershell
git status --short --untracked-files=all
git check-ignore -v .env .env.production private/reporte.json reports/datos.csv
git ls-files -ci --exclude-standard
npm.cmd run security:git
git diff --cached --stat
git diff --cached --check
```

La tercera orden debería estar vacía. El control del proyecto verifica las exclusiones con Git, rechaza archivos ignorados ya versionados, valida la plantilla vacía y busca patrones comunes de tokens en archivos actuales. También corre en CI. Para revisar historial y archivos locales con Gitleaks instalado, usá `gitleaks git --redact --log-opts=--all .` y `gitleaks dir --redact .` en una copia limpia sin archivos financieros. No publiques los logs de revisión. Inspeccioná localmente el diff del PR.

- El procedimiento de Windows no escribe el secreto. Si usás la alternativa .env, mantenela local, fuera de carpetas sincronizadas y con acceso exclusivo del usuario. Nunca completes .env.example con un valor real.
- Los archivos de pruebas reales van fuera del repositorio. Se excluyen .env y variantes, private/, reports/, CSV, ZIP, certificados, transcripciones y formatos comunes de exportación. No usar git add -f. Un nombre arbitrario puede escapar a estas reglas.
- Los análisis son preventivos y no garantizan ausencia de filtraciones. No cubren forks, cachés, artefactos, capturas, conversaciones, commits remotos ya eliminados ni registros de terceros.
- Si se publica un token, detener su uso y revocarlo o rotarlo inmediatamente en el panel. Revisar actividad y dependencias de la credencial. Coordinar con el titular la limpieza de historial y copias. Borrar el archivo en un commit posterior no revoca la credencial.

La CI no necesita secretos de Mercado Pago. No usar credenciales reales para validar PR públicos ni subir archivos del titular a analizadores externos.

## Revisión para el portfolio

Al preparar la rama docs/public-repository se revisaron los tres commits disponibles hasta 33a4e8c, los nombres de archivos, las pruebas, los scripts y la documentación. Gitleaks no detectó secretos. La revisión encontró una dirección de autor sin enmascarar en los metadatos de un commit previo. Se recomienda habilitar la privacidad de correo y bloquear pushes que revelen el correo personal. No se reescribió el historial.

Se eliminaron de la documentación referencias innecesarias a la configuración de una cuenta concreta. Los remitentes publicados en las plantillas son direcciones de proveedores y los números extensos de las pruebas monetarias representan casos sintéticos de precisión. No se identificaron cuentas reales, identificadores fiscales personales, tarjetas, archivos financieros, URLs firmadas, capturas ni respuestas privadas versionadas. Las exclusiones de Git y el control de patrones son complementarios. El control en CI ocurre después de publicar, por lo que conviene ejecutarlo también antes del push.

Se revisaron los errores HTTP sanitizados, el diagnóstico con campos permitidos, el límite de descarga, la restricción de destino y la entrega temporal del token en PowerShell. La CI utiliza datos ficticios, permisos de lectura, checkout sin persistencia de credenciales y no publica reportes ni artefactos financieros. El caché de npm se limita a dependencias. Mantener los secretos fuera de los workflows, incluso si las pruebas se ejecutan en ramas internas.

## Configuración propuesta en GitHub

La siguiente descripción se propone para el campo About.

> Proyecto personal de gestión financiera que busca automatizar el registro y análisis de movimientos mediante integraciones con bancos y billeteras digitales en Argentina

Los temas para describir la finalidad y el contexto son `personal-finance`, `expense-tracker`, `argentina`, `fintech`. Para identificar tecnologías y enfoque se sugieren `typescript`, `nodejs`, `mercadopago`, `automation`, `portfolio-project`. El tema de Mercado Pago describe la API utilizada, sin implicar afiliación.

El repositorio es público y tiene Actions e issues habilitados. La API informó que main estaba sin protección y que los informes privados de vulnerabilidades estaban desactivados. Los permisos disponibles no permitieron consultar todas las opciones administrativas. El propietario puede revisar lo siguiente sin contratar servicios.

| Opción                                                                                                                                                                 | Recomendación                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Protección de ramas](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) | Disponible para repositorios públicos con GitHub Free. Exigir PR y los checks check y windows, bloquear borrado y force push. Si hay un solo mantenedor, evitar reglas que exijan su propia aprobación                                |
| [Dependabot](https://docs.github.com/en/code-security/dependabot)                                                                                                      | Revisar alertas y actualizaciones de seguridad. No hay configuración de actualizaciones de versión. Considerar revisiones semanales de npm y GitHub Actions sin autofusión                                                            |
| [Secret scanning](https://docs.github.com/en/code-security/secret-scanning) y push protection                                                                          | Disponibles para repositorios públicos. Verificar ambos en Settings y revisar alertas. Su estado concreto no fue visible con los permisos disponibles                                                                                 |
| [Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)                                        | Mantener token de solo lectura y aprobación para aportes externos. Revisar cambios de workflows, scripts y lockfile antes de habilitar ejecuciones. Evitar pull_request_target con código externo y considerar fijar acciones por SHA |
| Issues y seguridad                                                                                                                                                     | Habilitar informes privados, mantener avisos contra datos reales en plantillas y revisar contribuciones antes de integrarlas                                                                                                          |

### Licencia pendiente de decisión

La visibilidad pública permite consultar el portfolio. No se añadió una licencia de reutilización. [GitHub explica los derechos por defecto y los permisos de su plataforma](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

| Alternativa                                                   | Implicancia para el autor                                                                                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MIT](https://choosealicense.com/licenses/mit/)               | Facilita adopción y reutilización comercial conservando los avisos de autoría y licencia                                                                                  |
| [Apache 2.0](https://choosealicense.com/licenses/apache-2.0/) | Permisiva, incluye licencia expresa de patentes y exige indicar modificaciones y conservar avisos aplicables                                                              |
| [GPL v3](https://choosealicense.com/licenses/gpl-3.0/)        | Al distribuir obras derivadas cubiertas exige mantener la licencia y ofrecer código fuente correspondiente. El uso como servicio web por sí solo no activa esa obligación |
| Sin licencia explícita                                        | Conserva los derechos por defecto, sujetos a excepciones legales y términos de GitHub. Limita la reutilización externa aunque el código sea visible                       |
