# I Temi sono un elenco chiuso deciso dal team, non li crea l'agente

Le Ricerche cercano solo dentro i Temi monitorati. Quando l'agente poteva creare Temi (ADR 0002), ogni Tema nuovo nasceva monitorato e l'ambito si allargava da solo: in sei settimane i Temi sono diventati 37 (Bilancio pubblico, Cibersicurezza, Difesa commerciale…) e il filtro non delimitava più nulla. Il catalogo si è riempito di Notizie e Atti di dettaglio inutili per il team.

Ora i Temi sono pochi macro-temi scelti dal team, ognuno con una descrizione «Comprende… Esclude…» che entra nel prompt di ogni Ricerca. L'agente assegna agli Atti nuovi solo Temi monitorati; un nome che inventa si scarta. Anche la Ricerca generale cerca dentro i Temi monitorati (tolta poi con l'ADR 0004).

Alternativa scartata: lasciare che l'agente proponga Temi nuovi non monitorati, da approvare. Più flessibile, ma riapre la strada alla crescita incontrollata e aggiunge lavoro di revisione a un team di 1-2 persone (ADR 0001). Un'area nuova si aggiunge a mano quando serve.

Questa decisione sostituisce la regola «i Temi possono essere creati» dell'ADR 0002.
