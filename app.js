"use strict";
// La pagina attorno al programma (mucche.js, compilato da web/src): schermo, dito, suoni, memoria del telefono.
const $ = id => document.getElementById(id);
const scena = $("scena"), tela = $("tela");
const CHIAVE = "mimi-mumu.pet", VOLUME = "mimi-mumu.volume", COLONNA = "mimi-mumu.colonna";
let M = null, scala = 1, girata = false, avviata = false;

// ---- memoria: può mancare (navigazione privata), e allora si gioca senza salvare
const leggi = k => { try { return localStorage.getItem(k); } catch { return null; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const in64 = b => btoa(String.fromCharCode(...b));
const da64 = s => { try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; } };

// ---- schermo: tutto. Il palco 800x480 del pannello il più grande possibile, la scena prosegue attorno; col telefono in
// piedi si gira di lato. La tela ha i pixel veri dello schermo.
let largo = 0, alto = 0;  // della scena, in px della pagina
function adatta() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  girata = h > w && matchMedia("(pointer: coarse)").matches;
  [largo, alto] = girata ? [h, w] : [w, h];
  scala = Math.min(largo / 800, alto / 480);
  scena.style.cssText = `width:${largo}px;height:${alto}px;margin:${-alto / 2}px 0 0 ${-largo / 2}px;transform:${girata ? "rotate(90deg)" : "none"}`;
  const W = 2 * Math.ceil(largo / scala / 2 - .01), H = 2 * Math.ceil(alto / scala / 2 - .01), denso = Math.min(devicePixelRatio || 1, 3.2 / scala);
  $("sopra").style.cssText = `width:${W}px;height:${H}px;transform:scale(${scala})`;
  if (!M) return;
  const b = getComputedStyle($("bordi")), [su, dx, giu, sx] = ["Top", "Right", "Bottom", "Left"].map(l => Math.round((parseFloat(b["padding" + l]) || 0) / scala));
  const bordi = girata ? [su, dx, giu, sx] : [sx, su, dx, giu];  // sinistra, sopra, destra, sotto della scena
  // la barra di iPhone è sottile e in mezzo: basta poco; la tacca invece va evitata per intero
  bordi[3] = Math.round(bordi[3] * .6);
  const chiave = [largo, alto, denso, ...bordi].join();
  if (chiave === adatta.fatta) return;
  adatta.fatta = chiave;
  Disegno.misura(Math.round(largo * denso), Math.round(alto * denso), scala * denso);
  M._misura(W, H, ...bordi);
}
addEventListener("resize", adatta);
addEventListener("orientationchange", () => setTimeout(adatta, 300));  // iPhone dà le misure giuste un attimo dopo
adatta();

function punto(e) {  // dal vetro alla scena
  const x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2;
  return girata ? [(y + largo / 2) / scala, (alto / 2 - x) / scala] : [(x + largo / 2) / scala, (y + alto / 2) / scala];
}
let dito = null;
function tocca(e, giu) {
  if (!M) return;
  const [x, y] = punto(e);
  M._dito(Math.round(x), Math.round(y), giu);
}
tela.addEventListener("pointerdown", e => {
  if (dito !== null) return;  // un dito alla volta, come sul pannello
  dito = e.pointerId;
  tela.setPointerCapture(dito);
  tocca(e, 1);
});
tela.addEventListener("pointermove", e => { if (e.pointerId === dito) tocca(e, 1); });
for (const t of ["pointerup", "pointercancel"])
  tela.addEventListener(t, e => { if (e.pointerId === dito) { dito = null; tocca(e, 0); } });
addEventListener("contextmenu", e => { if (e.target === tela) e.preventDefault(); });
addEventListener("touchmove", e => { if (e.target !== $("codice")) e.preventDefault(); }, { passive: false });  // niente rimbalzo su iPhone

// ---- suoni: il browser li permette solo dopo un tocco
let audio = null, uscita = null, musica = null;
const pronti = {};
let volume = leggi(VOLUME) === null ? 80 : Math.min(100, Math.max(0, +leggi(VOLUME) || 0));
const guadagno = () => (volume / 100) ** 1.6;
async function carica(nome) {
  if (!pronti[nome]) pronti[nome] = fetch(`suoni/${nome}.mp3`).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b));
  try { return await pronti[nome]; } catch { delete pronti[nome]; return null; }
}
function sveglia() {
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    audio = new A();
    uscita = audio.createGain();
    uscita.gain.value = guadagno();
    uscita.connect(audio.destination);
    for (const n of ["giusto", "sbagliato", "clic"]) carica(n);
  }
  if (audio.state !== "running" && !document.hidden) audio.resume().catch(() => {});
}
for (const t of ["pointerdown", "pointerup", "keydown"]) addEventListener(t, sveglia, true);
function parti(buf, quanto = 1, giro = false) {
  const s = audio.createBufferSource(), g = audio.createGain();
  s.buffer = buf;
  s.loop = giro;
  g.gain.value = quanto;
  s.connect(g).connect(uscita);
  s.start();
  return s;
}
async function effetto(nome) {
  if (!audio) return;
  const b = await carica(nome);
  if (b) parti(b);
}

// ---- quello che chiede il programma (web/src/browser.cpp)
window.Pagina = {
  misura: () => adatta(),
  suona(pcm, hz) {
    if (!audio || audio.state !== "running") return;
    const b = audio.createBuffer(1, pcm.length, hz), c = b.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) c[i] = pcm[i] / 32768;
    parti(b);
  },
  salva(b) {
    scrivi(CHIAVE, in64(b));
    if (M?._toccata()) cura();
  },
  carica() { const s = leggi(CHIAVE); return s ? da64(s) : null; },
  colonnaNascosta: () => leggi(COLONNA) === "no",
  salvaColonna: (nascosta) => scrivi(COLONNA, nascosta ? "no" : "si"),
  volume: () => volume,
  cambiaVolume(v, fine) {
    volume = v;
    if (uscita) uscita.gain.value = guadagno();
    if (fine) { scrivi(VOLUME, v); effetto("clic"); }
  },
  effetto,
  async musica(quale, suona) {
    if (musica) { try { musica.stop(); } catch {} musica = null; }
    const mia = Pagina.turno = {};
    if (!audio) return;
    if (!suona) return effetto(`${quale}_fine`);
    const b = await carica(`${quale}_musica`);
    if (b && Pagina.turno === mia) musica = parti(b, .6, true);  // il gioco può essere già finito
  },
  riquadro(titolo, testo) {
    const r = $("riquadro");
    r.children[0].textContent = titolo;
    r.children[1].textContent = testo;
    r.classList.add("su");
    clearTimeout(Pagina.via);
    Pagina.via = setTimeout(() => r.classList.remove("su"), 4500);
  },
  tema(mumu) {
    document.documentElement.dataset.mucca = mumu ? "mumu" : "mimi";
    document.querySelector("meta[name=theme-color]").content = mumu ? "#100c1b" : "#f6f1e8";
  },
  avvisi: () => Avvisi.apri(),
  sposta() {
    M._salva_ora();
    $("codice").value = "";
    $("esito").textContent = "";
    mostraConto();
    $("sposta").hidden = false;
  },
};

// ---- il codice delle mucche: "MM1-" + i byte del salvataggio + un controllo, così un codice monco non passa
const somma = b => b.reduce((s, x) => (s * 31 + x) >>> 0, 7);
const codice = () => { const s = leggi(CHIAVE); return s ? `MM1-${s}-${somma(da64(s)).toString(36)}` : ""; };
function usa(testo) {
  const m = /^MM1-([A-Za-z0-9+/=]+)-([0-9a-z]+)$/.exec(testo.replace(/\s+/g, ""));
  const b = m && da64(m[1]);
  if (!b || somma(b).toString(36) !== m[2]) return false;
  const p = M._malloc(b.length);
  M.HEAPU8.set(b, p);
  const ok = M._ripristina(p, b.length);
  M._free(p);
  return !!ok;
}
$("copia").onclick = async () => {
  const c = codice();
  $("codice").value = c;
  if (!c) return void ($("esito").textContent = "Questo browser non salva i dati: niente codice.");
  try {
    await navigator.clipboard.writeText(c);
    $("esito").textContent = "Copiato: è una copia di adesso, da incollare qui sull'altro dispositivo.";
  } catch {
    $("codice").select();
    $("esito").textContent = "Il codice è qui sopra: tienilo premuto per copiarlo.";
  }
};
let certo = "";
$("usa").onclick = () => {
  const t = $("codice").value.trim(), g = delLink(t);
  if (!t) return void ($("esito").textContent = "Prima incolla qui sopra il link o il codice.");
  if (g) return arrivo(g);
  if (certo !== t) {  // prende il posto delle mucche di adesso: due tocchi
    certo = t;
    $("esito").textContent = "Sostituisce le mucche di questo telefono. Tocca di nuovo per confermare.";
    return;
  }
  certo = "";
  if (!usa(t)) return void ($("esito").textContent = "Codice non valido o incompleto: non è cambiato niente.");
  $("sposta").hidden = true;
  Pagina.riquadro("Bentornate", "Mimì e Mumù sono arrivate su questo telefono.");
};
$("codice").oninput = () => { certo = ""; };
$("chiudi").onclick = () => { $("sposta").hidden = true; };

// ---- le stesse mucche su più dispositivi, dal Worker di MILKeX. O con GitHub, e la pagina riceve solo un permesso per le
// mucche, mai la chiave di GitHub; o senza account, con un link che contiene un segreto casuale: chi ce l'ha ha le mucche.
// Il server confronta: vale la cura più recente.
const SERVER = "https://milkex-auth.gabrieletucci05.workers.dev", CONTO = "mimi-mumu.conto";
let conto = null, inCorso = false, presto = 0, ultimo = 0;  // conto: { p: permesso, nome, rev, at, crea }; crea: il gruppo del link nasce da qui
try { conto = JSON.parse(leggi(CONTO)); if (conto) delete conto.fermo; } catch {}
const ricorda = () => conto ? scrivi(CONTO, JSON.stringify(conto)) : localStorage.removeItem(CONTO);
const gruppo = () => /^g1\./.test(conto?.p || "") ? conto.p.slice(3) : "";
const delLink = t => /[#&]g=([0-9a-f]{32})(?![0-9a-z])/i.exec(t.replace(/\s+/g, ""))?.[1].toLowerCase() || "";
const link = g => location.origin + location.pathname + "#g=" + g;
const inHex = b => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
function mostraConto(testo) {
  $("stato").textContent = testo || (gruppo() ? "Collegate con un link: le stesse mucche su tutti i dispositivi che l'hanno aperto."
    : conto ? `Collegate a ${conto.nome || "GitHub"}: le stesse mucche su tutti i dispositivi con questo account.`
    : "Le stesse mucche su più dispositivi: con un link, senza account, oppure con GitHub. Se nel tuo account ce ne sono già, prendono il posto di queste.");
  $("collega").hidden = !!conto && !gruppo();
  $("collega").textContent = gruppo() ? "Mostra il link" : "Collega un dispositivo";
  $("github").hidden = !!conto;
  $("esci").hidden = !conto;
}
function cura() {
  if (!conto) return;
  conto.at = Math.max(Math.floor(Date.now() / 1000), conto.at + 1);
  ricorda();
  // più cure di fila: un invio ogni 2,5 s, senza rimandarlo (il server conta le richieste di tutta la casa: 40 al minuto)
  if (!presto) presto = setTimeout(() => { presto = 0; insieme(); }, Math.max(500, ultimo + 2500 - Date.now()));
}
async function insieme() {
  if (!conto || !M || inCorso || conto.fermo) return;
  inCorso = true;
  ultimo = Date.now();
  const mio = conto;
  try {
    M._salva_ora();
    const at = mio.at, b = da64(leggi(CHIAVE) || "");
    if (!b?.length) return;
    const r = await fetch(SERVER + "/pet", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: "Bearer " + mio.p },
      body: JSON.stringify({ rev: mio.rev, at, dati: inHex(b), da: "web", ...(mio.crea ? { nuovo: true } : {}) }) });
    if (conto !== mio) return;  // scollegato nel frattempo
    if (r.status === 404 && gruppo()) {  // link sbagliato, o gruppo cancellato: le mucche di qui restano
      conto = null;
      ricorda();
      mostraConto();
      return void Pagina.riquadro("Link non valido", "Le tue mucche sono rimaste come prima.");
    }
    if (r.status === 401) {
      conto = null;
      ricorda();
      return void Pagina.riquadro("Accesso scaduto", "Rientra con GitHub dal diario, Altri dispositivi.");
    }
    if (!r.ok) throw new Error("server " + r.status);
    const j = await r.json();
    if (j.vecchio) return void (mio.fermo = true);  // questa pagina è vecchia: riaprendola si aggiorna
    M._salva_ora();
    if (mio.at !== at) return;  // una cura intanto: riparte da sola
    if (j.dati) {
      const n = Uint8Array.from(j.dati.match(/../g), x => parseInt(x, 16)), p = M._malloc(n.length);
      M.HEAPU8.set(n, p);
      const preso = M._adotta(p, n.length);
      M._free(p);
      if (!preso) return void (mio.fermo = true);
    }
    if (!mio.nome) Pagina.riquadro("Collegate", j.login ? `Le stesse mucche su tutti i dispositivi di ${j.login}.` : "Le stesse mucche su tutti i dispositivi con questo link.");
    Object.assign(mio, { rev: j.rev, at: j.at, nome: j.login || "link" });
    delete mio.crea;
    ricorda();
  } catch {  // senza rete: si riprova da sé; al primo collegamento però si dice
    if (!mio.nome) Pagina.riquadro("Non ancora collegate", "Il server non risponde: riprovo da sola.");
  } finally { inCorso = false; }
}
$("github").onclick = () => { salva(); location.href = SERVER + "/login?r=" + encodeURIComponent(location.origin + location.pathname); };
$("esci").onclick = () => { conto = null; ricorda(); mostraConto("Scollegate: queste mucche ora vivono solo qui."); };
// senza account: il link si crea al primo tocco, e poi si può rivedere da ogni dispositivo collegato
$("collega").onclick = async () => {
  if (!conto) {
    conto = { p: "g1." + inHex(crypto.getRandomValues(new Uint8Array(16))), nome: "", rev: 0, at: Math.floor(Date.now() / 1000), crea: true };
    ricorda();
  }
  const mio = conto;
  if (mio.crea) {  // prima il gruppo deve esistere, o il link non porterebbe a niente
    $("collega").disabled = true;
    mostraConto("Creo il link…");
    for (let i = 0; i < 40 && inCorso; i++) await new Promise(r => setTimeout(r, 100));
    await insieme();
    $("collega").disabled = false;
    if (conto !== mio || mio.crea) {
      if (conto === mio) { conto = null; ricorda(); }
      return mostraConto("Il server non risponde: controlla la rete e riprova.");
    }
  }
  mostraConto();
  Qr.disegna($("qr"), link(gruppo()));
  $("esito-invito").textContent = "";
  $("sposta").hidden = true;
  $("invito").hidden = false;
};
async function copiaLink(g, esito) {
  try { await navigator.clipboard.writeText(link(g)); esito.textContent = "Link copiato."; }
  catch { esito.textContent = link(g); }
}
$("manda").onclick = async () => {
  const g = gruppo();
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { return await navigator.share({ title: "Mimì e Mumù", url: link(g) }); } catch (e) { if (e.name === "AbortError") return; }
  }
  copiaLink(g, $("esito-invito"));
};
$("chiudi-invito").onclick = () => { $("invito").hidden = true; };
// un link aperto o incollato: prende il posto delle mucche di qui, quindi si chiede sempre
let arrivato = "";
function arrivo(g) {
  if (g === gruppo()) return void Pagina.riquadro("Già collegate", "Questo dispositivo ha già le mucche di questo link.");
  arrivato = g;
  $("testo-arrivo").textContent = "Prendono il posto di quelle di questo dispositivo, e da qui in poi restano uguali su tutti e due."
    + (conto ? ` Si scollega anche da ${gruppo() ? "quelle del link di prima" : conto.nome || "GitHub"}.` : "");
  $("sposta").hidden = true;
  $("arrivo").hidden = false;
}
$("accetta").onclick = async () => {
  $("arrivo").hidden = true;
  $("benvenuto").hidden = true;
  sveglia();
  conto = { p: "g1." + arrivato, nome: "", rev: 0, at: 0 };
  ricorda();
  for (let i = 0; i < 40 && inCorso; i++) await new Promise(r => setTimeout(r, 100));
  insieme();
};
$("rifiuta").onclick = () => { $("arrivo").hidden = true; };
$("copia-arrivo").onclick = () => copiaLink(arrivato, $("testo-arrivo"));
function dalLink() {
  const g = delLink(location.hash);
  if (!g) return;
  history.replaceState(null, "", location.pathname);
  $("arrivo-ios").hidden = $("copia-arrivo").hidden = app || !ios;  // su iPhone Safari e l'app installata hanno memorie diverse
  arrivo(g);
}
addEventListener("hashchange", () => { if (M) dalLink(); });
{ // ritorno da GitHub: il permesso sta dopo il #, che non arriva a nessun server
  const p = /[#&]p=(p1\.[\w.-]+)/.exec(location.hash), no = /[#&]loginerr=([^&]+)/.exec(location.hash);
  if (p) { conto = { p: p[1], nome: "", rev: 0, at: 0 }; ricorda(); }
  if (no) setTimeout(() => Pagina.riquadro("Accesso non riuscito", decodeURIComponent(no[1])), 1500);
  if (p || no) history.replaceState(null, "", location.pathname);
}
setInterval(() => { if (!document.hidden && Date.now() - ultimo > 4500) insieme(); }, 1000);

// ---- avvio, installazione, uso senza rete
const app = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone;
let invito = null;
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  invito = e;
  $("installa").hidden = false;
});
$("installa").onclick = async () => { if (invito) { invito.prompt(); await invito.userChoice; invito = null; $("installa").hidden = true; } };
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
$("installa-ios").hidden = app || !ios;
$("inizia").onclick = () => {
  sveglia();
  $("benvenuto").hidden = true;
  conserva();
};
function conserva() { navigator.storage?.persist?.().catch(() => {}); }  // il browser non butta le mucche per fare spazio

const salva = () => { if (M) M._salva_ora(); };
addEventListener("pagehide", salva);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { salva(); if (presto) insieme(); audio?.suspend().catch(() => {}); }
  else { insieme(); if (audio) sveglia(); }
});

// chi ha già le mucche entra direttamente, dopo l'ingresso; il benvenuto è per la prima volta (e per gli errori)
const conosciute = !!leggi(CHIAVE);
if (conosciute) $("benvenuto").hidden = true;
const errore = () => { Ingresso.togli(); $("benvenuto").hidden = false; $("inizia").textContent = "Non si è caricato: tocca per riprovare"; $("inizia").disabled = false; $("inizia").onclick = () => location.reload(); };
if (typeof Mucche === "undefined") errore();
else Promise.all([Mucche({ noInitialRun: true }), Promise.race([Disegno.pronti(), new Promise(r => setTimeout(r, 4000))]), Ingresso.pronte]).then(([m]) => {
  M = m;
  M.callMain();
  M._toccata();
  insieme();
  dalLink();
  $("inizia").textContent = "Inizia";
  $("inizia").disabled = false;
  if (conosciute) conserva();
  Ingresso.entra();
}).catch(e => { console.error(e); errore(); });

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.search === "?sw")) navigator.serviceWorker.register("sw.js").catch(() => {});
