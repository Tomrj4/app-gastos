import { expect, it } from "vitest";
import { inspectCsv, minorUnits } from "./settlement.ts";

it("preserva centavos sin conversión a Number", () => {
  expect(minorUnits("9007199254740993.01")).toBe(900719925474099301n);
  expect(minorUnits("-0,5")).toBe(-50n);
  expect(minorUnits("25")).toBe(2500n);
  for (const value of ["1.000", "1.234,50", "2e7", "", "=3+4"])
    expect(minorUnits(value)).toBeNull();
});
it("reconoce BOM, comillas y campos faltantes sin divulgar datos", () => {
  const summary = inspectCsv(
    '\uFEFFTYPE,AMOUNT,PRIVADO\r\nPayment,"65,89","nombre, oculto"\r\n=PRIVADO,1.250,abc\r\n,,xyz',
  );
  expect(summary).toMatchObject({
    filas: 3,
    tipos: { PAYMENT: 1, OTRO: 1, SIN_TIPO: 1 },
    filasSinDato: { moneda: 3, importe: 1 },
    filasConImporteNoInterpretable: 1,
    otrasColumnas: 1,
  });
  expect(JSON.stringify(summary)).not.toMatch(/privado|nombre|abc|xyz|65,89/i);
});
it("permite reportes sin filas con cabecera", () => {
  expect(inspectCsv("TYPE;AMOUNT")).toMatchObject({ filas: 0 });
});
it.each([
  "",
  "a;b\n1;2",
  "TYPE;TYPE\n1;2",
  "TYPE;AMOUNT\n1;2;3",
  'TYPE;AMOUNT\n"error;2',
  "TYPE;AMOUNT\n\0;5",
])("rechaza estructura inválida %#", (csv) => {
  expect(() => inspectCsv(csv)).toThrow();
});
