/**
 * An .xlsx file with one tab per table, made in the browser (Google Sheets, Excel and Numbers open it).
 */
'use strict';

const Sheet = (() => {
  const enc = new TextEncoder();
  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; }
  }
  // files: [[name, text], ...]
  async function zip(files) {
    const parts = [], dir = [];
    let at = 0;
    for (const [name, text] of files) {
      const raw = enc.encode(text), small = await deflate(raw), data = small || raw, id = enc.encode(name), crc = crc32(raw);
      const head = (sig, extra) => {
        const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46));
        let p = 0;
        const u16 = (x) => { v.setUint16(p, x, true); p += 2; }, u32 = (x) => { v.setUint32(p, x, true); p += 4; };
        u32(sig);
        if (extra !== undefined) u16(20);
        u16(20); u16(0x0800); u16(small ? 8 : 0); u16(0); u16(0x21); u32(crc); u32(data.length); u32(raw.length); u16(id.length); u16(0);
        if (extra !== undefined) { u16(0); u16(0); u16(0); u32(0); u32(extra); }
        return new Uint8Array(v.buffer);
      };
      const h = head(0x04034b50);
      dir.push(head(0x02014b50, at), id);
      parts.push(h, id, data);
      at += h.length + id.length + data.length;
    }
    const size = dir.reduce((n, d) => n + d.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = i => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  // tabs: [{ name, widths, rows }], the first row the headings; numbers stay numbers
  function xlsx(tabs) {
    const used = new Set();
    const names = tabs.map(({ name }) => { const base = name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 28) || 'Sheet'; let n = base; for (let k = 2; used.has(n.toLowerCase()); k++) n = `${base} ${k}`; used.add(n.toLowerCase()); return n; });
    const cell = (v, r, c, head) => (v === '' || v === null || v === undefined ? '' : typeof v === 'number' ? `<c r="${col(c)}${r}" s="2"><v>${v}</v></c>` : `<c r="${col(c)}${r}" t="inlineStr"${head ? ' s="1"' : ''}><is><t>${xml(v)}</t></is></c>`);
    const sheet = ({ widths, rows }) => `${HEAD}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r + 1, c, r === 0)).join('')}</row>`).join('')}</sheetData></worksheet>`;
    return zip([
      ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tabs.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${HEAD}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${tabs.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${tabs.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${HEAD}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`],
      ...tabs.map((t, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(t)]),
    ]);
  }
  return { xlsx };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Sheet };
