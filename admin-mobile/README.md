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

**Inte färdigt för produktion:** skrivning mot verklig backend måste först testas i staging, appens fysiska enhetstest återstår, automatiskt kundorderflöde efter betalning, riktiga pushnotiser och eventuell förarposition tillkommer. Produkt/lager, driftinställningar, lojalitetsadministration, företagsärenden, avbokningar och återbetalningar hanteras ännu på adminwebben. Wolt/Foodora-integration ingår inte. Behåll adminwebben som reserv.
