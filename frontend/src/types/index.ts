export type UserRole = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  department: string;
  is_active: boolean;
  created_at: string;
}

export interface CampusLocation {
  id: string;
  name: string;
  zone: string;
  type: string;
  x: number;
  y: number;
  description: string;
}

export interface ItemReport {
  id: number;
  user_id: number;
  reporter_name?: string;
  report_type?: 'lost' | 'found';
  title: string;
  category: string;
  description: string;
  image_urls: string[];
  location_id: string;
  location_name: string;
  location_detail: string;
  lost_at?: string;
  found_at?: string;
  event_at?: string;
  distinctive_features?: string;
  distinctive_characteristics?: string | null;
  identifying_characteristics?: string | null;
  color: string;
  brand: string;
  storage_location?: string;
  contact_preference?: string | null;
  finder_contact?: string | null;
  status: string;
  intake_metadata: Record<string, any>;
  image_analysis: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ScoreFactorDetail {
  score: number;
  weight: number;
  reason?: string;
}

export interface MatchRecord {
  id: number;
  lost_item_id: number;
  found_item_id: number;
  confidence_score: number;
  score_breakdown: {
    image_similarity: ScoreFactorDetail;
    description_similarity: ScoreFactorDetail;
    category_attributes: ScoreFactorDetail;
    location_proximity: ScoreFactorDetail;
    time_proximity: ScoreFactorDetail;
    disclaimer?: string;
  };
  matching_factors: string[];
  status: string;
  is_duplicate: boolean;
  created_at: string;
  updated_at: string;
  lost_item: ItemReport;
  found_item: ItemReport;
  active_claim_id?: number | null;
  active_claim_status?: string | null;
}

export interface VerificationQuestion {
  id: string;
  question: string;
  hint_category: string;
}

export interface VerificationAnswer {
  id: string;
  question: string;
  answer: string;
}

export interface ClaimRecord {
  id: number;
  match_id: number;
  claimant_id: number;
  claimant_name?: string;
  status: string;
  verification_questions: VerificationQuestion[];
  verification_answers: VerificationAnswer[];
  ai_verification_score: number;
  ai_verification_notes: string;
  flagged_suspicious: boolean;
  flag_reason: string;
  admin_notes: string;
  handover_location: string;
  handover_time: string;
  handover_instructions: string;
  handover_code: string;
  created_at: string;
  updated_at: string;
  match?: MatchRecord | null;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  related_match_id?: number | null;
  related_claim_id?: number | null;
  is_read: boolean;
  created_at: string;
}

export interface AgentTimelineStep {
  id: number;
  entity_type?: string;
  agent_name: string;
  step_order: number;
  action: string;
  summary: string;
  details?: Record<string, any>;
  created_at: string;
}

export const ITEM_CATEGORIES = [
  'Electronics',
  'ID Cards',
  'Wallets',
  'Bags',
  'Books',
  'Clothing',
  'Accessories',
  'Keys',
  'Other',
] as const;
