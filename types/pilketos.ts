export interface AdminUser {
  id: number
  name: string
  username: string
  email: string
  role: string
  created_at: string
}

export interface CandidatePublic {
  id: number
  candidate_number: number
  username: string
  chairman_name: string
  vice_chairman_name: string
  slogan: string
  motto: string
  photo_drive_id: string
  photo_url: string
  video_url: string
  video_embed_url: string | null
  instagram: string
  vision: string
  mission: string
  programs: string
  color: string
  votes_count?: number
  percentage?: number
  created_at?: string
  updated_at?: string
}

export interface VoterPublic {
  id: number
  nis: string
  name: string
  class_name: string
  attendance_number: number | null
  gender: 'L' | 'P'
  token: string
  has_voted: boolean
  voted_at: string
  voting_ip?: string
  voted_candidate_id?: number | null
  vote_hash?: string
  is_banned: boolean
  banned_at: string
  ban_reason: string
  created_at?: string
  updated_at?: string
}

export interface CandidateQuestionItem {
  id: number
  candidate_id: number
  candidate_number?: number
  chairman_name?: string
  candidate_color?: string
  student_name: string
  student_class: string
  question: string
  answer: string
  answered_at: string
  is_approved: boolean
  created_at: string
}

export interface VoterWishItem {
  id: number
  voter_id: number | null
  student_name: string
  student_class: string
  wish: string
  color_tag: 'amber' | 'emerald' | 'sky' | 'purple' | 'rose'
  likes_count: number
  is_visible: boolean
  created_at: string
}

export interface PublicSiteConfig {
  election_title: string
  school_name: string
  period: string
  start_time: string
  end_time: string
  is_active: boolean
  show_quick_count: boolean
  allow_registration: boolean
  show_wishes: boolean
  stand_voting_active: boolean
  show_stand_ranking: boolean
  announcement: string
  has_voter_session?: boolean
  has_admin_session?: boolean
  has_candidate_session?: boolean
}

export interface StandItem {
  id: number
  stand_number: number
  name: string
  team_or_class: string
  category: string
  description: string
  icon: string
  color: string
  is_active: boolean
  votes_count?: number
  percentage?: number
  created_at?: string
  updated_at?: string
}

export interface ClassLeaderboardItem {
  class_name: string
  total: number
  voted: number
  unvoted: number
  percent: number
}
