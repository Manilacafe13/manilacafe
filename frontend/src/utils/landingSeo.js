export const origin = 'https://www.manilacafe.se'
export const metadata = {
  home: {
    path: '/', title: 'Manila Café | Filippinska maträtter & desserter i Göteborg',
    description: 'Upptäck filippinska maträtter och desserter hos Manila Café i Göteborg. Beställ enkelt online för leverans eller avhämtning. Betala tryggt med kort eller Klarna.'
  },
  business: {
    path: '/foretag', heading: 'Företag & event', title: 'Kontorsfika & företagsevent i Göteborg | Manila Café',
    description: 'Filippinskt fika, desserter och mat till företag, möten och event i Göteborg, Partille och Kungsbacka. Skicka en icke bindande offertförfrågan.',
    text: 'Beställ filippinskt kontorsfika, desserter och mat till möten, företagsevent och arbetsplatser i Göteborg. Vi tar fram ett anpassat förslag efter era önskemål.',
    sections: [
      ['Kontorsfika & möten', 'Filippinska desserter, drycker och fika till arbetsdagen eller nästa möte.'],
      ['Event & företagsbeställningar', 'Mat och sötsaker till personalaktiviteter, kundträffar och andra tillfällen.'],
      ['Återkommande samarbeten', 'Fråga oss om regelbundna företagsleveranser, återförsäljning eller caféautomater.']
    ]
  },
  loyalty: {
    path: '/lojalitetsprogram', heading: 'Lojalitetsprogram', title: 'Lojalitetsprogram & digitalt stämpelkort | Manila Café',
    description: 'Läs hur Manilas digitala stämpelkort fungerar med belöningar vid 5 och 10 stämplar. Se planerade villkor och aktuell status för lojalitetsprogrammet.',
    text: 'Ditt digitala stämpelkort hos Manila Café. När programmet är aktivt kan kvalificerade beställningar låsa upp utvalda belöningar.',
    sections: [
      ['Skapa ett konto', 'Ditt digitala stämpelkort hör till ditt kundkonto.'],
      ['Beställ dina favoriter', 'När programmet är aktivt ger en betald och slutförd kvalificerad beställning en stämpel.'],
      ['Lås upp belöningar', 'Vid 5 och 10 stämplar kan utvalda produkter bli dina belöningar.']
    ]
  }
}
export const imageUrl = origin + '/header_img.png'
export const imageAlt = 'Manila Café – filippinska desserter i Göteborg'
export function landingSchema(key) {
  const page = metadata[key]
  if (!page || key === 'home') return null
  const url = origin + page.path
  const schema = {
    '@context': 'https://schema.org', '@type': 'WebPage', '@id': url+'#webpage',
    url, name: page.title, description: page.description, inLanguage: 'sv-SE',
    isPartOf: {'@id': origin+'/#website'}, about: {'@id': origin+'/#business'}
  }
  if(key === 'business') schema.mainEntity = {
    '@type': 'Service', name: 'Kontorsfika och företagsbeställningar', description: page.description,
    provider: {'@id': origin+'/#business'},
    areaServed: ['Göteborg','Partille','Kungsbacka'].map(name=>({'@type':'City',name}))
  }
  return schema
}
