# Ospitare Bubbler Wine

Con Node.js 22.22.3 e npm, dalla radice dei sorgenti esegui

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm run build
sha256sum -c SHA256SUMS
```

Per verificare uno ZIP ricevuto, scarica anche SHA256SUMS dalla stessa versione e controllalo prima di estrarre. Il checksum rileva alterazioni rispetto al file di controllo. Verifica separatamente la provenienza.

Estrai bubbler-wine.zip alla radice o in una sottocartella di un’origine HTTPS dedicata. Servi tutti i file con i tipi corretti, inclusi JavaScript, manifest e ZIP. Configura la rivalidazione di index.html e sw.js. Apri la cartella con la barra finale. Il doppio clic su index.html non basta. Non servono servizi applicativi. Percorsi diversi della stessa origine condividono l’archivio.

In fondo alla pagina **Codice sorgente** scarica i sorgenti della build dallo stesso percorso. Per cambiare nome usa ad esempio `SOURCE_NAME=cantina npm run build`. Il suffisso dipende dal contenuto. Aggiorna files.json quando aggiungi file necessari alla compilazione o ai test. Distribuisci anche i sorgenti delle tue modifiche e conserva gli avvisi. Mantieni accessibili i vecchi ZIP dei sorgenti per chi usa ancora le versioni precedenti.

Prima di aggiornare esporta un JSON. Prova il nuovo pacchetto su un’origine separata, scarica i sorgenti, verifica la riapertura senza rete e ripristina una copia sintetica. Sostituisci i file insieme. Conserva la versione precedente e verifica la compatibilità dei dati prima di tornare indietro.
