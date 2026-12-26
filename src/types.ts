export type ThemeKey = 'patisserie' | 'peach' | 'lavender';

export type FontPairingKey = 'quicksand' | 'fredoka' | 'mplus';

export type SocialSourceKey = 'maps' | 'xhs' | 'tiktok' | 'instagram' | 'facebook';

export type AiProviderKey =
  | 'demo'
  | 'gemini'
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'ollama';

export type PlaceCategory =
  | 'matcha'
  | 'ramen'
  | 'pasta'
  | 'bistro'
  | 'dessert'
  | 'rooftop'
  | 'brunch'
  | 'fusion';

export interface DiscoveryStep {
  id: string;
  source: SocialSourceKey | 'parser' | 'consensus';
  status: 'pending' | 'scanning' | 'done';
  headline: string;
  detail: string;
  countLabel: string;
  url?: string;
}

export interface DiscoveryTrace {
  parsedTags: string[];
  steps: DiscoveryStep[];
  durationMs: number;
  consensusSummary: string;
  totalSignals: number;
}

export interface SocialProof {
  label: string;
  snippet: string;
  url?: string;
}

export interface Place {
  id: string;
  name: string;
  neighborhood: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  priceLevel: '$' | '$$' | '$$$' | '$$$$';
  walkMins: number;
  openUntil: string;
  category: PlaceCategory;
  image: string;
  cuisine?: string;
  website?: string;
  phone?: string;
  openingHours?: string;
  wikimediaCommons?: string;
  photoSource?: 'osm' | 'wikimedia' | 'website' | 'aerial';
  hasRealRating?: boolean;
  quote: string;
  specialties: string[];
  vibeTags: string[];
  matchScore: number;
  consensusCount: number;
  socialProofs: Record<SocialSourceKey, SocialProof>;
  saved?: boolean;
  visitedStamp?: boolean;
}

export interface RsvpMeta {
  venueName: string;
  dateLabel: string;
  status: 'accepted' | 'reschedule';
  guestName?: string;
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: 'you' | 'partner' | 'assistant' | 'rsvp';
  senderName: string;
  text: string;
  timestamp: string;
  discoveryTrace?: DiscoveryTrace;
  placeIds?: string[];
  followUpQuestions?: string[];
  rsvpMeta?: RsvpMeta;
  isError?: boolean;
}

export interface MidpointInfo {
  lat: number;
  lng: number;
  label: string;
  walkMins: number;
  personA: { label: string; lat: number; lng: number };
  personB: { label: string; lat: number; lng: number };
}

export interface DateThread {
  id: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  messages: ChatMessage[];
  activePlaceIds: string[];
  selectedPlaceId?: string;
  partnerJoined?: boolean;
  partnerName?: string;
  roomCode?: string;
  roomSlug?: string;
  midpoint?: MidpointInfo;
}

export interface DateInvitePayload {
  id: string;
  venueId: string;
  venueName: string;
  neighborhood: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  image: string;
  rating: number;
  priceLevel: string;
  hostName: string;
  guestName: string;
  dateISO: string;
  time24: string;
  vibeTag: string;
  personalNote: string;
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  rsvpStatus?: 'pending' | 'accepted' | 'reschedule';
  isMystery?: boolean;
  clueText?: string;
  dressVibe?: string;
  plotTwist?: string;
}

export interface TableRoomPayload {
  slug: string;
  roomCode: string;
  hostName: string;
  threadTitle: string;
  allowGuestAiPrompts: boolean;
  placeIds: string[];
}

export interface CravingMixerInput {
  personAName?: string;
  personACraving: string;
  personALocation?: string;
  personBName?: string;
  personBCraving: string;
  personBLocation?: string;
}

export interface AppSettings {
  theme: ThemeKey;
  fontPairing: FontPairingKey;
  enabledSocialApps: Record<SocialSourceKey, boolean>;
  activeProvider: AiProviderKey;
  providerKeys: Partial<Record<AiProviderKey, string>>;
  providerModels: Record<AiProviderKey, string>;
  ollamaUrl: string;
  allowGuestAiPrompts: boolean;
  dietaryNotes?: string;
  maxBudget?: '$' | '$$' | '$$$' | '$$$$';
}

export interface DiscoveryQueryParams {
  prompt: string;
  cravingMixer?: CravingMixerInput;
  pastedUrl?: string;
  enabledSources: SocialSourceKey[];
  settings: AppSettings;
  history: ChatMessage[];
  knownPlaces?: Place[];
  onTraceUpdate?: (trace: DiscoveryTrace) => void;
}

export interface DiscoveryQueryResult {
  replyText: string;
  places: Place[];
  trace: DiscoveryTrace;
  midpoint?: MidpointInfo;
  suggestedTitle?: string;
}

// ---------------------------------------------------------------------------
// Couple Date Game Types
// ---------------------------------------------------------------------------

export type GameDeckKey =
  | 'cozy-15'
  | 'golden-hour'
  | 'rainy-sanctuary'
  | 'late-sweet'
  | 'custom-ai';

export type GameStageMode = 'draft' | 'surprise' | 'on-date' | 'passport';

export type BingoSquareId =
  | 'halfway-match'
  | 'under-15'
  | 'mystery-seal'
  | 'rainy-walk'
  | 'dessert-first'
  | 'ordered-for-me'
  | 'new-block'
  | 'window-table'
  | 'late-walk';

export interface BingoSquareDef {
  id: BingoSquareId;
  title: string;
  subtitle: string;
  badge: string;
}

export interface DraftCardTemplate {
  id: string;
  deck: GameDeckKey;
  title: string;
  subtitle: string;
  category: PlaceCategory;
  budgetLabel: string;
  defaultClue: string;
  dressVibe: string;
  spotKeywords: string[];
}

export interface DealtDraftCard {
  id: string;
  templateId: string;
  deck: GameDeckKey;
  title: string;
  subtitle: string;
  venueName: string;
  neighborhood: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  budgetLabel: string;
  walkMinsYou: number;
  walkMinsPartner: number;
  clue: string;
  dressVibe: string;
  placeId?: string;
  image?: string;
  website?: string;
  wikimediaCommons?: string;
  cuisine?: string;
  openingHours?: string;
  phone?: string;
  aerialImage?: string;
}

export interface DateStop2 {
  id: string;
  venueName: string;
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  walkMinsFromStop1: number;
  categoryLabel: string;
}

export interface SavedDatePlan {
  id: string;
  venueName: string;
  neighborhood: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  walkMins: number;
  categoryLabel: string;
  dateIdea: string;
  createdAtLabel: string;
  matchedTogether?: boolean;
  placeId?: string;
  image?: string;
  website?: string;
  wikimediaCommons?: string;
  cuisine?: string;
  openingHours?: string;
  phone?: string;
  stop2?: DateStop2;
}

export interface PlotTwistStamp {
  id: string;
  label: string;
  detail: string;
  bingoTag?: BingoSquareId;
}

export interface ScratchCoasterPrompt {
  id: string;
  pactTitle: string;
  pactDetail: string;
  sparkQuestion: string;
  bingoTag?: BingoSquareId;
}

export interface WalkSpotToken {
  id: string;
  label: string;
  environment: 'any' | 'water' | 'park' | 'night' | 'street';
}

export interface PlayerDraftTurn {
  playerName: string;
  doubleHeartId: string;
  goldenVetoId: string;
  plotTwistId: string;
}

export interface PlayCardSnapshot {
  id: string;
  venueName: string;
  neighborhood: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  walkMins: number;
  subtitle?: string;
}

export interface PlaySessionPayload {
  mode: 'draft' | 'surprise';
  deck: GameDeckKey;
  areaLabel: string;
  lat: number;
  lng: number;
  seed: number;
  cardIds: string[];
  cardSnapshots?: PlayCardSnapshot[];
  turn1?: PlayerDraftTurn;
  turn2?: PlayerDraftTurn;
  roomId?: string;
  mysteryClue?: string;
  dressVibe?: string;
  stop1Name?: string;
  stop2Clue?: string;
}

export interface MysteryTrailStop {
  id: string;
  stopNumber: 1 | 2;
  label: string;
  venueName: string;
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  clueText: string;
  dressVibe: string;
  walkMins: number;
  sealed: boolean;
  placeId?: string;
}

export interface PolaroidMemory {
  id: string;
  venueName: string;
  neighborhood: string;
  city: string;
  lat: number;
  lng: number;
  dateISO: string;
  deck?: GameDeckKey;
  plotTwist?: string;
  photoDataUrl?: string;
  aerialFallbackUrl?: string;
  youNote: string;
  partnerNote: string;
  youName: string;
  partnerName: string;
  walkMinsYou?: number;
  walkMinsPartner?: number;
  rankScore: number;
  bingoTags: BingoSquareId[];
  capsuleUnlockDateISO?: string;
  createdAt: number;
}
