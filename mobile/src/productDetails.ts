type ProductDetails = { ingredients:string; allergens:string; extra?:string; portion:{quantity?:string;contents:string;serving?:string;preparation?:string} };

// Ported from the storefront's FoodItem.jsx. Keep in sync with current recipes.
const normalizeProductName = (value = '') =>
    String(value).trim().toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')

const productDetails: Record<string, ProductDetails> = {
    // MATRÄTTER
    'sinigang med räkor': {
        ingredients: 'Räkor, sinigang-buljong, grönsaker och ris.',
        allergens: 'Innehåller KRÄFTDJUR (räkor). Övriga allergener i sinigang-mix och buljong måste kontrolleras mot de produkter som används.',
        extra: 'Syrlig filippinsk soppa som serveras med ris.',
        portion: { quantity: '5 stora räkor', contents: 'En portion sinigang med fem stora räkor, grönsaker, buljong och ris.', serving: 'Om rätten levereras kyld: förvara kallt och värm tills allt är ordentligt genomvarmt.' }
    },
    'chicken adobo': {
        ingredients: 'Kyckling, soja, vinäger, vitlök, lagerblad, svartpeppar och ris.',
        allergens: 'Innehåller SOJA. Kan innehålla VETE (gluten), beroende på vilken soja som används; kontrollera förpackningen.',
        extra: 'Filippinsk kycklingadobo i smakrik sås med ris.',
        portion: { quantity: '4 kycklingklubbor', contents: 'Fyra kycklingklubbor med adobosås och ris.', serving: 'Om rätten behöver värmas: värm kyckling och ris tills de är ordentligt genomvarma.' }
    },
    pancit: {
        ingredients: 'Nudlar, räkor, grönsaker, vitlök, lök och sojabaserad sås med kryddor.',
        allergens: 'Innehåller KRÄFTDJUR (räkor) och SOJA. VETE (gluten) kan ingå i nudlar eller soja; kontrollera produkternas innehåll.',
        extra: 'Filippinska wokade nudlar med räkor och grönsaker.',
        portion: { quantity: '5 medelstora räkor', contents: 'En portion wokade nudlar med fem räkor, grönsaker och sås.', serving: 'Värm vid behov tills rätten är ordentligt genomvarm.' }
    },

    // DESSERTER
    'mango float': {
        ingredients: 'Mango, grädde, sötad kondenserad mjölk, färskost (Philadelphia) och grahamskex.',
        allergens: 'Innehåller MJÖLK och VETE (gluten). Kontrollera grahamskexens och färskostens förpackningar för övriga allergener.',
        extra: 'Kall dessert med lager av mango, kräm och kex.',
        portion: { contents: 'En portion Mango Float med mango, krämig fyllning och grahamskex.', serving: 'Serveras kyld. Förvara i kylskåp fram till servering.' }
    },
    'apple crisp float': {
        ingredients: 'Äpple, sötad kondenserad mjölk, grädde, färskost, kex, kanel och karamelliserat äpple.',
        allergens: 'Innehåller MJÖLK. Kexen kan innehålla VETE (gluten); kontrollera förpackningarna.',
        extra: 'Kyld äppeldessert med krämiga lager och kanel.',
        portion: { contents: 'En portion Apple Crisp Float med äpple, kanel, kex och krämiga lager.', serving: 'Serveras kyld och förvaras i kylskåp.' }
    },
    'ube cake': {
        ingredients: 'Gräddfil, socker, kokosflingor, grahamskex, kokosgrädde, ube-sylt, färskost (Philadelphia), smör och salt.',
        allergens: 'Innehåller MJÖLK och VETE (gluten). Kontrollera även grahamskex, ube-sylt och övriga förpackningar.',
        extra: 'Kylskåpsdessert med ube och kokos.',
        portion: { contents: 'En portion Ube Cake med krämiga lager av ube och kokos.', serving: 'Serveras kyld och förvaras i kylskåp.' }
    },
    'fruit cup': {
        ingredients: 'Fruktcocktail, ost (Eden cheese), nata de coco, kokoskött, kokosgelé och sötad kondenserad mjölk.',
        allergens: 'Innehåller MJÖLK. Kontrollera fruktcocktail, kokosgelé och övriga förpackade ingredienser.',
        extra: 'Fruktbägare med filippinska tillbehör. Geléns innehåll bör kontrolleras mot aktuell förpackning.',
        portion: { contents: 'En bägare fruktblandning med kokos, ost och kondenserad mjölk.', serving: 'Serveras väl kyld och förvaras i kylskåp.' }
    },
    'golden turon & ube ice cream': {
        ingredients: 'Banan, vårrulleark, socker och ube-glass.',
        allergens: 'Vårrulleark kan innehålla VETE (gluten) och ube-glass kan innehålla MJÖLK. Bekräfta exakta allergener mot aktuella förpackningar.',
        extra: 'Krispig filippinsk turon med ube-glass.',
        // Antalet rullar har varierat i tidigare uppgifter och ska verifieras innan publicering.
        portion: { contents: 'En portion krispiga turonrullar med bananfyllning, serverade med ube-glass.', serving: 'Värm vid behov turon separat. Glassen bör hållas fryst fram till servering.' }
    },
    'biscoff cinnamon banana float': {
        ingredients: 'Banan, sötad kondenserad mjölk, grädde, färskost, Biscoff-kex och kanel.',
        allergens: 'Innehåller MJÖLK och VETE (gluten). Biscoff-kex innehåller även SOJA; kontrollera aktuell förpackning.',
        extra: 'Krämig banandessert med Biscoff och kanel.',
        portion: { contents: 'En portion Banana Float med banan, Biscoff-kex, kanel och kräm.', serving: 'Serveras kyld och förvaras i kylskåp.' }
    },

    // TAHO
    taho: {
        ingredients: 'Silkestofu, sagopärlor och söt sirap.',
        allergens: 'Innehåller SOJA. Kontrollera även sirapens ingredienser.',
        extra: 'Klassisk filippinsk taho.',
        portion: { contents: 'En portion mjuk tofu med sagopärlor och sirap.', serving: 'Serveras enligt aktuell serveringsinformation. Kontakta oss om förvaring vid senare konsumtion.' }
    },
    'strawberry taho': {
        ingredients: 'Silkestofu, sagopärlor och jordgubbssirap.',
        allergens: 'Innehåller SOJA. Kontrollera jordgubbssirapens ingredienser.',
        extra: 'Taho med jordgubbssmak.',
        portion: { contents: 'En portion silkeslen tofu, sagopärlor och jordgubbssirap.', serving: 'Serveras enligt aktuell serveringsinformation.' }
    },
    'apple taho': {
        ingredients: 'Silkestofu, sagopärlor och äppelsirap.',
        allergens: 'Innehåller SOJA. Kontrollera äppelsirapens ingredienser.',
        extra: 'Taho med äppelsmak.',
        portion: { contents: 'En portion silkeslen tofu, sagopärlor och äppelsirap.', serving: 'Serveras enligt aktuell serveringsinformation.' }
    },

    // HALO-HALO OCH SAGO
    'halo-halo': {
        ingredients: 'Krossad is, sötad mjölk, gelé, sötade bönor, nata de coco, majs, corn flakes och ube-glass.',
        allergens: 'Innehåller MJÖLK om mjölk och ube-glass används enligt receptet. Kontrollera gelé, glass och samtliga övriga tillbehör för ytterligare allergener.',
        extra: 'Filippinsk isdessert med flera tillbehör.',
        portion: { contents: 'En portion krossad is med mjölk, frukt, gelé, bönor, majs och ube-glass.', serving: 'Serveras kall och bör avnjutas direkt efter tillredning.' }
    },
    'mango sago': {
        ingredients: 'Mango, sagopärlor (tapioka), kokosmjölk och sötad kondenserad mjölk.',
        allergens: 'Innehåller MJÖLK. Kontrollera övriga ingrediensförpackningar.',
        extra: 'Krämig dessert med mango och sagopärlor.',
        portion: { contents: 'En portion Mango Sago med mango, tapiokapärlor och krämig mjölk- och kokosblandning.', serving: 'Serveras väl kyld och förvaras i kylskåp.' }
    },
    'choco sago': {
        ingredients: 'Mjölk, vispgrädde, kakao, mörk choklad, sagopärlor (tapioka), sötad kondenserad mjölk, browniebitar och chokladsås.',
        allergens: 'Innehåller MJÖLK. Brownie och choklad kan innehålla VETE (gluten), ÄGG och SOJA; dessa måste kontrolleras mot använda produkter.',
        extra: 'Krämig chokladdessert med sago och browniebitar.',
        portion: { contents: 'En portion Choco Sago med sagopärlor, chokladkräm, browniebitar och chokladsås.', serving: 'Serveras väl kyld och förvaras i kylskåp.' }
    },
    'strawberry sago': {
        ingredients: 'Mjölk, jordgubbar, sagopärlor (tapioka) och sötad kondenserad mjölk.',
        allergens: 'Innehåller MJÖLK. Kontrollera övriga ingrediensförpackningar.',
        extra: 'Krämig jordgubbsdessert med sagopärlor.',
        portion: { contents: 'En portion Strawberry Sago med jordgubbar, sagopärlor och krämig mjölkblandning.', serving: 'Serveras väl kyld och förvaras i kylskåp.' }
    },
    'ube sago': {
        ingredients: 'Mjölk, ube (lila jams), ube-extrakt, sagopärlor (tapioka) och sötad kondenserad mjölk.',
        allergens: 'Innehåller MJÖLK. Kontrollera ube-extrakt och övriga ingrediensförpackningar.',
        extra: 'Krämig dessert med ube och sagopärlor.',
        portion: { contents: 'En portion Ube Sago med sagopärlor och krämig ubeblandning.', serving: 'Serveras väl kyld och förvaras i kylskåp.' }
    },

    // BRÖD
    pandesal: {
        // Fullständigt recept saknas i underlaget. Visa inte en påhittad ingredienslista.
        ingredients: 'Fullständig ingredienslista behöver bekräftas mot aktuellt recept.',
        allergens: 'Allergenuppgifter behöver bekräftas innan beställning. Kontakta oss för fullständig information.',
        extra: 'Klassiskt filippinskt bröd.',
        portion: { quantity: '3 stycken', contents: 'Tre klassiska pandesal.', serving: 'Värm gärna lätt före servering.' }
    },
    'ube pandesal': {
        ingredients: 'Vetemjöl, mjölk, jäst, socker, olja, ägg, salt, ube-extrakt, ströbröd, ube-fyllning och ost.',
        allergens: 'Innehåller VETE (gluten), MJÖLK och ÄGG. Kontrollera ost, ube-fyllning, ströbröd och ube-extrakt för ytterligare allergener.',
        extra: 'Mjuka ube-bröd med fyllning.',
        portion: { quantity: '3 stycken', contents: 'Tre mjuka Ube Pandesal med ube- och ostfyllning.', serving: 'Värm gärna kort före servering.', preparation: 'Tillagas färska; beställningen kan kräva extra förberedelsetid.' }
    },

    // DRYCKER
    'ube caramel latte': {
        ingredients: 'Espresso, laktosfri mjölk, ube, karamellsås och is.',
        allergens: 'Innehåller MJÖLK (mjölkprotein), även om mjölken är laktosfri. Kontrollera ube- och karamellprodukternas innehåll.',
        extra: 'Kall kaffedryck med ube och karamell.',
        portion: { contents: 'En Ube Caramel Latte med espresso, mjölk, ube, karamell och is.', serving: 'Serveras kall. Is kan smälta under leverans.' }
    },
    'passion paradise': {
        ingredients: 'Passionsfrukt och is. Fullständigt recept behöver bekräftas.',
        allergens: 'Fullständig allergeninformation behöver bekräftas mot aktuellt recept. Kontakta oss före beställning vid allergi.',
        extra: 'Tropisk passionsfruktsdryck.',
        portion: { contents: 'En portion Passion Paradise, serverad kall.', serving: 'Serveras kyld. Is kan smälta under leverans.' }
    },
    'strawberry biscoff bliss': {
        ingredients: 'Jordgubbar och Biscoff-kex. Övriga ingredienser behöver bekräftas mot receptet.',
        allergens: 'Biscoff-kex innehåller VETE (gluten) och SOJA. Eventuell MJÖLK och ytterligare allergener behöver kontrolleras mot hela receptet.',
        extra: 'Krämig jordgubbsdryck med Biscoff.',
        portion: { contents: 'En portion Strawberry Biscoff Bliss med jordgubbs- och Biscoffsmak.', serving: 'Serveras kall.' }
    },
    'mango pineapple sunshine': {
        ingredients: 'Mango, ananas och is. Fullständigt recept behöver bekräftas.',
        allergens: 'Fullständig allergeninformation behöver bekräftas mot aktuellt recept. Kontakta oss före beställning vid allergi.',
        extra: 'Tropisk dryck med mango och ananas.',
        portion: { contents: 'En portion Mango Pineapple Sunshine med mango- och ananassmak.', serving: 'Serveras kyld. Is kan smälta under leverans.' }
    },
    'ube caramel twirl': {
        ingredients: 'Mjölk, ube, karamellsås och is.',
        allergens: 'Innehåller MJÖLK. Kontrollera ubeproduktens och karamellsåsens förpackningar för ytterligare allergener.',
        extra: 'Kall, kaffefri dryck med ube och karamell.',
        portion: { contents: 'En Ube Caramel Twirl med mjölk, ube, karamell och is.', serving: 'Serveras kall. Is kan smälta under leverans.' }
    }
}

// Alternativa namn i admin ska visa samma information.
const productAliases = {
    'siningang med räkor': 'sinigang med räkor',
    'ube pandesal med ost': 'ube pandesal',
    'passion fruit': 'passion paradise',
    'strawberry biscoff shake': 'strawberry biscoff bliss',
    'mango pinapple sun': 'mango pineapple sunshine'
}

// Fallback gör att även nytillagda produkter får båda sektionerna,
// utan att okända ingredienser/allergener anges som fakta.
export const getProductDetails = (name: string): ProductDetails => {
    const normalized = normalizeProductName(name)
    const alias = Object.entries(productAliases).find(([name]) => normalizeProductName(name) === normalized)?.[1]
    const key = normalizeProductName(alias || normalized)
    const matched = Object.entries(productDetails).find(([name]) => normalizeProductName(name) === key)?.[1]
    return matched || {
        ingredients: 'Fullständig ingredienslista behöver bekräftas. Kontakta oss före beställning.',
        allergens: 'Allergeninformation behöver bekräftas mot aktuellt recept. Kontakta oss före beställning vid allergi.',
        extra: 'Vi hjälper dig gärna med mer information om produkten.',
        portion: {
            contents: `En portion ${String(name || 'av produkten')} enligt aktuell meny. Exakt mängd behöver bekräftas.`,
            serving: 'Kontakta oss för serverings- och förvaringsråd.'
        }
    }
}

