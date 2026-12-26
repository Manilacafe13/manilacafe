# Manila Café — mobilapp v0.2.0

Expo SDK 58, React Native, TypeScript och Expo Router för iOS och Android. Detta är ett separat utvecklingsprojekt. Ingen server, databas eller produktionssida ändras.

## Lokal test på iPhone / Android
Använd Node.js 24 (minst 24.3) eller motsvarande kompatibel version från package.json. I mobilprojektets mapp:
```bash
npm ci
npm test
npm run typecheck
npm run lint
npm start -- --go
```
Om datorns ordinarie Node-version är äldre:
```bash
npm exec --yes --package=node@24 -- bash -c 'set -e; npm ci; npm test; npm run typecheck'
npm exec --yes --package=node@24 -- ./node_modules/.bin/expo start --go
```
Öppna QR-koden med kompatibel Expo Go på samma nätverk. Om Expo begär inloggning, logga in på samma konto på dator och telefon.

## Testmiljö
- Hem, Meny, Varukorg och produktdetaljer.
- Exempelpriser och kategoribilder från den befintliga hemsidan. Ingen aktuell lager- eller prislista.
- Testvarukorg: lokalt i sessionen, max 20 per produkt, priser inklusive moms. Ingen beställning, serveruppdatering, kassafunktion, leveransberäkning eller betalning.
- Endast om en backendadress uttryckligen konfigureras hämtas riktigt menyinnehåll via GET /api/food/list. Vid fel visas ingen fingerad meny.
- För att testa en separat backend, sätt `EXPO_PUBLIC_MANILA_API_URL=https://staging.example.com` i .env.local (byt till testserverns faktiska basadress). Variabeln är offentlig; lägg aldrig in hemligheter här.
- Testvarukorgen avser endast basprodukter; kundval, Big Size, tider, stängningar, lagerreservationer, rabatter och lojalitetsprogram kräver fortsatt integration och backendvalidering.

## Regression
```bash
npm test
npm run typecheck
npm run lint
npx expo export --platform ios --platform android
```

## Nästa steg
Fysisk test av alla fyra vyer; isolerad backend för produktval, tillgänglighet, ETA och kundkonto; checkout med Stripe Sandbox; pushnotiser och release.
