# L'iter degli Atti seguiti si controlla per elenco di Atti, non per Fonte

Le Ricerche per Fonte chiedono «cosa ha pubblicato questo sito?». Se un Atto seguito avanza e l'agente non incontra la pagina giusta, il passaggio si perde: in 6 settimane i cambi di Stato registrati sono stati 3. Camera e Senato escono dalle Fonti, quindi l'iter degli atti italiani va seguito in un altro modo.

Una nuova Ricerca, **di iter**, parte dall'elenco degli **Atti seguiti**: non Non rilevanti, in almeno un Tema monitorato, con Stato proposta, in discussione o approvato e un identificativo ufficiale. L'agente riceve l'elenco (identificativo, titolo, Stato attuale, data dell'ultimo cambio) e verifica ogni Atto sui soli siti ufficiali: camera.it, senato.it, gazzettaufficiale.it, normattiva.it per l'Italia; oeil.europarl.europa.eu, eur-lex.europa.eu per l'UE.

- **Una Ricerca per Giurisdizione**, divisa in gruppi di al massimo 15 Atti (in ordine di id, così i gruppi restano stabili finché l'elenco non cambia). Una Giurisdizione senza Atti seguiti non ha Ricerca.
- **Stessa pipeline e stesse regole** delle Fonti ufficiali: lo schema dei risultati è lo stesso (`cambi_di_stato` per i cambi, `atti_candidati` per le conferme dello Stato attuale), il webhook applica `decidiCambiDiStato` e `decidiConferme` (solo cambi affermati, datati e successivi all'ultimo registrato). I metadati portano `fonte_tipo: ufficiale` e `iter_giurisdizione`; quest'ultimo fa scartare Notizie e Atti nuovi dell'output.
- **Atti senza identificativo ufficiale**: esclusi. Senza identificativo il risultato non saprebbe a quale Atto riferirsi.
- **Registrazione**: nuovo `tipo_ricerca` `per_iter`, con `giurisdizione` e `gruppo` in `esecuzione_ricerca` (migrazione 0015); il check del riferimento li richiede per l'iter e li vieta per Fonti e Temi.
- **Tetto**: l'iter ha la priorità più alta, davanti alle Fonti ufficiali. Con 2 Giurisdizioni occupa 2 posti: con `TETTO_RICERCHE` a 11 entrano Fonti, Temi e iter.
- **Esecuzione**: non parte solo se non ci sono né Fonti, né Temi, né Atti seguiti.

Alternativa scartata per ora: i dati aperti di Camera e Senato (dati.camera.it, dati.senato.it). Da valutare se questa versione si rivelasse poco affidabile.
