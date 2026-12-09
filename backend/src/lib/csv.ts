/** RFC 4180 CSV parser: quoted fields, escaped quotes, embedded newlines, CRLF, BOM. */
export interface CsvRecord {
  line: number; // 1-based line number where the record starts
  fields: string[];
}

export function parseCsv(text: string, delimiter?: string): CsvRecord[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const delim = delimiter ?? detectDelimiter(text);
  const out: CsvRecord[] = [];
  let fields: string[] = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let recordStart = 1;
  let fieldWasQuoted = false;

  const endField = () => {
    fields.push(field);
    field = '';
    fieldWasQuoted = false;
  };
  const endRecord = () => {
    endField();
    if (!(fields.length === 1 && fields[0] === '' && !fieldWasQuoted)) out.push({ line: recordStart, fields });
    fields = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
      continue;
    }
    if (c === '"' && field === '') {
      inQuotes = true;
      fieldWasQuoted = true;
    } else if (c === delim) endField();
    else if (c === '\r') {
      /* handled with \n */
    } else if (c === '\n') {
      endRecord();
      line++;
      recordStart = line;
    } else field += c;
  }
  if (inQuotes) throw new Error(`Unclosed quote in record starting on line ${recordStart}`);
  if (field !== '' || fields.length > 0) endRecord();
  return out;
}

function detectDelimiter(text: string): string {
  const first = text.slice(0, text.indexOf('\n') === -1 ? undefined : text.indexOf('\n'));
  const counts = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0]![1] > 1 ? counts[0]![0] : ',';
}

/** Decode bytes as UTF-8; if invalid, fall back to Windows-1252 and tell the caller. */
export function decodeText(buf: Buffer): { text: string; encoding: 'utf-8' | 'windows-1252' } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(buf), encoding: 'windows-1252' };
  }
}
