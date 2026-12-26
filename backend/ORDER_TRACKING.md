# Manila Café — kundspårning och orderaviseringar

## Funktion
- Efter verifierad Stripe-betalning får kunden ett privat spårnings-ID (HMAC-signerad kod, giltig 30 dagar efter bokad/betald ordertid), i bekräftelsevyn och den befintliga orderbekräftelsen.
- Länken använder fragmentet `/sparning#v1.…`; frontend tar bort koden från adressfältet innan React och eventuell analys körs. `POST /api/order/track` är läsning: begränsad svarsmängd, verifierad kod, betald order, rate limit, no-store. Leveransadress, e-post, kundnamn, orderobjekt och Stripe-ID lämnas inte ut.
- Avhämtning: Mandolingatan 13, 421 45 Västra Frölunda. Bekräftelsen visar bokad datum/tid och vägbeskrivning. Kunden informeras när köket markerar ordern klar.
- Leverans: status från befintlig adminworkflow, inte GPS. När personalen sätter På väg skickas e-post. Vid färdig upphämtning/leverans eller avbruten betald order skickas aktuell status. Ingen återbetalning utlovas av aviseringen.
- Statusaviseringarna lagras i samma atomiska statusuppdatering, inklusive loyalty-transaktionen. Köarbetaren läser senaste aktuella händelse, låser den med en tidsbegränsad lease och försöker igen vid fel (max 8 försök). Resend-idempotens per händelse; mail som redan accepterats av leverantören kan inte tas tillbaka. En supersederad status ska inte köas på nytt. Provider-ID visar accepterad sändning, inte att kunden har läst brevet.

## Konfiguration och utrullning
- Befintliga `FRONTEND_URL`, `JWT_SECRET`, `RESEND_API_KEY` och `ORDER_EMAIL_FROM` används; rekommenderat separat stabilt `ORDER_TRACKING_SECRET` (slumpmässig, minst 32 bytes). Om den roteras blir redan utställda länkar ogiltiga. Om separat hemlighet saknas används JWT-hemligheten med domänseparerad HMAC.
- Driftsätt backend och frontend tillsammans först i isolerad testmiljö med testdatabas och Stripe testläge. E-postmottagare ska vara kontrollerad testadress. Produktionsdatabas och kunder får inte användas i test.
- Testa betald avhämtning, klicka komplett kökschecklista och Redo för upphämtning, kontrollera e-post och live-status. Testa sedan leverans med På väg och Levererad, och ett obetalt försök. Verifiera förlorad Resend-anslutning samt återförsök.
- Denna gren aktiverar inget på produktionsmiljön i sig. Appens testkassa skapar ingen order. Kundspårning i appen tar emot den riktiga orderlänken från webbens orderbekräftelse. Pushnotiser och native betalning kräver separat verifierad integration och en riktig app-build.
