/**
 * Property copy for the seeded projects.
 *
 * Written the way an estate agent would write it — no lorem ipsum, no filler.
 * Each main description exists in three tones so the Copy screen has something
 * real to switch between.
 */

export interface SeedCopy {
  standard: string;
  premium: string;
  lifestyle: string;
  short: string;
  highlights: string;
  portal: string;
  socialCaptions: string;
  email: string;
  agentNotes: string;
  /** 2-3 sentences about the area, for the brochure's location page. */
  location?: string;
}

export const WREN_STREET_COPY: SeedCopy = {
  standard: `A three-bedroom Victorian townhouse arranged over four floors on a quiet street in Bloomsbury, WC1X.

The ground floor opens into a double reception room with the original cornicing and two cast-iron fireplaces intact. To the rear, a recently renovated kitchen runs the full width of the house and opens onto a south-facing garden of around 40 feet.

Upstairs there are three double bedrooms and two bathrooms, including a principal suite occupying the whole of the second floor. The lower ground floor is currently used as a study but would take a fourth bedroom without alteration.

Wren Street sits between King's Cross and Farringdon, with the Elizabeth line, Thameslink and six Underground lines within a fifteen-minute walk.`,

  premium: `An exceptionally well-proportioned Victorian townhouse of some 1,420 square feet, quietly positioned on one of Bloomsbury's most sought-after residential streets.

Arranged over four floors, the house retains its original cornicing, shutters and two cast-iron fireplaces, complemented by a full-width kitchen of considerable quality opening directly onto a south-facing garden.

The principal bedroom suite occupies the entire second floor. Two further double bedrooms and a family bathroom complete the accommodation, with a lower ground floor study offering scope for a fourth bedroom.

A rare opportunity to acquire a substantially renovated period house within immediate reach of King's Cross, Farringdon and the Elizabeth line.`,

  lifestyle: `Mornings here start in the kitchen at the back of the house, where the doors fold open onto the garden and the light comes in from the south all day.

It's a proper Bloomsbury townhouse — four floors, original fireplaces, shutters that still work — but the parts that matter have been brought up to date. The kitchen runs the full width. The top floor is entirely yours.

Wren Street itself is quiet, which is the surprising part. You are ten minutes from King's Cross and the Elizabeth line, and yet the loudest thing on a Sunday is the café on the corner.

Three bedrooms, two bathrooms, a garden that catches the sun, and the whole of central London on your doorstep.`,

  short: `Three-bedroom Victorian townhouse over four floors in Bloomsbury, with a full-width renovated kitchen, south-facing garden and a principal suite on the second floor. Ten minutes from King's Cross.`,

  highlights: `• Victorian townhouse arranged over four floors
• Three double bedrooms, two bathrooms
• Full-width renovated kitchen
• South-facing garden of approximately 40 feet
• Principal suite occupying the entire second floor
• Original cornicing, shutters and two cast-iron fireplaces
• Lower ground floor study, suitable as a fourth bedroom
• Within fifteen minutes' walk of King's Cross and Farringdon`,

  portal: `VICTORIAN TOWNHOUSE — BLOOMSBURY WC1X — £1,250,000

3 bedrooms | 2 bathrooms | 1,420 sq ft | Freehold

A three-bedroom Victorian townhouse arranged over four floors, offering 1,420 sq ft of accommodation on a quiet Bloomsbury street. Comprising double reception room, full-width renovated kitchen with garden access, three double bedrooms, two bathrooms and a lower ground floor study.

South-facing garden of approximately 40 feet. Original period features retained throughout.

Council tax band F. EPC rating D.

Viewing strictly by appointment.`,

  socialCaptions: `New to market — 14 Wren Street, WC1X.

Four floors, three bedrooms and a kitchen that runs the full width of the house, opening onto a south-facing garden. Ten minutes from King's Cross.

£1,250,000 — Freehold. DM to arrange a viewing.

#BloomsburyProperty #LondonTownhouse #NewToMarket #WC1`,

  email: `Subject: New instruction — 14 Wren Street, Bloomsbury WC1X

Hello,

We have just taken instruction on a three-bedroom Victorian townhouse on Wren Street, WC1X, and I thought of your search.

The house is arranged over four floors and extends to around 1,420 sq ft. The kitchen has recently been renovated and runs the full width of the property, opening onto a south-facing garden of approximately 40 feet. The principal bedroom suite takes the whole of the second floor.

Guide price is £1,250,000, freehold.

Viewings begin on Saturday. Would you like me to put you down for a slot?

Best regards`,

  agentNotes: `Vendor is chain-free and has already had an offer accepted on a property in Hertfordshire — proceedable and motivated, but not distressed. Would prefer a completion before the end of the quarter.

Garden was re-landscaped two summers ago; the receipts are with the file. Boiler serviced in March.

Do not photograph the neighbouring extension works to the east — scaffolding due to come down before the first open house.`,
};

export const HARBOUR_LOFTS_COPY: SeedCopy = {
  standard: `A two-bedroom apartment on the fourth floor of Harbour Lofts, a converted warehouse in Bristol's Floating Harbour.

The main living space is open-plan, with exposed brick, original steel columns and windows running almost the full height of the wall. The kitchen is fitted along one side with integrated appliances and a breakfast bar.

Both bedrooms are doubles; the principal has an en suite shower room, and there is a separate family bathroom. Secure allocated parking is included.

Harbour Lofts sits directly on the water, five minutes from Wapping Wharf and fifteen from Temple Meads.`,

  premium: `A distinguished two-bedroom warehouse conversion on the fourth floor of Harbour Lofts, one of the most recognisable buildings on Bristol's Floating Harbour.

The apartment is characterised by its volume: exposed brickwork, original steel columns and full-height glazing giving uninterrupted views across the water.

The open-plan living space is served by a well-appointed kitchen with integrated appliances. The principal bedroom benefits from an en suite shower room, with a second double bedroom and family bathroom completing the accommodation.

Secure allocated parking. Offered chain-free.`,

  lifestyle: `The water is right there. Not "near the water" — the windows look straight out at it, and the light coming off the harbour changes the whole flat through the day.

It's a proper warehouse conversion: brick you can touch, steel columns left where they were, ceilings high enough that the space feels twice its footprint.

The kitchen runs along one wall so the rest is yours to arrange. Two double bedrooms, the main one with its own shower room.

Wapping Wharf is a five-minute walk for coffee and dinner. Temple Meads is fifteen if you need to be in London by nine.`,

  short: `Two-bedroom fourth-floor warehouse conversion on Bristol's Floating Harbour, with exposed brick, original steel columns, full-height windows and secure parking. Five minutes from Wapping Wharf.`,

  highlights: `• Fourth-floor warehouse conversion
• Two double bedrooms, en suite to principal
• Open-plan living space with full-height glazing
• Exposed brickwork and original steel columns
• Integrated kitchen with breakfast bar
• Secure allocated parking
• Direct Floating Harbour position
• Fifteen minutes from Bristol Temple Meads`,

  portal: `WAREHOUSE CONVERSION — FLOATING HARBOUR BS1 — £395,000

2 bedrooms | 2 bathrooms | 780 sq ft | Leasehold

A two-bedroom fourth-floor apartment in a converted warehouse on Bristol's Floating Harbour. Open-plan living space with exposed brick, original steel columns and full-height windows. Integrated kitchen, en suite to principal bedroom, separate family bathroom.

Secure allocated parking included. 112 years remaining on the lease. Service charge £1,840 per annum.

Council tax band C. EPC rating C.`,

  socialCaptions: `On the water in BS1.

Fourth-floor warehouse conversion on the Floating Harbour — exposed brick, original steel, and windows that go almost floor to ceiling.

Two bedrooms, secure parking, five minutes from Wapping Wharf.

£395,000. Link in bio.

#BristolProperty #FloatingHarbour #WarehouseConversion #BS1`,

  email: `Subject: Two-bedroom warehouse conversion — Floating Harbour, BS1

Hello,

A two-bedroom apartment has just come to market at Harbour Lofts on the Floating Harbour, and it matches what you described.

Fourth floor, 780 sq ft, open-plan with exposed brick and original steel columns. Full-height windows facing the water. En suite to the principal bedroom and secure allocated parking included.

£395,000, leasehold with 112 years remaining, and the vendor is chain-free.

Shall I arrange a viewing this week?

Best regards`,

  agentNotes: `Lift in the north core was replaced last year — mention it, previous buyers asked.

Service charge is on the higher side for the building; the sinking fund is healthy and the last accounts are in the file if anyone pushes.

Best photographs are late afternoon when the sun comes off the water. Morning shots look flat.`,
};

export const ELMFIELD_COPY: SeedCopy = {
  standard: `A four-bedroom semi-detached house on Elmfield Road, one of the quieter residential streets in Didsbury.

The ground floor has been opened up at the rear to create a kitchen and family room running the full width of the house, with bi-fold doors onto the garden. A separate front sitting room has been kept intact.

There are four bedrooms across the first and second floors, along with a family bathroom and an en suite to the principal bedroom. The loft conversion is fully building-regulation compliant.

The garden is west-facing and approximately 60 feet. Off-street parking for two cars.`,

  premium: `A substantial four-bedroom semi-detached residence extending to some 1,850 square feet, occupying a generous plot on one of Didsbury's most desirable residential roads.

The property has been thoughtfully extended and reconfigured, with a full-width kitchen and family room to the rear opening onto a west-facing garden of approximately 60 feet.

Accommodation is arranged over three floors, comprising four bedrooms, an en suite to the principal bedroom and a family bathroom, together with a formal sitting room retained to the front.

Off-street parking for two vehicles. Catchment for a number of highly regarded schools.`,

  lifestyle: `The back of this house is where everything happens. The wall came down, the bi-folds went in, and now the kitchen, the table and the garden are all one space when the weather allows.

The front room stayed as it was — a door you can close when the rest of the house is loud.

Four bedrooms, so there is room for people to stay. The top floor conversion is properly done, not a loft with a ladder.

West-facing garden, sixty feet of it, which means the sun is still there at seven. Didsbury village is a ten-minute walk.`,

  short: `Extended four-bedroom semi-detached house in Didsbury with a full-width kitchen and family room, west-facing 60ft garden, loft conversion and off-street parking for two.`,

  highlights: `• Four bedrooms across three floors
• Full-width kitchen and family room with bi-fold doors
• Separate formal sitting room
• En suite to principal bedroom
• Building-regulation compliant loft conversion
• West-facing garden of approximately 60 feet
• Off-street parking for two cars
• Ten minutes from Didsbury village`,

  portal: `SEMI-DETACHED HOUSE — DIDSBURY M20 — £625,000

4 bedrooms | 2 bathrooms | 1,850 sq ft | Freehold

An extended four-bedroom semi-detached house arranged over three floors. Full-width kitchen and family room to the rear with bi-fold doors to a west-facing garden of approximately 60 feet. Formal sitting room to the front. En suite to principal bedroom plus family bathroom.

Off-street parking for two vehicles. Loft conversion certified under building regulations.

Council tax band E. EPC rating C.`,

  socialCaptions: `Extended, finished, and ready — Elmfield Road, M20.

Four bedrooms, a kitchen and family room across the full width of the house, and sixty feet of west-facing garden that holds the sun until evening.

£625,000. Ten minutes from Didsbury village.

#DidsburyProperty #ManchesterHomes #M20 #FamilyHome`,

  email: `Subject: Four-bedroom extended house — Elmfield Road, Didsbury

Hello,

Elmfield Road has come up, and given what you said about needing the fourth bedroom I wanted you to see it early.

Extended semi, 1,850 sq ft over three floors. The rear has been opened into a full-width kitchen and family room with bi-folds onto a west-facing garden of about sixty feet. Loft conversion is properly certified.

£625,000, freehold. Off-street parking for two.

I have viewings from Thursday. Would either evening suit?

Best regards`,

  agentNotes: `Two of the interior photographs came back underexposed and one was shot at too low a resolution — flag for re-shoot before this goes live.

Vendors are relocating for work with a fixed date, so there is genuine urgency here. They have asked that viewings avoid weekday mornings.

Boundary to the west is shared; the fence is the neighbour's responsibility and there is a note on the title.`,
};

export const OLD_DAIRY_COPY: SeedCopy = {
  standard: `A converted stone dairy on the edge of a village outside Chipping Norton, offering three bedrooms and approximately 1,610 square feet.

The conversion has kept the original openings and much of the exposed stonework, with a vaulted living room at the centre of the plan and a kitchen leading to a paved courtyard.

Three bedrooms are arranged on the ground floor, with the principal opening directly onto the garden. There are two bathrooms.

The property sits in around a third of an acre with parking for several cars and open countryside beyond the boundary.`,

  premium: `A characterful stone dairy conversion set in approximately one third of an acre on the fringe of a well-regarded Oxfordshire village.

The conversion has been handled with restraint: original openings retained, stonework left exposed, and a vaulted living room forming the heart of the accommodation.

Three ground-floor bedrooms include a principal with direct garden access, served by two bathrooms. The kitchen opens to a private paved courtyard.

Extensive parking, mature grounds and uninterrupted countryside views to the rear.`,

  lifestyle: `It was a dairy, and it still looks like one from the lane — stone walls, the original openings, nothing pretending to be a new-build.

Inside, the living room goes all the way up to the roof. The kitchen opens onto a courtyard that gets the sun from lunchtime onwards.

All three bedrooms are on the ground floor, and the main one opens straight out to the garden, which is roughly a third of an acre with fields behind it.

Chipping Norton is a short drive for the weekly shop. Otherwise it is quiet, and that is rather the point.`,

  short: `Three-bedroom stone dairy conversion near Chipping Norton, with a vaulted living room, exposed stonework, private courtyard and a third of an acre backing onto open countryside.`,

  highlights: `• Converted stone dairy of approximately 1,610 sq ft
• Vaulted central living room
• Three ground-floor bedrooms, two bathrooms
• Principal bedroom with direct garden access
• Private paved courtyard off the kitchen
• Grounds of approximately one third of an acre
• Parking for several vehicles
• Open countryside beyond the rear boundary`,

  portal: `BARN CONVERSION — CHIPPING NORTON OX7 — £780,000

3 bedrooms | 2 bathrooms | 1,610 sq ft | Freehold

A converted stone dairy on the edge of a village outside Chipping Norton, extending to approximately 1,610 sq ft in grounds of around a third of an acre.

Vaulted living room, kitchen opening to a private courtyard, three ground-floor bedrooms and two bathrooms. Original stonework and openings retained.

Parking for several vehicles. Open countryside to the rear.

Council tax band F. EPC rating E.`,

  socialCaptions: `A dairy, converted properly.

Stone walls, original openings, and a living room that goes all the way up to the roof. Three bedrooms, all on the ground floor. A third of an acre with fields behind.

£780,000 — near Chipping Norton, OX7.

#OxfordshireProperty #BarnConversion #CotswoldHomes #CountryLiving`,

  email: `Subject: Stone dairy conversion — near Chipping Norton, OX7

Hello,

Something a little different has come to us: a converted stone dairy on the edge of a village outside Chipping Norton.

Around 1,610 sq ft, three ground-floor bedrooms, and a vaulted living room at the centre. The kitchen opens onto a private courtyard, and the grounds run to roughly a third of an acre with open countryside behind.

Guide price £780,000, freehold.

It is not yet live on the portals. Would you like a look before it is?

Best regards`,

  agentNotes: `Still a draft — we are waiting on the EPC and the vendor has not confirmed the guide price in writing. Do not publish.

Access track is shared with the farm; rights of way are documented but worth raising early rather than late.

Photography so far is exterior only. We need interiors, and the courtyard shot has to be after midday for the light.`,
};

export const SOVEREIGN_QUAY_COPY: SeedCopy = {
  standard: `A two-bedroom apartment available to rent in Sovereign Quay, a modern development in Cardiff Bay.

The living space is open-plan with a fitted kitchen and a balcony facing the water. Both bedrooms are doubles, the principal with an en suite shower room, and there is a separate bathroom.

The apartment is offered furnished, with an allocated parking space and use of the residents' gym.

Available immediately on a twelve-month assured shorthold tenancy.`,

  premium: `A well-presented two-bedroom apartment in one of Cardiff Bay's better-regarded modern developments, available to rent furnished and immediately.

The open-plan reception and kitchen benefit from a private balcony with water views. The principal bedroom is served by an en suite shower room, with a second double bedroom and separate family bathroom.

Allocated parking and residents' gym access included. Twelve-month assured shorthold tenancy.`,

  lifestyle: `Coffee on the balcony, water in front of you, and the city ten minutes behind.

Two double bedrooms, one with its own shower room. Open-plan living, so the kitchen is part of the room rather than shut away from it.

It comes furnished, there is a parking space with your name on it, and a gym downstairs you will genuinely use because it is downstairs.

Available now, twelve months, Cardiff Bay.`,

  short: `Two-bedroom furnished apartment to rent in Cardiff Bay, with a water-facing balcony, en suite to the principal bedroom, allocated parking and residents' gym. Available immediately.`,

  highlights: `• Two double bedrooms, en suite to principal
• Open-plan living and kitchen
• Private balcony with water views
• Offered furnished
• Allocated parking space
• Residents' gym access
• Twelve-month assured shorthold tenancy
• Available immediately`,

  portal: `APARTMENT TO RENT — CARDIFF BAY CF10 — £1,450 PCM

2 bedrooms | 2 bathrooms | 690 sq ft | Furnished

A two-bedroom furnished apartment in Sovereign Quay, Cardiff Bay. Open-plan living and kitchen with private water-facing balcony. En suite to principal bedroom plus separate family bathroom.

Allocated parking and residents' gym included. Twelve-month assured shorthold tenancy, available immediately.

Deposit five weeks' rent. Council tax band D. EPC rating B.`,

  socialCaptions: `Available now in Cardiff Bay.

Two bedrooms, a balcony over the water, parking included and a gym downstairs. Furnished and ready to move into.

£1,450 pcm. CF10.

#CardiffBay #CardiffRentals #CF10 #ToLet`,

  email: `Subject: Available now — two-bedroom apartment, Cardiff Bay CF10

Hello,

A two-bedroom apartment at Sovereign Quay has become available and is ready immediately.

Open-plan living with a balcony facing the water, two double bedrooms with an en suite to the principal, furnished throughout. An allocated parking space and residents' gym are included.

£1,450 per calendar month on a twelve-month assured shorthold tenancy, deposit equivalent to five weeks' rent.

Viewings are available this week. Shall I book you in?

Best regards`,

  agentNotes: `Package already exported and sent to the landlord — do not regenerate without asking, they signed off on this version.

Landlord will not accept pets and has been firm about it twice. Do not leave it ambiguous in the listing.

Balcony photograph was taken in June; if this is still on in the winter we should re-shoot.`,
};

export const NORTHBANK_COPY: SeedCopy = {
  standard: `A three-bedroom townhouse on Northbank Terrace in Leith, arranged over three floors and extending to approximately 1,290 square feet.

The ground floor has a sitting room to the front and a kitchen and dining room to the rear opening onto an enclosed garden. Three bedrooms and a family bathroom occupy the upper floors.

The property has been maintained but would now benefit from cosmetic updating throughout.

Northbank Terrace is a short walk from the Shore and the tram to the city centre.`,

  premium: `A three-bedroom townhouse of approximately 1,290 square feet, quietly situated on Northbank Terrace within easy reach of Leith's Shore.

Arranged over three floors, the accommodation comprises a front-facing sitting room, a rear kitchen and dining room opening to an enclosed garden, three bedrooms and a family bathroom.

The property presents an opportunity for cosmetic modernisation while retaining its established layout and proportions.`,

  lifestyle: `A solid Leith townhouse with good bones and room to make it yours.

Three floors, three bedrooms, and a kitchen at the back that opens onto an enclosed garden — the sort you can actually use rather than just look at.

It needs decorating. That is the honest version, and it is reflected in the price.

The Shore is a walk away, the tram takes you into town, and Leith being Leith, you will not run out of places to eat.`,

  short: `Three-bedroom Leith townhouse over three floors with an enclosed rear garden, in need of cosmetic updating. Short walk from the Shore and the city-centre tram.`,

  highlights: `• Townhouse arranged over three floors
• Three bedrooms and family bathroom
• Kitchen and dining room opening to enclosed garden
• Front-facing sitting room
• Approximately 1,290 sq ft
• Scope for cosmetic modernisation
• Short walk from the Shore
• Tram connection to the city centre`,

  portal: `TOWNHOUSE — LEITH EH6 — OFFERS OVER £540,000

3 bedrooms | 1 bathroom | 1,290 sq ft | Freehold

A three-bedroom townhouse arranged over three floors on Northbank Terrace, Leith. Sitting room to the front, kitchen and dining room to the rear with access to an enclosed garden, three bedrooms and family bathroom above.

In need of cosmetic updating throughout, priced accordingly.

Council tax band E. EPC rating D.`,

  socialCaptions: `Good bones in EH6.

Three floors, three bedrooms, enclosed garden off the kitchen. It needs decorating and the price says so.

Offers over £540,000 — Northbank Terrace, Leith.

#EdinburghProperty #LeithLife #EH6 #Renovation`,

  email: `Subject: Northbank Terrace, Leith EH6 — three-bedroom townhouse

Hello,

You mentioned you were open to something needing work, so this may be of interest.

A three-bedroom townhouse on Northbank Terrace, arranged over three floors and extending to about 1,290 sq ft. Kitchen and dining room open onto an enclosed garden. Structurally sound, but it wants decorating throughout — and the price reflects that.

Offers over £540,000.

Happy to walk you round if you would like a look.

Best regards`,

  agentNotes: `Archived — the vendor withdrew to try again in the spring. Keep the assets; if it relists we can regenerate from the same photographs rather than re-shooting.

Two interested parties asked to be told first if it comes back. Contact details are on the file.`,
};
