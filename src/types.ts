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
