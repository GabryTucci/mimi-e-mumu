"use strict";
// Codice QR di un indirizzo, disegnato qui: niente librerie né servizi esterni. Sempre versione 5, correzione L
// (37 moduli per lato, un blocco solo, fino a 106 byte): il link delle mucche ne occupa 76.
const Qr = (() => {
  const N = 37, DATI = 108, CORR = 26, FORMATO = 0b111011111000100;  // formato: livello L, maschera 0
  const esp = [], log = [];
  for (let i = 0, x = 1; i < 255; i++) { esp[i] = x; log[x] = i; x = x << 1 ^ (x > 127 ? 0x11d : 0); }
  const per = (a, b) => a && b ? esp[(log[a] + log[b]) % 255] : 0;
  function correzione(dati) {  // Reed-Solomon
    let g = [1];
    for (let i = 0; i < CORR; i++) g = [...g, 0].map((c, k) => c ^ (k ? per(g[k - 1], esp[i]) : 0));
    const r = [...dati, ...Array(CORR).fill(0)];
    for (let i = 0; i < dati.length; i++) { const c = r[i]; for (let k = 0; k <= CORR; k++) r[i + k] ^= per(g[k], c); }
    return r.slice(dati.length);
  }
  function moduli(testo) {
    const b = new TextEncoder().encode(testo);
    if (b.length > 106) throw new Error("testo troppo lungo per il QR");
    const bit = [];
    const metti = (v, n) => { for (let i = n - 1; i >= 0; i--) bit.push(v >> i & 1); };
    metti(4, 4); metti(b.length, 8); b.forEach(x => metti(x, 8)); metti(0, 4);
    const dati = [];
    for (let i = 0; i < bit.length; i += 8) dati.push(parseInt(bit.slice(i, i + 8).join(""), 2));
    for (let i = 0; dati.length < DATI; i++) dati.push(i % 2 ? 0x11 : 0xec);
    const flusso = [...dati, ...correzione(dati)].flatMap(x => [7, 6, 5, 4, 3, 2, 1, 0].map(i => x >> i & 1));

    const m = Array.from({ length: N }, () => Array(N).fill(null));  // null: ancora libero
    const centro = (cx, cy, raggio) => {  // quadrati concentrici: gli angoli e l'allineamento
      for (let y = -raggio; y <= raggio; y++) for (let x = -raggio; x <= raggio; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        if (m[cy + y]?.[cx + x] !== undefined) m[cy + y][cx + x] = raggio === 4 ? +(d !== 2 && d !== 4) : +(d !== 1);
      }
    };
    centro(3, 3, 4); centro(N - 4, 3, 4); centro(3, N - 4, 4); centro(30, 30, 2);
    for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = +(i % 2 === 0);
    const f = i => FORMATO >> i & 1;  // due copie del formato
    for (let i = 0; i < 6; i++) m[i][8] = f(i), m[8][5 - i] = f(9 + i);
    m[7][8] = f(6); m[8][8] = f(7); m[8][7] = f(8);
    for (let i = 0; i < 8; i++) m[8][N - 1 - i] = f(i);
    for (let i = 8; i < 15; i++) m[N - 15 + i][8] = f(i);
    m[N - 8][8] = 1;
    let k = 0;  // i dati a serpentina, due colonne alla volta da destra
    for (let x = N - 1, su = true; x > 0; x -= 2, su = !su) {
      if (x === 6) x--;
      for (let i = 0; i < N; i++) for (const c of [x, x - 1]) {
        const y = su ? N - 1 - i : i;
        if (m[y][c] === null) m[y][c] = (flusso[k++] || 0) ^ +((y + c) % 2 === 0);
      }
    }
    return m;
  }
  return {
    moduli,
    disegna(tela, testo) {  // sempre scuro su bianco, col margine: così lo leggono tutte le fotocamere
      const m = moduli(testo), q = 6, c = tela.getContext("2d");
      tela.width = tela.height = (N + 8) * q;
      c.fillStyle = "#fff"; c.fillRect(0, 0, tela.width, tela.height);
      c.fillStyle = "#1d1726";
      m.forEach((r, y) => r.forEach((v, x) => v && c.fillRect((x + 4) * q, (y + 4) * q, q, q)));
    },
  };
})();
