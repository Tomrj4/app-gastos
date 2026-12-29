// Dos páginas inventadas. Los tabuladores separan columnas en posiciones fijas.
const table = "Fecha\tDescripción\tID de la operación\tValor\tSaldo";
const splitTable = ["\t\tID de la", "Fecha\tDescripción\t\tValor\tSaldo", "\t\toperación"].join(
  "\n",
);
const heading = [
  "Mercado Pago",
  "RESUMEN DE CUENTA EN PESOS",
  "Titular de Prueba   CVU 0000000000000000000000   CUIT/CUIL 00-00000000-0",
  "Período del 01-02-2040 al 29-02-2040",
].join("\n");
const deposit = "03-02-2040\tIngreso de dinero\t0009007199254740993007\t$ 5.000,00\t$ 6.045,10";
const transfer = "03-02-2040\t\t0009007199254740993007\t$ -5.000,00\t$ 1.045,10";
const secondPage = [
  "14-02-2040\tRendimientos\t011\t+$ 4,23\t$ 1.049,33",
  "29-02-2040\tPago con QR\t012\t-$ 200,07\t$ 849,26",
  "MercadoLibre S.R.L. Información institucional ficticia",
  "Página 2 de 2",
].join("\n");

// Formato anterior con encabezado y totales horizontales.
export const pages = [
  [
    heading,
    "Saldo inicial   Entradas totales   Salidas totales   Saldo final",
    "$ 1.045,10    $ 5.004,23    -$ 5.200,07    $ 849,26",
    table,
    deposit,
    transfer,
    "\tTransferencia enviada",
    "\tDestinatario Ficticio",
    "Página 1 de 2",
  ].join("\n"),
  [table, secondPage].join("\n"),
];

// Dos filas contiguas con descripciones de tres y dos renglones centradas en la fecha.
export const pdfPages = [
  [
    heading,
    "Entradas: $ 5.004,23",
    "Saldo inicial: $ 1.045,10\t\t\tSaldo final: $ 849,26",
    "Salidas: -$ 5.200,07",
    splitTable,
    "\tFondeo",
    deposit,
    "\tCuenta de prueba",
    "\tTransferencia enviada",
    transfer,
    "\tDestinatario Ficticio",
    "Página 1 de 2",
  ].join("\n"),
  [splitTable, secondPage].join("\n"),
];

// PDF mínimo con texto WinAnsi y tabla de referencias válida. Se genera solo en las pruebas.
export function syntheticPdf(input = pdfPages) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 2 /Kids [4 0 R 6 0 R] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  for (const page of input) {
    const stream = page
      .split("\n")
      .flatMap((line, i) =>
        line
          .split("\t")
          .map(
            (cell, j) =>
              `BT /F1 9 Tf ${[30, 110, 260, 420, 510][j]} ${780 - i * 16} Td (${cell}) Tj ET\n`,
          ),
      )
      .join("");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const count = objects.length + 1;
  const xref = pdf.length;
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
