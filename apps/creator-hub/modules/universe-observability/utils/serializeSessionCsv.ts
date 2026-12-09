import Papa from 'papaparse';

/** Match only the start of a textual cell, including when its content spans multiple lines. */
export const serializeSessionCsv = (rows: (string | number)[][]): string =>
  Papa.unparse(rows, { escapeFormulae: /^[=+\-@\t\r]/u, newline: '\n' });
