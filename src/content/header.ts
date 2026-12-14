import { siteContent } from "./site";
import { communityContent } from "./community";

export const headerContent = {
  menu: {
    openLabel: "Apri il menu",
    closeLabel: "Chiudi il menu",
    buttonLabel: "Menu",
    terminalTitle: "gl!tch@society:~$ ls /",
    nerdLabel: "Modalità nerd",
  },
  nav: [
    {
      label: "Home",
      path: "/",
      description: "Il collettivo, il prossimo evento e il codice etico",
    },
    {
      label: "Eventi",
      path: "/eventi",
      description: "Prossimi incontri e archivio delle serate passate",
    },
    {
      label: "Manifesti",
      path: "/manifesti",
      description: "Articoli, analisi e documenti dai nostri talk",
    },
    {
      label: "Agenti",
      path: "/agenti",
      description: "Sarah Connor attiva · Gandalf in costruzione",
    },
  ],
  contact: {
    label: "Contattaci",
    short: "Contatti",
    url: `mailto:${siteContent.contactEmail}`,
  },
  community: {
    label: "Entra nella community",
    short: "Community",
    url: communityContent.telegram.url,
  },
};
