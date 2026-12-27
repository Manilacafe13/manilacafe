# Manila Admin – mobilapp 0.1.0

En separat app för Manila Cafés personal med samma backend och orderdatabas som befintlig adminwebb. Expo Router, iOS/Android, Expo Go.

## Starta säkert på Mac

```bash
cd "$HOME/Projects/ManilaCafe-mobile" &&
git pull --ff-only origin feat/manila-mobile-app-20261226 &&
cd admin-mobile &&
npm exec --yes --package=node@24 -- bash -c 'set -e; npm ci; npm test; npm run typecheck' &&
npm exec --yes --package=node@24 -- ./node_modules/.bin/expo start --go --port 8082
```

Skanna QR-koden med iPhone, inloggad på samma Expo-konto som CLI. Port 8082 låter kundappen på 8081 köras samtidigt. Välj **Starta demoläge**. Alla demoordrar är fiktiva, återställs vid utloggning och kontaktar aldrig servern.

- Översikt med aktiva, klara, vilande och obetalda ordrar.
- Sök och sortera i orderlistan; kontrollera kundval per produkt.
- Checka produkter, bekräfta packning, uppdatera upphämtning/leverans, pausa/aktivera/återöppna.
- Läs lager, kapacitet och befintliga recept.

## Ansluten testning

Inloggning använder befintlig adminbehörighet, verifierad av servern. Token och lösenord sparas inte på enheten. Ansluten app är **read-only som standard**. Produktionsserverns befintliga orderflöde påverkas inte av appen. Lokal demo har skrivning aktiverad utan network.

`EXPO_PUBLIC_MANILA_ADMIN_API_URL` får sättas till en godkänd HTTPS-testserver. För att prova riktiga statusändringar på **testservern** krävs även `EXPO_PUBLIC_MANILA_ADMIN_WRITES=true` och att testservern kör den uppdaterade utvecklingsbranchens backend med verifierad capability `/api/admin/mobile-capabilities`. Använd endast testordrar och testkundmeddelanden. Äldre backend eller utebliven capability ger read-only. Inga hemligheter ska lagras i Expo public-variabler.

Den nya backendversionen kontrollerar orderstatus, workflow- och checklistversion i skrivningar. Inga nya orderdatabaser skapas. Statusuppdateringen använder befintliga backendflöden för ompackning/lojalitet och statusavisering där dessa är konfigurerade.

**Inte färdigt för produktion:** skrivning mot verklig backend måste först testas i staging, appens fysiska enhetstest återstår, automatiskt kundorderflöde efter betalning, riktiga pushnotiser och eventuell förarposition tillkommer. Driftinställningar, lojalitetsadministration, full produktredigering och återbetalningar hanteras ännu på adminwebben; se nedan för nya lager- och ärendefunktioner. Wolt/Foodora-integration ingår inte. Behåll adminwebben som reserv.

## 0.2.0 – En inkorg för ordrar, offerter och kundchatt

Startsidan visar antalet betalda/pågående ordrar, nya företagsförfrågningar och chattar som behöver uppmärksamhet. Inkorgen skiljer **oläst** från **att hantera**; att läsa en notis avslutar inte ett ärende. Uppdatering i förgrunden: ordrar cirka 15 sekunder, offerter/chatt cirka 10 sekunder. Inloggad läsning använder befintliga skyddade API:er. Läs kundmeddelanden och förfrågningar direkt i appen; svar och offertstatus kan uppdateras på den nya servern enligt release candidate nedan.

I Expo Go: öppna **Drift → Notiser → Aktivera notiser**, och testa **Testa ny order**, **Testa ny offert**, **Testa ny chatt** i demoläge. Lokal systemnotis och vibration testas på fysisk telefon; förgrundsflödet och notisinkorgen fungerar även utan notisbehörighet. Demo skickar aldrig push till Expo push-server eller produktionskunder.

### Riktig push när appen är stängd (staging först)

Expo Go stödjer inte fjärrpush; det krävs en egen signerad appbuild och rätt APNs/FCM-uppgifter. EAS-projekt-ID måste kopplas till det **separata** Manila Admin-projektet. Efter ägarens godkännande, i admin-mobile:
```bash
npx eas-cli@latest init
npx eas-cli@latest build --profile preview --platform ios
```
Använd Expo-konto med behörighet till Manila Admin och Apple-signering för den riktiga iPhone-enheten; Android kan byggas separat med samma profil efter FCM-konfiguration. Inga push- eller Apple-uppgifter är inlagda i koden.

För testserver: distribuera utvecklingsbranchens backend med en isolerad MongoDB och enbart testärenden; sätt serverhemligheten `EXPO_ACCESS_TOKEN` (Expo push security) samt `MANILA_ADMIN_PUSH_ENABLED=true`. Push är av som standard och fail-closed utan serverhemlighet. Registrera sedan den signerade appens enhet med **Aktivera notiser**. Servern använder faktiska betalda Stripe-order (`paymentProcessedAt`), sparade företagsförfrågningar och inkommande kundchattmeddelanden. Generella pushtexter innehåller inga kundnamn, orderbelopp eller chattinnehåll. Tryck på notisen öppnar rätt ärende efter admininloggning.

Arbetaren läser nya sparade händelser ungefär var 15:e sekund, med återhämtning för de senaste tre dygnen. Den sparar unika leveransförsök per enhet/händelse, försöker igen vid tillfälliga fel och hanterar Expo push tickets/receipts. En registrerad enhets behörighet kontrolleras mot aktuell adminroll och upphör efter sju dagar utan förnyelse. Ett mottagningskvitto betyder att push har accepterats av en leverantör, inte att en människa garanterat har läst den. Push är inte samma sak som SMS. Om avregistrering inte kan bekräftas vid offline-utloggning kan generella pushmeddelanden fortsätta tills registreringen förfaller; telefonens egna notisbehörighet kan alltid stängas av.

Ingen fjärrpush har aktiverats i produktion. Fysisk iOS/Android-pushtestning, mottagning när appen är stängd och verklig EAS/Apple-signering återstår.

## Release candidate – utökad hantering
Med `EXPO_PUBLIC_MANILA_ADMIN_WRITES=true` och den uppdaterade serverns capabilities kan adminappen även:
- Svara direkt i webbchatten; servern kontrollerar senaste uppdateringstid, stängning och behörighet. Vid osäker anslutning ska ärendet först uppdateras.
- Registrera offerttext och status. Sparande skickar **inte** e-post automatiskt; skicka offerten genom etablerad kundkontakt.
- Ändra dagens tillgängliga antal med villkor på senast läst lagersaldo och lagergeneration; en samtidig reservation/ändring gör att uppdateringen avvisas.
- Läsning förblir tillgänglig med äldre backend och ändringar spärras utan respektive capability.
- Driftinställningar, tillfälliga stängningar (med kontroll av berörda order), metadata/pris på befintliga produkter, arkivering/återaktivering, rabattkoder och lojalitetsinställningar finns nu under Drift och Produkter. Ändringar kräver serverns nya capabilities. Full produktnyregistrering, bilder, specialtillval, Big Size-regler, stickers, återbetalning och historisk lojalitetsimport har fortfarande adminwebben som reserv. Arkiverade produkter döljs i den publika menyn och återaktiveras från adminappen. Faktisk Wolt/Foodora-anslutning och förar-GPS ingår inte.
- Separat intern signerad build, isolerad staging och fysiskt end-to-end-test krävs. Ingen riktig produktionsorder, offert eller kundchatt ska användas i testet.

## Appstatistik
Öppna **Hem → Appstatistik**. Dashboard hämtar enbart aggregat från skyddad GET `/api/admin/mobile-stats` (aktiveras separat på servern). Registrerade installationer, nya idag/7/30 dagar, aktiva 30 dagar, 14-dagars diagram samt iOS/Android. Testvärden är tydligt märkta. Före publicering saknas officiell App Store/Google Play-nedladdningsstatistik; dashboarden visar "Ej ansluten", inte noll eller påhittade värden. Efter publicering krävs separat integration och behörigheter till butikernas rapporter. 
