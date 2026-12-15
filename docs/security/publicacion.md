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
