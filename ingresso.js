"use strict";
// L'ingresso, a pixel come l'avvio di MILKeX, una metà per mucca. A sinistra la nuvola di probabilità di un elettrone: ogni
// punto è estratto da |ψ|² dell'orbitale 3d, arancione dove ψ è positiva e viola dove è negativa, e la misura la fa diventare
// Mimì. A destra una galassia a spirale, più veloce al centro, che si addensa in Mumù. Ogni punto è un pixel della testa
// (ingresso.png, da strumenti/icone.py). Appena l'app è pronta le due metà si aprono lungo la diagonale.
const Ingresso = (() => {
  const velo = document.getElementById("ingresso"), tela = velo.querySelector("canvas"), g = tela.getContext("2d");
  const { sin, cos, PI, exp, min, max, floor, round, sqrt, log } = Math, L = 128, PENDE = .4;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FORMA = .95, FATTA = 1.95, RIDE = 2.35, PRONTI = 3.1, APRE = .5;  // secondi
  let gia = false;
  try { gia = !!sessionStorage.getItem("mimi-mumu.ingresso"); sessionStorage.setItem("mimi-mumu.ingresso", "1"); } catch {}
  let seme = 11;
  const rnd = () => (seed => (seme = seed) / 2147483647)(seme * 16807 % 2147483647);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(b => (b + .5) / 16);
  const u32 = h => (0xff000000 | (h & 255) << 16 | h & 0xff00 | h >> 16) >>> 0;
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v, dolce = u => (u = cl(u), u * u * (3 - 2 * u));
  let w = 0, h = 0, im = null, C = null, sfondo = null, taglio = null, teste = null, punti = [], t0 = 0, via = -1, pronto = false, finito = false, formate = [], fuori = null;

  // ---- i punti di partenza
  function orbitale() {  // 3d_xz: ψ ∝ r² e^(-r/3) · xz/r²
    for (;;) {
      const x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1, r = sqrt(x * x + y * y + z * z);
      if (r > 1) continue;
      const a = r * 18, psi = x * z / (r * r + 1e-9) * a * a * exp(-a / 3);
      if (rnd() * 6 < psi * psi) return [x, y, z, psi > 0 ? u32(0xdb6a2c) : u32(0x7a4fd0)];
    }
  }
  const STELLE = [0xfffdf8, 0xc9bdf0, 0x9f7ae8, 0xf0884a, 0x6a5a96].map(u32);
  function stella() {  // raggio esponenziale, due bracci a spirale logaritmica
    const r = min(1, .04 - .3 * log(1 - rnd() * .96)), nucleo = r < .13;
    const a = nucleo ? rnd() * 2 * PI : (rnd() < .5 ? 0 : PI) + 2.6 * log(r + .05) + (rnd() + rnd() - 1) * .75;
    return [r, a, (rnd() - .5) * .09, nucleo ? STELLE[rnd() < .6 ? 0 : 3] : STELLE[floor(rnd() * 5)]];
  }
  function prepara() {
    punti = [0, 1].map(m => {
      const p = [], d = teste[m];
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (d[y * L + x] >>> 24 > 127)
        p.push({ x: x - 64, y: y - 58, c: d[y * L + x] | 0xff000000, da: m ? stella() : orbitale(), q: rnd() * .3 + Math.hypot(x - 64, y - 58) / 64 * .18 });
      return p;
    });
  }

  // ---- misure: pixel grossi di 2 punti sul telefono, di più su schermi grandi
  function misura() {
    const W = velo.clientWidth, H = velo.clientHeight, P = max(1, round(min(H / 190, W / 300) * 2) / 2);
    const nw = Math.ceil(W / P), nh = Math.ceil(H / P);
    if (!W || (nw === w && nh === h)) return;
    w = nw; h = nh;
    tela.width = w; tela.height = h;
    tela.style.width = w * P + "px"; tela.style.height = h * P + "px";
    im = g.createImageData(w, h); C = new Uint32Array(im.data.buffer); sfondo = new Uint32Array(w * h); taglio = new Int16Array(h);
    velo.style.setProperty("--cy", centro()[1] * P + "px");
    seme = 7;
    for (let y = 0; y < h; y++) {
      const t = taglio[y] = round(w / 2 - (y - h / 2) * PENDE);
      for (let x = 0; x < w; x++) {
        if (x < t) { sfondo[y * w + x] = u32(x % 16 === 8 || y % 16 === 8 ? 0xe9e3d8 : 0xf6f1e8); continue; }
        const v = 1 - Math.hypot(x - w * .8, y - h * .3) / (h * .9);  // il velo viola
        sfondo[y * w + x] = u32(v > B4[(y & 3) << 2 | x & 3] ? 0x24183e : 0x100c1b);
      }
    }
    for (let i = w * h / 420; i > 0; i--) {
      const x = floor(rnd() * w), y = floor(rnd() * h);
      if (x > taglio[y] + 2) sfondo[y * w + x] = STELLE[floor(rnd() * 5)];
    }
    fuori = null;
  }
  const centro = () => [[round(w * .26), round(w * .74)], round(h * .42)];

  function disegna(t) {
    C.set(sfondo);
    const [cx, cy] = centro(), gr = min(h * .42, w * .23);
    for (let m = 0; m < 2; m++) {
      const fatta = t >= FATTA, posa = t >= RIDE ? 2 : t >= FATTA + .18 && t < FATTA + .3 ? 1 : 0;
      const salto = t >= RIDE && !calmo ? round(4 * max(0, sin((t - RIDE - m * .09) / .34 * PI)) * (t - RIDE - m * .09 < .34 ? 1 : 0)) : 0;
      if (fatta) {
        const d = teste[posa * 2 + m];
        for (let y = 0; y < L; y++) {
          const Y = cy + y - 58 - salto;
          if (Y < 0 || Y >= h) continue;
          for (let x = 0; x < L; x++) {
            const c = d[y * L + x], X = cx[m] + x - 64;
            if (c >>> 24 > 127 && X >= 0 && X < w) C[Y * w + X] = c | 0xff000000;
          }
        }
        continue;
      }
      const nasce = 1 - (1 - cl(t / .6)) ** 3, gira = t * 1.5;
      for (const p of punti[m]) {
        if (p.q * 1.4 > t * 1.6 && t < .5) continue;  // compaiono a poco a poco
        const [a, b, z, c] = p.da, u = dolce((t - FORMA - p.q) / (FATTA - FORMA - .5));
        let x, y;
        if (m) {  // verso l'interno girando sempre più in fretta, come materia che cade
          const an = b + t * .55 / (a + .18) + u * 2.4, r = a * gr * 1.15 * nasce;
          x = r * cos(an); y = r * sin(an) * .42 + x * -.22 + z * gr;
        } else {
          x = (a * cos(gira) + z * sin(gira)) * gr * 1.25 * nasce; y = b * gr * 1.25 * nasce;
          const v = (z * cos(gira) - a * sin(gira)) * nasce; y += v * gr * .5;
        }
        const X = round(cx[m] + x + (p.x - x) * u), Y = round(cy + y + (p.y - y) * u);
        if (X >= 0 && X < w && Y >= 0 && Y < h && (X >= taglio[Y]) === !!m) C[Y * w + X] = u > .72 ? p.c : c;
      }
    }
  }
  function apri(k) {  // le due metà scorrono via, ognuna con la sua mucca
    if (!fuori) fuori = C.slice();
    const d = round(k * k * (3 - 2 * k) * (w / 2 + h * PENDE / 2 + 2));
    C.fill(0);
    for (let y = 0; y < h; y++) {
      const o = y * w, t = taglio[y];
      if (t - d > 0) C.set(fuori.subarray(o + d, o + t), o);
      if (t + d < w) C.set(fuori.subarray(o + t, o + w - d), o + t + d);
    }
  }
  function passo(ora) {
    if (finito) return;
    misura();
    let t = (ora - t0) / 1000;
    if (w && teste) {
      if (via < 0) {
        disegna(t);
        velo.classList.toggle("nomi", t >= FATTA - .25);
        velo.classList.toggle("aspetta", t >= PRONTI && !pronto);
        if (pronto && t >= PRONTI) { via = ora; velo.classList.add("via"); }
      }
      if (via >= 0) {
        const k = (ora - via) / 1000 / APRE;
        if (k >= 1) return chiudi();
        apri(k);
      }
      g.putImageData(im, 0, 0);
    }
    requestAnimationFrame(passo);
  }
  function chiudi() { finito = true; velo.remove(); punti = []; teste = fuori = null; }

  const figura = new Image();
  const pronte = new Promise(r => {
    figura.onerror = () => { chiudi(); r(); };
    figura.onload = () => {
      const c = document.createElement("canvas");
      c.width = 2 * L; c.height = 3 * L;
      const k = c.getContext("2d", { willReadFrequently: true });
      k.drawImage(figura, 0, 0);
      teste = Array.from({ length: 6 }, (_, i) => new Uint32Array(k.getImageData(i % 2 * L, (i >> 1) * L, L, L).data.buffer));
      prepara();
      t0 = performance.now() - (gia || calmo ? FATTA * 1000 : 0);  // alla seconda volta, o senza animazioni, sono già formate
      requestAnimationFrame(passo);
      // l'avvio del programma ferma la pagina per un attimo: lo si fa quando sono ferme anche loro
      setTimeout(r, gia || calmo ? 50 : (RIDE + .45) * 1000);
      // pagina in secondo piano: niente fotogrammi, e l'ingresso non deve restare davanti
      setInterval(() => { if (!finito && pronto && performance.now() - t0 > (PRONTI + 2.5) * 1000) chiudi(); }, 1000);
    };
    figura.src = "ingresso.png";
  });
  velo.addEventListener("pointerdown", () => { if (teste) t0 = min(t0, performance.now() - PRONTI * 1000); });  // un tocco: subito
  return { pronte, entra() { pronto = true; }, togli: chiudi };
})();
