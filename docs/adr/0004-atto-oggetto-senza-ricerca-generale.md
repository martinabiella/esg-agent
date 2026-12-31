# L'agente crea solo l'Atto di cui parla la Notizia, e non c'è più una Ricerca generale

Finora ogni atto citato da una Notizia con un identificativo ufficiale diventava un Atto del catalogo. Una Notizia sul D.L. ex ILVA creava una decina di decreti-legge vecchi, una sulla legge di delegazione europea una dozzina di direttive e regolamenti UE. Nella simulazione sui dati reali circa 60 dei 79 Atti di Camera e Senato nascevano così (cascata).

Ora per ogni atto citato l'agente dice se è l'**Atto oggetto** della Notizia o se è solo citato come contesto. Diventano Atti solo i candidati che sono oggetto di almeno una Notizia. Gli atti solo citati si collegano se sono già nel catalogo; se mancano si ignorano e non fanno segnalare una novità. Il collegamento ricorda se l'Atto era oggetto (`notizia_atto.oggetto`), così la pulizia del pregresso (#76) può riconoscere gli Atti nati per citazione.

Con l'ambito chiuso ai macro-temi (ADR 0003) la Ricerca generale cercava le stesse cose delle Ricerche per Tema, meno a fondo: si toglie. Un'Esecuzione è fatta di Ricerche per Fonte e per Tema; senza Fonti né Temi monitorati non parte.

Alternativa scartata: lasciare la cascata e ripulire dopo. Ogni settimana tornerebbero decine di Atti di contesto da segnare Non rilevanti, lavoro che un team di 1-2 persone non regge (ADR 0001).

Questa decisione sostituisce la frase «Anche la Ricerca generale cerca dentro i Temi monitorati» dell'ADR 0003.
