import type { LegalContent } from "./legalTypes";
import { siteContent } from "./site";

// GL!TCH Society è un collettivo senza partita IVA: il titolare è il collettivo, con la sua email.
// Copre la navigazione statica (Vercel) e la chat pubblica AI /sarah (Cora Embed: nome, cellulare, consenso e messaggi).
const email = siteContent.contactEmail;

export const privacyContent: LegalContent = {
  title: "Privacy Policy",
  lastUpdate: "Dicembre 2026",
  sections: [
    {
      id: 1,
      title: "Titolare del Trattamento",
      content: [
        {
          type: "contact",
          name: "GL!TCH Society",
          description: "Collettivo informale",
          email
        }
      ]
    },
    {
      id: 2,
      title: "Navigazione del sito",
      content: [
        {
          type: "text",
          text: "Durante la normale navigazione questo sito **non raccoglie dati personali**: non usa analytics, tracciamenti o cookie di profilazione."
        },
        {
          type: "text",
          text: "Font e immagini delle pagine principali arrivano dal sito stesso, senza servizi esterni."
        }
      ]
    },
    {
      id: 3,
      title: "Chat pubblica AI su /sarah (Sarah Connor)",
      content: [
        {
          type: "text",
          text: "La pagina [/sarah](/sarah) integra una chat pubblica con un agente AI (**Sarah Connor**), ospitata sulla nostra istanza **Cora**."
        },
        {
          type: "text",
          text: "**Dati raccolti:**"
        },
        {
          type: "list",
          items: [
            "**Nome** e **numero di cellulare**, forniti volontariamente nel modulo prima di iniziare la chat, insieme alla data/ora e all'indirizzo di questa informativa al momento della spunta del consenso;",
            "**Messaggi della conversazione** che scrivi in chat. Ti invitiamo a non inserire nella conversazione dati sensibili o informazioni personali non necessarie."
          ]
        },
        {
          type: "text",
          text: "**Finalità e base giuridica (art. 6 GDPR):**"
        },
        {
          type: "list",
          items: [
            "Erogare la chat interattiva su /sarah (esecuzione del servizio richiesto dall'utente, art. 6.1.b GDPR);",
            "Ricontattarti tramite nome e cellulare per aggiornamenti sull'evento del 12 dicembre 2026 e sulle attività di GL!TCH Society, solo sulla base del tuo **consenso esplicito** espresso spuntando l'apposita casella prima di avviare la chat (art. 6.1.a GDPR);",
            "Prevenire abusi e garantire la sicurezza del servizio tramite limiti tecnici di utilizzo (legittimo interesse, art. 6.1.f GDPR)."
          ]
        },
        {
          type: "text",
          text: "**Modalità di trattamento e fornitori della chat:**"
        },
        {
          type: "list",
          items: [
            "I recapiti (nome, cellulare, consenso) e la cronologia dei messaggi sono salvati sulla nostra istanza Cora e sono accessibili solo agli organizzatori autorizzati. **Nessun dato viene venduto o ceduto a terzi per finalità commerciali.**",
            "Per generare le risposte di Sarah Connor, i messaggi della chat — e l'eventuale nome con cui rivolgerti la parola — vengono trasmessi via API al provider del modello AI (**DeepSeek**, [informativa DeepSeek](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html)). **Il numero di cellulare non viene mai inviato al modello AI.**",
            "Per applicare lo stile tipografico della chat, il riquadro su /sarah può caricare font da **Google Fonts** ([informativa Google](https://policies.google.com/privacy)), con trasmissione tecnica dell'indirizzo IP.",
            "Per mantenere aperta la tua conversazione nello stesso browser, il riquadro usa un codice casuale tecnico in archiviazione locale (vedi [Cookie Policy](/cookie-policy))."
          ]
        },
        {
          type: "text",
          text: "Il conferimento di nome e cellulare non è necessario per navigare il sito, ma è richiesto per avviare la chat su /sarah quando il modulo visitatore è attivo."
        }
      ]
    },
    {
      id: 4,
      title: "Hosting, rete e trasferimenti",
      content: [
        {
          type: "text",
          text: "Il sito è ospitato da **Vercel**, che registra nei suoi log tecnici l'indirizzo IP e i dati della richiesta per far funzionare e proteggere il servizio: [vercel.com/legal/privacy-policy](https://vercel.com/legal/privacy-policy)"
        },
        {
          type: "text",
          text: "Il traffico verso la chat Cora di /sarah transita attraverso **Cloudflare** per instradamento e protezione della rete: [cloudflare.com/privacypolicy](https://www.cloudflare.com/privacypolicy/)"
        },
        {
          type: "text",
          text: "Alcuni dei fornitori tecnici indicati (Vercel, Cloudflare, DeepSeek, Google) possono trattare dati tecnici o il contenuto dei messaggi su server situati al di fuori dello Spazio Economico Europeo, secondo le rispettive informative e garanzie applicabili."
        }
      ]
    },
    {
      id: 5,
      title: "Conservazione dei dati",
      content: [
        {
          type: "text",
          text: "I dati raccolti tramite la chat /sarah (nome, cellulare, consenso e cronologia della conversazione) sono conservati per il tempo necessario alla gestione dell'evento e degli eventuali ricontatti richiesti, e comunque per un massimo di **12 mesi** dalla raccolta, salvo richiesta anticipata di cancellazione o revoca del consenso."
        }
      ]
    },
    {
      id: 6,
      title: "Se ci scrivi e canali esterni",
      content: [
        {
          type: "text",
          text: "Se ci scrivi per email usiamo il tuo indirizzo e quello che ci racconti solo per risponderti, e non li passiamo a nessuno."
        },
        {
          type: "text",
          text: "Telegram, Instagram e Linktree, raggiungibili dai link del sito, trattano i dati secondo le loro regole."
        }
      ]
    },
    {
      id: 7,
      title: "Diritti dell'Utente (GDPR)",
      content: [
        {
          type: "text",
          text: "Ai sensi del Regolamento UE 2016/679 (GDPR), hai diritto di:"
        },
        {
          type: "list",
          items: [
            "Accedere ai tuoi dati personali",
            "Richiedere la rettifica o la cancellazione",
            "**Revocare in qualsiasi momento il consenso** al ricontatto, senza pregiudicare la liceità del trattamento svolto prima della revoca",
            "Opporti al trattamento o richiederne la limitazione",
            "Richiedere la portabilità dei dati",
            "Proporre reclamo al [Garante per la protezione dei dati personali](https://www.garanteprivacy.it)"
          ]
        },
        {
          type: "text",
          text: `Per esercitare i tuoi diritti o chiedere la cancellazione dei dati lasciati nella chat /sarah, contattaci all'indirizzo: [${email}](mailto:${email})`
        }
      ]
    },
    {
      id: 8,
      title: "Modifiche alla Privacy Policy",
      content: [
        {
          type: "text",
          text: "Se cambia qualcosa aggiorniamo questa pagina e la data in alto."
        }
      ]
    }
  ],
  cta: {
    title: "Hai domande?",
    text: "Per qualsiasi chiarimento sulla nostra Privacy Policy, contattaci a:",
    email
  }
};
