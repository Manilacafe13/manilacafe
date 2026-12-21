# Manila Rewards och kundplaner

## Kundresan
Den vanliga menyn, kassan och gästköp behålls. På /rewards kan en inloggad kund se stämplar och upplåsta belöningar. Standardinställning: 100 kr faktiskt betalt produktvärde inkl. moms efter rabatter, exklusive leverans, per betald och slutförd beställning. Fem stämplar ger en utvald Sago (max 60 kr), tio en utvald produkt (max 100 kr). Värden och produktval styrs i admin. Befintliga belöningar behåller sin ursprungliga gräns och produktlista. Ingen kombination med rabattkod eller Manila Solo; leveransvillkoren räknas om efter belöningen. Återbetalda köp räknas inte. Ingen automatisk retroaktiv intjäning.

På /prenumeration och /foretag skickar kunden en icke bindande intresseanmälan. Inga kortuppgifter, ingen debitering. Admin kan följa upp, skriva offert med pris och villkor och markera kundens godkännande. Avtalad betalning hanteras genom befintliga order- och betalningsrutiner; den här versionen skapar inte automatiska Stripe-prenumerationer eller schemalagda ordrar. Avslutade förfrågningar rensas efter 180 dagar.

## Inför publicering/aktivering
- Bygg frontend/admin med deras riktiga låsta beroenden och originalbilder.
- Testa MongoDB på en separat test-replikuppsättning (transaktioner krävs, aldrig produktions-URI):
  `MANILA_REWARDS_TEST_MONGO_URI='...' node --test backend/tests/loyaltyMongo.test.mjs` från repo-roten.
- Testa en Stripe testorder med korrekt belopp, avbruten och utgången session, asynkron betalning, återbetalning och återspelade webbhooks. Befintlig webhook måste ta emot `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` och `charge.refunded`. Ingen ny Stripe-nyckel krävs.
- Kontrollera även att stämpeln kommer exakt en gång när samma betalda order markeras Upphämtad/Levererad och korrigeras när den öppnas igen eller återbetalas.
- Rewards är avstängt som standard. Kontrollera produktmarginalerna, välj godkända produkter i admin och aktivera först efter ovanstående test.
- Bekräfta att företags-/prenumerationsförfrågningar visas i admin och att endast behörig personal kan läsa/ändra dem.
