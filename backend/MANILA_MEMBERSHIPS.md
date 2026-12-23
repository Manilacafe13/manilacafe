# Manila Rewards och Manila Business

## Kundresan
Den vanliga menyn, kassan och gästköp behålls. På /rewards kan en inloggad kund se stämplar och upplåsta belöningar. Standardinställning: 100 kr faktiskt betalt produktvärde inkl. moms efter rabatter, exklusive leverans, per betald och slutförd beställning. Fem stämplar ger en adminvald produkt (standard max 60 kr), tio en adminvald produkt (standard max 100 kr). Både produktval och belöningsvärden styrs fritt i admin inom respektive prisgräns. Befintliga belöningar behåller sin ursprungliga gräns och produktlista. Ingen kombination med rabattkod eller Manila Solo; leveransvillkoren räknas om efter belöningen. Återbetalda köp räknas inte. Historiska order läses in från Mongoose via en uttrycklig engångsgenomgång i admin; nya order räknas automatiskt.

På /foretag skickar företag en icke bindande offertförfrågan. Privata vecko- och månadsplaner är pausade: länkarna visas inte, /prenumeration leder till menyn, API:t avvisar prenumerationsförfrågningar och admin visar endast företag. Befintlig modell/normalisering och versionshistorik bevaras för framtiden. Inga kortuppgifter, ingen debitering. Admin kan följa upp, skriva offert med pris och villkor och markera kundens godkännande. Avtalad betalning hanteras genom befintliga order- och betalningsrutiner; den här versionen skapar inte automatiska Stripe-prenumerationer eller schemalagda ordrar. Avslutade förfrågningar rensas efter 180 dagar.

## Inför publicering/aktivering
- Bygg frontend/admin med deras riktiga låsta beroenden och originalbilder.
- Testa MongoDB på en separat test-replikuppsättning (transaktioner krävs, aldrig produktions-URI):
  `MANILA_REWARDS_TEST_MONGO_URI='...' node --test backend/tests/loyaltyMongo.test.mjs` från repo-roten.
- Testa en Stripe testorder med korrekt belopp, avbruten och utgången session, asynkron betalning, återbetalning och återspelade webbhooks. Befintlig webhook måste ta emot `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` och `charge.refunded`. Ingen ny Stripe-nyckel krävs.
- Kontrollera även att stämpeln kommer exakt en gång när samma betalda order markeras Upphämtad/Levererad och korrigeras när den öppnas igen eller återbetalas.
- Rewards är avstängt som standard. Kontrollera produktmarginalerna, välj godkända produkter i admin och aktivera först efter ovanstående test.
- Bekräfta att företagsförfrågningar visas i admin och privata kundplaner avvisas och att endast behörig personal kan läsa/ändra dem.


## Historiska beställningar
1. I Admin → Manila Rewards: välj valfria menyprodukter för båda nivåerna och spara. Rewards kan vara avstängt.
2. Välj Förhandsgranska historik. Antalet visar möjliga äldre betalade och slutförda kontokopplade order som ännu saknar Rewards-konfiguration.
3. Välj Räkna tidigare beställningar. Servern verifierar bevarat produktvärde inkl. moms efter rabatter, exklusive leverans, och kontrollerar den gamla Stripe-betalningen med endast läsoperationer (samma Stripe-miljö som köpet). Kända återbetalningar och osäkra underlag räknas inte. Gästköp matchas inte på e-post.
4. Rapporten visar importerade stämplar, köp under minimibelopp, återbetalda köp, order-ID:n som behöver granskas och redan hanterade/ändrade order. Historiken kan köras om utan dubbla belöningar; tidigare order som slutförs senare kan då räknas.
5. Här används dagens sparade belöningsregler för de äldre köpen. Importen ändrar inte betalda belopp, moms, lager eller Stripe. För äldre order med endast Checkout-session sparas verifierat PaymentIntent-ID så att samma betalning inte kan räknas två gånger och framtida återbetalningar alltid kan kopplas till ordern. Mongoose-transaktioner, orderns stämpelstatus, ledger och unika belöningsindex hindrar dubbla belöningar. Reserverade och använda belöningar hanteras som i ordinarie flöde.
6. Aktivera först efter godkända riktiga MongoDB- och Stripe-tester. Kontrollera även att Stripe-webhooken tar emot charge.refunded så att historiska stämplar korrigeras om köpet senare återbetalas.

## Automatisk kontroll före aktivering i produktion
När admin försöker aktivera Rewards med riktiga livebetalningar kontrollerar servern först att Stripe live och webhook-signering är konfigurerade, att en MongoDB-transaktion kan genomföras och att den aktiva live-webhooken på den aktuella API-adressen tar emot de fem nödvändiga händelserna. Kontroll av webhook-endpoints är endast läsning; inga debiteringar eller ändringar av Stripe-konfiguration görs. Vid fel förblir aktuell sparad inställning oförändrad. Render-adressen identifieras genom RENDER_EXTERNAL_URL (alternativt uttrycklig MANILA_PUBLIC_API_URL). Detta verifierar händelseurvalet men inte att den faktiska produktionssigneringsnyckeln matchar endpointen; gör vid behov en av kontoinnehavaren godkänd produktionskontroll. Isolerad testmiljö använder Stripe CLI:s temporära signerade webhook.
