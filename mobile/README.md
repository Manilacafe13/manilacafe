# Manila Café — mobilapp v0.6.0
Native Expo Router förhandsversion för iOS och Android. Avsedd för kurering på fysisk telefon, inte butiksrelease.
## Kör
Node 24 (utan krav på Homebrew):
```sh
npm exec --yes --package=node@24 -- bash -c 'set -e; npm ci; npm test; npm run typecheck'
npm exec --yes --package=node@24 -- ./node_modules/.bin/expo start --go --clear
```
Logga in med samma Expo-konto i Expo CLI och Expo Go om det krävs.
## Hemsidans identitet, anpassad för mobilen
- Hemsidans originaltypografi Inter och Lora, originalfärger, logotyp, hero, runda kategoribilder och produkter med samma ordning och kundpriser.
- Startsidan följer storefront: hero, genvägar, Manila-paket, maträtter, smakresa, desserter, drycker, eventuell Big Size-kategori, historien, kommande produkter och till sist företag/event och lojalitetsprogram.
- Samma produktkort med plus/minus direkt på bilden, verkliga produktstickers och originalfoton. Mobilfördelar: favoriter, snabb varukorg, mjuk taktil återkoppling, fast sökning, rutnäts- och listläge.
- Tomma kategorier döljs; nya kategorier från servern visas automatiskt. Längre SEO-text hör till hemsidan; varumärkesberättelsen finns kvar.
- Leveranstider är endast indikativa och hämtas från publika kapacitetsregler; slutlig bekräftelse sker på hemsidan.

## Orderstatus och betalningsinformation
- Lila sidhuvud, flikar och lavendelbakgrund, officiella betalningsbilder från hemsidan (Visa, Mastercard, Klarna). Betalningar genom Stripe på hemsidan; mobilkassan är fortfarande ett testflöde.
- Startsidan och Mer har **Följ din beställning**. Klistra in den privata spårningslänken som ges efter verifierad betalning på hemsidan eller i orderbekräftelsen. Appen läser endast orderstatus, inte kundens privata adress eller betalningsuppgifter. Status uppdateras var 15:e sekund medan vyn är aktiv.
- Testbeställningar visar bokad tid, avhämtningsadressen och ett separat simulerat flöde för avhämtning/leverans. De skickar inte verkliga meddelanden.
- Riktiga länkar och e-poststatus kräver att backend och hemsidan från samma utvecklingsgren först har driftsatts och verifierats i testmiljö. Pushaviseringar, GPS, överföring av appens varukorg till riktiga kassan och native checkout ingår inte i denna version.

## Innehåll
- Riktiga Manila Café-menyn via publika GET-anrop till https://manilacafe-api.onrender.com; kundpris inklusive moms, stock, produktstickers, originalbilder och beskrivningar. Dra ned för uppdatering.
- Original hero från hemsidan, menygrupper, sökning, favoritlista lagrad lokalt, produktinformation från storefront, fyra Manila-paket baserade på aktuell meny.
- Testvarukorg, kassaförhandsvisning, avhämtningstider från kopierade webbregler och publik kapacitet, leveransval (utan adress/avgift).
- Publik lojalitetsstatus och framtida produkter; företag/event, befintliga villkor, kontakt och konto via hemsidan.
- Ingen autentisering, checkout-POST, betalning, reservering, kundstämplar eller röstning i appen. Varukorgen överförs inte till hemsidan. Inga produktionsdata skrivs. Produktanpassningar är inte implementerade. Menydata hämtas på nytt vid start/återgång och manuell uppdatering; ej kontinuerlig synk.
- EXPO_PUBLIC_MANILA_DEMO=true för de tidigare lokala exempelprodukterna, eller EXPO_PUBLIC_MANILA_API_URL för uttrycklig alternativ backend (bara publik läsning).
- Kopierad availability.js och productDetails.ts behöver hållas synkade med hemsidan. Big Size-regler och synliga storefront-grupper följer serverkategori.
## Kontroll
`npm test`, `npm run typecheck`, `npm run lint`. Testa även på fysisk iPhone/Android innan release.
