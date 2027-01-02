"use strict";
// Avvisi ad app chiusa ("Mumù ha un certo languorino"), spenti finché non si accendono da Impostazioni. Il programma calcola tra
// quanto ci sarà bisogno di una cura e il server (Milkex/auth-worker/avvisi.js) a quell'ora manda un segnale vuoto: il testo resta
// qui sul dispositivo e lo mostra sw.js. Al massimo uno al giorno, mai dalle 21 alle 9, tre in tutto se non si riapre l'app.
const Avvisi = (() => {
  const VOLUTI = "mimi-mumu.avvisi", TESTI = "avviso-mucche";
  const ci = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let ultimo = 0, inCorso = null;
  const accesi = () => leggi(VOLUTI) === "si" && ci() && Notification.permission === "granted";
  const FRASI = {
    1: n => [`${n} ha sonno`, "Basta spegnere la luce in camera."],
    2: n => [`${n} ha la febbre`, "Uno sciroppo dal bagno e passa tutto."],
    3: n => [`${n} ha un certo languorino`, "C'è qualcosa di buono in dispensa?"],
    4: n => [`${n} ha voglia di compagnia`, "Bastano una carezza o una partita breve."],
    5: n => [`${n} ha bisogno di un bagno`, "Spugna, schiuma e doccia."],
  };
  function prossimo() {  // dal programma: ore * 100 + mucca * 10 + bisogno
    const k = M._prossimo_avviso(), ore = Math.floor(k / 100), cosa = k % 10;
    const prima = cosa ? FRASI[cosa](Math.floor(k / 10) % 10 ? "Mumù" : "Mimì") : ["Mimì e Mumù ti salutano", "Quando vuoi, sono qui."];
    return { attesa: Math.max(3, ore) * 3600, testi: [prima, ["Mimì e Mumù ti pensano", "Quando vuoi, una carezza è sempre gradita."],
      ["Mimì e Mumù sono qui", "Nessuna fretta: ti aspettano. Per ora non ti scrivono più."]] };
  }
  async function iscrizione(crea) {
    const sw = await navigator.serviceWorker.ready, c = await sw.pushManager.getSubscription();
    if (c || !crea) return c;
    const r = await fetch(SERVER + "/avvisi");
    if (!r.ok) throw new Error("server " + r.status);
    const k = (await r.json()).chiave.replace(/-/g, "+").replace(/_/g, "/");
    return sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: da64(k + "=".repeat(-k.length & 3)) });
  }
  const manda = (o, mucche) => fetch(SERVER + "/avvisi", { method: "POST", keepalive: true, body: JSON.stringify(o),
    headers: { "Content-Type": "application/json", ...(mucche && conto?.nome ? { Authorization: "Bearer " + conto.p } : {}) } });
  // a ogni uscita dall'app, e ogni mezz'ora se resta aperta: l'attesa riparte da adesso
  async function aggiorna(subito) {
    if (!M || !accesi() || inCorso || (!subito && Date.now() - ultimo < 1800000)) return;
    ultimo = Date.now();
    return inCorso = (async () => {
      const { attesa, testi } = prossimo();
      try {
        const c = await iscrizione(true);  // il browser può averla buttata: si rifà da sola
        await (await caches.open(TESTI)).put("avviso.json", new Response(JSON.stringify({ testi, detti: 0 })));
        const r = await manda({ endpoint: c.endpoint, attesa, fuso: new Date().getTimezoneOffset() }, true);
        return r.ok;
      } catch { return false; } finally { inCorso = null; }
    })();
  }
  async function spegni() {
    scrivi(VOLUTI, "no");
    try {
      const c = await iscrizione(false);
      if (c) { await manda({ endpoint: c.endpoint, spegni: true }).catch(() => {}); await c.unsubscribe(); }
      await caches.delete(TESTI);
    } catch {}
  }
  function mostra(testo) {
    const su = accesi(), manca = !ci();
    $("stato-avvisi").textContent = testo || (su ? "Accesi su questo dispositivo."
      : manca && ios && !app ? "Su iPhone arrivano solo se le mucche sono tra le app: Condividi, poi Aggiungi alla schermata Home. Poi aprile da lì e torna qui."
      : manca ? "Questo browser non sa mandare notifiche."
      : Notification.permission === "denied" ? "Le notifiche di Mimì e Mumù sono bloccate: si riattivano dalle impostazioni del telefono o del browser."
      : "Spenti.");
    $("accendi").hidden = su || manca || Notification.permission === "denied";
    $("spegni").hidden = !su;
  }
  $("accendi").onclick = async () => {
    const p = await Notification.requestPermission();  // per prima cosa: su iPhone vale solo subito dopo il tocco
    if (p !== "granted") return mostra();
    $("accendi").disabled = true;
    mostra("Un attimo…");
    scrivi(VOLUTI, "si");
    await inCorso;
    const ok = await aggiorna(true);
    $("accendi").disabled = false;
    if (ok) return mostra("Accesi: quando una delle due avrà bisogno di te, lo saprai.");
    await spegni();
    mostra("Non ci sono riuscita: controlla la rete e riprova.");
  };
  $("spegni").onclick = async () => { await spegni(); mostra("Spenti: il server ha dimenticato questo dispositivo."); };
  $("chiudi-avvisi").onclick = () => { $("avvisi").hidden = true; };
  document.addEventListener("visibilitychange", () => aggiorna(document.hidden));
  for (const [f, t] of [[setTimeout, 5000], [setInterval, 60000]]) f(() => { if (!document.hidden) aggiorna(); }, t);
  return { apri() { mostra(); $("avvisi").hidden = false; }, aggiorna };
})();
