const GOOGLE_SHEET_ENDPOINT = "https://script.google.com/macros/s/AKfycbz3zKoOeTOHkXj7UH9SLZCmHQQAteHViouUkcH7t457UOqYSkcFDif3dh9JEnb5Ch2_/exec";

const q = s => document.querySelector(s);
let catalogoMezzi = {};
let mezzoSelezionato = null;
let timerInterval;

async function caricaAnagrafica() {
    try {
        const res = await fetch(GOOGLE_SHEET_ENDPOINT + "?t=" + Date.now());
        catalogoMezzi = await res.json();
        const container = q('#mezzi-container');
        container.innerHTML = "";
        Object.keys(catalogoMezzi).forEach(targa => {
            const modello = catalogoMezzi[targa];
            const div = document.createElement('div');
            div.className = 'mezzo-item';
            div.innerHTML = `<b>${targa}</b><br>${modello}`;
            div.onclick = () => {
                document.querySelectorAll('.mezzo-item').forEach(el => el.classList.remove('selected'));
                div.classList.add('selected');
                mezzoSelezionato = { targa, modello };
            };
            container.appendChild(div);
        });
    } catch(e) { q('#status-badge').innerText = "Errore Database"; }
}

function updateTimer(oraInizioISO) {
    const start = new Date(oraInizioISO).getTime();
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const d = new Date().getTime() - start;
        const h = Math.floor(d / 3600000).toString().padStart(2, '0');
        const m = Math.floor((d % 3600000) / 60000).toString().padStart(2, '0');
        const s = Math.floor((d % 60000) / 1000).toString().padStart(2, '0');
        q('#timer-count').innerText = `${h}:${m}:${s}`;
    }, 1000);
}

async function inviaDati(dati) {
    const body = Object.keys(dati).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(dati[k])).join('&');
    return fetch(GOOGLE_SHEET_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
    });
}

// SALVA LE NOTE IN TEMPO REALE MENTRE SCRIVI
q('#note').oninput = function() {
    localStorage.setItem('note_mezzi_backup', this.value);
};

q('#btnMain').onclick = async function() {
    const sid = localStorage.getItem('sessione_id');
    const btn = this;

    if (!sid) {
        // AZIONE: START
        const dip = q('#dipendente').value.trim();
        if (!dip || !mezzoSelezionato) return alert("Inserisci nome e seleziona un mezzo!");
        
        btn.disabled = true;
        const ora = new Date().toISOString();
        const id = "S-" + Date.now();

        try {
            await inviaDati({
                azione: 'inizio',
                id_sessione: id,
                dipendente: dip,
                targa: mezzoSelezionato.targa,
                modello: mezzoSelezionato.modello,
                note: q('#note').value.trim()
            });
            localStorage.setItem('sessione_id', id);
            localStorage.setItem('sessione_info', JSON.stringify({ dip, tar: mezzoSelezionato.targa, mod: mezzoSelezionato.modello, ora }));
            aggiornaUI();
        } catch(e) { alert("Errore di rete"); }
    } else {
        // AZIONE: STOP
        if (!confirm("Confermi la riconsegna del mezzo?")) return;
        btn.disabled = true;
        try {
            await inviaDati({
                azione: 'fine',
                id_sessione: sid,
                note: q('#note').value.trim() // Qui invia le note scritte DURANTE il servizio
            });
            localStorage.clear();
            clearInterval(timerInterval);
            aggiornaUI();
        } catch(e) { alert("Errore chiusura"); }
    }
    btn.disabled = false;
};

function aggiornaUI() {
    const sid = localStorage.getItem('sessione_id');
    const noteBackup = localStorage.getItem('note_mezzi_backup');
    
    if (noteBackup) q('#note').value = noteBackup;

    if (sid) {
        const info = JSON.parse(localStorage.getItem('sessione_info'));
        q('#setup-area').style.display = 'none';
        q('#active-area').style.display = 'block';
        q('#display-mezzo').innerText = info.mod;
        q('#display-targa').innerText = info.tar;
        q('#btnMain').innerText = "STOP";
        q('#btnMain').classList.add('danger');
        updateTimer(info.ora);
    } else {
        q('#setup-area').style.display = 'block';
        q('#active-area').style.display = 'none';
        q('#btnMain').innerText = "START";
        q('#btnMain').classList.remove('danger');
        q('#note').value = "";
        caricaAnagrafica();
    }
}

window.onload = aggiornaUI;