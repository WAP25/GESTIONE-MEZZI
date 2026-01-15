const GOOGLE_SHEET_ENDPOINT = "https://script.google.com/macros/s/AKfycbz3zKoOeTOHkXj7UH9SLZCmHQQAteHViouUkcH7t457UOqYSkcFDif3dh9JEnb5Ch2_/exec";

const q = s => document.querySelector(s);
let catalogoMezzi = {};
let mezzoSelezionato = null;
let timerInterval;

// 1. Carica i mezzi e crea i pulsanti
async function caricaAnagrafica() {
    try {
        const res = await fetch(GOOGLE_SHEET_ENDPOINT + "?t=" + Date.now());
        catalogoMezzi = await res.json();
        
        const container = q('#mezzi-container');
        container.innerHTML = ""; // Svuota il caricamento
        
        Object.keys(catalogoMezzi).forEach(targa => {
            const modello = catalogoMezzi[targa];
            const div = document.createElement('div');
            div.className = 'mezzo-item';
            div.innerHTML = `<b>${targa}</b>${modello}`;
            div.onclick = () => selezionaMezzo(targa, modello, div);
            container.appendChild(div);
        });

        q('#status-badge').innerText = "Sistema Pronto";
    } catch(e) {
        q('#status-badge').innerText = "Errore Database";
        q('#mezzi-container').innerText = "Errore caricamento mezzi";
    }
}

function selezionaMezzo(targa, modello, elemento) {
    // Rimuovi selezione precedente
    document.querySelectorAll('.mezzo-item').forEach(el => el.classList.remove('selected'));
    // Aggiungi nuova selezione
    elemento.classList.add('selected');
    mezzoSelezionato = { targa, modello };
}

function updateTimer(oraInizioISO) {
    const start = new Date(oraInizioISO).getTime();
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const now = new Date().getTime();
        const d = now - start;
        const h = Math.floor(d / 3600000).toString().padStart(2, '0');
        const m = Math.floor((d % 3600000) / 60000).toString().padStart(2, '0');
        const s = Math.floor((d % 60000) / 1000).toString().padStart(2, '0');
        q('#timer-count').innerText = `${h}:${m}:${s}`;
    }, 1000);
}

async function inviaPost(dati) {
    const body = Object.keys(dati).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(dati[k])).join('&');
    return fetch(GOOGLE_SHEET_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
    });
}

q('#btnMain').onclick = async function() {
    const sid = localStorage.getItem('sessione_id');
    if (!sid) {
        const dip = q('#dipendente').value.trim();
        if (!dip) return alert("Inserisci il tuo nome!");
        if (!mezzoSelezionato) return alert("Seleziona un mezzo dalla lista!");
        
        this.disabled = true;
        this.innerText = "...";
        const ora = new Date().toISOString();
        const id = "S-" + Date.now();

        try {
            await inviaPost({ 
                azione: 'inizio', 
                id_sessione: id, 
                dipendente: dip, 
                targa: mezzoSelezionato.targa, 
                modello: mezzoSelezionato.modello, 
                note: q('#note').value 
            });
            localStorage.setItem('sessione_id', id);
            localStorage.setItem('sessione_info', JSON.stringify({ dip, tar: mezzoSelezionato.targa, mod: mezzoSelezionato.modello, ora }));
            aggiornaUI();
        } catch(e) { alert("Errore invio"); }
    } else {
        if (!confirm("Terminare il servizio?")) return;
        this.disabled = true;
        try {
            await inviaPost({ azione: 'fine', id_sessione: sid });
            localStorage.clear();
            clearInterval(timerInterval);
            aggiornaUI();
        } catch(e) { alert("Errore chiusura"); }
    }
    this.disabled = false;
};

function aggiornaUI() {
    const sid = localStorage.getItem('sessione_id');
    const btn = q('#btnMain');
    if (sid) {
        const info = JSON.parse(localStorage.getItem('sessione_info'));
        q('#setup-area').style.display = 'none';
        q('#active-area').style.display = 'block';
        q('#display-mezzo').innerText = info.mod;
        q('#display-targa').innerText = info.tar;
        q('#display-ora').innerText = new Date(info.ora).toLocaleTimeString();
        btn.innerText = "STOP";
        btn.classList.add('danger');
        updateTimer(info.ora);
    } else {
        q('#setup-area').style.display = 'block';
        q('#active-area').style.display = 'none';
        btn.innerText = "START";
        btn.classList.remove('danger');
        mezzoSelezionato = null;
        q('#note').value = "";
        caricaAnagrafica(); // Ricarica la lista per sicurezza
    }
}

window.onload = () => { caricaAnagrafica(); aggiornaUI(); };