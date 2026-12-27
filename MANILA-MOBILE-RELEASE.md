# Manila Café — releaseplan
Det här är en lanseringsspärr, inte automatisk publicering. Kundappens och adminappens godkända design behålls. Preview och production bygger separata appidentifierare; preview använder testnamn och egna djuplänkar.

## 1. Kodkontroll
- GitHub Actions: **Manila mobile release verification** på mobilbranchen. Ingen publicering, inga produktionshemligheter. Kör backend-/webbtester med tillfällig MongoDB-replika, plus båda apparnas tester, typkontroll, lint, npm audit och JavaScript-bundles för iOS/Android.
- Lokalt på Mac: cd "$HOME/Projects/ManilaCafe-mobile" och npm exec --yes --package=node@24 -- bash scripts/manila-release-check.sh. Lokalkontrollen hoppar över Mongo-integration.
- Dessa kontroller ersätter inte signerade enhetsbyggen, verklig Stripe-sandbox eller pushnotiser.

## 2. Isolerad testmiljö (innan riktiga köp)
Skapa separata Render/API-, Vercel- och MongoDB-miljöer med syntetiska produkter och testkonton. **Kopiera aldrig produktionsdatabas, kundlistor, privata orderlänkar eller hemligheter.** Samtliga nätintegrationer (Stripe, Resend, Expo Push, R2/Mapbox vid behov) måste använda testkonton, testmottagare och egna nycklar eller vara avstängda. MongoDB måste stödja transaktioner. Inga live-nycklar i testmiljön.

Backend:
- MANILA_DEPLOYMENT_ENV=staging, FRONTEND_URL=https://<testwebb>, ADMIN_URL=https://<testadmin>, separat databas, JWT-hemlighet och ORDER_TRACKING_SECRET.
- MANILA_MOBILE_CHECKOUT_ENABLED=true, Stripe testnyckel och testwebhook med korrekt signatur till /api/order/webhook. Även testmail och push får endast gå till teamets testmottagare.
- Separata EXPO_ACCESS_TOKEN (admin), EXPO_CUSTOMER_ACCESS_TOKEN (kund) för Expo Push. MANILA_ADMIN_PUSH_ENABLED / MANILA_CUSTOMER_PUSH_ENABLED aktiveras först när projekt och testmottagare finns. MANILA_APP_STATS_ENABLED=true och separat MANILA_APP_STATS_SECRET (minst 32 tecken) om statistik ska provas.
- GET /api/mobile/release ska ge version 1, staging, test och rätt HTTPS-webborigin. Ingen nyckel exponeras.
- Testwebben måste också använda test-API:t och VITE_MANILA_APP_PREVIEW=true så återgång från kassan öppnar manilacafe-preview://, inte produktionsappen.

Expo/EAS (serviceägaren konfigurerar varje appprojekt, inte samma projekt-ID):
- mobile: EAS preview-miljö: EXPO_PUBLIC_MANILA_API_URL=https://<testapi> och EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL=https://<testwebb>.
- admin-mobile: EAS preview-miljö: EXPO_PUBLIC_MANILA_ADMIN_API_URL=https://<testapi>.
- Preview blockerar kända produktionsdomäner och verifierar serverns miljö innan kundoperationer eller admininloggning. Kontrollera även att staging-databasen är separat; miljöetiketten kan inte bevisa detta.
- Preview har bundle/package se.manilacafe.customer.preview respektive se.manilacafe.admin.preview. Produktionsidentifierare är oförändrade.
- Länka båda projekten till rätt Expo-konto med npm exec --yes --package=node@24 -- npx eas-cli@latest init från respektive appmapp, och konfigurera Apple/Google-signering för respektive identifierare. Hantera eventuella Firebase-konfigurationsfiler som EAS-filvariabler, aldrig kunddata eller hemliga tjänstekontonycklar i Git.
- Bygg internt: npm exec --yes --package=node@24 -- npx eas-cli@latest build --profile preview --platform ios (även android). Kräver konto, behörighet och rätt enheter. Bekräfta kostnad innan eventuell betald tjänst används.

## 3. Bevisa hela orderkedjan på riktiga telefoner
Gör och dokumentera testfall på iOS och Android, inte Expo Go:
- **Gäst**: meny, sök, rabatt, paket, varukorg, avhämtning/leverans, tidsintervall, stängda tider, slut i lager, leveransadress, totalsumma inkl. moms, lyckad/avbruten/nekad/utgången betalning.
- **Konto**: registrering, inloggning, utloggning, historik, Rewards, glömd inloggning via support, raderingsbegäran. En kund får inte se en annans order.
- **Betalning**: sandbox Stripe/Klarna där testmetoden stöds, webhooks, upprepade callbacks, avbruten checkout och eventuell återbetalning. Precis en betald order, lagerreservation och belöningsändring; inga dubbla debiteringar.
- **Drift**: ny order når admin, status förbereds → klar för hämtning / på väg → mottagen; kund ser rätt tidsintervall och hämtningsadress samt notis. Testa två adminenheter och samtidiga ändringar.
- **Push**: ny order, offert, chatt; kundens klar/på väg-status. Kallstart, låst skärm, stängd app, ljud, behörighet nekad, avstängning, Expo-kvitton, djuplänk och logga ut. Verifiera att ingen kund får en annan kunds notis.
- **Övrigt**: ändra meny/lager/pris, öppet/stängt, rabatter, kapacitet, offert, chatt, kundstatistik och återkallat statistiksamtycke. Statistiken är samtyckta appinstallationer/öppningar, inte App Store-/Play-totaler.
- Testa avbrott i nätet och återstart. Produktion ska vara det sista steget.

## 4. Integritet och radering (blockerare före butik)
Kundappen kan initiera en autentiserad och idempotent begäran om kontoradering. Hemsidan har /radera-konto som fungerar utan app. Admin visar begäranden under Drift. **Detta är en mottagningskö, inte ett automatiskt raderingssystem.**
Innan butikspublicering måste ansvarig fastställa behandlingsprocess, rimlig tidsram och rutin för bekräftelse via e-post. Inventera identitetsuppgifter, kontot, varukorg, Rewards, order-/betalningsbevis, chat/offert, produktomröstningar, privata orderlänkar, pushregistreringar, backup och tredjepartssystem. Bevara endast uppgifter som måste bevaras, med dokumenterat ändamål och lagringstid. Verifiera att raderade kunder inte längre kan logga in och att köärendet stängs efter bekräftelse. Ingen automatisk destruktiv databasoperation ingår. Slutför och testa denna process innan godkännande.
Uppdatera integritetspolicyn med appens verkliga datatyper, samtycke, hantering och raderingssida. Ange rätt kontakt och tidsram. Fyll i App Privacy och Data Safety från den verkliga implementationen. Kontoradering krävs också i butiksgranskningen:
- Apple: https://developer.apple.com/support/offering-account-deletion-in-your-app/
- Google Play: https://support.google.com/googleplay/android-developer/answer/13327111

## 5. Butiker (först efter att ovanstående är klart)
Ägaren måste ha Apple Developer och Google Play Console, distributionssätt för adminappen (rekommenderat privat eller ej listat där möjligt), respektive projekt-ID/credentials, logotyp, skärmdumpar, beskrivningar, support-URL, integritets-URL och granskarens testkonto enligt butikens instruktioner. Kontrollera Googles eventuella krav på sluten testning beroende på kontotyp. Native push måste godkännas på riktiga enheter.
Produktionsmiljön ska ha MANILA_DEPLOYMENT_ENV=production, korrekt live-Stripe/HTTPS-webhook och kontrollerade flaggor. Sätt aldrig MANILA_RELEASE_APPROVED=true förrän samtliga testprotokoll och integritetsflödet är godkända av ägaren. Därefter kör build --profile production från varje app med rätt produktionsmiljö, granska signerat bygge och publicera endast efter uttryckligt godkännande. Ingen automatisk EAS-submit är aktiverad.
