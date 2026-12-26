# Manila Café — mobilapp v0.4.0
Native Expo Router förhandsversion för iOS och Android. Avsedd för kurering på fysisk telefon, inte butiksrelease.
## Kör
Node 24 (utan krav på Homebrew):
```sh
npm exec --yes --package=node@24 -- bash -c 'set -e; npm ci; npm test; npm run typecheck'
npm exec --yes --package=node@24 -- ./node_modules/.bin/expo start --go --clear
```
Logga in med samma Expo-konto i Expo CLI och Expo Go om det krävs.
## Designvariant: Manila Signature
- Hemsidans originaltypografi Inter och Lora laddas lokalt (sex fontvikter), med systemfont som fallback.
- Samma Manila-lila, djup plommon och lavendel; riktiga produktbilder i kategoriingångar, större produktkort och horisontella favoriter.
- Menyn har fast sökning, huvudgrupper, relevanta underkategorier, rutnäts- och listläge samt snabbgenväg till testvarukorgen.
- Populära och nya produkter hämtas från faktiska produktstickers. Visningsordning ändras utan att ändra serverdata.

## Innehåll
- Riktiga Manila Café-menyn via publika GET-anrop till https://manilacafe-api.onrender.com; kundpris inklusive moms, stock, produktstickers, originalbilder och beskrivningar. Dra ned för uppdatering.
- Original hero från hemsidan, menygrupper, sökning, favoritlista lagrad lokalt, produktinformation från storefront, fyra Manila-paket baserade på aktuell meny.
- Testvarukorg, kassaförhandsvisning, avhämtningstider från kopierade webbregler och publik kapacitet, leveransval (utan adress/avgift).
- Publik lojalitetsstatus och framtida produkter; företag/event, befintliga villkor, kontakt och konto via hemsidan.
- Ingen autentisering, checkout-POST, betalning, reservering, kundstämplar eller röstning i appen. Varukorgen överförs inte till hemsidan. Inga produktionsdata skrivs. Produktanpassningar är inte implementerade. Menydata hämtas på nytt vid start/återgång och manuell uppdatering; ej kontinuerlig synk.
- EXPO_PUBLIC_MANILA_DEMO=true för de tidigare lokala exempelprodukterna, eller EXPO_PUBLIC_MANILA_API_URL för uttrycklig alternativ backend (bara publik läsning).
- Kopierad availability.js och productDetails.ts behöver hållas synkade med hemsidan. Big Size-regler följer serverkategori; namnbaserad menygrupp är endast navigering.
## Kontroll
`npm test`, `npm run typecheck`, `npm run lint`. Testa även på fysisk iPhone/Android innan release.
