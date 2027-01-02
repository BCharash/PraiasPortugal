// Columns follow the language selector: German, Spanish, French, Italian, Dutch, Polish.
const interfaceTranslations = (() => {
    const languages = ["de", "es", "fr", "it", "nl", "pl"];
    const result = {
        en: {
            atmosphericCloudRendering: "Atmospheric cloud rendering",
            atmosphericCloudStandard: "Standard", atmosphericCloudReconstructed: "Reconstructed",
            atmosphericForecastFallback: "Forecast clouds in use. No usable satellite geometry.",
            atmosphericReconstructionActive: "Satellite cloud geometry in use.",
            atmosphericReplay: "Local satellite replay", atmosphericReplayOff: "Off",
            atmosphericReplayActive: "Recorded satellite geometry in use.",
            atmosphericReplayTime: "Satellite replay · {time}",
            atmosphericReplayUnavailable: "Could not load the local replay.",
            lastDashboardLocation: "Last dashboard location",
            beachFilterUnknownNote: "When unknown values are allowed, results may include beaches where selected attributes have not been verified.",
            beachFilterContradiction: "These filter choices contradict each other. Change an inclusion or exclusion to see results.",
            showMoreLanguages: "Show more languages…", showFewerLanguages: "Show fewer languages…", humidityCardLabel: "Humidity",
            pressureUnavailable: "Unavailable", pressureVeryLow: "Very low", pressureLow: "Low", pressureNormal: "Normal",
            pressureHigh: "High", pressureVeryHigh: "Very high",
            pressureForecast: "Forecast", pressurePastModel: "Past model",
            sunPopoverSettings: "Sun details", moonPopoverSettings: "Moon details", planetPopoverSettings: "Planet details",
            starPopoverSettings: "Star details", constellationPopoverSettings: "Constellation details"
        },
        pt: {
            atmosphericCloudRendering: "Representação das nuvens no modo Atmosférico",
            atmosphericCloudStandard: "Padrão", atmosphericCloudReconstructed: "Reconstruída",
            atmosphericForecastFallback: "A usar nuvens da previsão. Sem geometria de satélite utilizável.",
            atmosphericReconstructionActive: "A usar geometria de nuvens de satélite.",
            atmosphericReplay: "Reprodução local de satélite", atmosphericReplayOff: "Desativada",
            atmosphericReplayActive: "A usar geometria de satélite arquivada.",
            atmosphericReplayTime: "Reprodução de satélite · {time}",
            atmosphericReplayUnavailable: "Não foi possível carregar a reprodução local.",
            lastDashboardLocation: "Última localização do painel",
            beachFilterUnknownNote: "Quando são permitidos valores desconhecidos, os resultados podem incluir praias cujos atributos selecionados ainda não foram confirmados.",
            beachFilterContradiction: "Estas escolhas de filtros são contraditórias. Altere uma inclusão ou exclusão para ver resultados.",
            showMoreLanguages: "Mostrar mais idiomas…", showFewerLanguages: "Mostrar menos idiomas…", humidityCardLabel: "Humidade",
            pressureUnavailable: "Indisponível", pressureVeryLow: "Muito baixa", pressureLow: "Baixa", pressureNormal: "Normal",
            pressureHigh: "Alta", pressureVeryHigh: "Muito alta",
            pressureForecast: "Previsão", pressurePastModel: "Modelo passado",
            sunPopoverSettings: "Detalhes do Sol", moonPopoverSettings: "Detalhes da Lua", planetPopoverSettings: "Detalhes dos planetas",
            starPopoverSettings: "Detalhes das estrelas", constellationPopoverSettings: "Detalhes das constelações"
        }
    };
    for (const language of languages) result[language] = {};
    const rows = `
atmosphericCloudRendering|Wolkendarstellung im Atmosphärenmodus|Representación de nubes en modo Atmosférico|Rendu des nuages en mode Atmosphérique|Rendering delle nuvole in modalità Atmosferica|Wolkenweergave in atmosferische modus|Renderowanie chmur w trybie atmosferycznym
atmosphericCloudStandard|Standard|Estándar|Standard|Standard|Standaard|Standardowe
atmosphericCloudReconstructed|Rekonstruiert|Reconstruida|Reconstruit|Ricostruito|Gereconstrueerd|Rekonstruowane
atmosphericForecastFallback|Vorhersagewolken aktiv. Keine nutzbare Satellitengeometrie.|Se usan nubes de la previsión. No hay geometría satelital utilizable.|Nuages de prévision utilisés. Aucune géométrie satellitaire exploitable.|Nuvole da previsione in uso. Geometria satellitare non disponibile.|Voorspellingswolken actief. Geen bruikbare satellietgeometrie.|Używane są chmury z prognozy. Brak użytecznej geometrii satelitarnej.
atmosphericReconstructionActive|Satellitengeometrie der Wolken aktiv.|Se usa la geometría satelital de las nubes.|Géométrie satellitaire des nuages utilisée.|Geometria satellitare delle nuvole in uso.|Satellietgeometrie van wolken actief.|Używana jest satelitarna geometria chmur.
atmosphericReplay|Lokale Satellitenwiedergabe|Reproducción satelital local|Relecture satellite locale|Riproduzione satellitare locale|Lokale satellietweergave|Lokalne odtwarzanie danych satelitarnych
atmosphericReplayOff|Aus|Desactivada|Désactivée|Disattivata|Uit|Wyłączone
atmosphericReplayActive|Archivierte Satellitengeometrie aktiv.|Se usa geometría satelital archivada.|Géométrie satellitaire archivée utilisée.|Geometria satellitare archiviata in uso.|Gearchiveerde satellietgeometrie actief.|Używana jest archiwalna geometria satelitarna.
atmosphericReplayTime|Satellitenwiedergabe · {time}|Reproducción satelital · {time}|Relecture satellite · {time}|Riproduzione satellitare · {time}|Satellietweergave · {time}|Odtwarzanie danych satelitarnych · {time}
atmosphericReplayUnavailable|Lokale Wiedergabe konnte nicht geladen werden.|No se pudo cargar la reproducción local.|Impossible de charger la relecture locale.|Impossibile caricare la riproduzione locale.|Lokale weergave kon niet worden geladen.|Nie udało się wczytać lokalnego odtwarzania.
showMoreLanguages|Weitere Sprachen anzeigen…|Mostrar más idiomas…|Afficher plus de langues…|Mostra altre lingue…|Meer talen tonen…|Pokaż więcej języków…
showFewerLanguages|Weniger Sprachen anzeigen…|Mostrar menos idiomas…|Afficher moins de langues…|Mostra meno lingue…|Minder talen tonen…|Pokaż mniej języków…
sunPopoverSettings|Sonnendetails|Detalles del Sol|Détails du Soleil|Dettagli del Sole|Zonnedetails|Szczegóły Słońca
moonPopoverSettings|Monddetails|Detalles de la Luna|Détails de la Lune|Dettagli della Luna|Maandetails|Szczegóły Księżyca
planetPopoverSettings|Planetendetails|Detalles de los planetas|Détails des planètes|Dettagli dei pianeti|Planeetdetails|Szczegóły planet
starPopoverSettings|Sterndetails|Detalles de las estrellas|Détails des étoiles|Dettagli delle stelle|Sterdetails|Szczegóły gwiazd
constellationPopoverSettings|Sternbilddetails|Detalles de las constelaciones|Détails des constellations|Dettagli delle costellazioni|Sterrenbeelddetails|Szczegóły gwiazdozbiorów
dashboard|Übersicht|Panel|Tableau de bord|Panoramica|Dashboard|Panel
beaches|Strände|Playas|Plages|Spiagge|Stranden|Plaże
settings|Einstellungen|Ajustes|Paramètres|Impostazioni|Instellingen|Ustawienia
language|Sprache:|Idioma:|Langue :|Lingua:|Taal:|Język:
units|Einheiten|Unidades|Unités|Unità|Eenheden|Jednostki
unitPreferences|Einheiten|Preferencias de unidades|Préférences d’unités|Preferenze delle unità|Eenheidsvoorkeuren|Preferencje jednostek
temperature|Temperatur:|Temperatura:|Température :|Temperatura:|Temperatuur:|Temperatura:
windSpeed|Windgeschwindigkeit:|Velocidad del viento:|Vitesse du vent :|Velocità del vento:|Windsnelheid:|Prędkość wiatru:
height|Höhe:|Altura:|Hauteur :|Altezza:|Hoogte:|Wysokość:
knots|Knoten|Nudos|Nœuds|Nodi|Knopen|Węzły
meters|Meter (m)|Metros (m)|Mètres (m)|Metri (m)|Meter (m)|Metry (m)
feet|Fuß (ft)|Pies (ft)|Pieds (ft)|Piedi (ft)|Voet (ft)|Stopy (ft)
startup|Start|Inicio|Démarrage|Avvio|Opstarten|Uruchamianie
startupPage|Startseite:|Página de inicio:|Page de démarrage :|Pagina iniziale:|Startpagina:|Strona startowa:
startupBeach|Startort:|Ubicación al iniciar:|Lieu au démarrage :|Località all’avvio:|Locatie bij opstarten:|Lokalizacja po uruchomieniu:
lastDashboardLocation|Letzter Dashboard-Ort|Última ubicación del panel|Dernier lieu du tableau de bord|Ultima località della panoramica|Laatste dashboardlocatie|Ostatnia lokalizacja panelu
beachFilterUnknownNote|Wenn unbekannte Werte erlaubt sind, können Ergebnisse Strände enthalten, deren ausgewählte Eigenschaften noch nicht bestätigt wurden.|Si se permiten valores desconocidos, los resultados pueden incluir playas cuyos atributos seleccionados aún no se han verificado.|Lorsque les valeurs inconnues sont autorisées, les résultats peuvent inclure des plages dont les attributs sélectionnés n’ont pas encore été vérifiés.|Se sono ammessi valori sconosciuti, i risultati possono includere spiagge i cui attributi selezionati non sono ancora stati verificati.|Als onbekende waarden zijn toegestaan, kunnen de resultaten stranden bevatten waarvan de geselecteerde kenmerken nog niet zijn bevestigd.|Gdy nieznane wartości są dozwolone, wyniki mogą zawierać plaże, których wybrane cechy nie zostały jeszcze potwierdzone.
beachFilterContradiction|Diese Filterauswahl ist widersprüchlich. Ändern Sie eine Ein- oder Ausschlussbedingung, um Ergebnisse zu sehen.|Estas opciones de filtro son contradictorias. Cambia una inclusión o exclusión para ver resultados.|Ces choix de filtres sont contradictoires. Modifiez une inclusion ou une exclusion pour voir les résultats.|Queste scelte dei filtri sono contraddittorie. Modifica un’inclusione o un’esclusione per vedere i risultati.|Deze filterkeuzes zijn tegenstrijdig. Wijzig een opname of uitsluiting om resultaten te zien.|Te ustawienia filtrów są sprzeczne. Zmień warunek uwzględnienia lub wykluczenia, aby zobaczyć wyniki.
updateDataOnStartup|Daten beim Start aktualisieren|Actualizar los datos al iniciar|Actualiser les données au démarrage|Aggiorna i dati all’avvio|Gegevens bij het opstarten bijwerken|Aktualizuj dane przy uruchomieniu
dashboardOption|Übersicht|Panel|Tableau de bord|Panoramica|Dashboard|Panel
beachesOption|Strände|Playas|Plages|Spiagge|Stranden|Plaże
lastSelectedBeach|Zuletzt gewählter Strand|Última playa seleccionada|Dernière plage sélectionnée|Ultima spiaggia selezionata|Laatst gekozen strand|Ostatnio wybrana plaża
dashboardReadings|Dashboard-Daten|Datos del panel|Données du tableau de bord|Dati della panoramica|Dashboardgegevens|Dane w panelu
dashboardOriginalColors|Feste Farben|Colores fijos|Couleurs fixes|Colori fissi|Vaste kleuren|Stałe kolory
dashboardReadingsAll|Alle|Todos|Tout|Tutti|Alles|Wszystkie
dashboardPrimaryReading|Hauptwert|Dato principal|Mesure principale|Dato principale|Primaire meting|Odczyt główny
dashboardReadingAlways|Immer sichtbar|Siempre visible|Toujours visible|Sempre visibile|Altijd zichtbaar|Zawsze widoczny
dashboardReadingExpanded|Beim Aufklappen|Al desplegar|Au dépliage|All’apertura|Bij uitklappen|Po rozwinięciu
dashboardReadingHidden|Ausgeblendet|Oculto|Masqué|Nascosto|Verborgen|Ukryty
dashboardReadingReset|Standard wiederherstellen|Restablecer valores|Rétablir les réglages par défaut|Ripristina impostazioni predefinite|Standaardwaarden herstellen|Przywróć ustawienia domyślne
dashboardAir|Luft|Aire|Air|Aria|Lucht|Powietrze
dashboardSea|Meer|Mar|Mer|Mare|Zee|Morze
airTemperature|Lufttemperatur|Temperatura del aire|Température de l’air|Temperatura dell’aria|Luchttemperatuur|Temperatura powietrza
currentTemperature|Aktuelle Temperatur|Temperatura actual|Température actuelle|Temperatura attuale|Huidige temperatuur|Aktualna temperatura
temperatureRangeLabel|Temperaturbereich|Intervalo de temperatura|Plage de température|Intervallo di temperatura|Temperatuurbereik|Zakres temperatur
feelsLikeLabel|Gefühlt|Sensación térmica|Ressenti|Temperatura percepita|Gevoelstemperatuur|Temperatura odczuwalna
humidityReading|Relative Luftfeuchtigkeit|Humedad relativa|Humidité relative|Umidità relativa|Relatieve luchtvochtigheid|Wilgotność względna
humidityCardLabel|Luftfeuchtigkeit|Humedad|Humidité|Umidità|Luchtvochtigheid|Wilgotność
relativeHumidity|Luftfeuchtigkeit|Humedad|Humidité|Umidità|Luchtvochtigheid|Wilgotność
windLabel|Wind|Viento|Vent|Vento|Wind|Wiatr
windSpeedLabel|Windgeschwindigkeit|Velocidad del viento|Vitesse du vent|Velocità del vento|Windsnelheid|Prędkość wiatru
windGustsLabel|Böen|Rachas|Rafales|Raffiche|Windstoten|Porywy
directionLabel|Richtung|Dirección|Direction|Direzione|Richting|Kierunek
directionFrom|Aus|Desde|De|Da|Uit|Z
directionToward|Nach|Hacia|Vers|Verso|Naar|W kierunku
waterTemperature|Wassertemperatur|Temperatura del agua|Température de l’eau|Temperatura dell’acqua|Watertemperatuur|Temperatura wody
currentSpeedLabel|Strömungsgeschwindigkeit|Velocidad de la corriente|Vitesse du courant|Velocità della corrente|Stroomsnelheid|Prędkość prądu
currentDirectionLabel|Strömungsrichtung|Dirección de la corriente|Direction du courant|Direzione della corrente|Stroomrichting|Kierunek prądu
surfLabel|Brandung|Oleaje|Vagues|Onde|Golven|Fale
surfHeight|Wellenhöhe|Altura de las olas|Hauteur des vagues|Altezza delle onde|Golfhoogte|Wysokość fal
surfPeriod|Wellenperiode|Período|Période|Periodo|Golfperiode|Okres fal
swellLabel|Dünung|Mar de fondo|Houle|Onda lunga|Deining|Martwa fala
primarySwell|Dünung|Mar de fondo|Houle|Onda lunga|Deining|Martwa fala
windWaves|Windwellen|Olas de viento|Vagues de vent|Onde di vento|Windgolven|Fale wiatrowe
tideLabel|Gezeiten|Marea|Marée|Marea|Getij|Pływ
tideHeightLabel|Tidenhöhe|Altura de la marea|Hauteur de marée|Altezza della marea|Getijhoogte|Wysokość pływu
tideTrendLabel|Gezeitentrend|Tendencia de la marea|Tendance de la marée|Andamento della marea|Getijtrend|Tendencja pływu
previousTide|Vorherige Gezeit|Marea anterior|Marée précédente|Marea precedente|Vorig tij|Poprzedni pływ
nextTide|Nächste Gezeit|Próxima marea|Marée suivante|Marea successiva|Volgend tij|Następny pływ
highTide|Hochwasser|Pleamar|Marée haute|Alta marea|Hoogwater|Przypływ
lowTide|Niedrigwasser|Bajamar|Marée basse|Bassa marea|Laagwater|Odpływ
tideRising|Steigend|Subiendo|Montante|In salita|Stijgend|Rośnie
tideFalling|Fallend|Bajando|Descendante|In calo|Dalend|Opada
tideSteady|Gleichbleibend|Estable|Stable|Stabile|Stabiel|Bez zmian
barometricPressure|Luftdruck|Presión atmosférica|Pression atmosphérique|Pressione atmosferica|Luchtdruk|Ciśnienie atmosferyczne
pressureUnits|Luftdruck|Presión atmosférica|Pression atmosphérique|Pressione atmosferica|Luchtdruk|Ciśnienie atmosferyczne
pressureShort|Druck|Presión|Pression|Pressione|Druk|Ciśnienie
seaLevelPressure|Luftdruck auf Meereshöhe|Presión a nivel del mar|Pression au niveau de la mer|Pressione al livello del mare|Luchtdruk op zeeniveau|Ciśnienie na poziomie morza
pressureTrendLabel|Dreistundentrend|Tendencia en tres horas|Tendance sur trois heures|Tendenza su tre ore|Trend over drie uur|Trend trzygodzinny
pressureSteady|Konstant über 3 Std.|Estable en 3 h|Stable sur 3 h|Stabile in 3 h|Stabiel over 3 uur|Bez zmian przez 3 godz.
pressureRising|Steigend|Subiendo|En hausse|In aumento|Stijgend|Rośnie
pressureFalling|Fallend|Bajando|En baisse|In calo|Dalend|Spada
pressureOverThreeHours|in 3 Std.|en 3 h|sur 3 h|in 3 h|in 3 uur|w ciągu 3 godz.
pressureUnavailable|Nicht verfügbar|No disponible|Indisponible|Non disponibile|Niet beschikbaar|Niedostępne
pressureVeryLow|Sehr niedrig|Muy baja|Très basse|Molto bassa|Zeer laag|Bardzo niskie
pressureLow|Niedrig|Baja|Basse|Bassa|Laag|Niskie
pressureNormal|Normal|Normal|Normale|Normale|Normaal|Normalne
pressureHigh|Hoch|Alta|Haute|Alta|Hoog|Wysokie
pressureVeryHigh|Sehr hoch|Muy alta|Très haute|Molto alta|Zeer hoog|Bardzo wysokie
pressureForecast|Vorhersage|Previsión|Prévision|Previsione|Verwachting|Prognoza
pressurePastModel|Früheres Modell|Modelo anterior|Modèle passé|Modello passato|Eerder model|Model historyczny
airQuality|Luftqualität|Calidad del aire|Qualité de l’air|Qualità dell’aria|Luchtkwaliteit|Jakość powietrza
airQualityIndex|Luftqualitätsindex|Índice de calidad del aire|Indice de qualité de l’air|Indice di qualità dell’aria|Luchtkwaliteitsindex|Indeks jakości powietrza
airQualityDetails|Details|Detalles|Détails|Dettagli|Details|Szczegóły
airQualityData|Luftqualitätsdaten|Datos de calidad del aire|Données de qualité de l’air|Dati sulla qualità dell’aria|Luchtkwaliteitsgegevens|Dane o jakości powietrza
europeanAqi|Europäischer Luftqualitätsindex|Índice europeo de calidad del aire|Indice européen de qualité de l’air|Indice europeo di qualità dell’aria|Europese luchtkwaliteitsindex|Europejski indeks jakości powietrza
aqiShortLabel|LQI|ICA|IQA|IQA|LKI|IJP
aqiGood|Gut|Buena|Bonne|Buona|Goed|Dobra
aqiFair|Befriedigend|Aceptable|Acceptable|Discreta|Redelijk|Zadowalająca
aqiModerate|Mäßig|Moderada|Modérée|Moderata|Matig|Umiarkowana
aqiPoor|Schlecht|Mala|Mauvaise|Scarsa|Slecht|Zła
aqiVeryPoor|Sehr schlecht|Muy mala|Très mauvaise|Molto scarsa|Zeer slecht|Bardzo zła
aqiExtremelyPoor|Extrem schlecht|Extremadamente mala|Extrêmement mauvaise|Estremamente scarsa|Extreem slecht|Skrajnie zła
saharanDust|Sahara|Sáhara|Sahara|Sahara|Sahara|Sahara
airQualityLoading|Luftqualität wird geprüft…|Comprobando la calidad del aire…|Vérification de la qualité de l’air…|Controllo della qualità dell’aria…|Luchtkwaliteit controleren…|Sprawdzanie jakości powietrza…
airQualityUnavailable|Luftqualität nicht verfügbar|Calidad del aire no disponible|Qualité de l’air indisponible|Qualità dell’aria non disponibile|Luchtkwaliteit niet beschikbaar|Brak danych o jakości powietrza
airQualityRetained|Letzter verfügbarer Luftqualitätswert|Se muestra la última lectura de calidad del aire|Dernière mesure disponible de la qualité de l’air|Ultimo rilevamento disponibile della qualità dell’aria|Laatste beschikbare luchtkwaliteitsmeting|Ostatni dostępny odczyt jakości powietrza
currentConditions|Aktuelle Bedingungen|Condiciones actuales|Conditions actuelles|Condizioni attuali|Huidige omstandigheden|Aktualne warunki
visibilityLabel|Sichtweite|Visibilidad|Visibilité|Visibilità|Zicht|Widoczność
coastalFogLabel|Küstennebel und Dunst|Niebla y neblina costeras|Brouillard et brume côtiers|Nebbia e foschia costiere|Kustmist en nevel|Mgła i zamglenie przybrzeżne
weatherUnknown|Bedingungen nicht verfügbar|Condiciones no disponibles|Conditions indisponibles|Condizioni non disponibili|Omstandigheden niet beschikbaar|Brak danych o warunkach
weatherClearSky|Klarer Himmel|Cielo despejado|Ciel dégagé|Cielo sereno|Onbewolkt|Bezchmurnie
weatherMainlyClear|Überwiegend klar|Mayormente despejado|Généralement dégagé|Prevalentemente sereno|Overwegend helder|Przeważnie bezchmurnie
weatherPartlyCloudy|Teilweise bewölkt|Parcialmente nuboso|Partiellement nuageux|Parzialmente nuvoloso|Halfbewolkt|Częściowe zachmurzenie
weatherOvercast|Bedeckt|Cubierto|Couvert|Coperto|Bewolkt|Pochmurno
weatherFog|Nebel|Niebla|Brouillard|Nebbia|Mist|Mgła
weatherDrizzle|Nieselregen|Llovizna|Bruine|Pioviggine|Motregen|Mżawka
weatherRain|Regen|Lluvia|Pluie|Pioggia|Regen|Deszcz
weatherSnow|Schnee|Nieve|Neige|Neve|Sneeuw|Śnieg
weatherRainShowers|Regenschauer|Chubascos|Averses|Rovesci di pioggia|Regenbuien|Przelotny deszcz
weatherThunderstorm|Gewitter|Tormenta|Orage|Temporale|Onweer|Burza
weatherThunderstormHail|Gewitter mit Hagel|Tormenta con granizo|Orage avec grêle|Temporale con grandine|Onweer met hagel|Burza z gradem
weatherFreezingDrizzle|Gefrierender Nieselregen|Llovizna engelante|Bruine verglaçante|Pioviggine gelata|Onderkoelde motregen|Marznąca mżawka
weatherFreezingRain|Gefrierender Regen|Lluvia engelante|Pluie verglaçante|Pioggia gelata|IJzel|Marznący deszcz
weatherSnowGrains|Schneegriesel|Nieve granulada|Neige en grains|Neve granulosa|Motsneeuw|Śnieg ziarnisty
weatherSnowShowers|Schneeschauer|Chubascos de nieve|Averses de neige|Rovesci di neve|Sneeuwbuien|Przelotny śnieg
weatherLoading|Wetter wird geladen…|Cargando el tiempo…|Chargement de la météo…|Caricamento del meteo…|Weer laden…|Wczytywanie pogody…
weatherUnavailable|Wetter nicht verfügbar|Datos meteorológicos no disponibles|Météo indisponible|Meteo non disponibile|Weer niet beschikbaar|Brak danych pogodowych
weatherExpired|Wetterdaten abgelaufen|Datos meteorológicos caducados|Données météo expirées|Dati meteo scaduti|Weergegevens verlopen|Dane pogodowe wygasły
weatherStale|veraltet|desactualizado|périmé|non aggiornato|verouderd|nieaktualne
weatherFresh|Aktuell|Actualizado|À jour|Aggiornato|Actueel|Aktualne
weatherRefreshFailed|Wetter konnte nicht aktualisiert werden. Letzte gültige Daten werden angezeigt, sofern verfügbar.|No se pudo actualizar el tiempo. Se muestran los últimos datos válidos disponibles.|Échec de l’actualisation. Les dernières données valides sont affichées si disponibles.|Aggiornamento meteo non riuscito. Sono mostrati gli ultimi dati validi, se disponibili.|Weer bijwerken mislukt. De laatste geldige gegevens worden getoond indien beschikbaar.|Nie udało się odświeżyć pogody. Wyświetlane są ostatnie ważne dane, jeśli są dostępne.
refreshDataButton|Daten aktualisieren|Actualizar datos|Actualiser les données|Aggiorna dati|Gegevens vernieuwen|Odśwież dane
marineLoading|Meeresbedingungen werden geladen…|Cargando las condiciones del mar…|Chargement des conditions marines…|Caricamento delle condizioni del mare…|Zeeomstandigheden laden…|Wczytywanie warunków morskich…
marineUnavailable|Meeresbedingungen nicht verfügbar|Condiciones del mar no disponibles|Conditions marines indisponibles|Condizioni del mare non disponibili|Zeeomstandigheden niet beschikbaar|Brak danych o warunkach morskich
marineRetained|Letzte verfügbare Meeresdaten|Se muestran los últimos datos del mar disponibles|Dernières données marines disponibles|Ultimi dati marini disponibili|Laatste beschikbare zeegegevens|Ostatnie dostępne dane morskie
skyView|Himmelsansicht|Vista del cielo|Vue du ciel|Vista del cielo|Hemelweergave|Widok nieba
skyConditions|Himmelsbedingungen|Condiciones del cielo|État du ciel|Condizioni del cielo|Luchtgesteldheid|Stan nieba
skyPreviewTime|Vorschauzeit|Hora de la vista previa|Heure de l’aperçu|Ora dell’anteprima|Tijd van voorbeeld|Czas podglądu
skyPreviewNow|Jetzt|Ahora|Maintenant|Ora|Nu|Teraz
skyPreviewForecast|Vorhersage|Previsión|Prévision|Previsione|Verwachting|Prognoza
chartNow|Jetzt|Ahora|Maintenant|Ora|Nu|Teraz
chartToday|Heute|Hoy|Aujourd’hui|Oggi|Vandaag|Dziś
chartPrevious|Vorheriger Tag|Día anterior|Jour précédent|Giorno precedente|Vorige dag|Poprzedni dzień
chartNext|Nächster Tag|Día siguiente|Jour suivant|Giorno successivo|Volgende dag|Następny dzień
chartWindow|Angezeigte Tage|Días mostrados|Jours affichés|Giorni visualizzati|Getoonde dagen|Wyświetlane dni
dashboardCharts|Vorhersagediagramme|Gráficos de previsión|Graphiques de prévision|Grafici delle previsioni|Verwachtingsgrafieken|Wykresy prognozy
chartAtmospheric|Atmosphäre und Wind|Atmósfera y viento|Atmosphère et vent|Atmosfera e vento|Atmosfeer en wind|Atmosfera i wiatr
chartMarine|Meer und Brandung|Mar y oleaje|Mer et vagues|Mare e onde|Zee en golven|Morze i fale
chartRain|Regen|Lluvia|Pluie|Pioggia|Regen|Deszcz
chartRainChance|Regenwahrscheinlichkeit|Probabilidad de lluvia|Probabilité de pluie|Probabilità di pioggia|Kans op regen|Prawdopodobieństwo deszczu
chartRainfall|Regenmenge|Precipitación|Quantité de pluie|Precipitazioni|Neerslag|Opady
chartGusts|Böen|Rachas|Rafales|Raffiche|Windstoten|Porywy
chartNoData|Keine Daten für diesen Zeitraum|Sin datos para estas fechas|Aucune donnée pour cette période|Nessun dato per questo periodo|Geen gegevens voor deze periode|Brak danych dla tego okresu
noBeachSelected|Kein Strand ausgewählt|No se ha seleccionado una playa|Aucune plage sélectionnée|Nessuna spiaggia selezionata|Geen strand geselecteerd|Nie wybrano plaży
selectBeach|Strand auswählen|Seleccionar playa|Sélectionner une plage|Seleziona spiaggia|Strand kiezen|Wybierz plażę
searchBeaches|Nach Strandnamen suchen|Buscar por nombre de playa|Rechercher par nom de plage|Cerca per nome della spiaggia|Zoeken op strandnaam|Szukaj według nazwy plaży
browseForBeaches|Strände erkunden|Explorar playas|Parcourir les plages|Esplora le spiagge|Stranden bekijken|Przeglądaj plaże
recentBeaches|Zuletzt gewählte Strände|Playas recientes|Plages récentes|Spiagge recenti|Recente stranden|Ostatnie plaże
clearRecentBeaches|Alle löschen|Borrar todo|Tout effacer|Cancella tutto|Alles wissen|Wyczyść wszystkie
removeRecentBeach|Aus zuletzt gewählten Stränden entfernen|Quitar de playas recientes|Retirer des plages récentes|Rimuovi dalle spiagge recenti|Uit recente stranden verwijderen|Usuń z ostatnich plaż
noBeachMatches|Keine passenden Strände|No se encontraron playas|Aucune plage correspondante|Nessuna spiaggia corrispondente|Geen passende stranden|Nie znaleziono pasujących plaż
region|Region:|Región:|Région :|Regione:|Regio:|Region:
beachComplex|Gebiet:|Zona:|Zone :|Zona:|Gebied:|Obszar:
beach|Strand:|Playa:|Plage :|Spiaggia:|Strand:|Plaża:
liveSky|Live-Himmel – Himmelskörper und Atmosphäre|Cielo en directo: astros y atmósfera|Ciel en direct — astres et atmosphère|Cielo in diretta — astri e atmosfera|Livehemel — hemellichamen en atmosfeer|Niebo na żywo — astronomia i atmosfera
celestial|Himmelskörper|Celeste|Céleste|Celeste|Hemellichamen|Ciała niebieskie
celestialReadings|Bahnen und Zeiten|Trayectorias y horas|Trajectoires et horaires|Traiettorie e orari|Banen en tijden|Trajektorie i czasy
liveSkyEnable|Aktivieren|Activar|Activer|Attiva|Inschakelen|Włącz
showSun|Sonne anzeigen|Mostrar el Sol|Afficher le Soleil|Mostra il Sole|Zon tonen|Pokaż Słońce
showMoon|Mond anzeigen|Mostrar la Luna|Afficher la Lune|Mostra la Luna|Maan tonen|Pokaż Księżyc
showPlanets|Planeten anzeigen|Mostrar planetas|Afficher les planètes|Mostra i pianeti|Planeten tonen|Pokaż planety
showStars|Sterne anzeigen|Mostrar estrellas|Afficher les étoiles|Mostra le stelle|Sterren tonen|Pokaż gwiazdy
showConstellations|Sternbildlinien anzeigen|Mostrar líneas de constelaciones|Afficher les lignes des constellations|Mostra le linee delle costellazioni|Sterrenbeeldlijnen tonen|Pokaż linie gwiazdozbiorów
showCelestialTooltip|Kurzinfo anzeigen|Mostrar información emergente|Afficher l’infobulle|Mostra descrizione|Tooltip tonen|Pokaż podpowiedź
starDensity|Sterndichte|Densidad de estrellas|Densité d’étoiles|Densità delle stelle|Sterdichtheid|Gęstość gwiazd
starDensitySparse|Niedrig|Baja|Faible|Bassa|Laag|Mała
starDensityNormal|Normal|Normal|Normale|Normale|Normaal|Normalna
starDensityDense|Hoch|Alta|Forte|Alta|Hoog|Duża
starDensityVeryDense|Sehr hoch|Muy alta|Très forte|Molto alta|Zeer hoog|Bardzo duża
atmospheric|Atmosphäre|Atmósfera|Atmosphère|Atmosfera|Atmosfeer|Atmosfera
atmosphericBackground|Tageslicht- und Dämmerungshintergrund|Fondo de luz diurna y crepúsculo|Fond de jour et de crépuscule|Sfondo diurno e crepuscolare|Daglicht- en schemerachtergrond|Tło dnia i zmierzchu
clouds|Wolken|Nubes|Nuages|Nuvole|Wolken|Chmury
showClouds|Wolken anzeigen|Mostrar nubes|Afficher les nuages|Mostra le nuvole|Wolken tonen|Pokaż chmury
skyAnimation|Wolken animieren|Animar nubes|Animer les nuages|Anima le nuvole|Wolken animeren|Animuj chmury
skySpeed|Animationsgeschwindigkeit (0–2)|Velocidad de animación (0–2)|Vitesse d’animation (0–2)|Velocità di animazione (0–2)|Animatiesnelheid (0–2)|Szybkość animacji (0–2)
skyStyle|Wolkenstil|Estilo de las nubes|Style des nuages|Stile delle nuvole|Wolkenstijl|Styl chmur
skyComposite|Zusammengesetzt|Compuesto|Composite|Composito|Samengesteld|Złożony
skyPatches|Einzelne Wolkenfelder|Grupos separados|Nuages séparés|Gruppi separati|Afzonderlijke wolkenvelden|Oddzielne pola chmur
opacitySettings|Deckkraft|Opacidad|Opacité|Opacità|Dekking|Krycie
skyOpacity|Deckkraft der Karten|Opacidad de las tarjetas|Opacité des cartes|Opacità delle schede|Dekking van kaarten|Krycie kart
topBarOpacity|Deckkraft der oberen Leiste|Opacidad de la barra superior|Opacité de la barre supérieure|Opacità della barra superiore|Dekking van de bovenbalk|Krycie górnego paska
skySceneOpacity|Deckkraft der Himmelsansicht|Opacidad del panel del cielo|Opacité du panneau du ciel|Opacità del pannello del cielo|Dekking van het hemelpaneel|Krycie panelu nieba
skyGraphOpacity|Deckkraft der Diagramme|Opacidad de los gráficos|Opacité des graphiques|Opacità dei grafici|Dekking van grafieken|Krycie wykresów
skyCloudTotal|Gesamtbewölkung|Nubosidad total|Couverture nuageuse totale|Nuvolosità totale|Totale bewolking|Zachmurzenie całkowite
skyCloudLayers|Tief / mittel / hoch|Baja / media / alta|Basse / moyenne / haute|Bassa / media / alta|Laag / middel / hoog|Niskie / średnie / wysokie
skySun|Sonnenhöhe|Altura del Sol|Hauteur du Soleil|Altezza del Sole|Zonshoogte|Wysokość Słońca
skyFreshness|Datenstatus|Estado de los datos|État des données|Stato dei dati|Gegevensstatus|Stan danych
skyMinutesOld|Min. alt|min de antigüedad|min depuis la mise à jour|min fa|min oud|min temu
cloudSun|Bewölkung|Nubosidad|Nébulosité|Nuvolosità|Bewolking|Zachmurzenie
cloudCoverLabel|Bewölkung|Nubosidad|Nébulosité|Nuvolosità|Bewolking|Zachmurzenie
cloudLow|Tiefe Wolken|Nubes bajas|Nuages bas|Nuvole basse|Lage bewolking|Chmury niskie
cloudMid|Mittelhohe Wolken|Nubes medias|Nuages moyens|Nuvole medie|Middelbare bewolking|Chmury średnie
cloudHigh|Hohe Wolken|Nubes altas|Nuages élevés|Nuvole alte|Hoge bewolking|Chmury wysokie
solarDailyEnergy|Tägliche Solarenergie|Energía solar diaria|Énergie solaire du jour|Energia solare giornaliera|Dagelijkse zonne-energie|Dzienna energia słoneczna
solarClearSky|Klarer Himmel|Cielo despejado|Ciel dégagé|Cielo sereno|Heldere hemel|Bezchmurnie
solarForecast|Prognose|Previsión|Prévision|Previsione|Verwachting|Prognoza
solarIrradiance|Sonneneinstrahlung|Irradiancia solar|Irradiance solaire|Irradianza solare|Zonnestraling|Natężenie promieniowania słonecznego
daylightDuration|Tageslicht|Luz diurna|Lumière du jour|Luce diurna|Daglicht|Światło dzienne
sunshineToday|Sonnenschein heute|Horas de sol hoy|Ensoleillement aujourd’hui|Sole oggi|Zonneschijn vandaag|Usłonecznienie dziś
sunshineForecastHour|Sonnenschein in dieser Stunde|Tiempo de sol esta hora|Ensoleillement sur cette heure|Sole in quest’ora|Zonneschijn dit uur|Usłonecznienie w tej godzinie
uvGaugeLabel|UV-Anzeige|Indicador UV|Jauge UV|Indicatore UV|UV-meter|Wskaźnik UV
uvDailyPeak|UV-Tagesmaximum|Máximo diario de UV|Maximum UV du jour|Picco UV giornaliero|Dagelijkse UV-piek|Dzienne maksimum UV
uvClearSkyPeak|UV-Maximum bei klarem Himmel|Máximo UV con cielo despejado|Maximum UV par ciel dégagé|Picco UV con cielo sereno|UV-piek bij heldere hemel|Maksimum UV przy bezchmurnym niebie
uvLow|Niedrig|Bajo|Faible|Basso|Laag|Niski
uvModerate|Mäßig|Moderado|Modéré|Moderato|Matig|Umiarkowany
uvHigh|Hoch|Alto|Élevé|Alto|Hoog|Wysoki
uvVeryHigh|Sehr hoch|Muy alto|Très élevé|Molto alto|Zeer hoog|Bardzo wysoki
uvExtreme|Extrem|Extremo|Extrême|Estremo|Extreem|Ekstremalny
sunTrajectory|Sonnenbahn|Trayectoria del Sol|Trajectoire du Soleil|Traiettoria del Sole|Zonnebaan|Trajektoria Słońca
moonTrajectory|Mondbahn|Trayectoria de la Luna|Trajectoire de la Lune|Traiettoria della Luna|Maanbaan|Trajektoria Księżyca
sunRiseSet|Sonnenaufgang / Sonnenuntergang|Salida / puesta del Sol|Lever / coucher du Soleil|Alba / tramonto del Sole|Zonsopgang / zonsondergang|Wschód / zachód Słońca
moonRiseSet|Mondaufgang / Monduntergang|Salida / puesta de la Luna|Lever / coucher de la Lune|Sorgere / tramonto della Luna|Maanopkomst / maanondergang|Wschód / zachód Księżyca
solarMeridian|Sonnenmeridian|Meridiano solar|Méridien solaire|Meridiano solare|Zonnemeridiaan|Południk słoneczny
lunarMeridian|Mondmeridian|Meridiano lunar|Méridien lunaire|Meridiano lunare|Maanmeridiaan|Południk księżycowy
textForecast|Textvorhersage|Previsión en texto|Prévision en texte|Previsione testuale|Tekstverwachting|Prognoza tekstowa
closeForecast|Schließen|Cerrar|Fermer|Chiudi|Sluiten|Zamknij
rainChanceSixHours|{probability} Regenwahrscheinlichkeit in den nächsten 6 Std.|{probability} de probabilidad de lluvia en las próximas 6 h|{probability} de probabilité de pluie dans les 6 prochaines h|{probability} di probabilità di pioggia nelle prossime 6 h|{probability} kans op regen in de komende 6 uur|{probability} szansy na deszcz w ciągu najbliższych 6 godz.
findOnMap|Auf der Karte erkunden|Explorar en el mapa|Explorer sur la carte|Esplora sulla mappa|Verkennen op de kaart|Przeglądaj na mapie
mapOfBeaches|Strandkarte|Mapa de playas|Carte des plages|Mappa delle spiagge|Strandenkaart|Mapa plaż
mapLoading|Karte wird geladen…|Cargando el mapa…|Chargement de la carte…|Caricamento della mappa…|Kaart laden…|Wczytywanie mapy…
mapUnavailable|Die Karte konnte nicht geladen werden.|No se pudo cargar el mapa.|Impossible de charger la carte.|Impossibile caricare la mappa.|De kaart kon niet worden geladen.|Nie udało się wczytać mapy.
mapRetry|Karte erneut laden|Volver a cargar el mapa|Réessayer de charger la carte|Riprova a caricare la mappa|Kaart opnieuw laden|Wczytaj mapę ponownie
mapSelectBeach|Strand auswählen|Seleccionar playa|Sélectionner la plage|Seleziona spiaggia|Strand kiezen|Wybierz plażę
nearbyBeaches|Strände in der Nähe erkunden|Explorar playas cercanas|Explorer les plages à proximité|Esplora le spiagge vicine|Stranden in de buurt verkennen|Przeglądaj pobliskie plaże
nearbyOriginLabel|Startpunkt auswählen|Elegir punto de partida|Choisir le point de départ|Scegli il punto di partenza|Kies het vertrekpunt|Wybierz punkt początkowy
nearbyUseLocation|Meinen Standort verwenden|Usar mi ubicación|Utiliser ma position|Usa la mia posizione|Gebruik mijn locatie|Użyj mojej lokalizacji
nearbyUseBeach|Gewählten Strand verwenden|Usar la playa seleccionada|Utiliser la plage sélectionnée|Usa la spiaggia selezionata|Gebruik het gekozen strand|Użyj wybranej plaży
nearbyPickPoint|Auf der Karte auswählen|Elegir en el mapa|Choisir sur la carte|Scegli sulla mappa|Kies op de kaart|Wybierz na mapie
nearbyUseMapCentre|Kartenmitte verwenden|Usar el centro del mapa|Utiliser le centre de la carte|Usa il centro della mappa|Gebruik het kaartmidden|Użyj środka mapy
nearbyCancelPick|Abbrechen|Cancelar|Annuler|Annulla|Annuleren|Anuluj
nearbyLocating|Standort wird ermittelt…|Buscando tu ubicación…|Recherche de votre position…|Ricerca della posizione…|Locatie zoeken…|Ustalanie lokalizacji…
nearbyDeviceLocation|Gerätestandort|Ubicación del dispositivo|Position de l’appareil|Posizione del dispositivo|Apparaatlocatie|Lokalizacja urządzenia
nearbyMapLocation|Kartenpunkt|Punto del mapa|Point sur la carte|Punto sulla mappa|Kaartpunt|Punkt na mapie
nearbyMeasure|Messmethode|Medida|Mesure|Misura|Meting|Pomiar
distanceUnits|Entfernung|Distancia|Distance|Distanza|Afstand|Odległość
distanceKilometres|Kilometer|Kilómetros|Kilomètres|Chilometri|Kilometers|Kilometry
distanceMiles|Meilen|Millas|Miles|Miglia|Mijlen|Mile
nearbyTimeLimit|Maximale Fahrzeit (Min.)|Tiempo máximo en coche (min)|Temps maximal en voiture (min)|Tempo massimo di guida (min)|Maximale rijtijd (min)|Maksymalny czas jazdy (min)
nearbyDistanceLimit|Maximale Fahrstrecke ({unit})|Distancia máxima en coche ({unit})|Distance maximale en voiture ({unit})|Distanza massima in auto ({unit})|Maximale rijafstand ({unit})|Maksymalna odległość jazdy ({unit})
nearbySearch|Suchen|Buscar|Rechercher|Cerca|Zoeken|Szukaj
nearbyOpenInMaps|In Karten öffnen|Abrir en Mapas|Ouvrir dans Plans|Apri in Mappe|Openen in Kaarten|Otwórz w Mapach
nearbyReportMapIssue|Kartenproblem melden|Notificar un problema del mapa|Signaler un problème de carte|Segnala un problema della mappa|Kaartprobleem melden|Zgłoś problem z mapą
nearbyRouting|Routen werden berechnet…|Calculando las rutas…|Calcul des itinéraires…|Calcolo dei percorsi…|Routes berekenen…|Obliczanie tras…
nearbyNoResults|Keine Strände innerhalb dieses Limits|No hay playas dentro de este límite|Aucune plage dans cette limite|Nessuna spiaggia entro questo limite|Geen stranden binnen deze limiet|Brak plaż w podanym limicie
municipality|Gemeinde:|Municipio:|Commune :|Comune:|Gemeente:|Gmina:
district|Bezirk:|Distrito:|District :|Distretto:|District:|Dystrykt:
latitude|Breitengrad:|Latitud:|Latitude :|Latitudine:|Breedtegraad:|Szerokość geograficzna:
longitude|Längengrad:|Longitud:|Longitude :|Longitudine:|Lengtegraad:|Długość geograficzna:
favorites|Favoriten|Favoritos|Favoris|Preferiti|Favorieten|Ulubione
selectFavorite|Favorit auswählen|Seleccionar favorito|Choisir un favori|Seleziona un preferito|Favoriet kiezen|Wybierz ulubioną
refreshWeatherUnavailable|Wetter nicht verfügbar|Datos meteorológicos no disponibles|Météo indisponible|Meteo non disponibile|Weer niet beschikbaar|Brak danych pogodowych
refreshWeatherFailed|Wetterprüfung fehlgeschlagen|No se pudo comprobar el tiempo|Échec de la vérification météo|Controllo meteo non riuscito|Weercontrole mislukt|Nie udało się sprawdzić pogody
refreshWeatherRetained|Wetterprüfung fehlgeschlagen, Daten vom|Error al comprobar el tiempo, se muestran datos de|Échec de la vérification météo, données récupérées à|Controllo meteo non riuscito, dati acquisiti alle|Weercontrole mislukt, gegevens opgehaald om|Nie udało się sprawdzić pogody, dane pobrane o
refreshWeatherChecked|Wetter geprüft um|Tiempo comprobado a las|Météo vérifiée à|Meteo controllato alle|Weer gecontroleerd om|Pogodę sprawdzono o
refreshModelUnchanged|Modellzeit unverändert|Hora del modelo sin cambios|Heure du modèle inchangée|Ora del modello invariata|Modeltijd ongewijzigd|Czas modelu bez zmian
refreshMarineUnavailable|Meeresdaten nicht verfügbar|Datos marinos no disponibles|Données marines indisponibles|Dati marini non disponibili|Zeegegevens niet beschikbaar|Brak danych morskich
refreshMarineLoading|Meeresdaten werden geprüft…|Comprobando datos marinos…|Vérification des données marines…|Controllo dei dati marini…|Zeegegevens controleren…|Sprawdzanie danych morskich…
refreshMarineFailed|Prüfung der Meeresdaten fehlgeschlagen|No se pudieron comprobar los datos marinos|Échec de la vérification des données marines|Controllo dei dati marini non riuscito|Controle van zeegegevens mislukt|Nie udało się sprawdzić danych morskich
refreshMarineRetained|Prüfung fehlgeschlagen, Meeresdaten vom|Error al comprobar los datos marinos, se muestran datos de|Échec de la vérification, données marines récupérées à|Controllo non riuscito, dati marini acquisiti alle|Controle mislukt, zeegegevens opgehaald om|Nie udało się sprawdzić danych morskich, pobrano je o
refreshMarineUpdated|Meeresdaten aktualisiert um|Datos marinos actualizados a las|Données marines actualisées à|Dati marini aggiornati alle|Zeegegevens bijgewerkt om|Dane morskie odświeżono o
refreshTideRecalculated|Gezeiten neu berechnet|Marea recalculada|Marée recalculée|Marea ricalcolata|Getij opnieuw berekend|Pływ przeliczony
airQualityRetainedAt|Prüfung der Luftqualität fehlgeschlagen, Daten vom|Error al comprobar la calidad del aire, datos de|Échec de la vérification, données de qualité de l’air de|Controllo della qualità dell’aria non riuscito, dati delle|Luchtkwaliteitscontrole mislukt, gegevens van|Nie udało się sprawdzić jakości powietrza, dane z
airQualityChecked|Luftqualität geprüft um|Calidad del aire comprobada a las|Qualité de l’air vérifiée à|Qualità dell’aria controllata alle|Luchtkwaliteit gecontroleerd om|Jakość powietrza sprawdzono o
enableLiveSky|Live-Himmel aktivieren|Activar cielo en directo|Activer le ciel en direct|Attiva il cielo in diretta|Livehemel inschakelen|Włącz niebo na żywo
cloudSourceEcmwf|ECMWF über Open-Meteo|ECMWF a través de Open-Meteo|ECMWF via Open-Meteo|ECMWF tramite Open-Meteo|ECMWF via Open-Meteo|ECMWF przez Open-Meteo
cloudSourceFallback|Best Match über Open-Meteo|Best Match a través de Open-Meteo|Best Match via Open-Meteo|Best Match tramite Open-Meteo|Best Match via Open-Meteo|Best Match przez Open-Meteo
lightning|Blitze|Rayos|Foudre|Fulmini|Bliksem|Wyładowania
lightningUnavailable|Blitzdaten nicht verfügbar|Datos de rayos no disponibles|Données de foudre indisponibles|Dati sui fulmini non disponibili|Bliksemgegevens niet beschikbaar|Brak danych o wyładowaniach
lightningCurrent|Aktuelle Blitzdaten|Datos de rayos actualizados|Données de foudre à jour|Dati fulmini aggiornati|Actuele bliksemgegevens|Aktualne dane o wyładowaniach
lightningDelayed|Verzögerte Blitzdaten|Datos de rayos retrasados|Données de foudre retardées|Dati fulmini in ritardo|Vertraagde bliksemgegevens|Opóźnione dane o wyładowaniach
lightningStale|Veraltete Blitzdaten|Datos de rayos desactualizados|Données de foudre périmées|Dati fulmini obsoleti|Verouderde bliksemgegevens|Nieaktualne dane o wyładowaniach
lightningTimestamps|Veröffentlicht {source} · Abgerufen {provider}|Publicado {source} · Consultado {provider}|Publié {source} · Récupéré {provider}|Pubblicato {source} · Acquisito {provider}|Gepubliceerd {source} · Opgehaald {provider}|Opublikowano {source} · Pobrano {provider}
lightningLatestInSnapshot|Letzte Erfassung {time}|Última detección {time}|Dernière détection {time}|Ultimo rilevamento {time}|Laatste detectie {time}|Ostatnie wykrycie {time}
lightningEmptySnapshot|Der Datensatz enthält keine Erfassungen|El registro recibido no contiene detecciones|L’instantané ne contient aucune détection|I dati ricevuti non contengono rilevamenti|De ontvangen gegevens bevatten geen detecties|Odebrane dane nie zawierają wykryć
lightningLastFailure|Abruf um {time} fehlgeschlagen ({error})|El intento de las {time} falló ({error})|Tentative à {time} échouée ({error})|Tentativo alle {time} non riuscito ({error})|Poging om {time} mislukt ({error})|Próba o {time} nie powiodła się ({error})
lightningFetchFailed|Anfrage fehlgeschlagen|falló la solicitud|requête échouée|richiesta non riuscita|verzoek mislukt|żądanie nie powiodło się
lightningHttpFailed|HTTP {status}|HTTP {status}|HTTP {status}|HTTP {status}|HTTP {status}|HTTP {status}
lightningTimeout|Zeitlimit überschritten|tiempo de espera agotado|délai dépassé|tempo scaduto|time-out|przekroczono limit czasu
lightningInvalidData|ungültiger oder älterer Datensatz|registro inválido o anterior|instantané invalide ou antérieur|dati non validi o precedenti|ongeldige of oudere gegevens|nieprawidłowe lub starsze dane
lightningChecking|Blitzdaten werden abgerufen…|Consultando datos de rayos…|Vérification des données de foudre…|Verifica dati fulmini…|Bliksemgegevens ophalen…|Pobieranie danych o wyładowaniach…
lightningLocalWaiting|Blitze · lokaler IPMA-Dienst ausstehend|Rayos · esperando al servicio local del IPMA|Foudre · en attente du service local de l’IPMA|Fulmini · in attesa del servizio locale IPMA|Bliksem · wachten op de lokale IPMA-dienst|Wyładowania · oczekiwanie na lokalną usługę IPMA
lightningLocalUpdated|IPMA-Blitze · aktualisiert um {time}|Rayos IPMA · datos actualizados a las {time}|Foudre IPMA · données actualisées à {time}|Fulmini IPMA · dati aggiornati alle {time}|IPMA-bliksem · bijgewerkt om {time}|Wyładowania IPMA · aktualizacja o {time}
lightningLocalStale|IPMA-Blitze · veraltete Daten von {time}|Rayos IPMA · datos desactualizados de las {time}|Foudre IPMA · données périmées de {time}|Fulmini IPMA · dati obsoleti delle {time}|IPMA-bliksem · verouderde gegevens van {time}|Wyładowania IPMA · nieaktualne dane z {time}
lightningRadius|Radius um den ausgewählten Standort|Radio desde la ubicación seleccionada|Rayon autour du lieu sélectionné|Raggio dalla posizione selezionata|Straal rond de gekozen locatie|Promień od wybranej lokalizacji
lightningWindow|Rückblickzeitraum|Período de consulta|Période d’observation|Intervallo di osservazione|Terugkijkperiode|Okres obserwacji
lightningFeed|Blitzdatenquelle|Fuente de descargas eléctricas|Source des décharges électriques|Fonte delle scariche elettriche|Bron van bliksemgegevens|Źródło danych o wyładowaniach
lightningShowMap|Auf Karte anzeigen|Mostrar en el mapa|Afficher sur la carte|Mostra sulla mappa|Op kaart tonen|Pokaż na mapie
lightningMapTitle|Blitzkarte|Mapa de descargas eléctricas|Carte de la foudre|Mappa dei fulmini|Bliksemkaart|Mapa wyładowań
lightningMapClose|Schließen|Cerrar|Fermer|Chiudi|Sluiten|Zamknij
lightningMapLoading|Karte wird geladen|Cargando el mapa|Chargement de la carte|Caricamento della mappa|Kaart laden|Wczytywanie mapy
lightningMapUnavailable|Die Blitzkarte ist nicht verfügbar.|El mapa de descargas no está disponible.|La carte de la foudre est indisponible.|La mappa dei fulmini non è disponibile.|De bliksemkaart is niet beschikbaar.|Mapa wyładowań jest niedostępna.
lightningCloudflareUnavailable|IPMA über Cloudflare (nicht verfügbar)|IPMA mediante Cloudflare (no disponible)|IPMA via Cloudflare (indisponible)|IPMA tramite Cloudflare (non disponibile)|IPMA via Cloudflare (niet beschikbaar)|IPMA przez Cloudflare (niedostępne)
lightningLoadSample|Blitzbeispiel laden|Cargar ejemplo de rayos|Charger un exemple de foudre|Carica esempio di fulmini|Bliksemvoorbeeld laden|Wczytaj przykład wyładowań
lightningClearSample|Beispiel entfernen|Borrar ejemplo|Effacer l’exemple|Rimuovi esempio|Voorbeeld wissen|Usuń przykład
lightningSample|Beispieldaten|Datos de ejemplo|Données d’exemple|Dati di esempio|Voorbeeldgegevens|Dane przykładowe
lightningOneDetection|1 Erfassung|1 detección|1 détection|1 rilevamento|1 detectie|1 wykrycie
lightningDetections|Erfassungen: {count}|{count} detecciones|{count} détections|Rilevamenti: {count}|{count} detecties|Wykrycia: {count}
lightningSummary|{count} im Umkreis von {radius} km in den letzten {minutes} Min.|{count} en un radio de {radius} km en los últimos {minutes} min|{count} dans un rayon de {radius} km sur les {minutes} dernières min|{count} entro {radius} km negli ultimi {minutes} min|{count} binnen {radius} km in de afgelopen {minutes} min|{count} w promieniu {radius} km w ciągu ostatnich {minutes} min
lightningNearest|Am nächsten|Más cercano|Le plus proche|Più vicino|Dichtstbijzijnde|Najbliższe
lightningLatest|Zuletzt|Más reciente|Le plus récent|Più recente|Meest recente|Najnowsze
ipmaWarnings|IPMA-Warnungen|Avisos del IPMA|Vigilances de l’IPMA|Avvisi IPMA|IPMA-waarschuwingen|Ostrzeżenia IPMA
ipmaOfficialWarnings|Offizielle IPMA-Warnungen|Avisos oficiales del IPMA|Vigilances officielles de l’IPMA|Avvisi ufficiali IPMA|Officiële IPMA-waarschuwingen|Oficjalne ostrzeżenia IPMA
ipmaWarningsLoading|IPMA-Warnungen werden geprüft…|Comprobando avisos del IPMA…|Vérification des vigilances de l’IPMA…|Controllo degli avvisi IPMA…|IPMA-waarschuwingen controleren…|Sprawdzanie ostrzeżeń IPMA…
ipmaWarningsIssued|IPMA hat Warnungen für diesen Bezirk ausgegeben|El IPMA ha emitido avisos para este distrito|L’IPMA a émis des vigilances pour ce district|L’IPMA ha emesso avvisi per questo distretto|IPMA heeft waarschuwingen voor dit district afgegeven|IPMA wydał ostrzeżenia dla tego dystryktu
noIpmaWarnings|Keine aktuellen oder bevorstehenden IPMA-Warnungen|No hay avisos actuales ni próximos del IPMA|Aucune vigilance IPMA en cours ou à venir|Nessun avviso IPMA in corso o previsto|Geen actuele of komende IPMA-waarschuwingen|Brak bieżących lub nadchodzących ostrzeżeń IPMA
ipmaWarningsUnavailable|IPMA-Warnungen nicht verfügbar|Avisos del IPMA no disponibles|Vigilances de l’IPMA indisponibles|Avvisi IPMA non disponibili|IPMA-waarschuwingen niet beschikbaar|Ostrzeżenia IPMA niedostępne
ipmaWarningsRetained|IPMA-Abfrage fehlgeschlagen. Frühere Warnungen werden angezeigt.|No se pudieron comprobar los avisos del IPMA. Se muestran los anteriores.|Échec de la vérification IPMA. Affichage des vigilances précédemment récupérées.|Controllo IPMA non riuscito. Sono mostrati gli avvisi precedenti.|IPMA-controle mislukt. Eerder opgehaalde waarschuwingen worden getoond.|Nie udało się sprawdzić ostrzeżeń IPMA. Wyświetlane są wcześniejsze ostrzeżenia.
ipmaWarningsUnmapped|IPMA-Warnungen für diesen Ort nicht verfügbar|Avisos del IPMA no disponibles para esta ubicación|Alertes de l’IPMA indisponibles pour ce lieu|Avvisi IPMA non disponibili per questa località|IPMA-waarschuwingen niet beschikbaar voor deze locatie|Ostrzeżenia IPMA niedostępne dla tej lokalizacji
ipmaYellow|Gelbe Warnung|Aviso amarillo|Vigilance jaune|Allerta gialla|Gele waarschuwing|Żółte ostrzeżenie
ipmaOrange|Orange Warnung|Aviso naranja|Vigilance orange|Allerta arancione|Oranje waarschuwing|Pomarańczowe ostrzeżenie
ipmaRed|Rote Warnung|Aviso rojo|Vigilance rouge|Allerta rossa|Rode waarschuwing|Czerwone ostrzeżenie
browseSelectRegion|Region auswählen|Selecciona una región|Sélectionner une région|Seleziona una regione|Kies een regio|Wybierz region
browseSelectArea|Gebiet auswählen|Selecciona una zona|Sélectionner une zone|Seleziona una zona|Kies een gebied|Wybierz obszar
browseSelectBeach|Strand auswählen|Selecciona una playa|Sélectionner une plage|Seleziona una spiaggia|Kies een strand|Wybierz plażę
beachCatalogueScope|Suchgebiet|Ámbito de búsqueda|Zone de recherche|Area di ricerca|Zoekgebied|Obszar przeglądania
ipmaUpcoming|Bevorstehend|Próximo|À venir|In arrivo|Aanstaand|Nadchodzące
ipmaActive|Aktiv|Activo|En cours|In corso|Actief|Aktywne
mapTilesUnavailable|Einige Kartenkacheln konnten nicht geladen werden. Strandmarkierungen sind weiterhin verfügbar.|No se pudieron cargar partes del mapa. Los marcadores de playas siguen disponibles.|Certaines tuiles n’ont pas pu être chargées. Les repères des plages restent disponibles.|Impossibile caricare alcune parti della mappa. I segnaposto delle spiagge restano disponibili.|Sommige kaarttegels konden niet worden geladen. Strandmarkeringen zijn nog beschikbaar.|Nie udało się wczytać części mapy. Znaczniki plaż nadal są dostępne.
nearbyPickInstructions|Startpunkt auf der Karte antippen oder die Karte dorthin verschieben und die Kartenmitte verwenden.|Toca el punto de partida en el mapa o desplázalo al centro y usa el centro del mapa.|Touchez le point de départ sur la carte ou déplacez la carte et utilisez son centre.|Tocca il punto di partenza sulla mappa o sposta la mappa e usa il suo centro.|Tik op het vertrekpunt op de kaart of verschuif de kaart en gebruik het kaartmidden.|Dotknij punktu początkowego na mapie lub przesuń mapę i użyj jej środka.
nearbyLocationDenied|Standortzugriff verweigert. Einen Kartenpunkt oder den gewählten Strand verwenden.|Se ha denegado el acceso a la ubicación. Elige un punto del mapa o usa la playa seleccionada.|Accès à la position refusé. Choisissez un point sur la carte ou utilisez la plage sélectionnée.|Accesso alla posizione negato. Scegli un punto sulla mappa o usa la spiaggia selezionata.|Locatietoegang geweigerd. Kies een punt op de kaart of gebruik het gekozen strand.|Odmówiono dostępu do lokalizacji. Wskaż punkt na mapie lub użyj wybranej plaży.
nearbyLocationUnavailable|Standort nicht verfügbar. Einen Kartenpunkt oder den gewählten Strand verwenden.|Ubicación no disponible. Elige un punto del mapa o usa la playa seleccionada.|Position indisponible. Choisissez un point sur la carte ou utilisez la plage sélectionnée.|Posizione non disponibile. Scegli un punto sulla mappa o usa la spiaggia selezionata.|Locatie niet beschikbaar. Kies een punt op de kaart of gebruik het gekozen strand.|Lokalizacja niedostępna. Wskaż punkt na mapie lub użyj wybranej plaży.
nearbyLocationTimedOut|Standortbestimmung dauerte zu lange. Erneut versuchen oder einen anderen Startpunkt wählen.|Se agotó el tiempo para obtener tu ubicación. Inténtalo de nuevo o elige otro punto de partida.|La localisation a pris trop de temps. Réessayez ou choisissez un autre point de départ.|La localizzazione ha richiesto troppo tempo. Riprova o scegli un altro punto di partenza.|Het bepalen van de locatie duurde te lang. Probeer opnieuw of kies een ander vertrekpunt.|Ustalanie lokalizacji trwało zbyt długo. Spróbuj ponownie lub wybierz inny punkt początkowy.
nearbyRoutingPrivacy|Die Suche sendet den Startpunkt an den Routendienst. Zeiten sind Schätzungen ohne Live-Verkehrsdaten.|La búsqueda envía el punto de partida al servicio de rutas. Los tiempos se estiman sin tráfico en directo.|La recherche transmet le point de départ au service d’itinéraires. Les durées sont estimées sans trafic en temps réel.|La ricerca invia il punto di partenza al servizio di routing. I tempi sono stimati senza traffico in tempo reale.|De zoekopdracht stuurt het vertrekpunt naar de routeservice. De tijden zijn schattingen zonder actuele verkeersinformatie.|Wyszukiwanie przesyła punkt początkowy do usługi wyznaczania tras. Czasy są szacowane bez danych o ruchu na żywo.
nearbyRoutingCredit|Routenplanung von FOSSGIS|Rutas de FOSSGIS|Itinéraires par FOSSGIS|Percorsi di FOSSGIS|Routeplanning door FOSSGIS|Trasy od FOSSGIS
nearbyInvalidLimit|Geben Sie eine gültige Fahrtgrenze ein.|Introduce un límite de viaje válido.|Saisissez une limite de trajet valide.|Inserisci un limite di viaggio valido.|Voer een geldige ritlimiet in.|Podaj prawidłowy limit przejazdu.
nearbyRoutingUnavailable|Fahrtschätzungen nicht verfügbar. Erneut versuchen.|Estimaciones de conducción no disponibles. Inténtalo de nuevo.|Estimations de trajet indisponibles. Réessayez.|Stime di guida non disponibili. Riprova.|Rijschattingen niet beschikbaar. Probeer opnieuw.|Szacunki dojazdu niedostępne. Spróbuj ponownie.
nearbyNoRoutes|Keine Fahrtrouten zu diesen Stränden gefunden.|No se encontraron rutas en coche a estas playas.|Aucun itinéraire routier trouvé vers ces plages.|Nessun percorso in auto trovato per queste spiagge.|Geen autoroutes naar deze stranden gevonden.|Nie znaleziono tras dojazdu do tych plaż.
nearbySomeRoutesMissing|Zu einigen Stränden ist keine Fahrtroute verfügbar.|No hay rutas en coche para algunas playas.|Certaines plages n’ont pas d’itinéraire routier.|Per alcune spiagge non è disponibile un percorso in auto.|Voor sommige stranden is geen autoroute beschikbaar.|Dla niektórych plaż nie ma tras dojazdu.
feelsLike|Gefühlt|Sensación térmica|Ressenti|Temperatura percepita|Gevoelstemperatuur|Temperatura odczuwalna
highShort|Max.|Máx.|Max.|Max.|Max.|Maks.
lowShort|Min.|Mín.|Min.|Min.|Min.|Min.
airLabel|🌡 Luft|🌡 Aire|🌡 Air|🌡 Aria|🌡 Lucht|🌡 Powietrze
seaLabel|🌊 Meer|🌊 Mar|🌊 Mer|🌊 Mare|🌊 Zee|🌊 Morze
uvLabel|☀ UV|☀ UV|☀ UV|☀ UV|☀ UV|☀ UV
beachAttributes|Merkmale|Características|Caractéristiques|Caratteristiche|Kenmerken|Cechy
beachAttributesValidFor|Gültig für|Válido para|Valable pour|Valido per|Geldig voor|Obowiązuje w roku
beachAttributeWater|Gewässertyp|Tipo de agua|Type d’eau|Tipo di acqua|Watertype|Typ wody
beachAttributeSeason|Badesaison|Temporada de baño|Saison de baignade|Stagione balneare|Badseizoen|Sezon kąpielowy
beachAttributeSupervision|Badeaufsicht|Vigilancia|Surveillance|Sorveglianza|Toezicht|Nadzór
beachAttributeBlueFlag|Blaue Flagge|Bandera Azul|Pavillon bleu|Bandiera Blu|Blauwe Vlag|Błękitna Flaga
beachAttributeParking|Parkplätze|Aparcamiento|Stationnement|Parcheggio|Parkeren|Parkowanie
beachAttributeBeachParking|Parkplätze am Strand|Aparcamiento de la playa|Stationnement à la plage|Parcheggio della spiaggia|Strandparkeerplaats|Parking przy plaży
beachAttributeToilets|Toiletten|Aseos|Toilettes|Servizi igienici|Toiletten|Toalety
beachAttributeShowers|Duschen|Duchas|Douches|Docce|Douches|Prysznice
beachAttributeFirstAid|Erste Hilfe|Primeros auxilios|Premiers secours|Primo soccorso|Eerste hulp|Pierwsza pomoc
beachAttributeBeachSupport|Strandeinrichtungen|Servicios de playa|Équipements de plage|Servizi della spiaggia|Strandvoorzieningen|Udogodnienia na plaży
beachAttributeBathingSupport|Badeeinrichtungen|Servicios de baño|Équipements de baignade|Servizi balneari|Badvoorzieningen|Udogodnienia kąpielowe
beachAttributeBeachAccessibility|Barrierefreier Strand|Playa accesible|Plage accessible|Spiaggia accessibile|Toegankelijk strand|Dostępna plaża
beachAttributeAmphibiousChair|Baderollstuhl|Silla anfibia|Fauteuil amphibie|Sedia anfibia|Amfibische rolstoel|Wózek amfibijny
beachAttributeAnnualWaterQuality|Jährliche Wasserqualität|Calidad anual del agua|Qualité annuelle de l’eau|Qualità annuale dell’acqua|Jaarlijkse waterkwaliteit|Roczna jakość wody
beachAttributeFood|Essen und Trinken|Comida y bebida|Restauration|Cibo e bevande|Eten en drinken|Jedzenie i napoje
beachAttributeSurfSchools|Surfschulen|Escuelas de surf|Écoles de surf|Scuole di surf|Surfscholen|Szkoły surfingu
beachAttributeNaturism|Naturismus|Naturismo|Naturisme|Naturismo|Naturisme|Naturyzm
beachFoodRestaurant|Restaurant|Restaurante|Restaurant|Ristorante|Restaurant|Restauracja
beachFoodCafe|Café|Cafetería|Café|Caffetteria|Café|Kawiarnia
beachFoodSnackBar|Imbiss|Bar de aperitivos|Snack-bar|Tavola calda|Snackbar|Bar przekąskowy
beachFoodKiosk|Kiosk|Quiosco|Kiosque|Chiosco|Kiosk|Kiosk
beachFoodBar|Bar|Bar|Bar|Bar|Bar|Bar
beachFoodFastFood|Fast Food|Comida rápida|Restauration rapide|Fast food|Fastfood|Fast food
beachFoodPub|Kneipe|Pub|Pub|Pub|Café|Pub
beachFoodBeerGarden|Biergarten|Terraza cervecera|Brasserie en plein air|Birreria all’aperto|Biertuin|Ogródek piwny
beachFoodIceCream|Eisdiele|Heladería|Glacier|Gelateria|IJssalon|Lodziarnia
beachFoodCourt|Gastronomiebereich|Zona de restauración|Aire de restauration|Area ristoro|Foodcourt|Strefa gastronomiczna
beachAttributeVerified|Bestätigt|Verificado|Vérifié|Verificato|Geverifieerd|Potwierdzone
beachAttributeUnverified|Nicht bestätigt|Sin verificar|Non vérifié|Non verificato|Niet geverifieerd|Niepotwierdzone
beachAttributeMoreListings|Weitere Einträge|Más establecimientos|Plus d’adresses|Altri risultati|Meer vermeldingen|Więcej wyników
beachListingSchoolLocation|Kartierter Schulstandort|Ubicación de la escuela en el mapa|École repérée sur la carte|Posizione della scuola sulla mappa|Schoollocatie op de kaart|Lokalizacja szkoły na mapie
beachFoodBeachside|Am Strand|En la playa|Au bord de la plage|Sulla spiaggia|Aan het strand|Przy plaży
beachFoodNearby|In der Nähe|Cerca|À proximité|Nelle vicinanze|In de buurt|W pobliżu
beachFoodYearRound|Ganzjährig|Todo el año|Toute l’année|Tutto l’anno|Het hele jaar|Przez cały rok
beachFoodWinterService|Winterbetrieb · Schließzeiten prüfen|Servicio de invierno · comprobar cierres|Service hivernal · vérifier les fermetures|Servizio invernale · verifica le chiusure|Winterdienst · controleer sluitingen|Obsługa zimowa · sprawdź zamknięcia
beachNaturismCustomary|Übliche Nutzung|Uso habitual|Usage habituel|Uso abituale|Gebruikelijk|Zwyczajowe użytkowanie
beachNaturismOfficial|Offizielle Ausweisung|Designación oficial|Désignation officielle|Designazione ufficiale|Officieel aangewezen|Oficjalnie wyznaczona
beachNaturismOfficialNearby|Offizieller FKK-Strand in der Nähe|Playa naturista oficial cercana|Plage naturiste officielle à proximité|Spiaggia naturista ufficiale nelle vicinanze|Officieel naturistenstrand in de buurt|Oficjalna plaża naturystyczna w pobliżu
beachAttributeQualityExcellent|Ausgezeichnet|Excelente|Excellente|Eccellente|Uitstekend|Doskonała
beachAttributeQualityGood|Gut|Buena|Bonne|Buona|Goed|Dobra
beachAttributeQualitySufficient|Ausreichend|Suficiente|Suffisante|Sufficiente|Voldoende|Dostateczna
beachAttributeQualityPoor|Mangelhaft|Insuficiente|Insuffisante|Scarsa|Slecht|Niedostateczna
beachAttributeApaListed|Im APA-Verzeichnis|En el registro de la APA|Répertorié par l’APA|Registrato dall’APA|Vermeld door APA|Wykaz APA
beachAttributeAccessibleParking|Barrierefreie Parkplätze|Aparcamiento accesible|Stationnement accessible|Parcheggio accessibile|Toegankelijk parkeren|Dostępny parking
beachAttributeUnknown|Unbekannt|Desconocido|Inconnu|Sconosciuto|Onbekend|Brak danych
beachAttributeYes|Ja|Sí|Oui|Sì|Ja|Tak
beachAttributeNo|Nein|No|Non|No|Nee|Nie
beachAttributeSouthSection|Südlicher Abschnitt|Tramo sur|Secteur sud|Tratto sud|Zuidelijk deel|Odcinek południowy
beachSurfOutsideBathingSeason|Außerhalb der Badesaison|Fuera de la temporada de baño|Hors saison de baignade|Fuori dalla stagione balneare|Buiten het badseizoen|Poza sezonem kąpielowym
beachAttributeCoastal|Küstengewässer|Costera|Côtière|Costiera|Kustwater|Wody przybrzeżne
beachAttributeTransitional|Übergangsgewässer|De transición|De transition|Di transizione|Overgangswater|Wody przejściowe
beachAttributeCoastalOrTransitional|Küsten- oder Übergangsgewässer|Costera o de transición|Côtière ou de transition|Costiera o di transizione|Kust- of overgangswater|Wody przybrzeżne lub przejściowe
beachAttributeSeasonal|Während der veröffentlichten Badesaison|Durante la temporada de baño publicada|Pendant la saison de baignade publiée|Durante la stagione balneare pubblicata|Tijdens het gepubliceerde badseizoen|W opublikowanym sezonie kąpielowym
beachAttributeSupervisedInSeason|Ja, während der Badesaison|Sí, durante la temporada de baño|Oui, pendant la saison de baignade|Sì, durante la stagione balneare|Ja, tijdens het badseizoen|Tak, w sezonie kąpielowym
beachAttributeSharedWater|Gemeinsames Badegewässer|Agua de baño compartida|Eau de baignade partagée|Acqua di balneazione condivisa|Gedeeld zwemwater|Wspólne kąpielisko
beachAttributeAwarded|Ausgezeichnet|Concedida|Décerné|Assegnata|Toegekend|Przyznana
beachQualityNoData|Keine Daten verfügbar|No hay datos disponibles|Aucune donnée disponible|Nessun dato disponibile|Geen gegevens beschikbaar|Brak dostępnych danych
beachAttributeReported|Verzeichnet in|Registrado en|Signalé dans|Segnalato in|Vermeld in|Odnotowano w
beachAttributeSources|Quellen|Fuentes|Sources|Fonti|Bronnen|Źródła
beachAttributeWaterSource|APA-Strandprofil|Ficha de la playa de la APA|Fiche de plage de l’APA|Scheda spiaggia dell’APA|Strandprofiel van APA|Profil plaży APA
beachAttributeSeasonSource|Badesaison und Aufsicht|Temporada de baño y vigilancia|Saison de baignade et surveillance|Stagione balneare e sorveglianza|Badseizoen en toezicht|Sezon kąpielowy i nadzór
beachAttributeBlueFlagSource|Auszeichnung Blaue Flagge|Distintivo Bandera Azul|Label Pavillon bleu|Riconoscimento Bandiera Blu|Blauwe Vlag-onderscheiding|Wyróżnienie Błękitna Flaga
beachAttributeParkingSource|Parkplätze und Zugang|Aparcamiento y acceso|Stationnement et accès|Parcheggio e accesso|Parkeren en toegang|Parking i dostęp
beachAttributeFacilitiesSource|APA-Einrichtungsprofil|Ficha de instalaciones de la APA|Fiche des équipements de l’APA|Scheda servizi dell’APA|Voorzieningenprofiel van APA|Profil udogodnień APA
beachAttributeQualitySource|Jährliche Wasserqualität laut APA|Calidad anual del agua según la APA|Qualité annuelle de l’eau selon l’APA|Qualità annuale dell’acqua secondo l’APA|Jaarlijkse waterkwaliteit volgens APA|Roczna jakość wody według APA
beachFilters|Merkmalsfilter|Filtros de características|Filtres par caractéristiques|Filtri per caratteristiche|Kenmerkenfilters|Filtry cech
beachFiltersActive|· Aktiv|· Activos|· Actifs|· Attivi|· Actief|· Aktywne
beachFilterFacilities|Einrichtungen und Zugang|Instalaciones y acceso|Équipements et accès|Servizi e accesso|Voorzieningen en toegang|Udogodnienia i dostęp
beachFilterBathingSeason|Badesaison|Temporada de baño|Saison de baignade|Stagione balneare|Badseizoen|Sezon kąpielowy
beachFilterPublishedSeason|Veröffentlichte Badesaison|Temporada de baño publicada|Saison de baignade publiée|Stagione balneare pubblicata|Gepubliceerd badseizoen|Opublikowany sezon kąpielowy
beachFilterQualityExcellent|Ausgezeichnete jährliche Wasserqualität|Calidad anual del agua excelente|Excellente qualité annuelle de l’eau|Qualità annuale dell’acqua eccellente|Uitstekende jaarlijkse waterkwaliteit|Doskonała roczna jakość wody
beachFilterQualityGood|Gute jährliche Wasserqualität|Calidad anual del agua buena|Bonne qualité annuelle de l’eau|Buona qualità annuale dell’acqua|Goede jaarlijkse waterkwaliteit|Dobra roczna jakość wody
beachFilterQualitySufficient|Ausreichende jährliche Wasserqualität|Calidad anual del agua suficiente|Qualité annuelle de l’eau suffisante|Qualità annuale dell’acqua sufficiente|Voldoende jaarlijkse waterkwaliteit|Dostateczna roczna jakość wody
beachFilterQualityPoor|Mangelhafte jährliche Wasserqualität|Calidad anual del agua insuficiente|Qualité annuelle de l’eau insuffisante|Qualità annuale dell’acqua scarsa|Slechte jaarlijkse waterkwaliteit|Niedostateczna roczna jakość wody
beachFilterYearRoundRestaurant|Ganzjährig geöffnetes Restaurant|Restaurante abierto todo el año|Restaurant ouvert toute l’année|Ristorante aperto tutto l’anno|Restaurant het hele jaar open|Restauracja całoroczna
beachFilterBeachsideFood|Essen am Strand|Comida en la playa|Restauration à la plage|Ristorazione in spiaggia|Eten aan het strand|Jedzenie przy plaży
beachFilterNearbyFood|Essen in der Nähe|Comida cerca|Restauration à proximité|Ristorazione nelle vicinanze|Eten in de buurt|Jedzenie w pobliżu
beachFilterNaturism|Naturismus am Strand oder in der Nähe|Naturismo en la playa o cerca|Naturisme sur la plage ou à proximité|Naturismo in spiaggia o nelle vicinanze|Naturisme op of bij het strand|Naturyzm na plaży lub w pobliżu
beachFilterSupervisionCondition|Aufsicht während der Saison|Vigilada en temporada|Surveillée en saison|Sorvegliata in stagione|Toezicht tijdens het seizoen|Nadzór w sezonie
beachFilterAwards|Auszeichnungen|Distintivos|Distinctions|Riconoscimenti|Onderscheidingen|Wyróżnienia
beachFilterWaterQuality|Gewässertyp und Wasserqualität|Tipo y calidad del agua|Type et qualité de l’eau|Tipo e qualità dell’acqua|Watertype en waterkwaliteit|Rodzaj i jakość wody
beachFilterTransitional|Ästuar / Flussmündung|Estuario / desembocadura|Estuaire / embouchure|Estuario / foce del fiume|Estuarium / riviermonding|Estuarium / ujście rzeki
beachFilterIndifferent|Beliebig|Indiferente|Indifférent|Indifferente|Maakt niet uit|Bez znaczenia
beachFilterInclude|Einschließen|Incluir|Inclure|Includi|Opnemen|Uwzględnij
beachFilterExclude|Ausschließen|Excluir|Exclure|Escludi|Uitsluiten|Wyklucz
beachFilterMatching|Angezeigte Strände|Playas mostradas|Plages affichées|Spiagge visualizzate|Getoonde stranden|Wyświetlone plaże
beachFilterConfirmed|bestätigte Treffer|coincidencias confirmadas|correspondances confirmées|risultati confermati|bevestigde overeenkomsten|potwierdzone dopasowania
beachFilterUncertain|mit unbekannten Werten|incluidas con datos desconocidos|conservées faute de données|mantenute con dati sconosciuti|behouden met onbekende waarden|zachowane z nieznanymi danymi
beachFilterRemoved|ausgefiltert|excluidas|exclues|escluse|uitgefilterd|odfiltrowane
beachFilterReset|Filter zurücksetzen|Restablecer filtros|Réinitialiser les filtres|Azzera filtri|Filters herstellen|Zresetuj filtry
beachProfiles|Profile|Perfiles|Profils|Profili|Profielen|Profile
beachCertainty|Attributsicherheit|Certeza de los atributos|Certitude des attributs|Certezza degli attributi|Zekerheid van kenmerken|Pewność cech
includeUnknown|Unbekannte einschließen|Incluir desconocidos|Inclure les inconnus|Includi sconosciuti|Onbekende meenemen|Uwzględnij nieznane
confirmedOnly|Nur bestätigte|Solo confirmados|Confirmés uniquement|Solo confermati|Alleen bevestigde|Tylko potwierdzone
collapseBeachFilters|Alle einklappen|Contraer todo|Tout replier|Comprimi tutto|Alles inklappen|Zwiń wszystko
beachFilterNaturismGroup|Naturismus|Naturismo|Naturisme|Naturismo|Naturisme|Naturyzm
beachFilterActivitiesAndNaturism|Freizeit und Ausstattung|Ocio y equipamiento|Loisirs et équipements|Svago e servizi|Recreatie en voorzieningen|Rekreacja i udogodnienia
beachProfileChoose|Profil auswählen|Elegir un perfil|Choisir un profil|Scegli un profilo|Kies een profiel|Wybierz profil
beachProfileApply|Anwenden|Aplicar|Appliquer|Applica|Toepassen|Zastosuj
beachProfileName|Name|Nombre|Nom|Nome|Naam|Nazwa
beachProfileSaveHeading|Profil speichern|Guardar perfil|Enregistrer le profil|Salva profilo|Profiel opslaan|Zapisz profil
beachProfileSave|Speichern|Guardar|Enregistrer|Salva|Opslaan|Zapisz
beachProfileUpdate|Aktualisieren|Actualizar|Actualiser|Aggiorna|Bijwerken|Aktualizuj
beachProfileDelete|Löschen|Eliminar|Supprimer|Elimina|Verwijderen|Usuń
beachProfileNameRequired|Einen Profilnamen eingeben.|Introduce un nombre para el perfil.|Saisissez un nom de profil.|Inserisci un nome per il profilo.|Voer een profielnaam in.|Wprowadź nazwę profilu.
beachProfileReplaceQuestion|Dieses Profil ersetzen?|¿Reemplazar este perfil?|Remplacer ce profil ?|Sostituire questo profilo?|Dit profiel vervangen?|Zastąpić ten profil?
beachProfileDeleteQuestion|Dieses Profil löschen?|¿Eliminar este perfil?|Supprimer ce profil ?|Eliminare questo profilo?|Dit profiel verwijderen?|Usunąć ten profil?
beachProfileReplace|Ersetzen|Reemplazar|Remplacer|Sostituisci|Vervangen|Zastąp
beachProfileCancel|Abbrechen|Cancelar|Annuler|Annulla|Annuleren|Anuluj
beachProfileSaved|Profil gespeichert.|Perfil guardado.|Profil enregistré.|Profilo salvato.|Profiel opgeslagen.|Profil zapisano.
beachProfileUpdated|Profil aktualisiert.|Perfil actualizado.|Profil actualisé.|Profilo aggiornato.|Profiel bijgewerkt.|Profil zaktualizowano.
beachProfileDeleted|Profil gelöscht.|Perfil eliminado.|Profil supprimé.|Profilo eliminato.|Profiel verwijderd.|Profil usunięto.
beachProfileApplied|Profil angewendet.|Perfil aplicado.|Profil appliqué.|Profilo applicato.|Profiel toegepast.|Profil zastosowano.
beachProfileStorageError|Profile konnten auf diesem Gerät nicht gespeichert werden.|No se pudieron guardar los perfiles en este dispositivo.|Impossible d’enregistrer les profils sur cet appareil.|Impossibile salvare i profili su questo dispositivo.|Profielen konden op dit apparaat niet worden opgeslagen.|Nie udało się zapisać profili na tym urządzeniu.
`;
    for (const row of rows.trim().split(/\r?\n/)) {
        const [key, ...labels] = row.split("|");
        languages.forEach((language, index) => {
            result[language][key] = labels[index];
        });
    }
    const developerRows = `
refreshWeather|Weather|Meteorologia|Wetter|Tiempo|Météo|Meteo|Weer|Pogoda
refreshWarnings|Weather warnings|Avisos meteorológicos|Wetterwarnungen|Avisos meteorológicos|Alertes météo|Allerte meteo|Weerwaarschuwingen|Ostrzeżenia pogodowe
refreshSatellite|Satellite observations|Observações de satélite|Satellitenbeobachtungen|Observaciones satelitales|Observations satellitaires|Osservazioni satellitari|Satellietwaarnemingen|Obserwacje satelitarne
refreshNoWarnings|No active or upcoming IPMA warnings for this location.|Sem avisos do IPMA ativos ou previstos para este local.|Keine aktuellen oder bevorstehenden IPMA-Warnungen für diesen Standort.|No hay avisos activos o previstos del IPMA para este lugar.|Aucune alerte IPMA en cours ou à venir pour ce lieu.|Nessuna allerta IPMA attiva o prevista per questa località.|Geen actieve of aanstaande IPMA-waarschuwingen voor deze locatie.|Brak obowiązujących lub nadchodzących ostrzeżeń IPMA dla tej lokalizacji.
lightningSelectedProvider|Selected provider: {provider}|Fonte selecionada: {provider}|Ausgewählte Quelle: {provider}|Fuente seleccionada: {provider}|Source sélectionnée : {provider}|Fonte selezionata: {provider}|Geselecteerde bron: {provider}|Wybrane źródło: {provider}
lightningFallbackProvider|Fallback provider: {provider}|Fonte alternativa: {provider}|Ersatzquelle: {provider}|Fuente alternativa: {provider}|Source de secours : {provider}|Fonte di riserva: {provider}|Reservebron: {provider}|Źródło zapasowe: {provider}
refreshForecastClouds|Forecast clouds in use.|A usar nuvens da previsão.|Vorhersagewolken aktiv.|Se usan nubes de la previsión.|Nuages de prévision utilisés.|Nuvole da previsione in uso.|Voorspellingswolken actief.|Używane są chmury z prognozy.
refreshSatelliteGeometryUnavailable|No usable satellite geometry.|Sem geometria de satélite utilizável.|Keine nutzbare Satellitengeometrie.|No hay geometría satelital utilizable.|Aucune géométrie satellitaire exploitable.|Geometria satellitare non utilizzabile.|Geen bruikbare satellietgeometrie.|Brak użytecznej geometrii satelitarnej.
satelliteLive|Live satellite observations in use.|Observações de satélite em tempo quase real em uso.|Aktuelle Satellitenbeobachtungen werden verwendet.|Se usan observaciones satelitales en directo.|Observations satellitaires récentes utilisées.|Osservazioni satellitari in tempo reale in uso.|Actuele satellietwaarnemingen in gebruik.|Używane są bieżące obserwacje satelitarne.
satelliteOutside|Location outside satellite coverage.|Local fora da cobertura de satélite.|Standort außerhalb der Satellitenabdeckung.|Ubicación fuera de la cobertura satelital.|Lieu hors couverture satellitaire.|Posizione fuori dalla copertura satellitare.|Locatie buiten satellietdekking.|Lokalizacja poza zasięgiem satelity.
satelliteStale|Satellite observations are outdated.|Observações de satélite desatualizadas.|Satellitenbeobachtungen sind veraltet.|Observaciones satelitales desactualizadas.|Observations satellitaires trop anciennes.|Osservazioni satellitari obsolete.|Satellietwaarnemingen zijn verouderd.|Obserwacje satelitarne są nieaktualne.
satelliteAvailable|Satellite observations available but not in use.|Observações de satélite disponíveis, sem utilização.|Satellitenbeobachtungen verfügbar, derzeit ungenutzt.|Observaciones satelitales disponibles, sin usar.|Observations satellitaires disponibles, non utilisées.|Osservazioni satellitari disponibili, non utilizzate.|Satellietwaarnemingen beschikbaar, niet in gebruik.|Obserwacje satelitarne są dostępne, ale nieużywane.
satelliteLoading|Checking satellite observations…|A consultar observações de satélite…|Satellitenbeobachtungen werden geprüft…|Consultando observaciones satelitales…|Vérification des observations satellitaires…|Verifica delle osservazioni satellitari…|Satellietwaarnemingen controleren…|Sprawdzanie obserwacji satelitarnych…
satelliteUnchecked|Satellite observations have not been checked.|Observações de satélite por consultar.|Satellitenbeobachtungen wurden noch nicht geprüft.|Observaciones satelitales aún sin consultar.|Observations satellitaires non vérifiées.|Osservazioni satellitari ancora da verificare.|Satellietwaarnemingen nog niet gecontroleerd.|Obserwacje satelitarne nie zostały jeszcze sprawdzone.
satelliteDisconnected|Satellite service not connected.|Serviço de satélite sem ligação.|Satellitendienst nicht verbunden.|Servicio satelital sin conexión.|Service satellitaire non connecté.|Servizio satellitare non connesso.|Satellietdienst niet verbonden.|Usługa satelitarna nie jest połączona.
satelliteAcquisitionUnavailable|The satellite service has no observation available.|O serviço de satélite não tem observações disponíveis.|Der Satellitendienst hat keine Beobachtung verfügbar.|El servicio satelital no tiene observaciones disponibles.|Le service satellitaire ne dispose d’aucune observation.|Il servizio satellitare non ha osservazioni disponibili.|De satellietdienst heeft geen waarneming beschikbaar.|Usługa satelitarna nie udostępnia obserwacji.
satelliteDeliveryFailed|Satellite data delivery failed.|Falha na entrega dos dados de satélite.|Satellitendaten konnten nicht abgerufen werden.|Falló la entrega de datos satelitales.|Échec de la livraison des données satellitaires.|Consegna dei dati satellitari non riuscita.|Levering van satellietgegevens mislukt.|Nie udało się dostarczyć danych satelitarnych.
satelliteDecodingFailed|Satellite data could not be decoded.|Não foi possível descodificar os dados de satélite.|Satellitendaten konnten nicht dekodiert werden.|No se pudieron decodificar los datos satelitales.|Impossible de décoder les données satellitaires.|Impossibile decodificare i dati satellitari.|Satellietgegevens konden niet worden gedecodeerd.|Nie udało się zdekodować danych satelitarnych.
satelliteLastSuccessful|Last successful observation|Última observação recebida com sucesso|Letzte erfolgreich empfangene Beobachtung|Última observación recibida correctamente|Dernière observation reçue avec succès|Ultima osservazione ricevuta correttamente|Laatste succesvol ontvangen waarneming|Ostatnia pomyślnie odebrana obserwacja
satelliteMainland|Mainland Portugal coverage|Cobertura de Portugal continental|Abdeckung für Festlandportugal|Cobertura de Portugal continental|Couverture du Portugal continental|Copertura del Portogallo continentale|Dekking van het Portugese vasteland|Zasięg w kontynentalnej Portugalii
satelliteObserved|Observed|Observação|Beobachtet|Observación|Observation|Osservazione|Waargenomen|Obserwacja
satelliteReplayBaseline|Replay forecast baseline|Previsão de referência da reprodução|Vorhersagebasis der Wiedergabe|Pronóstico de referencia de la reproducción|Prévision de référence de la relecture|Previsione di riferimento della riproduzione|Voorspellingsbasis van de weergave|Prognoza odniesienia odtwarzania
satelliteReplaySharedBaseline|Shared replay forecast baseline from a different time|Previsão partilhada da reprodução, de outra hora|Gemeinsame Vorhersagebasis der Wiedergabe von einem anderen Zeitpunkt|Pronóstico compartido de la reproducción de otra hora|Prévision de référence partagée de la relecture à une autre heure|Previsione condivisa della riproduzione di un altro orario|Gedeelde voorspellingsbasis van de weergave uit een ander tijdstip|Wspólna prognoza odniesienia odtwarzania z innego czasu
satelliteRetrieved|Retrieved|Obtido|Abgerufen|Descarga|Récupération|Scaricamento|Opgehaald|Pobranie
developerMode|Developer Mode|Modo de programador|Entwicklermodus|Modo desarrollador|Mode développeur|Modalità sviluppatore|Ontwikkelaarsmodus|Tryb deweloperski
developerTools|Developer tools|Ferramentas de programador|Entwicklerwerkzeuge|Herramientas de desarrollo|Outils de développement|Strumenti per sviluppatori|Ontwikkelaarstools|Narzędzia deweloperskie
developer-celestial|Celestial simulator|Simulador celeste|Himmelssimulator|Simulador celeste|Simulateur céleste|Simulatore celeste|Hemelsimulator|Symulator nieba
developer-sky|Sky rendering|Renderização do céu|Himmelsdarstellung|Renderizado del cielo|Rendu du ciel|Rendering del cielo|Hemelweergave|Renderowanie nieba
developer-cloud|Cloud rendering|Renderização de nuvens|Wolkendarstellung|Renderizado de nubes|Rendu des nuages|Rendering delle nuvole|Wolkenweergave|Renderowanie chmur
developer-satellite|Satellite observations|Observações de satélite|Satellitenbeobachtungen|Observaciones satelitales|Observations satellitaires|Osservazioni satellitari|Satellietwaarnemingen|Obserwacje satelitarne
developer-sunset|Sunset prediction|Previsão do pôr do sol|Sonnenuntergangsprognose|Predicción de la puesta del sol|Prévision du coucher du soleil|Previsione del tramonto|Voorspelling zonsondergang|Prognoza zachodu słońca
developer-weather|Weather diagnostics|Diagnóstico meteorológico|Wetterdiagnose|Diagnóstico meteorológico|Diagnostic météo|Diagnostica meteo|Weerdiagnostiek|Diagnostyka pogody
developer-performance|Performance diagnostics|Diagnóstico de desempenho|Leistungsdiagnose|Diagnóstico de rendimiento|Diagnostic des performances|Diagnostica delle prestazioni|Prestatiediagnostiek|Diagnostyka wydajności
developer-research|Research export|Exportação para investigação|Forschungsexport|Exportación para investigación|Export de recherche|Esportazione ricerca|Onderzoeksexport|Eksport badawczy
developerReset|Reset experiments|Repor experiências|Experimente zurücksetzen|Restablecer experimentos|Réinitialiser les expériences|Ripristina esperimenti|Experimenten herstellen|Zresetuj eksperymenty
developerCapture|Export research JSON|Exportar investigação em JSON|Forschung als JSON exportieren|Exportar investigación en JSON|Exporter la recherche en JSON|Esporta ricerca in JSON|Onderzoek exporteren als JSON|Eksportuj badanie do JSON
developerSimulatedSky|Simulated sky|Céu simulado|Simulierter Himmel|Cielo simulado|Ciel simulé|Cielo simulato|Gesimuleerde hemel|Symulowane niebo
developerSolarEvent|Jump to solar event|Ir para evento solar|Zum Sonnenereignis springen|Ir a evento solar|Aller à un événement solaire|Vai a un evento solare|Naar zonnegebeurtenis|Przejdź do zdarzenia słonecznego
developerSunrise|Sunrise|Nascer do sol|Sonnenaufgang|Salida del sol|Lever du soleil|Alba|Zonsopgang|Wschód słońca
developerSolarNoon|Solar noon|Meio-dia solar|Sonnenmittag|Mediodía solar|Midi solaire|Mezzogiorno solare|Zonnemiddag|Południe słoneczne
developerSunset|Sunset|Pôr do sol|Sonnenuntergang|Puesta del sol|Coucher du soleil|Tramonto|Zonsondergang|Zachód słońca
developerCivilTwilight|Civil dusk|Fim do crepúsculo civil|Ende der bürgerlichen Dämmerung|Fin del crepúsculo civil|Fin du crépuscule civil|Fine del crepuscolo civile|Einde burgerlijke schemering|Koniec zmierzchu cywilnego
developerNauticalTwilight|Nautical dusk|Fim do crepúsculo náutico|Ende der nautischen Dämmerung|Fin del crepúsculo náutico|Fin du crépuscule nautique|Fine del crepuscolo nautico|Einde nautische schemering|Koniec zmierzchu żeglarskiego
developerAstronomicalTwilight|Astronomical dusk|Fim do crepúsculo astronómico|Ende der astronomischen Dämmerung|Fin del crepúsculo astronómico|Fin du crépuscule astronomique|Fine del crepuscolo astronomico|Einde astronomische schemering|Koniec zmierzchu astronomicznego
developerNoSolarEvent|Solar event unavailable for this date and location.|Evento solar indisponível nesta data e local.|Sonnenereignis für dieses Datum und diesen Ort nicht verfügbar.|Evento solar no disponible para esta fecha y ubicación.|Événement solaire indisponible à cette date et en ce lieu.|Evento solare non disponibile per questa data e posizione.|Zonnegebeurtenis niet beschikbaar voor deze datum en locatie.|Zdarzenie słoneczne niedostępne dla tej daty i lokalizacji.
developerExportJson|Export JSON|Exportar JSON|JSON exportieren|Exportar JSON|Exporter en JSON|Esporta JSON|JSON exporteren|Eksportuj JSON
developerResearchDates|Research dates|Datas da investigação|Forschungsdaten|Fechas de investigación|Dates de recherche|Date della ricerca|Onderzoeksdatums|Daty badania
satelliteHistoricalReplay|Historical satellite replay|Reprodução histórica de satélite|Historische Satellitenwiedergabe|Reproducción histórica de satélite|Relecture satellitaire historique|Riproduzione satellitare storica|Historische satellietweergave|Historyczne odtwarzanie satelitarne
satelliteReplayImport|Import recording|Importar registo|Aufzeichnung importieren|Importar grabación|Importer un enregistrement|Importa registrazione|Opname importeren|Importuj nagranie
satelliteReplayImported|Imported recording|Registo importado|Importierte Aufzeichnung|Grabación importada|Enregistrement importé|Registrazione importata|Geïmporteerde opname|Zaimportowane nagranie
satelliteReplayAvailable|Historical replay selected. The sky is using the recorded forecast baseline.|Reprodução histórica selecionada. O céu usa a previsão de referência gravada.|Historische Wiedergabe gewählt. Der Himmel verwendet die aufgezeichnete Referenzvorhersage.|Reproducción histórica seleccionada. El cielo usa el pronóstico de referencia grabado.|Relecture historique sélectionnée. Le ciel utilise la prévision de référence enregistrée.|Riproduzione storica selezionata. Il cielo usa la previsione di riferimento registrata.|Historische weergave geselecteerd. De hemel gebruikt de vastgelegde referentievoorspelling.|Wybrano odtwarzanie historyczne. Niebo korzysta z zapisanej prognozy odniesienia.
satelliteReplayLoading|Loading historical recording…|A carregar registo histórico…|Historische Aufzeichnung wird geladen…|Cargando grabación histórica…|Chargement de l’enregistrement historique…|Caricamento della registrazione storica…|Historische opname laden…|Wczytywanie nagrania historycznego…
developerAuto|Automatic|Automático|Automatisch|Automático|Automatique|Automatico|Automatisch|Automatycznie
developerPercent|Cloud exposure matching (%)|Correspondência da exposição das nuvens (%)|Belichtungsabgleich für Wolken (%)|Ajuste de exposición de nubes (%)|Ajustement de l’exposition des nuages (%)|Adattamento dell’esposizione delle nuvole (%)|Wolkenbelichting afstemmen (%)|Dopasowanie ekspozycji chmur (%)
developerReturnLive|Return to live time|Voltar à hora atual|Zur aktuellen Zeit zurückkehren|Volver a la hora actual|Revenir à l’heure actuelle|Torna all’ora attuale|Terug naar de actuele tijd|Wróć do bieżącego czasu
`;
    for (const row of developerRows.trim().split(/\r?\n/)) {
        const [key, ...labels] = row.split("|");
        ["en","pt",...languages].forEach((language,index)=>{
            result[language][key] = labels[index];
        });
    }
    return result;
})();

function interfaceLocale(language = "en") {
    return {en: "en-GB", pt: "pt-PT"}[language] ?? language;
}
