import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Control de higiene de Git. No imprime archivos, rutas privadas ni coincidencias.
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const protectedExamples = [
  ".env",
  ".env.local",
  ".env.production",
  "apps/cli/.env",
  "apps/cli/.env.production.local",
  ".env.example.bak",
  "private/reporte.json",
  "reports/foo.txt",
  "movimientos.CSV",
  "datos.csv",
  "resumen.pdf",
  "resumen.PDF",
  "test.zip",
  "PowerShell_transcript.example.txt",
  "credentials.json",
  "access_token.txt",
  "diagnostico.json",
  "sesion.har",
];
const ignored = git("check-ignore", "--no-index", "--", ...protectedExamples)
  .trimEnd()
  .split(/\r?\n/);
if (ignored.length !== protectedExamples.length)
  throw new Error("Faltan exclusiones de datos locales.");
const files = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
  .split("\0")
  .filter(Boolean);
if (!files.includes(".env.example")) throw new Error("Falta la plantilla pública.");
if (git("ls-files", "--cached", "--ignored", "--exclude-standard", "-z"))
  throw new Error("Hay archivos ignorados ya versionados. Revisá el índice.");
for (const file of files) {
  const source = readFileSync(file, "utf8");
  if (
    /(?:APP_USR|TEST)-[\w-]{20,}|^\s*(?:export\s+)?MP_ACCESS_TOKEN\s*=\s*["']?[^\s"'#]+/im.test(
      source,
    )
  ) {
    throw new Error("Posible credencial de Mercado Pago. Revisá los archivos localmente.");
  }
}
const template = readFileSync(".env.example", "utf8")
  .split(/\r?\n/)
  .filter((line) => line.trim() && !line.trim().startsWith("#"));
if (template.length !== 1 || template[0] !== "MP_ACCESS_TOKEN=")
  throw new Error("La plantilla debe tener únicamente el token vacío.");
console.log("Controles de publicación correctos.");
