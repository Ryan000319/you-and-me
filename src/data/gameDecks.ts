import type {
  BingoSquareDef,
  BingoSquareId,
  DateStop2,
  DealtDraftCard,
  DraftCardTemplate,
  GameDeckKey,
  Place,
  PlaceCategory,
  PlayerDraftTurn,
  PlotTwistStamp,
  ScratchCoasterPrompt,
  WalkSpotToken,
} from '../types';

export interface GameDeckMeta {
  key: GameDeckKey;
  title: string;
  subtitle: string;
  badge: string;
  defaultUnlocked: boolean;
}

export interface MysteryCluePreset {
  id: string;
  label: string;
  dressVibe: string;
  scentClue: string;
}

export const GAME_DECK_META: Record<GameDeckKey, GameDeckMeta> = {
  'cozy-15': {
    key: 'cozy-15',
    title: 'Cozy Under $15',
    subtitle: 'Bakery counters, corner bowls, and pocket-money comfort stops.',
    badge: 'Starter Deck',
    defaultUnlocked: true,
  },
  'golden-hour': {
    key: 'golden-hour',
    title: 'Golden Hour Walk',
    subtitle: 'Slow sidewalks, terrace light, and unhurried two-stop strolls.',
    badge: 'Starter Deck',
    defaultUnlocked: true,
  },
  'rainy-sanctuary': {
    key: 'rainy-sanctuary',
    title: 'Rainy Sanctuary',
    subtitle: 'Fogged windows, steaming mugs, and shared umbrella routes.',
    badge: '1 Bingo Line',
    defaultUnlocked: false,
  },
  'late-sweet': {
    key: 'late-sweet',
    title: 'Late-Night Sweet Tooth',
    subtitle: 'Glowy midnight counters, warm tarts, and after-hours detours.',
    badge: '2 Bingo Lines',
    defaultUnlocked: false,
  },
  'custom-ai': {
    key: 'custom-ai',
    title: 'Pocket Game Master',
    subtitle: 'Custom local mood cards dealt on demand around your midpoint.',
    badge: 'Custom Mood',
    defaultUnlocked: true,
  },
};

export const DRAFT_CARD_TEMPLATES: DraftCardTemplate[] = [
  // --- Cozy Under $15 (10 cards) ---
  {
    id: 'cozy-card-01',
    deck: 'cozy-15',
    title: 'Warm Pastry Bench Split',
    subtitle: 'Two flaky picks from the front tray, torn in half on a quiet bench.',
    category: 'dessert',
    budgetLabel: '$',
    defaultClue: 'Follow butter and toasted sugar down a quiet side street.',
    dressVibe: 'Easy knit and pocket jacket',
    spotKeywords: ['bakery', 'pastry', 'croissant', 'bread', 'patisserie', 'cafe'],
  },
  {
    id: 'cozy-card-02',
    deck: 'cozy-15',
    title: 'Steam-and-Slurp Counter',
    subtitle: 'Shoulder-to-shoulder noodle bowls where the broth does the talking.',
    category: 'ramen',
    budgetLabel: '$',
    defaultClue: 'Look for warm paper curtains and fogged front glass.',
    dressVibe: 'Sleeves ready to roll up',
    spotKeywords: ['ramen', 'noodle', 'udon', 'soba', 'soup', 'broth'],
  },
  {
    id: 'cozy-card-03',
    deck: 'cozy-15',
    title: 'Two-Cup Matcha Corner',
    subtitle: 'Whisked green bowls and a small window ledge built for people-watching.',
    category: 'matcha',
    budgetLabel: '$',
    defaultClue: 'Listen for the soft clack of bamboo whisks and quiet jazz.',
    dressVibe: 'Soft layers and sunglasses',
    spotKeywords: ['matcha', 'tea', 'cafe', 'coffee', 'espresso', 'roaster'],
  },
  {
    id: 'cozy-card-04',
    deck: 'cozy-15',
    title: 'Sidewalk Dumpling Stash',
    subtitle: 'Crisp-bottom dumplings and extra chili oil shared from one paper tray.',
    category: 'fusion',
    budgetLabel: '$',
    defaultClue: 'Follow sizzling garlic and the happiest line on the block.',
    dressVibe: 'Casual sneakers and zero pretense',
    spotKeywords: ['dumpling', 'gyoza', 'bao', 'dim sum', 'snack', 'street'],
  },
  {
    id: 'cozy-card-05',
    deck: 'cozy-15',
    title: 'Pocket Sandwich Picnic',
    subtitle: 'Toasted focaccia or deli halves carried three blocks to the nearest trees.',
    category: 'brunch',
    budgetLabel: '$',
    defaultClue: 'Carry one napkin too many and aim for the sunny bench.',
    dressVibe: 'Weekend tote and walking shoes',
    spotKeywords: ['sandwich', 'deli', 'bakery', 'focaccia', 'bagel', 'lunch'],
  },
  {
    id: 'cozy-card-06',
    deck: 'cozy-15',
    title: 'Corner Toast & Pour-Over',
    subtitle: 'Thick buttered toast, slow drip coffee, and zero rush to flip the table.',
    category: 'brunch',
    budgetLabel: '$',
    defaultClue: 'Sunlight hits the wood counter just before the afternoon dip.',
    dressVibe: 'Morning cardigan or crisp tee',
    spotKeywords: ['toast', 'coffee', 'cafe', 'breakfast', 'brunch', 'kissa'],
  },
  {
    id: 'cozy-card-07',
    deck: 'cozy-15',
    title: 'One-Pan Crepe Detour',
    subtitle: 'Paper-thin folded crepes eaten slowly before the corner seam gets cold.',
    category: 'dessert',
    budgetLabel: '$',
    defaultClue: 'Sweet vanilla steam drifting right past an open Dutch door.',
    dressVibe: 'Scarf weather optional',
    spotKeywords: ['crepe', 'waffle', 'sweet', 'dessert', 'gelato', 'pastry'],
  },
  {
    id: 'cozy-card-08',
    deck: 'cozy-15',
    title: 'Neighborhood Slice Showdown',
    subtitle: 'One classic slice and one wildcard topping split down the middle.',
    category: 'pasta',
    budgetLabel: '$',
    defaultClue: 'Red-checkered warmth and crisp edges right out of the oven.',
    dressVibe: 'Denim and favorite sneakers',
    spotKeywords: ['pizza', 'slice', 'italian', 'focaccia', 'trattoria'],
  },
  {
    id: 'cozy-card-09',
    deck: 'cozy-15',
    title: 'Rice-Ball & Park Bench',
    subtitle: 'Fresh hand-pressed onigiri and cold sparkling tea with room to chat.',
    category: 'fusion',
    budgetLabel: '$',
    defaultClue: 'Toasted nori scent near a shaded crosswalk.',
    dressVibe: 'Relaxed fit made for sitting on steps',
    spotKeywords: ['onigiri', 'rice', 'bento', 'japanese', 'deli', 'market'],
  },
  {
    id: 'cozy-card-10',
    deck: 'cozy-15',
    title: 'Teapot & One Shared Cake',
    subtitle: 'Two mismatched cups, a single fork each, and an unhurried corner booth.',
    category: 'matcha',
    budgetLabel: '$',
    defaultClue: 'Porcelain clinking softly behind a leafy doorway.',
    dressVibe: 'Cozy collar and unhurried mood',
    spotKeywords: ['tea', 'cake', 'cafe', 'patisserie', 'bakery', 'parlor'],
  },

  // --- Golden Hour Walk (10 cards) ---
  {
    id: 'golden-card-01',
    deck: 'golden-hour',
    title: 'Canal-Light Gelato Stroll',
    subtitle: 'Two scoops just before dusk and a slow meander where the shadows stretch.',
    category: 'dessert',
    budgetLabel: '$$',
    defaultClue: 'Meet where the water catches amber light off the railings.',
    dressVibe: 'Breezy layers and good walking shoes',
    spotKeywords: ['gelato', 'ice cream', 'sorbet', 'dessert', 'canal', 'river'],
  },
  {
    id: 'golden-card-02',
    deck: 'golden-hour',
    title: 'Patio Spritz & Small Plates',
    subtitle: 'Two outdoor chairs, crisp olives, and catching the last bright strip of sky.',
    category: 'bistro',
    budgetLabel: '$$',
    defaultClue: 'Watch for clinking ice and string lights starting to warm up.',
    dressVibe: 'Sunset smart-casual',
    spotKeywords: ['bistro', 'patio', 'terrace', 'wine', 'tapas', 'bar'],
  },
  {
    id: 'golden-card-03',
    deck: 'golden-hour',
    title: 'Hillside Rooftop Peek',
    subtitle: 'One shared appetizer above the roofline while the neighborhood lamps click on.',
    category: 'rooftop',
    budgetLabel: '$$',
    defaultClue: 'Head upstairs right when the skyline turns apricot.',
    dressVibe: 'Light jacket for the breeze',
    spotKeywords: ['rooftop', 'terrace', 'view', 'sky', 'lounge', 'bar'],
  },
  {
    id: 'golden-card-04',
    deck: 'golden-hour',
    title: 'Bookshop Lane & Cold Brew',
    subtitle: 'Swap one iced drink and wander the quietest window-shopping block nearby.',
    category: 'matcha',
    budgetLabel: '$',
    defaultClue: 'Paper spines, espresso beans, and dappled sidewalk shadows.',
    dressVibe: 'Easy stroll fit',
    spotKeywords: ['coffee', 'book', 'cafe', 'roaster', 'espresso', 'tea'],
  },
  {
    id: 'golden-card-05',
    deck: 'golden-hour',
    title: 'Handmade Pasta Twilight',
    subtitle: 'Two small plates of ribbon pasta at a table tucked close to the open front.',
    category: 'pasta',
    budgetLabel: '$$',
    defaultClue: 'Sage butter drifting past terracotta pots at dusk.',
    dressVibe: 'Dress up just a notch',
    spotKeywords: ['pasta', 'italian', 'trattoria', 'osteria', 'bistro'],
  },
  {
    id: 'golden-card-06',
    deck: 'golden-hour',
    title: 'Market Alley Tasting Loop',
    subtitle: 'Pick two miniature savory bites from side-by-side stalls before sundown.',
    category: 'fusion',
    budgetLabel: '$$',
    defaultClue: 'Follow warm lanterns tucked just behind the main avenue.',
    dressVibe: 'Crossbody bag and comfy pace',
    spotKeywords: ['market', 'alley', 'tapa', 'skewer', 'fusion', 'bistro'],
  },
  {
    id: 'golden-card-07',
    deck: 'golden-hour',
    title: 'Bakery-to-Bridge Walk',
    subtitle: 'Grab warm rosemary bread or tarts, then find the quietest overpass view.',
    category: 'brunch',
    budgetLabel: '$',
    defaultClue: 'Follow fresh crust and golden glare off storefront glass.',
    dressVibe: 'Relaxed denim and sunglasses',
    spotKeywords: ['bakery', 'bread', 'tart', 'cafe', 'bridge', 'park'],
  },
  {
    id: 'golden-card-08',
    deck: 'golden-hour',
    title: 'Courtyard Tea & Sketch',
    subtitle: 'Sit outdoors with iced hojicha and trade ten-minute people-watching stories.',
    category: 'matcha',
    budgetLabel: '$',
    defaultClue: 'Hidden stone steps leading off the noisy bus lane.',
    dressVibe: 'Soft linen or favorite tee',
    spotKeywords: ['tea', 'matcha', 'courtyard', 'garden', 'cafe'],
  },
  {
    id: 'golden-card-09',
    deck: 'golden-hour',
    title: 'Bistro Counter Aperitif',
    subtitle: 'Sit corner-to-corner instead of across so leaning in takes zero effort.',
    category: 'bistro',
    budgetLabel: '$$',
    defaultClue: 'Brass rail, lemon twist, and chatter at half volume.',
    dressVibe: 'Evening button-down or slip jacket',
    spotKeywords: ['bistro', 'wine', 'aperitif', 'french', 'bar', 'counter'],
  },
  {
    id: 'golden-card-10',
    deck: 'golden-hour',
    title: 'Dusk Noodle Lantern Stop',
    subtitle: 'A breezy open-window bowl right after your longest walk of the week.',
    category: 'ramen',
    budgetLabel: '$$',
    defaultClue: 'Paper glow overhead and warm steam curling into cool air.',
    dressVibe: 'Layered tee and canvas sneakers',
    spotKeywords: ['ramen', 'noodle', 'izakaya', 'lantern', 'soba', 'udon'],
  },

  // --- Rainy Sanctuary (10 cards) ---
  {
    id: 'rainy-card-01',
    deck: 'rainy-sanctuary',
    title: 'Fogged-Window Ramen Hideout',
    subtitle: 'Close your umbrella at the door and trade chilled hands for deep hot broth.',
    category: 'ramen',
    budgetLabel: '$$',
    defaultClue: 'Warm yellow light blurring behind beaded rain droplets.',
    dressVibe: 'Boots, trench, or oversized hoodie',
    spotKeywords: ['ramen', 'broth', 'noodle', 'udon', 'soup', 'izakaya'],
  },
  {
    id: 'rainy-card-02',
    deck: 'rainy-sanctuary',
    title: 'Velvet Booth & Hot Chocolate',
    subtitle: 'Two rich mugs thick enough to spoon while the street turns glossy outside.',
    category: 'dessert',
    budgetLabel: '$$',
    defaultClue: 'Cocoa aroma stronger than the rain on the awning.',
    dressVibe: 'Thick socks and soft sweater',
    spotKeywords: ['chocolate', 'cocoa', 'cafe', 'patisserie', 'dessert', 'bakery'],
  },
  {
    id: 'rainy-card-03',
    deck: 'rainy-sanctuary',
    title: 'Candlelit Garlic Pasta Cave',
    subtitle: 'Warm stone walls, low murmur, and carbs that feel like a dry wool blanket.',
    category: 'pasta',
    budgetLabel: '$$',
    defaultClue: 'Simmering tomato and rosemary wafting up a narrow awning.',
    dressVibe: 'Warm knit and umbrella in hand',
    spotKeywords: ['pasta', 'italian', 'trattoria', 'wine', 'risotto', 'pizza'],
  },
  {
    id: 'rainy-card-04',
    deck: 'rainy-sanctuary',
    title: 'Vinyl-Spinning Tea Den',
    subtitle: 'Slow oolong refills, dry cedar air, and a soundtrack made for grey skies.',
    category: 'matcha',
    budgetLabel: '$$',
    defaultClue: 'Warm wood shelves and soft crackle behind a dark curtain.',
    dressVibe: 'Quiet rain layers',
    spotKeywords: ['tea', 'matcha', 'kissa', 'listening', 'coffee', 'cafe'],
  },
  {
    id: 'rainy-card-05',
    deck: 'rainy-sanctuary',
    title: 'Corner Bistro Soup & Bread',
    subtitle: 'Heated bowls, torn sourdough crust, and two seats furthest from the draft.',
    category: 'bistro',
    budgetLabel: '$$',
    defaultClue: 'Steam halos inside a tall arched window.',
    dressVibe: 'Scarf and rainproof coat',
    spotKeywords: ['bistro', 'soup', 'french', 'bread', 'wine', 'brasserie'],
  },
  {
    id: 'rainy-card-06',
    deck: 'rainy-sanctuary',
    title: 'Covered Arcade Dumpling Crawl',
    subtitle: 'Stay bone-dry under glass awnings while hopping between cozy counter snacks.',
    category: 'fusion',
    budgetLabel: '$',
    defaultClue: 'Tucked under a covered walkway with warm frying scents.',
    dressVibe: 'Compact umbrella and slip-on shoes',
    spotKeywords: ['dumpling', 'bao', 'arcade', 'market', 'noodle', 'dim sum'],
  },
  {
    id: 'rainy-card-07',
    deck: 'rainy-sanctuary',
    title: 'All-Day Waffle & Drip Table',
    subtitle: 'Breakfast-for-dinner sweetness with warm syrup and zero rush to go back out.',
    category: 'brunch',
    budgetLabel: '$$',
    defaultClue: 'Butterscotch warmth drifting past a glowing diner door.',
    dressVibe: 'Coziest pullover in the closet',
    spotKeywords: ['waffle', 'pancake', 'brunch', 'diner', 'breakfast', 'cafe'],
  },
  {
    id: 'rainy-card-08',
    deck: 'rainy-sanctuary',
    title: 'Spice-Warm Curry Nook',
    subtitle: 'Toasted cumin, fluffy rice, and spoons moving at half speed as thunder rolls.',
    category: 'fusion',
    budgetLabel: '$$',
    defaultClue: 'Cardamom and toasted spice right off a rain-slick corner.',
    dressVibe: 'Dark denim and warm jacket',
    spotKeywords: ['curry', 'spice', 'thai', 'indian', 'stew', 'rice'],
  },
  {
    id: 'rainy-card-09',
    deck: 'rainy-sanctuary',
    title: 'Window Seat Scone Ritual',
    subtitle: 'Warm cream, berry jam, and pretending you are stranded in a postcard town.',
    category: 'brunch',
    budgetLabel: '$',
    defaultClue: 'Chalkboard menu just inside the dry entryway.',
    dressVibe: 'Plaid, cardigan, or trench',
    spotKeywords: ['bakery', 'scone', 'tea', 'cafe', 'patisserie', 'pastry'],
  },
  {
    id: 'rainy-card-10',
    deck: 'rainy-sanctuary',
    title: 'High-Floor Rainy Skyline',
    subtitle: 'Watch red taillights ripple on wet avenues from behind dry panoramic glass.',
    category: 'rooftop',
    budgetLabel: '$$$',
    defaultClue: 'Take the elevator past street noise into dim amber light.',
    dressVibe: 'Raincoat outside, sleek layers inside',
    spotKeywords: ['lounge', 'bar', 'rooftop', 'view', 'hotel', 'sky'],
  },

  // --- Late-Night Sweet Tooth (10 cards) ---
  {
    id: 'late-card-01',
    deck: 'late-sweet',
    title: 'Midnight Tiramisu Table',
    subtitle: 'One square layered high with espresso cream, split slow after the main rush.',
    category: 'dessert',
    budgetLabel: '$$',
    defaultClue: 'Dusting of cocoa beneath a single brass table lamp.',
    dressVibe: 'Unbuttoned evening comfort',
    spotKeywords: ['tiramisu', 'italian', 'dessert', 'gelato', 'cake', 'cafe'],
  },
  {
    id: 'late-card-02',
    deck: 'late-sweet',
    title: 'Glowy Counter Soft Serve',
    subtitle: 'Tall swirled cones and a slow walk home before either drip hits the cuff.',
    category: 'dessert',
    budgetLabel: '$',
    defaultClue: 'Look for pastel neon casting reflections on quiet pavement.',
    dressVibe: 'Hoodie or evening jacket',
    spotKeywords: ['ice cream', 'soft serve', 'gelato', 'parlor', 'dessert', 'sweet'],
  },
  {
    id: 'late-card-03',
    deck: 'late-sweet',
    title: 'After-Hours Matcha Parfait',
    subtitle: 'Cool bitter jelly, crisp wafers, and whispered recaps of the whole week.',
    category: 'matcha',
    budgetLabel: '$$',
    defaultClue: 'Green lantern quietude tucked away from late traffic.',
    dressVibe: 'Dark cozy palette',
    spotKeywords: ['matcha', 'parfait', 'tea', 'japanese', 'dessert', 'sweet'],
  },
  {
    id: 'late-card-04',
    deck: 'late-sweet',
    title: 'Warm Tart & Digestif Bar',
    subtitle: 'Caramelized fruit or burnt cheesecake paired with a small nightcap glass.',
    category: 'bistro',
    budgetLabel: '$$$',
    defaultClue: 'Candles burned halfway down and low piano in the background.',
    dressVibe: 'Evening-out charm',
    spotKeywords: ['bar', 'bistro', 'wine', 'cheesecake', 'tart', 'dessert'],
  },
  {
    id: 'late-card-05',
    deck: 'late-sweet',
    title: 'Churro & Dipping Cup Stop',
    subtitle: 'Cinnamon sugar still warm on your fingers after the last movie showing.',
    category: 'dessert',
    budgetLabel: '$',
    defaultClue: 'Toasted cinnamon drifting halfway down a quiet street.',
    dressVibe: 'Relaxed cinema fit',
    spotKeywords: ['churro', 'donut', 'doughnut', 'chocolate', 'sweet', 'bakery'],
  },
  {
    id: 'late-card-06',
    deck: 'late-sweet',
    title: 'Night-View Rooftop Affogato',
    subtitle: 'Cold vanilla drowned in hot espresso under cool stars and distant hum.',
    category: 'rooftop',
    budgetLabel: '$$$',
    defaultClue: 'Follow warm breeze and twinkling skyline edges.',
    dressVibe: 'Warm shoulder layer for altitude',
    spotKeywords: ['rooftop', 'lounge', 'affogato', 'bar', 'view', 'terrace'],
  },
  {
    id: 'late-card-07',
    deck: 'late-sweet',
    title: 'Late-Shift Pancake Stack',
    subtitle: 'Fluffy griddle cakes after 9 PM because grown-ups make their own rules.',
    category: 'brunch',
    budgetLabel: '$',
    defaultClue: 'Warm maple glow behind chrome stools.',
    dressVibe: 'Late-night comfort mode',
    spotKeywords: ['pancake', 'diner', 'waffle', 'late', 'breakfast', 'cafe'],
  },
  {
    id: 'late-card-08',
    deck: 'late-sweet',
    title: 'Salty-Sweet Ramen & Pudding',
    subtitle: 'Savory midnight noodles finished with one silky custard cup split cleanly.',
    category: 'ramen',
    budgetLabel: '$$',
    defaultClue: 'Last seating bell, warm broth, and a tiny caramel cup waiting.',
    dressVibe: 'Zero rush, cozy sleeves',
    spotKeywords: ['ramen', 'pudding', 'izakaya', 'noodle', 'japanese', 'dessert'],
  },
  {
    id: 'late-card-09',
    deck: 'late-sweet',
    title: 'Corner Pie Slice Finale',
    subtitle: 'Flaky crust, cold fork, and two tired smiles leaning over the same plate.',
    category: 'bistro',
    budgetLabel: '$$',
    defaultClue: 'Warm glass display case still glowing past bedtime.',
    dressVibe: 'Soft jacket and easy shoes',
    spotKeywords: ['pie', 'cake', 'bakery', 'diner', 'bistro', 'dessert'],
  },
  {
    id: 'late-card-10',
    deck: 'late-sweet',
    title: 'Sweet-Bun Nightcap Stroll',
    subtitle: 'Pick warm custard or sesame buns to go and stretch the walk by ten minutes.',
    category: 'fusion',
    budgetLabel: '$',
    defaultClue: 'Fresh steam fogging a tiny glass counter window.',
    dressVibe: 'Pockets warm, slow stride',
    spotKeywords: ['bun', 'bakery', 'pastry', 'sesame', 'custard', 'asian'],
  },
];

export const PLOT_TWIST_STAMPS: PlotTwistStamp[] = [
  {
    id: 'twist-dessert-first',
    label: 'Dessert Comes First',
    detail: 'Start with the sweet bite and work backward into savory.',
    bingoTag: 'dessert-first',
  },
  {
    id: 'twist-scenic-detour',
    label: '10-Min Scenic Detour',
    detail: 'Take one extra quiet block past water, trees, or glowing windows.',
    bingoTag: 'new-block',
  },
  {
    id: 'twist-one-spoon',
    label: 'One-Spoon Pastry Split',
    detail: 'Share one treat strictly fork-for-fork or spoon-for-spoon.',
    bingoTag: 'dessert-first',
  },
  {
    id: 'twist-no-menu-peek',
    label: 'No Menu Peeking Online',
    detail: 'Ban online menu scrolling until both coats are off at the table.',
    bingoTag: 'mystery-seal',
  },
  {
    id: 'twist-corner-window',
    label: 'Corner Window Seat Pact',
    detail: 'Pick the tucked-in or window-facing spot whenever one is open.',
    bingoTag: 'window-table',
  },
  {
    id: 'twist-order-for-me',
    label: 'Order One Mystery Bite',
    detail: 'Each partner quietly picks one small side or drink for the other.',
    bingoTag: 'ordered-for-me',
  },
  {
    id: 'twist-pocket-cap',
    label: 'Under-$15 Treasure Rule',
    detail: 'Find the best combined treat or snack pair without topping fifteen.',
    bingoTag: 'under-15',
  },
  {
    id: 'twist-late-loop',
    label: 'Extra Block After Paying',
    detail: 'Add one unhurried lantern-lit loop before heading home.',
    bingoTag: 'late-walk',
  },
  {
    id: 'twist-rain-pact',
    label: 'Slow Umbrella Pace',
    detail: 'Pick the coziest awning route and take zero shortcuts home.',
    bingoTag: 'rainy-walk',
  },
  {
    id: 'twist-side-by-side',
    label: 'Side-by-Side Seating',
    detail: 'Sit around the corner of the table or at the counter instead of opposite.',
  },
  {
    id: 'twist-unpronounceable',
    label: 'Wildcard Menu Pick',
    detail: 'Order the single dish neither of you has ever tried before.',
  },
  {
    id: 'twist-analog-toast',
    label: 'Two-Word Toast',
    detail: 'Clink cups to one hyper-specific tiny win from this week.',
  },
  {
    id: 'twist-halfway-bonus',
    label: 'Meet Right at Zero',
    detail: 'Aim to spot each other at the entrance within the same two minutes.',
    bingoTag: 'halfway-match',
  },
  {
    id: 'twist-two-photos-max',
    label: 'Two-Photo Limit',
    detail: 'Snap at most one candid table photo and one Polaroid stamp, then pocket phones.',
  },
  {
    id: 'twist-nostalgia-track',
    label: 'Walk-Up Song Swap',
    detail: 'Trade one song title on the walk over that matches tonight’s sky.',
  },
  {
    id: 'twist-new-street',
    label: 'One Unfamiliar Crosswalk',
    detail: 'Approach from a street neither of you usually walks down.',
    bingoTag: 'new-block',
  },
  {
    id: 'twist-hot-and-cold',
    label: 'Hot Meets Cold Pairing',
    detail: 'Balance one steaming order with one icy order to share across the table.',
  },
  {
    id: 'twist-secret-tip',
    label: 'Private 1-Line Review',
    detail: 'Write a secret five-word verdict on the back of tonight’s Polaroid.',
  },
];

export const SCRATCH_COASTER_PROMPTS: ScratchCoasterPrompt[] = [
  {
    id: 'coaster-01',
    pactTitle: 'Mystery Small-Bite Swap',
    pactDetail: 'Quietly pick one side, drink, or under-$8 pastry for your partner before you both dig in.',
    sparkQuestion: 'If we had to move above one shop on this block tomorrow, which window upstairs are we picking?',
    bingoTag: 'ordered-for-me',
  },
  {
    id: 'coaster-02',
    pactTitle: 'First-Impression Rating',
    pactDetail: 'Hold up one to five fingers at the same time on the very first bite—no hedging.',
    sparkQuestion: 'What is a tiny, ridiculously specific habit of mine that always gives away my mood?',
  },
  {
    id: 'coaster-03',
    pactTitle: 'Phones Face-Down Toast',
    pactDetail: 'Stack both phones face-down after this scratch and toast to the first dumb thing that made you smile today.',
    sparkQuestion: 'What fictional couple or duo are we basically turning into on a slow Sunday morning?',
  },
  {
    id: 'coaster-04',
    pactTitle: 'Menu Roulette Mini-Pact',
    pactDetail: 'Choose one shareable item strictly by its description—no asking the table next door.',
    sparkQuestion: 'If tonight turned into a two-hour cozy movie, what is the opening song playing over our walk here?',
  },
  {
    id: 'coaster-05',
    pactTitle: 'Three-Bite Trade',
    pactDetail: 'Swap plates halfway through without negotiating who got the bigger corner.',
    sparkQuestion: 'Which ordinary errand with me secretly ranks higher than a fancy night out?',
  },
  {
    id: 'coaster-06',
    pactTitle: 'Secret Dessert Vote',
    pactDetail: 'Countdown from three and whisper whether we are splitting dessert here or hunting a second stop.',
    sparkQuestion: 'What food have you completely changed your mind about in the last three years?',
  },
  {
    id: 'coaster-07',
    pactTitle: 'Napkin Nickname Draft',
    pactDetail: 'Invent a completely unnecessary royal title for tonight’s dish and use it once seriously.',
    sparkQuestion: 'If we could pause time for 24 hours in any city we have seen or dreamed of, where do we land?',
  },
  {
    id: 'coaster-08',
    pactTitle: 'Five-Minute Slow Down',
    pactDetail: 'Match your partner’s pace for the next five minutes—no rushing the last sip.',
    sparkQuestion: 'What is the funniest misread text or tiny mix-up we still laugh about?',
  },
  {
    id: 'coaster-09',
    pactTitle: 'One-Drink Mystery Order',
    pactDetail: 'Order the other person a warm or iced sip based purely on the vibe they brought tonight.',
    sparkQuestion: 'Which room in our future dream place gets the weirdest, most beloved piece of clutter?',
    bingoTag: 'ordered-for-me',
  },
  {
    id: 'coaster-10',
    pactTitle: 'Window-Watch Game',
    pactDetail: 'Pick one passing outfit or tote bag outside and agree on its imaginary main-character job.',
    sparkQuestion: 'What tiny purchase under $20 quietly improved your whole week lately?',
    bingoTag: 'window-table',
  },
  {
    id: 'coaster-11',
    pactTitle: 'Crispy-Edge Truce',
    pactDetail: 'Give your partner the single best crispy bite or corner piece off your side without announcing it.',
    sparkQuestion: 'If we opened a tiny six-seat midnight cafe together, what is the one house rule?',
  },
  {
    id: 'coaster-12',
    pactTitle: 'Parallel Timeline Pitch',
    pactDetail: 'Describe tonight’s meal like you are a snooty time traveler reviewing it from 2086.',
    sparkQuestion: 'What was the exact small moment on an early hangout that made you think, okay, I really like this person?',
  },
  {
    id: 'coaster-13',
    pactTitle: 'Two-Word Soundtrack',
    pactDetail: 'Agree on two words for the vibe of this room, then defend your choice with one tiny detail.',
    sparkQuestion: 'Which childhood snack would you immediately smuggle into a five-star restaurant?',
  },
  {
    id: 'coaster-14',
    pactTitle: 'Zero-Spoilers Next Stop',
    pactDetail: 'Keep the post-dinner walk direction secret until the bill folder lands on the table.',
    sparkQuestion: 'What is one skill you want us to hilariously fail at learning together this year?',
  },
  {
    id: 'coaster-15',
    pactTitle: 'Second-Half Switch',
    pactDetail: 'Switch your sitting posture, shoulder angle, or drink coaster to make the second half feel brand new.',
    sparkQuestion: 'Which smell instantly drops your shoulders faster than anything else?',
  },
  {
    id: 'coaster-16',
    pactTitle: 'Best-Corner Nomination',
    pactDetail: 'Each person points out one tiny background detail here that makes the spot feel like ours.',
    sparkQuestion: 'What completely harmless opinion will you cheerfully defend at every dinner table?',
  },
  {
    id: 'coaster-17',
    pactTitle: 'The Quiet Compliment',
    pactDetail: 'Drop one specific compliment about tonight that has nothing to do with clothes.',
    sparkQuestion: 'If you had to pack one mystery tote for a surprise weekend train ride for us, what is the oddest item inside?',
  },
  {
    id: 'coaster-18',
    pactTitle: 'Pocket-Change Encore',
    pactDetail: 'Decide now whether tonight gets a $5 convenience-store drink encore on the walk home.',
    sparkQuestion: 'What old memory of us deserves an immediate sequel before the season changes?',
  },
  {
    id: 'coaster-19',
    pactTitle: 'Menu Wildcard Pact',
    pactDetail: 'Let the table decide who tries the boldest dipping sauce first—zero poker faces allowed.',
    sparkQuestion: 'Which movie scene always makes you weirdly hungry?',
  },
  {
    id: 'coaster-20',
    pactTitle: 'Back-of-Card Preview',
    pactDetail: 'Mentally bookmark one three-word quote from the last ten minutes to sign on tonight’s Polaroid.',
    sparkQuestion: 'What is the coziest weather forecast possible for a Saturday with zero obligations?',
  },
  {
    id: 'coaster-21',
    pactTitle: 'Left-Hand Sip Challenge',
    pactDetail: 'Only your non-dominant hand lifts your cup until the next course arrives.',
    sparkQuestion: 'If our friends had to guess our exact Friday night dinner order, how fast would they nail it?',
  },
  {
    id: 'coaster-22',
    pactTitle: 'The Halfway Refill Check',
    pactDetail: 'Top up your partner’s water before taking the next sip of yours.',
    sparkQuestion: 'What is the best unplanned detour we have ever stumbled into?',
  },
  {
    id: 'coaster-23',
    pactTitle: 'One-Line Postcard',
    pactDetail: 'Imagine mailing a postcard from this exact booth—say the one sentence you would put on it.',
    sparkQuestion: 'Which seasonal ritual should become permanently mandatory on our calendar?',
  },
  {
    id: 'coaster-24',
    pactTitle: 'Dessert-First Reversal',
    pactDetail: 'Promise to order one sweet snack earlier than usual next time we meet here.',
    sparkQuestion: 'What tiny sound instantly makes a place feel welcoming?',
    bingoTag: 'dessert-first',
  },
  {
    id: 'coaster-25',
    pactTitle: 'Private Award Ceremony',
    pactDetail: 'Hand out an imaginary trophy for tonight’s Best Walk-Up Joke.',
    sparkQuestion: 'Which street corner near us deserves way more credit than it gets?',
  },
  {
    id: 'coaster-26',
    pactTitle: 'Slow-Chew Appreciation',
    pactDetail: 'Name two distinct flavors in the bite you just took—wildly poetic answers encouraged.',
    sparkQuestion: 'If we could instantly learn one recipe by magic tonight, what fills the kitchen?',
  },
  {
    id: 'coaster-27',
    pactTitle: 'Eyes-Up Check-In',
    pactDetail: 'Take one calm breath together, spot the warmest lamp in the room, and drop the week’s stress.',
    sparkQuestion: 'What tiny thing coming up next month are you secretly most excited about?',
  },
  {
    id: 'coaster-28',
    pactTitle: 'The Tie-Breaker Rule',
    pactDetail: 'Whoever finishes their glass last gets first pick of the walk-home playlist.',
    sparkQuestion: 'What made-up holiday should we invent strictly for ourselves?',
  },
];

export const MYSTERY_CLUE_PRESETS: MysteryCluePreset[] = [
  {
    id: 'clue-01',
    label: 'Warm Curtain & Broth',
    dressVibe: 'Cozy sleeves and easy sneakers',
    scentClue: 'Toasted sesame and steam drifting behind a fabric curtain.',
  },
  {
    id: 'clue-02',
    label: 'Butter & Paper Bags',
    dressVibe: 'Soft cardigan and stroll-ready shoes',
    scentClue: 'Browned butter, flaky crust, and espresso beans on the corner.',
  },
  {
    id: 'clue-03',
    label: 'Green Whisk & Glass',
    dressVibe: 'Minimal layers and light tote',
    scentClue: 'Stone-milled tea, quiet wood tones, and afternoon light.',
  },
  {
    id: 'clue-04',
    label: 'Lantern Side Alley',
    dressVibe: 'Denim jacket and curious appetite',
    scentClue: 'Warm amber glow tucked ten steps past the busy avenue.',
  },
  {
    id: 'clue-05',
    label: 'Candle & Garlic',
    dressVibe: 'Dress up one notch above Tuesday',
    scentClue: 'Simmering herbs, clinking stems, and wax running down green glass.',
  },
  {
    id: 'clue-06',
    label: 'Rainy Booth Hideout',
    dressVibe: 'Umbrella required, warm knit strongly advised',
    scentClue: 'Fogged street windows and a corner bench furthest from the breeze.',
  },
  {
    id: 'clue-07',
    label: 'Breeze Over Rooftops',
    dressVibe: 'Light extra layer for altitude',
    scentClue: 'Citrus peel, dusk sky, and taillights glowing below.',
  },
  {
    id: 'clue-08',
    label: 'Midnight Sugar Glow',
    dressVibe: 'Whatever feels comfortable past 9 PM',
    scentClue: 'Cold cream, warm cocoa dusting, and quiet storefront neon.',
  },
  {
    id: 'clue-09',
    label: 'Sidewalk Golden Hour',
    dressVibe: 'Sunglasses and relaxed pace',
    scentClue: 'Two patio chairs positioned right in the last golden beam.',
  },
  {
    id: 'clue-10',
    label: 'Crisp Crust & Checkers',
    dressVibe: 'Zero-fuss weekend favorite',
    scentClue: 'Charred dough, basil oil, and the happiest chatter on the street.',
  },
  {
    id: 'clue-11',
    label: 'Waterfront Reflection',
    dressVibe: 'Comfy walking shoes for a bridge loop',
    scentClue: 'Cool evening air where café lamps shiver along the water.',
  },
  {
    id: 'clue-12',
    label: 'Vinyl & Slow Pour',
    dressVibe: 'Quiet evening tones',
    scentClue: 'Warm cedar shelves, soft crackle, and coffee poured by hand.',
  },
  {
    id: 'clue-13',
    label: 'Sweet Cinnamon Trail',
    dressVibe: 'Hoodie or bomber jacket',
    scentClue: 'Warm sugar crust and paper sleeves eaten on the move.',
  },
  {
    id: 'clue-14',
    label: 'Tiny Counter Pact',
    dressVibe: 'Easy layers for sitting shoulder-to-shoulder',
    scentClue: 'Six stools, open kitchen heat, and conversation close enough to whisper.',
  },
  {
    id: 'clue-15',
    label: 'Hidden Courtyard Gate',
    dressVibe: 'Weekend breeze attire',
    scentClue: 'Gravel footsteps, potted citrus, and traffic suddenly fading away.',
  },
  {
    id: 'clue-16',
    label: 'Morning Toast Glow',
    dressVibe: 'Sleepy hoodie or crisp cotton shirt',
    scentClue: 'Toasted sourdough, warm honey, and unhurried porcelain cups.',
  },
  {
    id: 'clue-17',
    label: 'Market Stall Hunt',
    dressVibe: 'Crossbody bag and open mind',
    scentClue: 'Crisp spices and steam rising from tiny neighboring counters.',
  },
  {
    id: 'clue-18',
    label: 'Second-Floor Window',
    dressVibe: 'Smart-casual and ready to spot stairs',
    scentClue: 'Look one level up—warm lamps flicker above the street sign.',
  },
];

export const WALK_SPOT_TOKENS: WalkSpotToken[] = [
  { id: 'walk-01', label: 'A dog trotting like it owns the sidewalk', environment: 'any' },
  { id: 'walk-02', label: 'A glowing second-floor window you would move into', environment: 'night' },
  { id: 'walk-03', label: 'The cutest hand-painted shop sign on this block', environment: 'street' },
  { id: 'walk-04', label: 'A bicycle basket carrying something charming', environment: 'street' },
  { id: 'walk-05', label: 'A tiny balcony overflowing with green plants', environment: 'any' },
  { id: 'walk-06', label: 'A warm lamp reflection trembling on the water', environment: 'water' },
  { id: 'walk-07', label: 'A bridge railing with the quietest skyline peek', environment: 'water' },
  { id: 'walk-08', label: 'A tree trunk leaning dramatically over the path', environment: 'park' },
  { id: 'walk-09', label: 'Two benches positioned for ideal sunset watching', environment: 'park' },
  { id: 'walk-10', label: 'A storefront cat or sleeping mascot in the glass', environment: 'street' },
  { id: 'walk-11', label: 'String lights curving across an alley doorway', environment: 'night' },
  { id: 'walk-12', label: 'A neon sign missing one letter or glowing softly', environment: 'night' },
  { id: 'walk-13', label: 'An oddly poetic street sticker or tiny chalk doodle', environment: 'any' },
  { id: 'walk-14', label: 'A bakery window steaming up from the inside', environment: 'street' },
  { id: 'walk-15', label: 'The calmest patch of dappled shade on the route', environment: 'park' },
  { id: 'walk-16', label: 'A tiny door that looks meant for a storybook mouse', environment: 'any' },
];

export const BINGO_BOARD_SQUARES: BingoSquareDef[] = [
  {
    id: 'halfway-match',
    title: 'Halfway Match',
    subtitle: 'Agree on a spot right inside your fairness ring.',
    badge: 'Line 1 · Rainy',
  },
  {
    id: 'under-15',
    title: 'Under $15 Gem',
    subtitle: 'Make a whole cozy outing for pocket-money treats.',
    badge: 'Line 1 · Rainy',
  },
  {
    id: 'mystery-seal',
    title: 'Unsealed Mystery',
    subtitle: 'Crack a wax-sealed clue without peeking online first.',
    badge: 'Line 1 · Rainy',
  },
  {
    id: 'rainy-walk',
    title: 'Rainy Walk',
    subtitle: 'Share an umbrella route to a fogged-window booth.',
    badge: 'Cozy Stamp',
  },
  {
    id: 'dessert-first',
    title: 'Dessert First',
    subtitle: 'Break tradition and split the sweet plate before dinner.',
    badge: 'Line 2 · Sweet',
  },
  {
    id: 'ordered-for-me',
    title: 'Ordered for Me',
    subtitle: 'Let your partner pick one surprise drink or small bite.',
    badge: 'Line 2 · Sweet',
  },
  {
    id: 'new-block',
    title: 'New Block',
    subtitle: 'Take a ten-minute detour down an unfamiliar street.',
    badge: 'Explorer',
  },
  {
    id: 'window-table',
    title: 'Window Table',
    subtitle: 'Claim the people-watching perch for two.',
    badge: 'Table Seat',
  },
  {
    id: 'late-walk',
    title: 'Late-Night Loop',
    subtitle: 'Stretch the walk home past streetlights and quiet shops.',
    badge: 'After Hours',
  },
];

const BINGO_LINES: BingoSquareId[][] = [
  // Rows
  ['halfway-match', 'under-15', 'mystery-seal'],
  ['rainy-walk', 'dessert-first', 'ordered-for-me'],
  ['new-block', 'window-table', 'late-walk'],
  // Columns
  ['halfway-match', 'rainy-walk', 'new-block'],
  ['under-15', 'dessert-first', 'window-table'],
  ['mystery-seal', 'ordered-for-me', 'late-walk'],
  // Diagonals
  ['halfway-match', 'dessert-first', 'late-walk'],
  ['mystery-seal', 'dessert-first', 'new-block'],
];

export function checkBingoLines(stamped: BingoSquareId[]): {
  completedLines: number;
  unlockedDecks: GameDeckKey[];
} {
  const unique = new Set<BingoSquareId>(stamped);
  let completedLines = 0;
  for (const line of BINGO_LINES) {
    if (line.every((id) => unique.has(id))) {
      completedLines += 1;
    }
  }
  const unlockedDecks: GameDeckKey[] = [];
  if (completedLines >= 1) {
    unlockedDecks.push('rainy-sanctuary');
  }
  if (completedLines >= 2) {
    unlockedDecks.push('late-sweet');
  }
  return { completedLines, unlockedDecks };
}

function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function clampWalkMins(val: number): number {
  return Math.max(7, Math.min(13, Math.round(val)));
}

function scorePlaceForTemplate(place: Place, tpl: DraftCardTemplate): number {
  let score = 0;
  if (place.category === tpl.category) score += 5;
  const hay = `${place.name} ${place.cuisine || ''} ${place.vibeTags.join(' ')} ${place.specialties.join(' ')}`.toLowerCase();
  for (const kw of tpl.spotKeywords) {
    if (hay.includes(kw.toLowerCase())) score += 2;
  }
  if (place.priceLevel === tpl.budgetLabel) score += 1;
  return score;
}

function cleanAreaName(areaLabel: string): string {
  const first = (areaLabel || '').split(',')[0].trim();
  if (!first || first === 'Locating...' || first === 'Explore Area') {
    return 'Halfway Corner';
  }
  return first;
}

const SYNTHETIC_OFFSETS: Array<{ dLat: number; dLng: number; suffix: string }> = [
  { dLat: 0.0024, dLng: 0.0019, suffix: 'East Lane' },
  { dLat: -0.0021, dLng: 0.0026, suffix: 'Canal Walk' },
  { dLat: 0.0018, dLng: -0.0025, suffix: 'Corner Pocket' },
  { dLat: -0.0027, dLng: -0.0016, suffix: 'Side Street' },
  { dLat: 0.0009, dLng: 0.0031, suffix: 'Park Edge' },
];

const CATEGORY_FALLBACK_NOUNS: Record<PlaceCategory, string> = {
  matcha: 'Tea Corner',
  ramen: 'Noodle Counter',
  pasta: 'Pasta Table',
  bistro: 'Corner Bistro',
  dessert: 'Sweet Counter',
  rooftop: 'Terrace Lounge',
  brunch: 'Bakehouse',
  fusion: 'Snack Alley',
};

export function dealLocalDraftHand(
  deck: GameDeckKey,
  places: Place[],
  areaLabel: string,
  midpoint: { lat: number; lng: number },
  seed = 104729,
): DealtDraftCard[] {
  const rng = createSeededRng(seed);
  const deckTemplates =
    deck === 'custom-ai'
      ? DRAFT_CARD_TEMPLATES
      : DRAFT_CARD_TEMPLATES.filter((t) => t.deck === deck);

  const sourcePool = deckTemplates.length >= 5 ? deckTemplates : DRAFT_CARD_TEMPLATES;
  const chosenTemplates = shuffleWithRng(sourcePool, rng).slice(0, 5);
  const usedPlaceIds = new Set<string>();
  const shortArea = cleanAreaName(areaLabel);

  return chosenTemplates.map((tpl, idx) => {
    let bestPlace: Place | undefined;
    let bestScore = -1;

    for (const p of places) {
      if (usedPlaceIds.has(p.id)) continue;
      const sc = scorePlaceForTemplate(p, tpl);
      if (sc > bestScore) {
        bestScore = sc;
        bestPlace = p;
      }
    }

    const baseWalkA = clampWalkMins(7 + Math.floor(rng() * 7));
    const delta = Math.floor(rng() * 3) - 1;
    const baseWalkB = clampWalkMins(baseWalkA + delta);

    if (bestPlace) {
      usedPlaceIds.add(bestPlace.id);
      const neighborhood = bestPlace.neighborhood || shortArea;
      const walkA = clampWalkMins(
        bestPlace.walkMins > 0 ? bestPlace.walkMins : baseWalkA,
      );
      const walkB = clampWalkMins(walkA + (idx % 2 === 0 ? 1 : -1));
      return {
        id: `deal-${deck}-${seed}-${idx}`,
        templateId: tpl.id,
        placeId: bestPlace.id,
        deck,
        title: tpl.title,
        subtitle: tpl.subtitle,
        venueName: bestPlace.name,
        neighborhood,
        city: bestPlace.city || shortArea,
        address: bestPlace.address || `${neighborhood}, ${bestPlace.city || shortArea}`,
        lat: bestPlace.lat,
        lng: bestPlace.lng,
        category: bestPlace.category || tpl.category,
        budgetLabel: bestPlace.priceLevel || tpl.budgetLabel,
        walkMinsYou: walkA,
        walkMinsPartner: walkB,
        clue: tpl.defaultClue,
        dressVibe: tpl.dressVibe,
        image: bestPlace.image || undefined,
        website: bestPlace.website || undefined,
        wikimediaCommons: bestPlace.wikimediaCommons || undefined,
        cuisine: bestPlace.cuisine || undefined,
        openingHours: bestPlace.openingHours || undefined,
        phone: bestPlace.phone || undefined,
      };
    }

    const offset = SYNTHETIC_OFFSETS[idx % SYNTHETIC_OFFSETS.length];
    const synthLat = Number((midpoint.lat + offset.dLat).toFixed(5));
    const synthLng = Number((midpoint.lng + offset.dLng).toFixed(5));
    const noun = CATEGORY_FALLBACK_NOUNS[tpl.category];
    const syntheticVenue = `${shortArea} ${noun}`;

    return {
      id: `deal-${deck}-${seed}-${idx}`,
      templateId: tpl.id,
      deck,
      title: tpl.title,
      subtitle: tpl.subtitle,
      venueName: syntheticVenue,
      neighborhood: `${shortArea} ${offset.suffix}`,
      city: shortArea,
      address: `${offset.suffix}, ${shortArea}`,
      lat: synthLat,
      lng: synthLng,
      category: tpl.category,
      budgetLabel: tpl.budgetLabel,
      walkMinsYou: baseWalkA,
      walkMinsPartner: baseWalkB,
      clue: tpl.defaultClue,
      dressVibe: tpl.dressVibe,
    };
  });
}

export function resolveAsymmetricMatch(
  cards: DealtDraftCard[],
  turn1: PlayerDraftTurn,
  turn2: PlayerDraftTurn,
  twists: PlotTwistStamp[] = PLOT_TWIST_STAMPS,
): {
  winnerCard: DealtDraftCard;
  activeTwist: PlotTwistStamp;
  matchType: 'jinx' | 'asymmetric-a' | 'asymmetric-b';
  summary: string;
} {
  const safeTwists = twists.length > 0 ? twists : PLOT_TWIST_STAMPS;
  const fallbackTwist = safeTwists[0];
  const findTwist = (id?: string): PlotTwistStamp =>
    safeTwists.find((t) => t.id === id) || fallbackTwist;

  if (cards.length === 0) {
    throw new Error('resolveAsymmetricMatch requires at least one dealt card');
  }

  const vetoSet = new Set<string>(
    [turn1.goldenVetoId, turn2.goldenVetoId].filter((id): id is string => Boolean(id)),
  );
  const surviving = cards.filter((c) => !vetoSet.has(c.id));
  const pool = surviving.length > 0 ? surviving : [cards[0]];

  const pickA = pool.find((c) => c.id === turn1.doubleHeartId);
  const pickB = pool.find((c) => c.id === turn2.doubleHeartId);

  if (pickA && pickB && pickA.id === pickB.id) {
    const activeTwist = findTwist(turn2.plotTwistId || turn1.plotTwistId);
    return {
      winnerCard: pickA,
      activeTwist,
      matchType: 'jinx',
      summary: `Instant jinx on ${pickA.venueName}. Bound twist: ${activeTwist.label}.`,
    };
  }

  if (pickA && !pickB) {
    const activeTwist = findTwist(turn2.plotTwistId);
    const partnerLabel = turn2.playerName || 'your partner';
    return {
      winnerCard: pickA,
      activeTwist,
      matchType: 'asymmetric-a',
      summary: `${pickA.venueName} wins the spot, paired with ${partnerLabel}'s twist: ${activeTwist.label}.`,
    };
  }

  if (pickB && !pickA) {
    const activeTwist = findTwist(turn1.plotTwistId);
    const hostLabel = turn1.playerName || 'your';
    return {
      winnerCard: pickB,
      activeTwist,
      matchType: 'asymmetric-b',
      summary: `${pickB.venueName} wins the spot, paired with ${hostLabel === 'your' ? 'your' : `${hostLabel}'s`} twist: ${activeTwist.label}.`,
    };
  }

  if (pickA && pickB) {
    // Both Double-Hearts survived veto: pick deterministically from card index parity
    // so both clients always reach the exact same verdict with zero randomness.
    const idxA = pool.indexOf(pickA);
    const idxB = pool.indexOf(pickB);
    const pickAWins = (idxA + idxB) % 2 === 0;
    if (pickAWins) {
      const activeTwist = findTwist(turn2.plotTwistId);
      const partnerLabel = turn2.playerName || 'your partner';
      return {
        winnerCard: pickA,
        activeTwist,
        matchType: 'asymmetric-a',
        summary: `${pickA.venueName} takes the table, and ${partnerLabel}'s twist binds it: ${activeTwist.label}.`,
      };
    }
    const activeTwist = findTwist(turn1.plotTwistId);
    const hostLabel = turn1.playerName || 'your';
    return {
      winnerCard: pickB,
      activeTwist,
      matchType: 'asymmetric-b',
      summary: `${pickB.venueName} takes the table, and ${hostLabel === 'your' ? 'your' : `${hostLabel}'s`} twist binds it: ${activeTwist.label}.`,
    };
  }

  // Fallback when both Double-Hearts were vetoed: choose first surviving card with twist 2.
  const winnerCard = pool[0];
  const activeTwist = findTwist(turn2.plotTwistId || turn1.plotTwistId);
  return {
    winnerCard,
    activeTwist,
    matchType: 'asymmetric-a',
    summary: `Both top picks hit a Golden Veto, so wildcard ${winnerCard.venueName} wins with ${activeTwist.label}.`,
  };
}

function approxWalkMinutesBetween(
  latA: number,
  lngA: number,
  latB: number,
  lngB: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(latB - latA);
  const dLng = toRad(lngB - lngA);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.max(2, Math.min(35, Math.round((km / 4.8) * 60)));
}

function stop2CategoryLabel(cat: PlaceCategory): string {
  if (cat === 'dessert') return 'Sweet Stop';
  if (cat === 'matcha' || cat === 'brunch') return 'Nightcap Cafe';
  if (cat === 'rooftop') return 'Evening View';
  return 'Stroll Stop';
}

/**
 * Recommends up to `limit` walkable nearby Stop 2 spots (preferring dessert, cafe, and evening views)
 * to pair after Stop 1 for a cozy 2-stop date itinerary.
 */
export function pickSuggestedStop2(
  stop1: { venueName: string; lat: number; lng: number; neighborhood?: string },
  cards: DealtDraftCard[],
  places: Place[],
  limit = 3,
): DateStop2[] {
  const stop1Lower = stop1.venueName.trim().toLowerCase();
  const seen = new Set<string>([stop1Lower]);

  interface Candidate {
    id: string;
    venueName: string;
    neighborhood: string;
    address: string;
    lat: number;
    lng: number;
    category: PlaceCategory;
    walkMins: number;
    score: number;
  }

  const candidates: Candidate[] = [];
  const preferredCats = new Set<PlaceCategory>(['dessert', 'matcha', 'rooftop', 'brunch']);

  const pushCandidate = (item: {
    id: string;
    venueName: string;
    neighborhood: string;
    address: string;
    lat: number;
    lng: number;
    category: PlaceCategory;
  }) => {
    const key = item.venueName.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);

    const walkMins = approxWalkMinutesBetween(stop1.lat, stop1.lng, item.lat, item.lng);
    if (walkMins > 25) return;

    let score = preferredCats.has(item.category) ? 40 : 10;
    if (item.category === 'dessert' || item.category === 'matcha') score += 15;
    score -= walkMins;
    candidates.push({ ...item, walkMins, score });
  };

  for (const p of places) {
    pushCandidate({
      id: p.id,
      venueName: p.name,
      neighborhood: p.neighborhood || stop1.neighborhood || 'Nearby',
      address: p.address || p.neighborhood || '',
      lat: p.lat,
      lng: p.lng,
      category: p.category,
    });
  }

  for (const c of cards) {
    pushCandidate({
      id: c.placeId || c.id,
      venueName: c.venueName,
      neighborhood: c.neighborhood || stop1.neighborhood || 'Nearby',
      address: c.address || c.neighborhood || '',
      lat: c.lat,
      lng: c.lng,
      category: c.category,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.walkMins - b.walkMins);

  return candidates.slice(0, Math.max(1, limit)).map((c) => ({
    id: c.id,
    venueName: c.venueName,
    neighborhood: c.neighborhood,
    address: c.address,
    lat: c.lat,
    lng: c.lng,
    walkMinsFromStop1: c.walkMins,
    categoryLabel: stop2CategoryLabel(c.category),
  }));
}

