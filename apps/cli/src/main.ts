import { ReportError } from "@gastos/integrations/mp";
import { CsvError } from "@gastos/parsers/settlement";
import { StatementError } from "@gastos/parsers/statement";
import { run } from "./cli.ts";
import { diagnose } from "./diagnostic.ts";

try {
  const args = process.argv.slice(2);
  const token = process.env.MP_ACCESS_TOKEN;
  delete process.env.MP_ACCESS_TOKEN;
  const output =
    args[0] === "diagnose" ? await diagnose(args.slice(1), token) : await run(args, token);
  if (typeof output !== "string" && "ok" in output && !output.ok) process.exitCode = 1;
  console.log(typeof output === "string" ? output : JSON.stringify(output, null, 2));
} catch (error) {
  console.error(
    error instanceof ReportError || error instanceof CsvError || error instanceof StatementError
      ? error.message
      : "Fallo inesperado. No se muestran datos de la respuesta.",
  );
  process.exitCode = 1;
}
