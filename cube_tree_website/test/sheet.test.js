// js/sheet.js: the file is a sound zip whose tabs hold what went in (read back with the system's unzip).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { Sheet } = require('../js/sheet.js');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubetree-sheet-')), f = path.join(dir, 'a.xlsx');
  const rows = [['Case', 'Alg', 'Time'], ['OLL 1', "R U2 R' <&> \"x\"", 1.23], ['', '(U) é', 0]];
  const read = p => execFileSync('unzip', ['-p', f, p.replace(/[[\]]/g, '\\$&')], { encoding: 'utf8' });
  const check = async (label) => {
    fs.writeFileSync(f, Buffer.from(await (await Sheet.xlsx([{ name: 'OLL', widths: [10, 40, 8], rows }, { name: 'oll', widths: [10], rows: [['a']] }, { name: 'A/B: [x]', widths: [10], rows: Array.from({ length: 3000 }, (_, i) => [`row ${i}`, i]) }])).arrayBuffer()));
    assert.match(execFileSync('unzip', ['-t', f], { encoding: 'utf8' }), /No errors detected/);
    const one = read('xl/worksheets/sheet1.xml');
    assert.ok(one.includes("R U2 R' &lt;&amp;&gt; &quot;x&quot;") && one.includes('(U) é') && one.includes('<c r="C2" s="2"><v>1.23</v></c>') && one.includes('<v>0</v>') && !one.includes('A3'));
    assert.ok(read('xl/workbook.xml').includes('name="OLL"') && read('xl/workbook.xml').includes('name="oll 2"') && read('xl/workbook.xml').includes('name="A B   x "'));
    assert.ok(read('xl/worksheets/sheet3.xml').includes('row 2999')); console.log(`PASS: ${label}, ${fs.statSync(f).size} bytes`);
  };
  await check('compressed');
  const keep = globalThis.CompressionStream; delete globalThis.CompressionStream; globalThis.CompressionStream = undefined;
  await check('a browser without compression'); globalThis.CompressionStream = keep;
  fs.rmSync(dir, { recursive: true });
  console.log('\nAll sheet tests passed.');
})().catch((e) => { console.error('FAIL:', e); process.exit(1); });
