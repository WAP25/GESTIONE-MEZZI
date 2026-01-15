// --- CONFIGURAZIONE ---
const GOOGLE_SHEET_ENDPOINT = "https://script.google.com/macros/s/AKfycbz3zKoOeTOHkXj7UH9SLZCmHQQAteHViouUkcH7t457UOqYSkcFDif3dh9JEnb5Ch2_/exec";

const q = s => document.querySelector(s);
let catalogoMezzi = {};
let intervalloTimer;

// 1. Caricamento Database Targhe
async function caricaAnagrafica() {
    try {
        const res = await fetch(GOOGLE_SHEET_ENDPOINT);
        catalogoMezzi = await res.json();
        q('#status-badge').innerText = "Database Pronto";
    } catch(e) {
        q('#status-badge').innerText = "Errore Connessione";
    }
}

// 2. Logica del Timer
function startTimer(oraInizioISO) {
    if (intervalloTimer) clearInterval(intervalloTimer);
    const inizio = new Date(oraInizioISO).getTime();
    
    intervalloTimer = setInterval(() => {
        const ora = new Date().getTime();
        const diff = ora - inizio;
        
        const h = Math.floor(diff / 3600000).toString().padStart(2, '0');
        const m = Math.floor((diff % 3600000) / 60000).toString().padStart(2, '0');
        const s = Math.floor((diff % 60000) / 1000).toString().padStart(2, '0');
        
        q('#timer-count').innerText = `${h}:${m}:${s}`;
    }, 1000);
}

// 3. Invio Dati a Google
async function inviaAGoogle(dati) {
    const formBody = Object.keys(dati).map(key => encodeURIComponent(key) + '=' + encodeURIComponent(dati[key])).join('&');
    return fetch(GOOGLE_SHEET_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: formBody
    });
}

// 4. Gestione Input Targa
q('#targa').oninput = function() {
    const t = this.value.toUpperCase().trim();
    const m = catalogoMezzi[t];
    q('#modello-display').innerText = m ? "✅ " + m : "Targa non riconosciuta";
    q('#modello-display').style.color = m ? "green" : "red";
};

// 5. Click Pulsante START/STOP
q('#btnMain').onclick = async function() {
    const sessioneAttiva = localStorage.getItem('sessione_id');
    const btn = this;
    
    if (!sessioneAttiva) {
        const dip = q('#dipendente').value.trim();
        const tar = q('#targa').value.toUpperCase().trim();
        const mod = catalogoMezzi[tar] || "Mezzo Sconosciuto";

        if (!dip || !tar) { alert("Compila tutti i campi!"); return; }

        btn.disabled = true;
        btn.innerText = "...";

        const oraISO = new Date().toISOString();
        const nuovoId = "S-" + Date.now();

        try {
            await inviaAGoogle({
                azione: 'inizio',
                id_sessione: nuovoId,
                dipendente: dip,
                targa: tar,
                modello: mod,
                note: q('#note').value
            });
            
            localStorage.setItem('sessione_id', nuovoId);
            localStorage.setItem('sessione_info', JSON.stringify({ dipendente: dip, targa: tar, modello: mod, oraInizio: oraISO }));
            aggiornaInterfaccia();
        } catch(e) { alert("Errore connessione"); }
    } else {
        if(!confirm("Confermi la chiusura del servizio?")) return;
        btn.disabled = true;
        btn.innerText = "...";

        try {
            await inviaAGoogle({ azione: 'fine', id_sessione: sessioneAttiva });
            clearInterval(intervalloTimer);
            localStorage.clear();
            aggiornaInterfaccia();
        } catch(e) { alert("Errore chiusura"); }
    }
    btn.disabled = false;
};

// 6. Aggiornamento UI
function aggiornaInterfaccia() {
    const sid = localStorage.getItem('sessione_id');
    if (sid) {
        const info = JSON.parse(localStorage.getItem('sessione_info'));
        q('#setup-area').style.display = 'none';
        q('#active-area').style.display = 'block';
        q('#display-mezzo').innerText = info.modello;
        q('#display-targa').innerText = info.targa;
        q('#display-ora').innerText = new Date(info.oraInizio).toLocaleTimeString('it-IT');
        q('#btnMain').innerText = "STOP";
        q('#btnMain').classList.add('danger');
        startTimer(info.oraInizio);
    } else {
        q('#setup-area').style.display = 'block';
        q('#active-area').style.display = 'none';
        q('#btnMain').innerText = "START";
        q('#btnMain').classList.remove('danger');
        q('#targa').value = "";
        q('#note').value = "";
        q('#timer-count').innerText = "00:00:00";
    }
}

window.onload = () => { caricaAnagrafica(); aggiornaInterfaccia(); };