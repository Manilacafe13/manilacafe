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
- Lila sidhuvud, flikar och lavendelbakgrund, officiella betalningsbilder från hemsidan (Visa, Mastercard, Klarna). Betalningar genom Stripe på hemsidan; mobilkassan är ett testflöde som standard (se release candidate nedan).
- Startsidan och Mer har **Följ din beställning**. Klistra in den privata spårningslänken som ges efter verifierad betalning på hemsidan eller i orderbekräftelsen. Appen läser endast orderstatus, inte kundens privata adress eller betalningsuppgifter. Status uppdateras var 15:e sekund medan vyn är aktiv.
- Testbeställningar visar bokad tid, avhämtningsadressen och ett separat simulerat flöde för avhämtning/leverans. De skickar inte verkliga meddelanden.
- Riktiga länkar och e-poststatus kräver att backend och hemsidan från samma utvecklingsgren först har driftsatts och verifierats i testmiljö. GPS och full native checkout ingår inte. Mobilkassa och kundpush finns som separata, avstängda stagingfunktioner nedan.

## Innehåll
- Riktiga Manila Café-menyn via publika GET-anrop till https://manilacafe-api.onrender.com; kundpris inklusive moms, stock, produktstickers, originalbilder och beskrivningar. Dra ned för uppdatering.
- Original hero från hemsidan, menygrupper, sökning, favoritlista lagrad lokalt, produktinformation från storefront, fyra Manila-paket baserade på aktuell meny.
- Testvarukorg, kassaförhandsvisning, avhämtningstider från kopierade webbregler och publik kapacitet, leveransval (utan adress/avgift).
- Publik lojalitetsstatus och framtida produkter; företag/event, befintliga villkor och kontakt via hemsidan; kundkonto i appen när det aktiverats.
- I default/testläge sker inga checkout-POST, betalningar eller reserveringar. Den valfria stagingkassan kan överföra varukorgen till hemsidan. Inga produktionsdata har skrivits vid verifieringen. Produktanpassningar är inte implementerade. Menydata hämtas på nytt vid start/återgång och manuell uppdatering; ej kontinuerlig synk.
- EXPO_PUBLIC_MANILA_DEMO=true för de tidigare lokala exempelprodukterna, eller EXPO_PUBLIC_MANILA_API_URL för uttrycklig alternativ backend (bara publik läsning).
- Kopierad availability.js och productDetails.ts behöver hållas synkade med hemsidan. Big Size-regler och synliga storefront-grupper följer serverkategori.
## Kontroll
`npm test`, `npm run typecheck`, `npm run lint`. Testa även på fysisk iPhone/Android innan release.

## Release candidate – riktiga order i isolerad staging
Aktivera **inte** mot produktion före godkända end-to-end-tester. Demoläget och testkassan är kvar när den nya serverfunktionen saknas eller är avstängd.
- Backend: `MANILA_MOBILE_CHECKOUT_ENABLED=true`, `FRONTEND_URL` till staging-hemsidans HTTPS-origin, Stripe **test**-nyckel + signerad testwebhook, separat MongoDB och tracking/JWT-hemlighet. Driftsätt samma branch av hemsidan (inklusive /mobilkassa) och backend.
- App: `EXPO_PUBLIC_MANILA_CHECKOUT_ENABLED=true`, `EXPO_PUBLIC_MANILA_API_URL` till staging-API och `EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL` exakt samma HTTPS-origin som backendens FRONTEND_URL. Sätt aldrig privata nycklar i Expo-miljövariabler.
- Varukorgen överförs med två separata slumpmässiga behörigheter, i webbfragment och säker enhetslagring. Mobilkassan använder hemsidans befintliga Stripe Checkout, lager, leveranstider, adress, rabatter och inloggning. Servern verifierar pris/stock; atomär claim blockerar dubbla order för samma mobilkassa. Efter verifierad betalning sparas spårningslänken på enheten och orderstatus syns automatiskt. Om betalningsutfallet är okänt blockeras en ny mobilkassa tills servern bekräftar utgången; kontakta support om den inte kan avgöras. En överföring löper ut efter sju dagar; orderbekräftelsens privata länk är reserv.
- Vanliga produkt-ID:n och antal överförs. Anpassningar och exakt fastpris-Manila Solo är inte native-implementerade. Konto, fullständig orderhistorik, företagsformulär, lojalitetsadministration och andra funktioner finns fortsatt på hemsidan. Kundens tidigare webbvarukorg rensas inte av mobilköpet.
- Kundpush: separat EAS-projekt `se.manilacafe.customer` med APNs/FCM, server `MANILA_CUSTOMER_PUSH_ENABLED=true` och `EXPO_CUSTOMER_ACCESS_TOKEN` i serverns hemligheter. Kunden aktiverar Ordernotiser. Registrering kräver verifierad, privat spårningskod för betald order. Ingen leveransadress eller trackingkod i notisen. Native push måste provas med appen i bakgrunden och stängd på verkliga enheter. Expo Go räcker inte för fjärrpush.
- Bygg signerad intern preview efter att projektet kopplats till rätt Expo-konto: `npx eas-cli@latest init`, därefter `npx eas-cli@latest build --profile preview --platform ios` respektive android.
- Sluttest: beställ både avhämtning och leverans i Stripe testläge; kontrollera bokad tid, adress, rabatt, moms, status efter omstart, dubbelklick, avbruten/oklar betalning, lager, adminfunktioner, push med stängd app, e-post. Testa också nekad behörighet, offline-läge, två adminenheter och att webbköp fortsätter fungera. Ingen publicering utan dessa resultat.

## Mitt Manila – kundkonto
- Aktivera endast mot staging med `EXPO_PUBLIC_MANILA_ACCOUNT_ENABLED=true`. Samma kundinloggning som på hemsidan, upp till 100 senaste betalda order och verkligt belöningssaldo. Native SecureStore håller sessionen separat från privata orderlänkar. Utloggning tar bort kontohistoriken; privat sparade gästorder finns kvar.
- Kassaöverföring från inloggad app knyter den enskilda ordern till kundkontot; ingen JWT skickas i webblänken. För användning av belöning krävs också inloggning på samma konto på hemsidan. Registrering, återställning och borttagning av konto hanteras ännu på webben.
- Native ordernotiser synkroniserar aktuella orderprenumerationer. Vid nätverksfel kan generella aviseringar kvarstå; stäng av dem i telefonens inställningar vid behov.
- Native produkttillval, Manila Solo, full kontohantering och verkliga testbetalningar återstår före full funktionell paritet.

## Enkel kassa & appstatistik
- Kund väljer avhämtning eller hemleverans i appen. Valet sparas i den säkra kassasessionen som en **preferens**, inte en pris- eller bokningsgaranti. Den separata webbkassan för appen visar lediga tider och slutligt leveranspris från befintlig backend. Servern validerar fortfarande alla tider, lager och betalningar.
- Testkassan visar preliminära tidsintervall (leverans utan exakt adress är bara exempel). Inga testköp debiteras.
- För första öppningar/aktivitet: separat backend med `MANILA_APP_STATS_ENABLED=true` och en unik, minst 32 tecken lång hemlighet `MANILA_APP_STATS_SECRET`; native build med `EXPO_PUBLIC_MANILA_APP_STATS_ENABLED=true`. Statistik är valfri, stängd som standard och mäts endast i native releasebuild, inte Expo Go, utvecklingsbyggen eller webben. Inställning kan ändras under Mer.
- Statistik-ID skapas och signeras av servern; klienten sparar ID innan första öppningen rapporteras. Backend lagrar bara hashat slump-ID, plattform och första/senaste dag. Vid återkallat val avregistreras ID, med retry vid nätavbrott. Inaktiva poster förfaller efter 400 dagar. Registrerade installationer är inte officiella butiksnedladdningar, kan påverkas av ominstallation/återställning och mäter endast deltagande enheter. Intern previewbuild räknas om den uttryckligen aktiveras; använd separat staging.
- För lansering: uppdatera integritetstext och butikernas datauppgifter, verifiera valfriheten/radering, samt anslut officiella butiksrapporter separat.
