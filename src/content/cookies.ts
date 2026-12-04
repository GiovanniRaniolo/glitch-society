import type { LegalContent } from "./legalTypes";
import { siteContent } from "./site";

// Il sito non usa cookie di profilazione o analytics: niente banner.
// Solo la chat embed di /sarah usa un identificativo tecnico in localStorage per mantenere aperta la conversazione.
export const cookiesContent: LegalContent = {
  title: "Cookie Policy",
  lastUpdate: "Dicembre 2026",
  sections: [
    {
      id: 1,
      title: "Cookie",
      content: [
        {
          type: "text",
          text: "Questo sito **non usa cookie** di profilazione, analytics o marketing, né propri né di terze parti: per questo non ti chiediamo alcun consenso tramite banner."
        }
      ]
    },
    {
      id: 2,
      title: "Archiviazione tecnica nella chat /sarah",
      content: [
        {
          type: "text",
          text: "Sulle pagine del sito non salviamo dati nel tuo browser. Solo quando apri [/sarah](/sarah), il riquadro della chat pubblica (ospitato su Cora) salva nell'archiviazione locale del browser (**localStorage**, isolata per questo sito) un identificativo casuale e anonimo necessario a mantenere aperta la conversazione tra un ricaricamento e l'altro."
        },
        {
          type: "text",
          text: "Questo identificativo ha finalità esclusivamente tecnica, non viene usato per tracciarti su altri siti e può essere rimosso in qualsiasi momento cancellando i dati del browser. Per i dati inseriti nella chat consulta la [Privacy Policy](/privacy-policy)."
        }
      ]
    }
  ],
  cta: {
    title: "Hai domande?",
    text: "Per qualsiasi chiarimento sulla nostra Cookie Policy, contattaci a:",
    email: siteContent.contactEmail
  }
};
