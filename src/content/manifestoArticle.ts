import { siteContent } from "./site";

// Testi della pagina articolo long-form dal talk del 12 dicembre 2026.
// Usato da: pages/ManifestoArticle.tsx (vedi MAP.md).
export const manifestoArticleContent = {
  breadcrumb: {
    label: "← Manifesti",
    url: "/manifesti"
  },
  eventLink: {
    label: "Evento 12.12",
    url: "/eventi#evento-12-12"
  },
  title: "Di chi è l'intelligenza che usiamo",
  kicker: "DAL TALK DEL 12 DICEMBRE 2026 // PRIMA CLASSE, RAGUSA",
  lede: "Dal confronto di GL!TCH Society del 12 dicembre 2026 a Ragusa esce una tesi secca: non conta quanto diventano potenti le macchine, ma quanto controllo teniamo nello spazio fisico e digitale che abitiamo.",
  quote: "Qua l'informatica non c'entra nulla con questa storia: c'entra che non abbiamo dei protocolli.",
  quoteSource: "Dal vivo, talk GL!TCH Society 12/12/2026 — trascrizione live 16:50:44 CET",
  intro: "Chiediamo ogni giorno all'intelligenza artificiale cosa sa fare, quasi mai a chi appartiene. Eppure fuori dalla retorica sui modelli decidono proprietà, strumenti e protocolli: dallo studio di un avvocato ai corridoi di una scuola.",
  sections: [
    {
      n: "01",
      title: "AI «in affitto» o AI sovrana: di chi è il calcolo",
      body: [
        "L'AI ripete la frattura tra centralizzazione e decentralizzazione già vista con la blockchain. Da una parte l'AI in cloud, «in affitto»: ChatGPT, Claude o Gemini, dove usiamo calcolo e modelli altrui. Dall'altra l'AI locale e sovrana — sovrana nel senso che calcolo e dati restano sotto il nostro controllo — fondata su modelli a pesi aperti (open weights) che, nelle versioni compatte, girano sul telefono in volo, offline.",
        "Scegliere il locale tocca tre piani. Geopolitico: riduce la dipendenza da pochi operatori extra-UE. Energetico: evita grandi data center quando basta l'inferenza di un piccolo modello su dispositivo. Controllo dei dati: in cloud il provider vede i metadati di rete e, a meno di cifratura end-to-end, i server del fornitore elaborano il contenuto in chiaro.",
        "Tra i due poli si apre una terza via, il cloud europeo, decisiva per le informazioni riservate."
      ]
    },
    {
      n: "02",
      title: "Fiducia, verificabilità e perimetro di legge",
      body: [
        "Prendiamo uno studio legale che affida atti con dati sensibili a un'AI remota. Qui il solito «non ho nulla da nascondere» non regge, e il rischio non è rendere pubblici quei documenti. Il nodo è la verificabilità: su server di terzi, a maggior ragione a codice chiuso, nessuno dall'esterno controlla come vengano gestiti i dati. A quel punto «ci dobbiamo fidare, però non lo sappiamo».",
        "Su alcuni piani consumer, inoltre, basta lasciare le impostazioni predefinite perché i testi delle conversazioni possano finire nel training dei modelli.",
        "Lo stesso vale nel settore pubblico sui dati delle pensioni. Il GDPR e i vincoli settoriali, dal segreto professionale alle regole di sicurezza della PA, governano archivi riservati e analisi statistiche. L'AI Act prevede invece governance e tracciabilità stringenti sui sistemi decisionali ad alto rischio che incidono sui singoli cittadini.",
        "Per questo professionisti ed enti guardano all'AI locale o al cloud europeo, che alle garanzie contrattuali no-training unisce il fattore decisivo: la giurisdizione europea."
      ]
    },
    {
      n: "03",
      title: "Dalla memoria alla competenza: quando l'AI diventa agente",
      body: [
        "Affidarsi alla conoscenza interna di un modello linguistico come a un motore di ricerca o a un'enciclopedia infallibile è un «errore proprio grave». Un LLM «nudo», senza strumenti esterni, poggia su un addestramento statico e lavora per calcolo probabilistico: ignora ciò che segue la data limite (cutoff) e genera risposte plausibili ma false, le allucinazioni, persino su una data della Seconda guerra mondiale.",
        "La svolta punta sulla competenza senza cedere sovranità sui dati. Modelli piccoli e locali elaborano documenti riservati sul dispositivo accedendo a file e archivi interni; attivano web ed email solo quando serve la rete, sotto controllo dell'utente. Non serve ricordare tutto: basta sapere dove cercare e come verificare, molto più in fretta di un umano.",
        "Questo uso guidato degli strumenti, in locale o in cloud, segna il salto dal chatbot all'agente AI. Il modello smette di produrre solo testo e agisce: naviga nel browser, gestisce messaggi o commenti, cerca e compra un volo. E ogni azione ricade sulla realtà."
      ]
    },
    {
      n: "04",
      title: "Cronaca, panico e protocolli: quando l'AI non c'entra",
      body: [
        "Molti telegiornali hanno raccontato le minacce di bomba alle scuole italiane come un attacco dell'intelligenza artificiale. È «un isterismo dei media»: sul piano tecnico resta un banale invio massivo di email.",
        "Allarmi simili colpiscono anche l'estero. A separare il panico da una gestione ordinata non è la tecnologia, sono i protocolli. Nel modello inglese la cultura anti-ordigno nasce negli anni Settanta e prosegue nelle linee guida scolastiche aggiornate. La regola esclude lo sgombero automatico: davanti a una minaccia generica non verificata, evacuare alla cieca può essere la mossa più rischiosa secondo gli artificieri, perché ammassa persone nei corridoi o vicino a vetri e cestini.",
        "Chi vive ogni giorno aule, laboratori e palestre controlla la propria area e segnala anomalie. Solo dopo, con le autorità, si decide se svuotare l'edificio. La diagnosi è netta: «qua l'informatica non c'entra nulla, c'entra che non abbiamo dei protocolli»."
      ]
    },
    {
      n: "05",
      title: "Infosfera ed effetto moltiplicatore: un solo ambiente",
      body: [
        "Basta una raffica di email per paralizzare scuole e giornate intere: il problema smette di essere tecnico. Entrano in gioco l'etica dell'informazione e l'infosfera di Luciano Floridi (Il nodo etico, Raffaello Cortina, 2026, a cura di Massimo Durante), unione inseparabile tra fisico e digitale in cui il piano informativo è reale quanto lo spazio materiale.",
        "Conta l'effetto degli scambi tra entità e agenti: persone, dispositivi connessi, software. Tirare un pugno o passare col rosso, come spedire a tappeto falsi allarmi o messaggi di disturbo, è negativo perché aumenta l'entropia, cioè l'impoverimento e il degrado dell'infosfera. Oggi quella scala salta di un ordine di grandezza: chi lavora alla frontiera coordina decine di agenti AI in parallelo per monitorare fonti, inviare comunicazioni e orchestrare flussi, con una portata stimata di un ordine di grandezza superiore a quella di una persona.",
        "E ciò che oggi è frontiera arriva in fretta sul telefono in tasca a chiunque. Negli anni Ottanta si giocava per strada e ci si sbucciava le ginocchia, quando la vita offline faceva mondo a sé. I nostri figli quella separazione non l'hanno mai conosciuta: crescono in un unico ambiente, con la sua etica e i suoi valori. La responsabilità, anche educativa, comincia da una domanda sola: di chi è l'intelligenza che usiamo."
      ]
    }
  ],
  association: {
    n: "06",
    title: "GL!TCH Society: l'associazione",
    body: [
      "Di tecnologia e intelligenza artificiale si parla quasi sempre in due modi: per spaventare o per vendere magia. GL!TCH Society prende forma di associazione a Ragusa, da gennaio 2027, per aprire una terza strada: costruire gli anticorpi dell'educazione digitale. Al centro ci sono le persone; la tecnologia è uno strumento per guadagnare tempo, risorse e qualità.",
      "L'associazione unisce persone, aziende, altre associazioni e chiunque, sul territorio, voglia partecipare e capire cosa sta cambiando. Lavora su educazione all'informatica, formazione e divulgazione. Lo fa con una serie di incontri dal vivo: spazi informali e aperti al dialogo, che affiancano alla discussione prove pratiche pensate anche per chi non è del mestiere.",
      "I temi cardine tengono insieme informatica ed etica: intelligenza artificiale, privacy e open source. Nessun allarmismo, ma consapevolezza. Quando fabbricare contenuti verosimili ma falsi è diventato facilissimo, la prima difesa è capire come funzionano i sistemi e verificare prima di fidarsi.",
      "A muovere il gruppo sono quattro impegni concreti. Mettere l'etica all'inizio, quando si creano e si usano gli strumenti. Dichiarare quando una persona interagisce direttamente con un'AI che ascolta, risponde o processa. Capire cosa succede dietro il software e lasciare l'ultima parola a un essere umano: la responsabilità ricade sempre su chi guida, non sulla macchina. Tenere ferme tre linee nette: non sorvegliare, non manipolare, non impersonare nessuno, neppure per scherzo. È facile, ed è sbagliato.",
      "Chi vuole iscriversi o seguire i prossimi appuntamenti passa dal sito e dalla pagina Instagram, mentre il cuore dell'associazione vive in rete e conta di riunirsi spesso in una sala, un incontro dopo l'altro. Niente paura e niente delega cieca: le tecnologie accelerano, il controllo resta nelle mani di chi le usa."
    ],
    cta: {
      label: "Seguici su Instagram",
      url: siteContent.instagramUrl,
      handle: "@glitchsociety_dev"
    }
  },
  galleryTitle: "Le slide del talk",
  galleryNote: "Le schede proyectate durante la serata del 12 dicembre, in ordine.",
  photosTitle: "La serata al Prima Classe",
  photosNote: "Due scatti dal vivo del 12 dicembre a Ragusa, serviti direttamente da questo sito.",
  videoTitle: "Il reel verticale",
  videoNote: "28 secondi, formato verticale 9:16, servito da questo sito: nessun player esterno.",
  audioTitle: "La voce dal vivo",
  audioNote: "La frase del quarto atto dalla trascrizione live, riletta in voce sintetica. Player self-hosted, zero script di terzi.",
  media: {
    slides: [
      "/manifesto/slides/00_Riferimento_Locandina_Sito.webp",
      "/manifesto/slides/01_cover_terminator_noioso.webp",
      "/manifesto/slides/02_basi_cos_e_davvero_ai.webp",
      "/manifesto/slides/03_cloud_vs_ai_locale.webp",
      "/manifesto/slides/04_memoria_modello_vs_tool.webp",
      "/manifesto/slides/05_chat_vs_agenti_ai.webp",
      "/manifesto/slides/06_digitale_mondo_fisico.webp",
      "/manifesto/slides/07_il_nodo_etico_deepfake.webp",
      "/manifesto/slides/08_demo_live_60_secondi.webp",
      "/manifesto/slides/09_finale_lavoro_cora.webp"
    ],
    photos: [
      {
        thumb: "/manifesto/photos/prima-classe-sala-sarah-thumb.webp",
        full: "/manifesto/photos/prima-classe-sala-sarah.webp",
        width: 1600,
        height: 1200,
        alt: "La sala del Prima Classe di Ragusa il 12 dicembre 2026 con l'avatar 8-bit di Sarah Connor sullo schermo.",
        hint: "Sala e Sarah live · ingrandisci",
        closeLabel: "Chiudi foto della sala",
        cropClass: "aspect-[4/3] object-cover object-center"
      },
      {
        thumb: "/manifesto/photos/prima-classe-talk-terminator-thumb.webp",
        full: "/manifesto/photos/prima-classe-talk-terminator.webp",
        width: 1200,
        height: 1600,
        alt: "Il talk del 12 dicembre 2026 al Prima Classe di Ragusa davanti alla slide Terminator è già qui. Ma è noioso.",
        hint: "Sul palco al Prima Classe · ingrandisci",
        closeLabel: "Chiudi foto del talk",
        cropClass: "aspect-[4/3] object-cover object-[50%_26%]"
      }
    ],
    video: "/manifesto/reel-verticale.mp4",
    videoPoster: "/manifesto/slides/01_cover_terminator_noioso.webp",
    audio: "/manifesto/sarah-clip.mp3"
  },
  sourcesTitle: "Fonti",
  sources: [
    "Trascrizione live GL!TCH Society 12/12/2026 (sarah-live-2026-12-04, 17:17–18:02 CET): citazioni dal vivo 16:48:34 e 16:50:44.",
    "Luciano Floridi, a cura di Massimo Durante, Il nodo etico, Raffaello Cortina, 2026. ISBN 9788832858822.",
    "Regolamento (UE) 2024/1689 (AI Act), Allegato III: obblighi per i sistemi ad alto rischio dal 2 dicembre 2027, come modificato dal Digital Omnibus in vigore da luglio 2026.",
    "Regolamento (UE) 2016/679 (GDPR).",
    "UK Department for Education, linee guida ufficiali sugli allarmi bomba nelle scuole (cultura anti-ordigno dagli anni Settanta)."
  ],
  cta: {
    label: "Parla con Sarah",
    url: "/sarah",
    note: "La chat con l'agente del 12 dicembre è ancora lì."
  }
};

