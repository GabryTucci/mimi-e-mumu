"use strict";
// Il disegno alla risoluzione dello schermo: comandi in punti del pannello (web/src/nitido.cpp), eseguiti dal canvas del
// browser con i font veri. Ciò che è a pixel grossi (mucche, cibi) si ingrandisce senza sfumare.
const Disegno = (() => {
  const tela = document.getElementById("tela");
  let cx = tela.getContext("2d", { alpha: false }), s = 1, zona = "";
  const principale = cx, rd = Math.round, G = Math.PI / 180;
  const FONT = [["italic 400 ", 22, "KMath, LM, KMain, KAms, serif"], ["400 ", 14, "Geist, KMain, KAms, system-ui, sans-serif"],
                ["400 ", 14, "GeistMono, KMain, KAms, ui-monospace, monospace"], ["400 ", 20, "Geist, KMain, KAms, system-ui, sans-serif"],
                ...[14, 16, 22].map(px => ["500 ", px, "Geist, KMain, KAms, system-ui, sans-serif"]),
                ...[20, 30].map(px => ["400 ", px, "LMR, KMain, serif"]), ["400 ", 28, "GeistMono, ui-monospace, monospace"]];
  let caratteri = [];
  const tinte = new Map(), larghe = new Map(), figure = new Map(), sfondi = new Map();
  function colore(c, o) {  // o: 0-255
    const k = c * 256 + o;
    let t = tinte.get(k);
    if (!t) {
      t = `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${o / 255})`;
      if (tinte.size > 3000) tinte.clear();
      tinte.set(k, t);
    }
    return t;
  }
  const intero = (...v) => v.every(Number.isInteger);
  // Ciò che sta fermo su punti interi si appoggia ai pixel dello schermo: bordi netti. Il resto si muove liscio.
  const lati = (x, y, w, h) => intero(x, y, w, h) ? [rd(x * s), rd(y * s), rd((x + w) * s), rd((y + h) * s)] : [x * s, y * s, (x + w) * s, (y + h) * s];
  function sagoma(x0, y0, x1, y1, r) {
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    if (r < .5) return cx.rect(x0, y0, x1 - x0, y1 - y0);
    cx.moveTo(x0 + r, y0);
    cx.arcTo(x1, y0, x1, y1, r); cx.arcTo(x1, y1, x0, y1, r); cx.arcTo(x0, y1, x0, y0, r); cx.arcTo(x0, y0, x1, y0, r);
    cx.closePath();
  }
  function nuova(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  let tracciato = false;
  return {
    get scala() { return s; },
    misura(w, h, scala) {  // pixel veri della tela, pixel per punto
      tela.width = w; tela.height = h; s = scala;
      zona = "";
      cx.save();
      caratteri = FONT.map(([a, px, f]) => `${a}${px * s}px ${f}`);
      for (const c of sfondi.values()) c.width = 0;
      sfondi.clear(); larghe.clear();
    },
    pronti: () => Promise.all(FONT.map(([a, px, f]) => document.fonts.load(`${a}${px}px ${f}`, "Mimì 0123 αψχβσ∂∞∪⋆⊗∇"))).then(() => larghe.clear()),
    ritaglia(x0, y0, x1, y1) {
      const z = `${x0},${y0},${x1},${y1}`;
      if (z === zona) return;
      zona = z;
      cx.restore(); cx.save();
      cx.beginPath(); cx.rect(x0, y0, x1 - x0, y1 - y0); cx.clip();
    },
    forma(x, y, w, h, r, c, o) {
      if (o <= 0) return;
      const [x0, y0, x1, y1] = lati(x, y, w, h);
      cx.fillStyle = colore(c, o);
      if (r < .5) return cx.fillRect(x0, y0, x1 - x0, y1 - y0);
      cx.beginPath(); sagoma(x0, y0, x1, y1, r * s); cx.fill();
    },
    bordo(x, y, w, h, r, sp, c, o) {
      if (o <= 0 || sp <= 0) return;
      const [x0, y0, x1, y1] = lati(x, y, w, h), g = Math.max(1, rd(sp * s));
      cx.strokeStyle = colore(c, o); cx.lineWidth = g;
      cx.beginPath(); sagoma(x0 + g / 2, y0 + g / 2, x1 - g / 2, y1 - g / 2, Math.max(0, Math.min(r * s, (x1 - x0) / 2, (y1 - y0) / 2) - g / 2)); cx.stroke();
    },
    arco(x, y, r, sp, da, a, tondo, c, o) {
      if (o <= 0 || da === a) return;
      if (a < da) a += 360;
      cx.strokeStyle = colore(c, o); cx.lineWidth = sp * s; cx.lineCap = tondo ? "round" : "butt";
      cx.beginPath(); cx.arc(x * s, y * s, (r - sp / 2) * s, da * G, a * G); cx.stroke();
    },
    linea(x0, y0, x1, y1, sp, c, o) {
      cx.strokeStyle = colore(c, o); cx.lineWidth = sp * s; cx.lineCap = "round";
      cx.beginPath(); cx.moveTo(x0 * s, y0 * s); cx.lineTo(x1 * s, y1 * s); cx.stroke();
    },
    testo(t, f, x, y, w, c, o) {  // w: la larghezza secondo i font del pannello, appena diversa
      cx.font = caratteri[f];
      const k = f + t;
      let v = larghe.get(k);
      if (v === undefined) {
        if (larghe.size > 800) larghe.clear();
        larghe.set(k, v = cx.measureText(t).width);
      }
      const q = v > 0 ? Math.min(1.08, Math.max(.92, w * s / v)) : 1;
      cx.fillStyle = colore(c, o);
      cx.setTransform(q, 0, 0, 1, (x + (w - v * q / s) / 2) * s, rd(y * s));
      cx.fillText(t, 0, 0);
      cx.setTransform(1, 0, 0, 1, 0, 0);
    },
    ha: k => figure.has(k),
    // formato 0: RGB565, 1: RGB565 poi la trasparenza, 2: ARGB, 3: ARGB dove zero è vuoto e il resto è pieno
    carica(k, m, p, w, h, passo, formato) {
      let e = figure.get(k);
      if (!e || e.width !== w || e.height !== h) {
        if (figure.size > 160) for (const v of [...figure.keys()].filter(v => v <= -1000)) figure.delete(v);
        figure.set(k, e = nuova(w, h));
        e.cx = e.getContext("2d");
        e.dati = e.cx.createImageData(w, h);
      }
      const d = e.dati.data;
      for (let y = 0, i = 0; y < h; y++)
        for (let x = 0; x < w; x++, i += 4) {
          if (formato < 2) {
            const q = p + y * passo + 2 * x, v = m[q] | m[q + 1] << 8;
            d[i] = (v >> 11) * 255 / 31; d[i + 1] = (v >> 5 & 63) * 255 / 63; d[i + 2] = (v & 31) * 255 / 31;
            d[i + 3] = formato ? m[p + passo * h + y * passo / 2 + x] : 255;
          } else {
            const q = p + y * passo + 4 * x;
            d[i] = m[q + 2]; d[i + 1] = m[q + 1]; d[i + 2] = m[q];
            d[i + 3] = formato === 2 ? m[q + 3] : m[q] | m[q + 1] | m[q + 2] | m[q + 3] ? 255 : 0;
          }
        }
      e.cx.putImageData(e.dati, 0, 0);
      if (k > 0 || k <= -1000) e.dati = null;  // non cambia più
    },
    immagine(k, x, y, w, h, o, liscia) {
      const e = figure.get(k);
      if (!e) return;
      cx.imageSmoothingEnabled = !!liscia;
      if (o < 255) cx.globalAlpha = o / 255;
      const l = rd(w * s), a = rd(h * s);
      cx.drawImage(e, rd(x * s), rd(y * s), l, a);
      cx.globalAlpha = 1;
    },
    // ---- sfondi: disegnati una volta per mucca e stanza, poi copiati
    sfondo(m, st) {
      const k = m + "/" + st, c = sfondi.get(k);
      if (c) { sfondi.delete(k); sfondi.set(k, c); return 1; }
      if (sfondi.size >= 4) { const [v, x] = sfondi.entries().next().value; x.width = 0; sfondi.delete(v); }
      const n = nuova(tela.width, tela.height);
      sfondi.set(k, n);
      cx = n.getContext("2d", { alpha: false });
      return 0;
    },
    sfondoFine() { cx = principale; },
    rett(x0, y0, x1, y1, c, a) {
      cx.fillStyle = colore(c, rd(a * 255 * 16) / 16);
      const l = rd(x0 * s), u = rd(y0 * s);
      cx.fillRect(l, u, Math.max(1, rd(x1 * s) - l), Math.max(1, rd(y1 * s) - u));
    },
    punti(p) {
      if (!tracciato) { cx.beginPath(); tracciato = true; }
      cx.moveTo(p[0] * s, p[1] * s);
      for (let i = 2; i < p.length; i += 2) cx.lineTo(p[i] * s, p[i + 1] * s);
      if (p.length > 4 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) cx.closePath();
    },
    tinta(tipo, v) { this.v = v; this.tipo = tipo; },
    dipingi(a, sp) {
      const v = this.v, tipo = this.tipo, col = i => `rgba(${rd(v[i + 1] * 255)},${rd(v[i + 2] * 255)},${rd(v[i + 3] * 255)},${v[i + 4] * a})`;
      tracciato = false;
      let f = col(4);
      if (tipo) {
        const n = (v.length - 4) / 5, fine = tipo === 2 ? v[4 + 5 * (n - 1)] : 1;
        f = tipo === 1 ? cx.createLinearGradient(0, v[0] * s, 0, v[1] * s) : cx.createRadialGradient(0, 0, 0, 0, 0, fine);
        for (let i = 0; i < n; i++) f.addColorStop(v[4 + 5 * i] / fine, col(4 + 5 * i));
        if (tipo === 2) cx.setTransform(v[2] * s, 0, 0, v[3] * s, v[0] * s, v[1] * s);
      }
      if (sp) { cx.strokeStyle = f; cx.lineWidth = sp * s; cx.lineCap = cx.lineJoin = "round"; cx.stroke(); }
      else { cx.fillStyle = f; cx.fill(); }
      cx.setTransform(1, 0, 0, 1, 0, 0);
    },
    scena(m0, m1, st, taglio, pendenza) {  // taglio: dove la diagonale incontra il bordo di sopra del palco
      cx.drawImage(sfondi.get(m0 + "/" + st), 0, 0);
      if (m1 < 0) return;
      const h = tela.height, y0 = (h / s - 480) / 2, x = y => (taglio - (y / s - y0) * pendenza) * s;
      cx.save();
      cx.beginPath(); cx.moveTo(x(0), 0); cx.lineTo(tela.width + h, 0); cx.lineTo(tela.width + h, h); cx.lineTo(x(h), h); cx.clip();
      cx.drawImage(sfondi.get(m1 + "/" + st), 0, 0);
      cx.restore();
    },
  };
})();
