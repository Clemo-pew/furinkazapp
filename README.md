# FurinkazApp

App per allenatori di karate (風林火山): misure fisiche e valutazioni tecniche mensili degli atleti, diario degli allenamenti con presenze,
analisi degli incontri di kumite (dove ogni atleta subisce più punti, con quale tecnica e in quale situazione).

- **Amministratore**: gestisce tutto, crea gli accessi degli atleti e cambia i ruoli (Impostazioni).
- **Istruttori**: inseriscono e modificano atleti, misure, valutazioni e incontri.
- **Allievo+**: entra con le credenziali date dall'allenatore e vede tutta la squadra
  (schede, misure, valutazioni, kata, incontri, diario). Può inserire solo le proprie misure mensili.
- **Allievo**: come Allievo+ (comprese le proprie misure), ma non vede nessun voto, né i propri né quelli degli altri.

Tecnologie: [Next.js](https://nextjs.org) (pubblicata su [Vercel](https://vercel.com)) e
[Supabase](https://supabase.com) (database e accesso con email e password).

---

## Messa online (circa 15 minuti, una volta sola)

### 1. Database su Supabase
1. Crea un account gratuito su supabase.com e poi **New project**.
   Scegli la regione *Central EU (Frankfurt)* e annota la password del database.
2. Quando il progetto è pronto apri **SQL Editor → New query**, incolla tutto il contenuto di
   `supabase/migrations/0001_schema_iniziale.sql` e premi **Run**. Deve comparire *Success*.
   Ripeti, in ordine, con ogni altro file della cartella (`0002_valutazioni.sql`, `0003_atleti_vedono_squadra.sql`, `0004_diario_allenamenti.sql`, `0005_kata.sql`, `0006_allievo_plus.sql`, `0007_kata_video.sql`, `0008_misure_allievi.sql`, `0009_certificati_medici.sql`, `0010_eventi.sql`, `0011_bacheca.sql`, `0012_misure_riservate.sql`, `0013_consensi_privacy.sql`, `0014_sondaggi.sql`, `0015_notifiche.sql`, `0016_notifiche_persone.sql`, `0017_andamento_allievi.sql`, `0018_andamento_squadra.sql`, …).
3. Apri **Project Settings → API** e copia i valori **Project URL** e **anon public key**
   (nei progetti nuovi si chiama *publishable key*): servono al punto 3.

### 2. Codice su GitHub
1. Crea un repository su github.com, ad esempio `furinkazapp`, anche privato.
2. Clicca **uploading an existing file** e trascina **il contenuto** della cartella del progetto
   (non la cartella stessa), poi **Commit changes**.

### 3. Pubblicazione su Vercel
1. Su vercel.com accedi con GitHub, poi **Add New → Project** e scegli `furinkazapp`.
2. Apri **Environment Variables** e aggiungi:
   - `NEXT_PUBLIC_SUPABASE_URL` = il Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = la anon / publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` = la chiave segreta (vedi «Accessi degli atleti» sotto)
   - `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` = le chiavi delle notifiche push (vedi «Notifiche» sotto)
3. Premi **Deploy**. Alla fine ricevi un indirizzo tipo `furinkazapp.vercel.app`.

### 4. Disattivare le email di conferma
L'app non invia email. In Supabase → **Authentication → Sign In / Providers → Email**
disattiva **Confirm email** e salva. Così chi crea l'account entra subito.

È sicuro: chi si registra senza un codice invito non vede nessun dato,
perché può solo creare una società nuova e vuota.

### 5. Primo accesso
Apri l'app, **Crea account**, poi scegli **Sono l'allenatore, creo la società**.
Da **Impostazioni** generi i codici invito per gli istruttori.

### Accessi degli atleti
L'amministratore crea l'accesso dalla scheda dell'atleta (riquadro **Accesso all'app**): sceglie
nome utente (o email) e password e li comunica all'atleta, che entra con **Nome utente o email**.
Dallo stesso riquadro può **reimpostare la password** o **togliere l'accesso**: misure, valutazioni e
incontri restano, perché sono legati alla scheda e non all'account.

Per creare account l'app usa la **chiave segreta** di Supabase, che va solo su Vercel:
1. In Supabase → **Project Settings → API Keys** copia la **secret key** (`sb_secret_…`);
   nei progetti con le chiavi *Legacy* è la **service_role**.
2. Su Vercel → **Settings → Environment Variables** aggiungi `SUPABASE_SERVICE_ROLE_KEY` con quel valore.
   **Senza** il prefisso `NEXT_PUBLIC_`: così resta sul server e non arriva mai nel browser.
3. **Deployments → ⋯ → Redeploy**.

Non condividere mai questa chiave e non inserirla nel codice: dà accesso completo al database.

### Se qualcuno dimentica la password
Atleti: l'amministratore la reimposta dalla scheda. Istruttori: in Supabase → **Authentication → Users**
elimina l'utente e genera un nuovo codice invito.

### Limiti del piano gratuito da ricordare
- Dopo **7 giorni senza attività** Supabase mette in pausa il progetto (succede ad esempio ad agosto).
  I dati restano: lo riattivi dal pannello di Supabase con **Restore project**.
- Il piano gratuito **non ha backup automatici**.

---

## Privacy

La pagina `/privacy` (visibile anche senza accesso) è l'informativa dell'app. Prima di usarla:
1. completa i dati dell'associazione in `src/lib/privacy.ts` (denominazione, sede, contatto, regione dei dati);
2. falla verificare dal vostro consulente privacy e raccogli i consensi (dei genitori per i minori).

Al primo accesso ogni utente accetta l'informativa (`/privacy/accetta`); chi ha una scheda atleta sceglie
anche se dare il consenso ai dati sulla salute, e per i minori accetta il genitore indicandone il nome.
Lo stato di ogni persona è in Impostazioni. Se modifichi il testo dell'informativa, cambia `PRIVACY_VERSIONE`
in `src/lib/privacy.ts`: a tutti verrà chiesto di accettarla di nuovo.

Misure fisiche, certificato medico e note dell'allenatore sono leggibili solo dallo staff e,
per misure e certificato, dall'atleta stesso: lo garantiscono i permessi del database.

## Lavorare sul codice in locale

Serve [Node.js](https://nodejs.org) 20 o più recente.

```bash
npm install
cp .env.example .env.local     # inserisci URL e chiavi di Supabase
npm run dev                    # apri http://localhost:3000
```

| Comando | Cosa fa |
|---|---|
| `npm run dev` | avvia l'app in locale |
| `npm run build` | controlla che l'app si compili come su Vercel |
| `npm test` | prova la logica (punteggio WKF, analisi debolezze, misure, valutazioni, credenziali) |
| `npm run test:db` | esegue lo schema su un Postgres locale e verifica i permessi di ogni ruolo |

Ogni volta che carichi modifiche su GitHub, Vercel ripubblica l'app da solo.

---

## Come è organizzato il progetto

```
supabase/
  migrations/          schema del database, un file per ogni modifica (0001, 0002, …)
  tests/               verifica automatica dei permessi
src/
  app/                 pagine (ogni cartella è un indirizzo)
    accedi/            accesso e registrazione
    benvenuto/         primo accesso: crea società o inserisci codice invito
    (app)/             tutte le pagine dopo l'accesso, con menu comune
      squadra/         tabella riassuntiva
      atleti/          scheda atleta, nuovo, modifica
      misure/          misure del mese
      valutazioni/     valutazioni tecniche del mese
      kumite/          elenco incontri e registrazione punto per punto
      diario/          diario degli allenamenti e presenze
      kata/            video di esecuzione dei kata
      eventi/          calendario di gare, stage ed esami
      bacheca/         comunicazioni del dojo, in evidenza nella home
      impostazioni/    nome società, inviti, persone con accesso
  components/          pezzi riusabili (grafico, mappa del corpo, barre, elenchi)
  lib/
    domain/            regole del karate e calcoli, senza database (testabili)
      cinture.ts       gradi e colori
      misure.ts        elenco delle misure fisiche
      kumite.ts        tecniche, zone, punteggio WKF, senshu
      analisi.ts       statistiche e punti deboli
    data/              letture dal database (query.ts) e utente/ruolo corrente (contesto.ts)
    supabase/          collegamento a Supabase
    navigazione.ts     voci del menu e ruoli che le vedono
```

Tre principi tengono il progetto facile da estendere:

1. **Le regole stanno in `lib/domain`**: nessun accesso al database, quindi si provano con `npm test`
   e si riusano in ogni pagina.
2. **I permessi stanno nel database** (Row Level Security in `0001_schema_iniziale.sql`):
   anche un errore nell'interfaccia non può mostrare dati di altri atleti o di altre società.
3. **Ogni dato appartiene a un dojo** (`dojo_id`): l'app è già pronta per più società.

---

## Aggiungere funzioni

### Una nuova misura fisica (es. salto in lungo da fermo)
Aggiungi una riga in `src/lib/domain/misure.ts`:
```ts
{ chiave: "salto", nome: "Salto da fermo", unita: "cm", passo: 1 },
```
Compare subito nel modulo mensile, nella scheda atleta e nel grafico. Non serve toccare il database.

### Una nuova voce di valutazione (es. resistenza)
Aggiungi una riga in `VOCI_VALUTAZIONE` dentro `src/lib/domain/valutazioni.ts`:
```ts
{ chiave: "resistenza", nome: "Resistenza", breve: "Resist." },
```
Compare nel modulo mensile, nel grafico radar e nella media. La scala (1–10) è nella stessa pagina.

### Un nuovo argomento di allenamento (es. difesa personale)
Aggiungi una riga in `ARGOMENTI` dentro `src/lib/domain/diario.ts`.

### Un nuovo kata
Aggiungi una riga in `KATA` dentro `src/lib/domain/kata.ts`, con chiave in minuscolo senza spazi
(es. `{ chiave: "kanku_sho", nome: "Kanku Sho", gruppo: "Superiori" }`).

### Un nuovo tipo di evento (es. trasferta)
Aggiungi una riga in `TIPI_EVENTO` dentro `src/lib/domain/eventi.ts`, con nome e colore.
Il preavviso dei promemoria nella home (14 giorni) è `PREAVVISO_EVENTO_GIORNI` nello stesso file.

### Una nuova tecnica di kumite
Aggiungi una riga in `TECNICHE` dentro `src/lib/domain/kumite.ts`. Non rinominare le chiavi già usate:
sono salvate negli incontri registrati.

### Una nuova sezione (es. presenze agli allenamenti)
1. **Database**: crea `supabase/migrations/0002_presenze.sql` con la nuova tabella, la colonna `dojo_id`
   e le regole di accesso, copiando lo schema di quelle per `misure`. Eseguilo nel SQL Editor di Supabase.
   Non modificare mai un file di migrazione già eseguito.
2. **Tipi**: aggiungi il tipo in `src/lib/domain/tipi.ts`.
3. **Letture**: aggiungi la funzione in `src/lib/data/query.ts`.
4. **Pagina**: crea `src/app/(app)/presenze/page.tsx`, con le azioni di salvataggio in `azioni.ts`
   accanto alla pagina.
5. **Menu**: aggiungi la voce in `src/lib/navigazione.ts` indicando i ruoli che la vedono.
6. Aggiungi i controlli dei permessi in `supabase/tests/permessi.test.mjs` e lancia `npm run test:db`.

### Idee già previste dallo schema
- **Gare**: gli incontri hanno già il campo `tipo` (allenamento / gara).
- **Più società**: l'utente può appartenere a più dojo e `contesto.ts` legge il dojo scelto
  dal cookie `dojo_attivo`; manca solo il selettore nell'intestazione.
- **Note sull'atleta** e **archiviazione** di chi non si allena più sono già presenti.

## Notifiche

Le notifiche arrivano sul telefono con il sistema "Web Push" del browser: gratis, senza email e senza app store.

1. Genera una coppia di chiavi (una volta sola): `npx web-push generate-vapid-keys`.
2. Su Vercel → **Settings → Environment Variables** aggiungi `VAPID_PUBLIC_KEY` (Public Key) e `VAPID_PRIVATE_KEY` (Private Key), poi **Redeploy**.
   Non cambiare più le chiavi: chi ha già attivato le notifiche dovrebbe riattivarle.
3. Ognuno le attiva dal proprio telefono: campanella 🔔 → **Attiva notifiche**.
   Su iPhone/iPad (iOS 16.4+) prima va aggiunta l'app alla schermata Home da Safari (Condividi → Aggiungi alla schermata Home).

Partono una notifica a ogni nuovo avviso in bacheca, evento in calendario e sondaggio (si può togliere la spunta nel modulo),
e i messaggi personalizzati che l'amministratore invia da Notifiche → **Invia un messaggio**
a tutti, ai soli allievi, al solo staff o ad atleti scelti (anche uno solo, dal pulsante 🔔 nella scheda dell'atleta).
