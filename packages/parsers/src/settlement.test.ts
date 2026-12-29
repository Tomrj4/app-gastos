import { expect, it } from "vitest";
import { settlementCsv } from "./settlement.fixture.ts";
import { inspectCsv, minorUnits, normalizeSettlement } from "./settlement.ts";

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

it("cuenta signos del CSV personal sin clasificar ni descartar referencias repetidas", () => {
  const summary = inspectCsv(settlementCsv);
  expect(summary).toMatchObject({
    filas: 3,
    tipos: { SETTLEMENT: 3 },
    signos: { positivo: 2, negativo: 1, cero: 0, indeterminado: 0 },
    otrasColumnas: 0,
    camposAusentes: ["moneda", "contraparte"],
    filasSinDato: { medio: 1 },
    filasConFechaNoInterpretable: 0,
    filasConImporteNoInterpretable: 0,
  });
  expect(summary.columnasReconocidas).toHaveLength(12);
  expect(JSON.stringify(summary)).not.toMatch(/0007|900719|2040|17\.41|credit_card/);
});

it("preserva datos de origen, centésimas exactas, fecha civil e instante sin inventar una categoría", () => {
  const [headers, first, second] = settlementCsv.split("\r\n");
  function parse(line: string) {
    const cells = line.split(";");
    return normalizeSettlement(
      Object.fromEntries((headers ?? "").split(";").map((h, i) => [h, cells[i] ?? ""])),
    );
  }
  expect(parse(first ?? "")).toMatchObject({
    raw: { SOURCE_ID: "0007", TRANSACTION_AMOUNT: "-3.08", MONEY_RELEASE_DATE: "" },
    amount: -308n,
    sign: "negativo",
    category: null,
    currency: null,
    release: null,
    transaction: { civil: "2040-02-29", utc: "2040-03-01T02:59:59.345Z" },
  });
  expect(parse(second ?? "")).toMatchObject({
    raw: { SOURCE_ID: "9007199254740993008" },
    amount: 1741n,
    fee: -11n,
    taxes: -3n,
    real: 1727n,
    release: { utc: "2040-03-01T12:01:00.005Z" },
    category: null,
  });
});

it("marca fechas imposibles o sin zona e importes ambiguos sin perder la fila", () => {
  const damaged = settlementCsv
    .replace("2040-02-29", "2040-02-30")
    .replace("09:01:00.005-03:00", "09:01:00.005")
    .replace("-3.08", "-3.081");
  expect(inspectCsv(damaged)).toMatchObject({
    filas: 3,
    filasConFechaNoInterpretable: 2,
    filasConImporteNoInterpretable: 1,
    signos: { indeterminado: 1 },
  });
});
