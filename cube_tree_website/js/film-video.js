/**
 * The pictures of a video file with their exact times: reads the tables of an MP4 or MOV file itself and lets the browser decode (WebCodecs). The file stays on the device.
 */
'use strict';

const FilmVideo = (() => {
  const SECOND = 1e6;
  async function bytes(file, from, to) { return new DataView(await file.slice(from, to).arrayBuffer()); }
  const name = (d, at) => String.fromCharCode(d.getUint8(at), d.getUint8(at + 1), d.getUint8(at + 2), d.getUint8(at + 3));
  const big = (d, at) => d.getUint32(at) * 2 ** 32 + d.getUint32(at + 4);
  // the boxes between two places of a view: [{ type, at (of its content), end }]
  function boxes(d, from, to) {
    const out = [];
    for (let at = from; at + 8 <= to;) {
      let size = d.getUint32(at), head = 8; const type = name(d, at + 4);
      if (size === 1) { size = big(d, at + 8); head = 16; } else if (size === 0) size = to - at;
      if (size < head) break;
      out.push({ type, at: at + head, end: Math.min(to, at + size) }); at += size;
    }
    return out;
  }
  const inside = (d, b, ...path) => { let x = b; for (const p of path) { x = x && boxes(d, x.at, x.end).find(y => y.type === p); } return x || null; };
  const hex = n => n.toString(16).padStart(2, '0');
  // what a decoder has to know: { codec, description }
  function codecOf(d, stsd) {
    const e = boxes(d, stsd.at + 8, stsd.end)[0]; if (!e) return null;
    const own = boxes(d, e.at + 78, e.end), get = t => own.find(b => b.type === t), part = b => new Uint8Array(d.buffer.slice(d.byteOffset + b.at, d.byteOffset + b.end)), size = { width: d.getUint16(e.at + 24), height: d.getUint16(e.at + 26) };
    const avc = get('avcC'), hevc = get('hvcC'), av1 = get('av1C'), vp9 = get('vpcC');
    if (avc) { const p = part(avc); return { ...size, codec: `avc1.${hex(p[1])}${hex(p[2])}${hex(p[3])}`, description: p }; }
    if (hevc) {
      const p = part(hevc), profile = p[1] & 31, flags = (p[2] << 24 | p[3] << 16 | p[4] << 8 | p[5]) >>> 0; let back = 0; for (let i = 0; i < 32; i++) if (flags & (1 << i)) back |= 1 << (31 - i);
      const more = [...p.slice(6, 12)]; while (more.length && !more[more.length - 1]) more.pop();
      return { ...size, codec: [`hvc1.${['', 'A', 'B', 'C'][p[1] >> 6]}${profile}`, (back >>> 0).toString(16), `${p[1] & 32 ? 'H' : 'L'}${p[12]}`, ...more.map(x => x.toString(16).toUpperCase())].join('.'), description: p };
    }
    if (av1) { const p = part(av1), deep = p[2] & 64 ? 10 : 8; return { ...size, codec: `av01.${p[1] >> 5}.${String(p[1] & 31).padStart(2, '0')}${p[2] & 128 ? 'H' : 'M'}.${String(deep).padStart(2, '0')}` }; }
    if (vp9) { const p = part(vp9); return { ...size, codec: `vp09.${String(p[4]).padStart(2, '0')}.${String(p[5]).padStart(2, '0')}.${String(p[6] >> 4).padStart(2, '0')}` }; }
    return null;
  }
  // quarter turns to the right that the picture is shown with
  function turned(d, tkhd) { const long = d.getUint8(tkhd.at) === 1, m = tkhd.at + (long ? 52 : 40), a = d.getInt32(m), b = d.getInt32(m + 4); return a > 0 ? 0 : b > 0 ? 1 : a < 0 ? 2 : 3; }
  // a file in fragments: the pictures of each fragment stand in its own table
  async function fragments(file, top, d, root, track, samples) {
    const all = (v, x, t) => boxes(v, x.at, x.end).filter(b => b.type === t), trex = all(d, inside(d, root, 'mvex') || { at: 0, end: 0 }, 'trex').find(b => d.getUint32(b.at + 4) === track), base = trex ? { length: d.getUint32(trex.at + 12), size: d.getUint32(trex.at + 16), flags: d.getUint32(trex.at + 20) } : { length: 0, size: 0, flags: 0 };
    let t = 0;
    for (const m of top.filter(b => b.type === 'moof')) {
      const f = await bytes(file, m.at, m.at + m.size), moof = boxes(f, 0, f.byteLength)[0]; let after = m.at;
      for (const traf of all(f, moof, 'traf')) {
        const tfhd = inside(f, traf, 'tfhd'), flags = f.getUint32(tfhd.at) & 0xffffff; if (f.getUint32(tfhd.at + 4) !== track) continue;
        let p = tfhd.at + 8, from = m.at; const own = { ...base }; if (flags & 1) { from = big(f, p); p += 8; } if (flags & 2) p += 4; if (flags & 8) { own.length = f.getUint32(p); p += 4; } if (flags & 16) { own.size = f.getUint32(p); p += 4; } if (flags & 32) own.flags = f.getUint32(p);
        const tfdt = inside(f, traf, 'tfdt'); if (tfdt) t = f.getUint8(tfdt.at) === 1 ? big(f, tfdt.at + 4) : f.getUint32(tfdt.at + 4);
        for (const run of all(f, traf, 'trun')) {
          const has = f.getUint32(run.at) & 0xffffff, n = f.getUint32(run.at + 4); let q = run.at + 8, at = after, one = own.flags; if (has & 1) { at = from + f.getInt32(q); q += 4; } if (has & 4) { one = f.getUint32(q); q += 4; }
          for (let i = 0; i < n; i++) {
            const x = { at, size: own.size, t, key: false }; let length = own.length, flag = i ? own.flags : one;
            if (has & 0x100) { length = f.getUint32(q); q += 4; } if (has & 0x200) { x.size = f.getUint32(q); q += 4; } if (has & 0x400) { flag = f.getUint32(q); q += 4; } if (has & 0x800) { x.t += f.getInt32(q); q += 4; }
            x.key = !(flag & 0x10000); samples.push(x); at += x.size; t += length;
          }
          after = at;
        }
      }
    }
    return t;
  }
  /** { width, height, turned, codec, description, samples: [{ at, size, t (microseconds), key }] in the order they are stored, seconds }, or null when the file is none that can be read */
  async function open(file) {
    let at = 0, moov = null; const top = [];
    while (at + 8 <= file.size && top.length < 50000) {
      const d = await bytes(file, at, Math.min(file.size, at + 16)); let size = d.getUint32(0); const type = name(d, 4);
      if (size === 1) size = big(d, 8); else if (size === 0) size = file.size - at;
      if (size < 8 || !/^[\w ]{4}$/.test(type)) break;
      top.push({ type, at, size }); at += size;
    }
    moov = top.find(b => b.type === 'moov'); if (!moov || moov.size > 2e8) return null;
    const d = await bytes(file, moov.at, moov.at + moov.size), root = boxes(d, 0, d.byteLength)[0];
    for (const trak of boxes(d, root.at, root.end).filter(b => b.type === 'trak')) {
      const mdia = inside(d, trak, 'mdia'), hdlr = mdia && inside(d, mdia, 'hdlr'); if (!hdlr || name(d, hdlr.at + 8) !== 'vide') continue;
      const mdhd = inside(d, mdia, 'mdhd'), scale = d.getUint8(mdhd.at) === 1 ? d.getUint32(mdhd.at + 20) : d.getUint32(mdhd.at + 12), stbl = inside(d, mdia, 'minf', 'stbl'), get = t => inside(d, stbl, t), codec = codecOf(d, get('stsd')); if (!codec) return null;
      const table = (b, width, f) => { const n = d.getUint32(b.at + 4); return Array.from({ length: n }, (_, i) => f(b.at + 8 + i * width)); };
      const stsz = get('stsz'), same = d.getUint32(stsz.at + 4), n = d.getUint32(stsz.at + 8), sizes = i => same || d.getUint32(stsz.at + 12 + 4 * i), co64 = get('co64'), chunks = co64 ? table(co64, 8, p => big(d, p)) : table(get('stco'), 4, p => d.getUint32(p));
      const runs = table(get('stsc'), 12, p => [d.getUint32(p) - 1, d.getUint32(p + 4)]), stss = get('stss'), keys = stss ? new Set(table(stss, 4, p => d.getUint32(p) - 1)) : null, ctts = get('ctts'), samples = [];
      let run = 0; for (let c = 0, i = 0; c < chunks.length && i < n; c++) { while (run + 1 < runs.length && runs[run + 1][0] <= c) run++; let p = chunks[c]; for (let k = 0; k < runs[run][1] && i < n; k++, i++) { samples.push({ at: p, size: sizes(i), t: 0, key: !keys || keys.has(i) }); p += sizes(i); } }
      let i = 0, t = 0; for (const [count, step] of table(get('stts'), 8, p => [d.getUint32(p), d.getUint32(p + 4)])) for (let k = 0; k < count && i < n; k++) { samples[i++].t = t; t += step; }
      if (ctts) { i = 0; for (const [count, off] of table(ctts, 8, p => [d.getUint32(p), d.getInt32(p + 4)])) for (let k = 0; k < count && i < n; k++) samples[i++].t += off; }
      if (!n) t = await fragments(file, top, d, root, d.getUint32(inside(d, trak, 'tkhd').at + (d.getUint8(inside(d, trak, 'tkhd').at) === 1 ? 20 : 12)), samples);
      if (!samples.length) return null;
      // (what the edit list leaves out at the start is not shown; times count from there)
      const elst = inside(d, trak, 'edts', 'elst'); let zero = Math.min(...samples.slice(0, 50).map(s => s.t));      // (in pictures' own order)
      if (elst) { const v = d.getUint8(elst.at), rows = Array.from({ length: d.getUint32(elst.at + 4) }, (_, k) => (v === 1 ? big(d, elst.at + 16 + 20 * k) : d.getInt32(elst.at + 12 + 12 * k))), first = rows.find(x => x >= 0 && x < 2 ** 50); if (first !== undefined) zero = first; }
      for (const s of samples) s.t = Math.round((s.t - zero) * SECOND / scale);
      return { ...codec, turned: turned(d, inside(d, trak, 'tkhd')), samples, seconds: t / scale };
    }
    return null;
  }
  /** can this browser decode it */
  async function can(v) { try { return typeof VideoDecoder !== 'undefined' && (await VideoDecoder.isConfigSupported(config(v))).supported === true; } catch (e) { return false; } }
  const config = v => ({ codec: v.codec, codedWidth: v.width, codedHeight: v.height, ...(v.description ? { description: v.description } : {}), optimizeForLatency: false });
  const MOST = 12;      // pictures that wait for their reader, so that memory stays small
  /** the pictures from..to (microseconds), in the order they are shown: each(frame, t) is waited for; the frame is closed afterwards, unless the answer is true: then it is the caller's. alive(): go on? */
  async function pictures(file, v, from, to, each, alive = () => true) {
    const S = v.samples; let first = 0; for (let i = 0; i < S.length; i++) if (S[i].key && S[i].t <= from) first = i;
    const waiting = []; let failed = null, wake = () => {}; const woken = () => new Promise((r) => { wake = r; });
    const dec = new VideoDecoder({ output: (f) => { if (f.timestamp >= from && f.timestamp < to) { waiting.push(f); wake(); } else f.close(); }, error: (e) => { failed = e; wake(); } });
    dec.configure(config(v)); let fed = first, flushed = false, buffer = null, start = 0; const late = to + SECOND;
    try {
      for (;;) {
        if (failed) throw failed;
        if (!alive()) return false;
        while (!flushed && waiting.length < MOST && dec.decodeQueueSize < MOST) {
          const s = S[fed];
          if (!s || (s.key && s.t > to) || s.t > late) { flushed = true; dec.flush().then(() => { flushed = 'done'; wake(); }, (e) => { failed = failed || e; wake(); }); break; }
          if (!buffer || s.at < start || s.at + s.size > start + buffer.byteLength) { start = s.at; buffer = await file.slice(start, start + Math.max(s.size, 4 << 20)).arrayBuffer(); }
          dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: s.t, data: new Uint8Array(buffer, s.at - start, s.size) })); fed++;
        }
        if (waiting.length) { const f = waiting.shift(); let kept = false; try { kept = await each(f, f.timestamp) === true; } finally { if (!kept) f.close(); } } else if (flushed === 'done') return true; else await Promise.race([woken(), new Promise(r => setTimeout(r, 20))]);
      }
    } finally { waiting.forEach(f => f.close()); if (dec.state !== 'closed') dec.close(); }
  }
  return { open, can, pictures };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { FilmVideo };
