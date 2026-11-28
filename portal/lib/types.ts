import type { ActivityKind } from './stages'

export type Client = {
  id: string
  user_id: string | null
  email: string
  full_name: string
  phone: string | null
  goals: string[]
  credit_range: string | null
  business_status: string | null
  business_name: string | null
  funding_goal: string | null
  timeline: string | null
  challenge: string | null
  stage: number
  status: 'active' | 'paused' | 'completed'
  referral_code?: string | null
  created_at: string
  updated_at: string
}

export type Task = {
  id: string
  client_id: string
  title: string
  details: string | null
  owner: 'client' | 'team'
  stage: number
  status: 'open' | 'submitted' | 'done'
  due_date: string | null
  link_url: string | null
  created_at: string
  completed_at: string | null
}

export type Activity = {
  id: string
  client_id: string
  kind: ActivityKind
  title: string
  body: string | null
  visible_to_client: boolean
  author_name: string | null
  created_at: string
}

export type DocumentRow = {
  id: string
  client_id: string
  task_id: string | null
  name: string
  path: string
  size_bytes: number | null
  created_at: string
}

export type LearningProgress = {
  module_id: string
  known_cards: number[]
  quiz_best: number | null
  quiz_attempts: number
  completed_at: string | null
  updated_at: string
}
