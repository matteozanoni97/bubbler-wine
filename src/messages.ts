export const sensoryTail = {
  "observation": "La coda fermentativa ha note sensoriali da verificare con dati analitici.",
  "message": "Coda fermentativa da seguire: le note sensoriali richiedono dati di supporto prima di trarre conclusioni."
} as const

export const copy = {
  "late": {
    "rule_id": "late_nitrogen_block",
    "version": "1.1.0",
    "severity": "caution",
    "confidence": "low",
    "observation": "La fermentazione appare avanzata e rallentata.",
    "hypotheses": [
      "L'etanolo può ridurre l'assorbimento di nutrienti",
      "nutrizione tardiva poco efficace",
      "ambiente ostile per cellule stressate."
    ],
    "next_check": "Verifica vitalità, temperatura, zuccheri residui, causa del rallentamento e titolo alcolometrico misurato se disponibile.",
    "message": "In fase fermentativa avanzata, il quadro nutrizionale va letto insieme ai dati analitici disponibili."
  },
  "rescue": {
    "rule_id": "rescue_inoculation_risk",
    "version": "1.1.0",
    "severity": "critical",
    "confidence": "low",
    "observation": "Restano zuccheri con attività fermentativa quasi nulla.",
    "hypotheses": [
      "Popolazione lieviti poco vitale",
      "ambiente inibitorio",
      "reinoculo diretto potenzialmente inefficace."
    ],
    "next_check": "Verifica vitalità, causa del blocco e titolo alcolometrico misurato; un eventuale inoculo correttivo va valutato secondo protocollo.",
    "message": "Scenario compatibile con rischio arresto: il reinoculo diretto può fallire se l'ambiente è ostile."
  },
  "tail": {
    "rule_id": "tail_brett_lab_risk",
    "version": "1.0.0",
    "severity": "warning",
    "confidence": "low",
    "observation": "La fermentazione mostra una coda lunga o zuccheri residui con attività debole.",
    "hypotheses": [
      "Rischio Brettanomyces",
      "rischio batteri lattici/volatile",
      "fase post-fermentativa vulnerabile."
    ],
    "next_check": "Riporta zuccheri residui, pH, SO2 libera e acidità volatile se disponibili; valuta il quadro microbiologico con dati aggiornati.",
    "message": "Coda fermentativa: aumenta l'importanza di controllare stabilità microbiologica e zuccheri residui."
  },
  "sensory": {
    "rule_id": "sensory_note_check",
    "version": "1.0.0",
    "severity": "caution",
    "confidence": "low",
    "observation": "È stata registrata una nota sensoriale da ricontrollare con dati di supporto.",
    "hypotheses": [
      "Nota volatile/Brett/LAB da confermare",
      "campione non rappresentativo",
      "fase fermentativa ancora da seguire con serie temporale."
    ],
    "next_check": "Ricontrolla il lotto alla prossima misura e riporta pH, SO2 libera, acidità volatile e zuccheri residui se disponibili.",
    "message": "Nota sensoriale da verificare: serve conferma con dati aggiornati prima di trarre conclusioni operative."
  },
  "natural": {
    "rule_id": "nutrition_window",
    "version": "1.0.0",
    "severity": "caution",
    "observation": "La curva di una fermentazione spontanea o pied de cuve sta rallentando in una fase da seguire con attenzione.",
    "hypotheses": [
      "YAN/APA basso o non noto",
      "riduzione/H2S",
      "nutrienti consumati nelle prime fasi",
      "competizione di flora non-Saccharomyces."
    ],
    "next_check": "Ripeti °Babo e temperatura entro 4-8 ore; riporta il dato YAN/APA se disponibile e note olfattive se percepisci riduzione.",
    "message": "Rallentamento da leggere con prudenza: prima raccogli trend ravvicinato, temperatura e dati disponibili.",
    "confidence": "low"
  },
  "nutrition": {
    "rule_id": "nutrition_window",
    "version": "1.0.0",
    "severity": "caution",
    "observation": "La curva è compatibile con possibile stress nutrizionale in fase ancora potenzialmente correggibile.",
    "hypotheses": [
      "YAN/APA basso o non noto",
      "riduzione/H2S",
      "nutrienti consumati nelle prime fasi",
      "competizione di flora non-Saccharomyces."
    ],
    "next_check": "Verifica YAN/APA e sintomi di riduzione; eventuali nutrienti vanno valutati secondo protocollo tecnico.",
    "message": "Possibile carenza nutrizionale: verifica YAN/APA e fase fermentativa. Non usare questo alert come prescrizione di dose.",
    "confidence": "low"
  },
  "oxygen": {
    "rule_id": "oxygenation_check",
    "version": "1.0.0",
    "severity": "info",
    "observation": "Non risulta una ossigenazione recente collegata al rallentamento.",
    "hypotheses": [
      "Rimontaggio non necessariamente ossigenante",
      "CO2 può limitare lo scambio con l'aria",
      "membrane lieviti sotto stress."
    ],
    "next_check": "Verifica se gli ultimi rimontaggi hanno realmente apportato ossigeno o solo movimentato la massa.",
    "message": "Se la fermentazione è attiva ma rallenta, valuta la qualità dell'ossigenazione reale con tecnico/enologo.",
    "confidence": "low"
  },
  "slowdown": {
    "rule_id": "slowdown_flex",
    "version": "1.0.0",
    "severity": "warning",
    "observation": "La velocità di consumo zuccherino è calata rispetto al tratto precedente.",
    "hypotheses": [
      "Stress termico",
      "ossigenazione insufficiente",
      "carenza nutrizionale",
      "competizione microbica",
      "campione non rappresentativo."
    ],
    "next_check": "Ripeti misura entro 4-8 ore e controlla temperatura, YAN/APA se disponibile, note di riduzione e vitalità.",
    "message": "Rallentamento da confermare: una nuova misura ravvicinata è più utile di una conclusione immediata.",
    "confidence": "medium"
  },
  "first_suspect": {
    "rule_id": "measurement_outlier",
    "version": "1.0.0",
    "severity": "warning",
    "observation": "L'ultimo valore zuccherino aumenta rispetto alla misura precedente.",
    "hypotheses": [
      "Errore di trascrizione",
      "campione non omogeneo",
      "strumento o temperatura di misura non coerenti."
    ],
    "next_check": "Ripeti la misura o conferma metodo, strumento e omogeneizzazione del campione.",
    "message": "La misura sembra incoerente con l'andamento. Verifica campionamento o inserimento prima di interpretare la curva.",
    "confidence": "medium"
  },
  "confirmed_shift": {
    "rule_id": "measurement_outlier",
    "version": "1.0.0",
    "severity": "warning",
    "observation": "Un salto del valore zuccherino è stato confermato dalla misura successiva.",
    "hypotheses": [
      "Errore di trascrizione",
      "campione non omogeneo",
      "strumento o temperatura di misura non coerenti."
    ],
    "next_check": "Continua il monitoraggio dalla nuova misura di riferimento e mantieni metodo e campione coerenti.",
    "message": "Salto confermato: conserva lo storico, ma leggi il prossimo trend dalla misura confermata.",
    "confidence": "medium"
  },
  "unstable_method": {
    "rule_id": "measurement_outlier",
    "version": "1.0.0",
    "severity": "warning",
    "observation": "La serie zuccherina oscilla più volte in modo incompatibile con un trend fermentativo leggibile.",
    "hypotheses": [
      "Errore di trascrizione",
      "campione non omogeneo",
      "strumento o temperatura di misura non coerenti."
    ],
    "next_check": "Riallinea metodo, strumento e campionamento; usa misure coerenti prima di interpretare la curva.",
    "message": "Metodo di misura instabile: la curva resta poco leggibile finché i dati non sono coerenti.",
    "confidence": "low"
  },
  "sampling_quality": {
    "rule_id": "measurement_outlier",
    "version": "1.0.0",
    "severity": "warning",
    "observation": "L'ultimo dato ha qualità campionaria da confermare.",
    "hypotheses": [
      "Misure troppo ravvicinate",
      "campione non omogeneizzato",
      "valore non rappresentativo della massa."
    ],
    "next_check": "Ripeti la misura a distanza 4-6 ore e conferma che il campione sia omogeneizzato prima di interpretare la curva.",
    "message": "Qualità dato da confermare: usa questa misura con prudenza finché campione e distanza temporale non sono coerenti.",
    "confidence": "low"
  },
  "uncorrected": {
    "rule_id": "uncorrected_refractometer",
    "version": "1.0.0",
    "severity": "info",
    "observation": "La misura è da rifrattometro durante una fermentazione già avviata.",
    "hypotheses": [
      "L'alcol può alterare il valore assoluto letto dal rifrattometro."
    ],
    "next_check": "Usa correzione adeguata o interpreta il valore come trend relativo, non come valore assoluto.",
    "message": "La lettura Brix da rifrattometro può essere distorta dall'alcol: mantieni coerenza di metodo e segnala se è corretta.",
    "confidence": "medium"
  },
  "empty": {
    "rule_id": "missing_priority_data",
    "version": "1.0.1",
    "severity": "info",
    "observation": "Non ci sono ancora misure per il batch.",
    "hypotheses": [
      "Impossibile leggere una cinetica fermentativa senza serie temporale."
    ],
    "next_check": "Inserisci almeno una misura e poi continua con frequenza giornaliera.",
    "message": "Servono misure giornaliere per generare una curva e consigli affidabili.",
    "confidence": "low"
  },
  "legacy": {
    "rule_id": "missing_priority_data",
    "version": "1.0.1",
    "severity": "info",
    "observation": "Questo batch storico usa °Bx come serie zuccherina principale.",
    "hypotheses": [
      "Babo, Brix, densità e zuccheri residui non sono intercambiabili.",
      "Le soglie quantitative della curva sono definite per una serie primaria in °Babo."
    ],
    "next_check": "Per continuare il monitoraggio inserisci una misura in °Babo ottenuta con mostimetro, densimetro o metodo di laboratorio comparabile.",
    "message": "Serie non confrontabile: la curva in °Bx resta leggibile nello storico, ma non viene interpretata con le regole quantitative °Babo.",
    "confidence": "low"
  },
  "hot": {
    "rule_id": "temperature_critical",
    "version": "1.0.1",
    "severity": "warning",
    "observation": "La temperatura registrata è sopra la fascia di attenzione per questo batch.",
    "hypotheses": [
      "Stress temperatura/etanolo",
      "accelerazione fermentativa da seguire",
      "misura non rappresentativa se il campione non è omogeneo."
    ],
    "next_check": "Controlla la temperatura della massa in un secondo punto e ripeti la lettura alla prossima misura.",
    "message": "Temperatura alta da controllare: raccogli una seconda lettura prima di valutare eventuali azioni sulla temperatura.",
    "confidence": "medium"
  },
  "cold": {
    "rule_id": "temperature_critical",
    "version": "1.0.1",
    "severity": "warning",
    "observation": "La massa è fredda e la partenza o l'attività fermentativa può risultare più lenta.",
    "hypotheses": [
      "Partenza fermentativa rallentata dalla temperatura",
      "conduzione volutamente fredda da seguire nel tempo",
      "misura non rappresentativa se il campione non è omogeneo."
    ],
    "next_check": "Ripeti zuccheri e temperatura alla prossima misura; se puoi, controlla la massa in un secondo punto prima di valutare eventuali azioni sulla temperatura.",
    "message": "Temperatura fredda da seguire: leggi il dato insieme al trend zuccheri prima di trarre conclusioni operative.",
    "confidence": "medium"
  },
  "missing": {
    "rule_id": "missing_priority_data",
    "version": "1.0.1",
    "severity": "info",
    "observation": "La diagnosi è limitata da dati mancanti.",
    "hypotheses": [
      "Confidenza ridotta",
      "rischio di suggerimenti non specifici."
    ],
    "next_check": "Raccogli il prossimo dato prioritario prima di decidere interventi importanti.",
    "message": "Per migliorare la diagnosi inserisci: temperatura massa.",
    "confidence": "low"
  },
  "regular": {
    "rule_id": "missing_priority_data",
    "version": "1.0.1",
    "severity": "info",
    "observation": "La curva non mostra alert principali con i dati disponibili.",
    "hypotheses": [
      "Andamento apparentemente regolare, da confermare con continuità di misura."
    ],
    "next_check": "Continua il monitoraggio giornaliero e registra interventi o variazioni sensoriali.",
    "message": "Fermentazione apparentemente regolare: il valore viene letto come trend, non come garanzia di stabilità finale.",
    "confidence": "medium"
  }
} as const
