# Manila Café — mobilapp (fas 1)

React Native / Expo SDK 58, iOS och Android, separat från frontend, admin och backend.

## Kör lokalt
I repots rot:
```bash
cd mobile
npm ci
npm test
npm run typecheck
npm start
```
Använd en kompatibel Expo Go-version eller en development build. Skanna QR-koden på samma nätverk. Ingen native build eller publicering är genomförd ännu.

## Testdata och meny-API
Som standard visas en tydligt märkt offline-exempelmeny. Endast när en backendadress uttryckligen konfigureras hämtas en riktig meny. För att testa i isolerad miljö, sätt i `.env.local` (ändra till din testservers faktiska adress):
```dotenv
EXPO_PUBLIC_MANILA_API_URL=https://staging.example.com
```
Variabeln är offentlig; använd aldrig hemligheter här. Endast `GET /api/food/list` används; inga beställningar, login, betalningar, lagerreservationer eller kunddata hanteras i denna fas. Menypriset föredrar backendens `priceIncludingVat` med samma äldre 6 %-fallback som hemsidan. Exempelmenyn är inte en aktuell lager- eller prislista. Ingen produktionsadress behövs.

## Nästa faser
- Bekräfta UI och appikon samt test på fysiska enheter.
- Produktdetaljer, val och varukorg; backendstyrd tillgänglighet/ETA, Big Size och stängningar.
- Säker autentisering och lojalitetskonto.
- Isolerad integrationstest av checkout / Stripe, orderstatus och pushnotiser.
- Releasekonfiguration, App Store och Google Play.
