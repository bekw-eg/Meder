
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "card_carriers": {
                  Row: {
                    "card_id": string,"code": string,"created_at": string,"enabled": boolean,"id": string,"kind": string,"label": string | null,"revision": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"code"?: string,"created_at"?: string,"enabled"?: boolean,"id"?: string,"kind": string,"label"?: string | null,"revision"?: string,"updated_at"?: string
                  }
                  Update: {
                    "card_id"?: string,"code"?: string,"created_at"?: string,"enabled"?: boolean,"id"?: string,"kind"?: string,"label"?: string | null,"revision"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_carriers_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"card_checks": {
                  Row: {
                    "card_id": string,"completed_at": string | null,"fingerprint": string,"revision": string,"scanned_at": string | null,"started_at": string,"telegram": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"completed_at"?: string | null,"fingerprint": string,"revision"?: string,"scanned_at"?: string | null,"started_at"?: string,"telegram"?: string
                  }
                  Update: {
                    "card_id"?: string,"completed_at"?: string | null,"fingerprint"?: string,"revision"?: string,"scanned_at"?: string | null,"started_at"?: string,"telegram"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_checks_card_id_fkey"
      columns: ["card_id"]
isOneToOne: true
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"cards": {
                  Row: {
                    "birth_date": string | null,"birth_year": number | null,"bracelet_code": string,"bracelet_lost_since": string | null,"bracelet_notify_team": boolean,"communicator": (string)[],"consent_at": string | null,"created_at": string,"do_list": (string)[],"dont_list": (string)[],"id": string,"is_active": boolean,"last_notified_at": string | null,"medic_access": Database["public"]['Enums']["medic_access_mode"],"medications": string,"missing_since": string | null,"owner_id": string,"person_name": string,"photo_path": string | null,"photo_url": string | null,"pin_hash": string | null,"public_code": string,"public_fields": NonNullable<Json>,"rescue_meds": string,"seizure_timer_minutes": number | null,"summary": string,"updated_at": string,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date"?: string | null,"birth_year"?: number | null,"bracelet_code"?: string,"bracelet_lost_since"?: string | null,"bracelet_notify_team"?: boolean,"communicator"?: (string)[],"consent_at"?: string | null,"created_at"?: string,"do_list"?: (string)[],"dont_list"?: (string)[],"id"?: string,"is_active"?: boolean,"last_notified_at"?: string | null,"medic_access"?: Database["public"]['Enums']["medic_access_mode"],"medications"?: string,"missing_since"?: string | null,"owner_id": string,"person_name": string,"photo_path"?: string | null,"photo_url"?: string | null,"pin_hash"?: string | null,"public_code": string,"public_fields"?: NonNullable<Json>,"rescue_meds"?: string,"seizure_timer_minutes"?: number | null,"summary"?: string,"updated_at"?: string,"weight_kg"?: number | null
                  }
                  Update: {
                    "birth_date"?: string | null,"birth_year"?: number | null,"bracelet_code"?: string,"bracelet_lost_since"?: string | null,"bracelet_notify_team"?: boolean,"communicator"?: (string)[],"consent_at"?: string | null,"created_at"?: string,"do_list"?: (string)[],"dont_list"?: (string)[],"id"?: string,"is_active"?: boolean,"last_notified_at"?: string | null,"medic_access"?: Database["public"]['Enums']["medic_access_mode"],"medications"?: string,"missing_since"?: string | null,"owner_id"?: string,"person_name"?: string,"photo_path"?: string | null,"photo_url"?: string | null,"pin_hash"?: string | null,"public_code"?: string,"public_fields"?: NonNullable<Json>,"rescue_meds"?: string,"seizure_timer_minutes"?: number | null,"summary"?: string,"updated_at"?: string,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cards_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "card_id": string,"id": string,"name": string,"phone": string,"priority": number,"relation": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"id"?: string,"name": string,"phone": string,"priority"?: number,"relation"?: string
                  }
                  Update: {
                    "card_id"?: string,"id"?: string,"name"?: string,"phone"?: string,"priority"?: number,"relation"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"family_events": {
                  Row: {
                    "card_id": string,"happened_at": string,"id": string,"kind": string,"label": string,"role": Database["public"]['Enums']["family_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"happened_at"?: string,"id"?: string,"kind": string,"label": string,"role": Database["public"]['Enums']["family_role"]
                  }
                  Update: {
                    "card_id"?: string,"happened_at"?: string,"id"?: string,"kind"?: string,"label"?: string,"role"?: Database["public"]['Enums']["family_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_events_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"family_members": {
                  Row: {
                    "accepted_at": string | null,"card_id": string,"created_at": string,"deadline": string | null,"email": string,"hours": number | null,"id": string,"inviter": string | null,"label": string,"member_id": string | null,"revision": string,"role": Database["public"]['Enums']["family_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"card_id": string,"created_at"?: string,"deadline"?: string | null,"email": string,"hours"?: number | null,"id"?: string,"inviter"?: string | null,"label": string,"member_id"?: string | null,"revision"?: string,"role": Database["public"]['Enums']["family_role"]
                  }
                  Update: {
                    "accepted_at"?: string | null,"card_id"?: string,"created_at"?: string,"deadline"?: string | null,"email"?: string,"hours"?: number | null,"id"?: string,"inviter"?: string | null,"label"?: string,"member_id"?: string | null,"revision"?: string,"role"?: Database["public"]['Enums']["family_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_members_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"family_reviews": {
                  Row: {
                    "card_id": string,"days": number,"due_at": string,"queued_id": string | null,"telegram": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"days": number,"due_at": string,"queued_id"?: string | null,"telegram"?: boolean
                  }
                  Update: {
                    "card_id"?: string,"days"?: number,"due_at"?: string,"queued_id"?: string | null,"telegram"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_reviews_card_id_fkey"
      columns: ["card_id"]
isOneToOne: true
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"issued_code_hashes": {
                  Row: {
                    "digest": string
                  }
                  ComputedFields: never
                  Insert: {
                    "digest": string
                  }
                  Update: {
                    "digest"?: string
                  }
                  Relationships: [
                  ]
                },"medical_flags": {
                  Row: {
                    "card_id": string,"id": string,"note": string,"position": number,"type": Database["public"]['Enums']["medical_flag_type"],"visible_level": Database["public"]['Enums']["visibility_level"]
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"id"?: string,"note"?: string,"position"?: number,"type": Database["public"]['Enums']["medical_flag_type"],"visible_level"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Update: {
                    "card_id"?: string,"id"?: string,"note"?: string,"position"?: number,"type"?: Database["public"]['Enums']["medical_flag_type"],"visible_level"?: Database["public"]['Enums']["visibility_level"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "medical_flags_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"pin_attempts": {
                  Row: {
                    "attempted_at": string,"card_id": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"card_id": string,"id"?: never
                  }
                  Update: {
                    "attempted_at"?: string,"card_id"?: string,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "pin_attempts_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"notification_locale": string,"public_scan_sound": boolean,"telegram_chat_id": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"notification_locale"?: string,"public_scan_sound"?: boolean,"telegram_chat_id"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"notification_locale"?: string,"public_scan_sound"?: boolean,"telegram_chat_id"?: number | null
                  }
                  Relationships: [
                  ]
                },"rate_limit_hits": {
                  Row: {
                    "hit_at": string,"id": number,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hit_at"?: string,"id"?: never,"key": string
                  }
                  Update: {
                    "hit_at"?: string,"id"?: never,"key"?: string
                  }
                  Relationships: [
                  ]
                },"rescue_incidents": {
                  Row: {
                    "acknowledged_at": string | null,"bracelet": boolean,"card_id": string,"carrier_id": string,"closed_at": string | null,"expires_at": string,"geo": Json | null,"id": string,"leaving_at": string | null,"messages": NonNullable<Json>,"notified_count": number,"session_hash": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"bracelet": boolean,"card_id": string,"carrier_id": string,"closed_at"?: string | null,"expires_at"?: string,"geo"?: Json | null,"id": string,"leaving_at"?: string | null,"messages"?: NonNullable<Json>,"notified_count"?: number,"session_hash": string,"started_at"?: string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"bracelet"?: boolean,"card_id"?: string,"carrier_id"?: string,"closed_at"?: string | null,"expires_at"?: string,"geo"?: Json | null,"id"?: string,"leaving_at"?: string | null,"messages"?: NonNullable<Json>,"notified_count"?: number,"session_hash"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rescue_incidents_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"scan_log": {
                  Row: {
                    "access_level": Database["public"]['Enums']["access_level"],"accuracy_m": number | null,"card_id": string,"carrier_id": string | null,"carrier_kind": string | null,"carrier_label": string | null,"carrier_revision": string | null,"contact_called_at": string | null,"emergency_called_at": string | null,"id": string,"lat": number | null,"lng": number | null,"scan_session_hash": string | null,"scanned_at": string,"seizure_duration_s": number | null,"seizure_overdue_at": string | null,"seizure_started_at": string | null,"user_agent_short": string | null,"via": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_level"?: Database["public"]['Enums']["access_level"],"accuracy_m"?: number | null,"card_id": string,"carrier_id"?: string | null,"carrier_kind"?: string | null,"carrier_label"?: string | null,"carrier_revision"?: string | null,"contact_called_at"?: string | null,"emergency_called_at"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"scan_session_hash"?: string | null,"scanned_at"?: string,"seizure_duration_s"?: number | null,"seizure_overdue_at"?: string | null,"seizure_started_at"?: string | null,"user_agent_short"?: string | null,"via"?: string | null
                  }
                  Update: {
                    "access_level"?: Database["public"]['Enums']["access_level"],"accuracy_m"?: number | null,"card_id"?: string,"carrier_id"?: string | null,"carrier_kind"?: string | null,"carrier_label"?: string | null,"carrier_revision"?: string | null,"contact_called_at"?: string | null,"emergency_called_at"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"scan_session_hash"?: string | null,"scanned_at"?: string,"seizure_duration_s"?: number | null,"seizure_overdue_at"?: string | null,"seizure_started_at"?: string | null,"user_agent_short"?: string | null,"via"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "scan_log_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"team_outbox": {
                  Row: {
                    "attempts": number,"card_id": string,"chat_id": number,"created_at": string,"envelope": string,"expires_at": string,"failed_at": string | null,"failure": string | null,"id": string,"next_attempt_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"card_id": string,"chat_id": number,"created_at"?: string,"envelope": string,"expires_at"?: string,"failed_at"?: string | null,"failure"?: string | null,"id"?: string,"next_attempt_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"card_id"?: string,"chat_id"?: number,"created_at"?: string,"envelope"?: string,"expires_at"?: string,"failed_at"?: string | null,"failure"?: string | null,"id"?: string,"next_attempt_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_outbox_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"telegram_link_codes": {
                  Row: {
                    "code": string,"created_at": string,"expires_at": string,"owner_id": string,"recipient_label": string | null,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"expires_at": string,"owner_id": string,"recipient_label"?: string | null,"used_at"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"expires_at"?: string,"owner_id"?: string,"recipient_label"?: string | null,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "telegram_link_codes_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"telegram_outbox": {
                  Row: {
                    "attempts": number,"batch_id": string,"card_id": string,"chat_id": number,"envelope": string,"expires_at": string,"id": string,"next_attempt_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"batch_id": string,"card_id": string,"chat_id": number,"envelope": string,"expires_at"?: string,"id"?: string,"next_attempt_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"batch_id"?: string,"card_id"?: string,"chat_id"?: number,"envelope"?: string,"expires_at"?: string,"id"?: string,"next_attempt_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "telegram_outbox_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"telegram_recipients": {
                  Row: {
                    "chat_id": number,"created_at": string,"id": string,"label": string,"owner_id": string,"rescue_priority": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "chat_id": number,"created_at"?: string,"id"?: string,"label": string,"owner_id": string,"rescue_priority"?: string | null
                  }
                  Update: {
                    "chat_id"?: number,"created_at"?: string,"id"?: string,"label"?: string,"owner_id"?: string,"rescue_priority"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "telegram_recipients_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"telegram_undelivered": {
                  Row: {
                    "card_id": string | null,"chat_id": number,"created_at": string,"id": number,"owner_id": string,"queued_at": string | null,"reason": string,"recipient_label": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id"?: string | null,"chat_id": number,"created_at"?: string,"id"?: never,"owner_id": string,"queued_at"?: string | null,"reason": string,"recipient_label"?: string | null
                  }
                  Update: {
                    "card_id"?: string | null,"chat_id"?: number,"created_at"?: string,"id"?: never,"owner_id"?: string,"queued_at"?: string | null,"reason"?: string,"recipient_label"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "telegram_undelivered_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "telegram_undelivered_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "carrier_activity":
{ Args: { "p_card": string }; Returns: {
              "carrier_id": string,"earlier": boolean,"scanned_at": string,"via": string
            }[]
                           },
"claim_scan_notification":
{ Args: { "p_card_id": string,"p_seconds"?: number }; Returns: boolean
                           },
"claim_team_outbox":
{ Args: { "p_id"?: string }; Returns: {
              "attempts": number,
"card_id": string,
"chat_id": number,
"created_at": string,
"envelope": string,
"expires_at": string,
"failed_at": string | null,
"failure": string | null,
"id": string,
"next_attempt_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "team_outbox"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_telegram_outbox":
{ Args: { "p_batch_id"?: string }; Returns: {
              "attempts": number,
"batch_id": string,
"card_id": string,
"chat_id": number,
"envelope": string,
"expires_at": string,
"id": string,
"next_attempt_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "telegram_outbox"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_telegram_tick":
{ Args: { "p_ticket": string }; Returns: boolean
                           },
"defer_telegram_chat":
{ Args: { "p_chat_id": number,"p_seconds": number }; Returns: undefined
                           },
"drop_blocked_telegram_chat":
{ Args: { "p_chat_id": number }; Returns: boolean
                           },
"due_family_reviews":
{ Args: Record<PropertyKey, never>; Returns: {
              "card_id": string,"chat_id": number,"due_at": string,"locale": string
            }[]
                           },
"edit_family_card":
{ Args: { "p_actor": string,"p_contacts": Json,"p_flags": Json,"p_id": string,"p_revision": string,"p_values": Json,"p_version": string }; Returns: string
                           },
"encrypted_backup":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"encrypted_backup_bundle":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"expire_family":
{ Args: { "p_card"?: string }; Returns: undefined
                           },
"fail_telegram_job":
{ Args: { "p_job_id": string,"p_reason": string }; Returns: undefined
                           },
"invite_family":
{ Args: { "p_actor": string,"p_card": string,"p_email": string,"p_hours": number,"p_label": string,"p_role": Database["public"]['Enums']["family_role"] }; Returns: string
                           },
"manage_carrier":
{ Args: { "p_card": string,"p_id"?: string,"p_label"?: string,"p_op": string,"p_updated_at"?: string }; Returns: string
                           },
"manage_family":
{ Args: { "p_action": string,"p_actor": string,"p_hours"?: number,"p_id": string,"p_revision": string,"p_role"?: Database["public"]['Enums']["family_role"] }; Returns: string
                           },
"move_telegram_jobs_to_undelivered":
{ Args: { "p_job_ids": (string)[],"p_reason": string }; Returns: number
                           },
"orphaned_card_photos":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"queue_family_review":
{ Args: { "p_card": string,"p_chat": number,"p_due": string,"p_envelope": string,"p_id": string }; Returns: boolean
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_max": number,"p_window_s": number }; Returns: number
                           },
"rate_limit_refund":
{ Args: { "p_key": string }; Returns: boolean
                           },
"record_card_scan":
{ Args: { "p_card_id": string,"p_carrier_revision"?: string,"p_level": Database["public"]['Enums']["access_level"],"p_rate_key"?: string,"p_session_hash"?: string,"p_user_agent_short"?: string,"p_via"?: string }; Returns: {
              "is_new": boolean,"scan_id": string
            }[]
                           },
"redeem_telegram_link":
{ Args: { "p_chat_id": number,"p_code": string }; Returns: {
              "label": string,"outcome": string
            }[]
                           },
"replace_card_details":
{ Args: { "p_card_id": string,"p_contacts": Json,"p_flags": Json }; Returns: undefined
                           },
"rescue_command":
{ Args: { "p_actor": Json,"p_input": Json,"p_jobs": Json }; Returns: Json
                           },
"save_card":
{ Args: { "p_card_id"?: string,"p_contacts": Json,"p_expected_updated_at"?: string,"p_flags": Json,"p_values": Json }; Returns: string
                           },
"save_scan_location":
{ Args: { "p_accuracy_m"?: number,"p_card_id": string,"p_jobs": Json,"p_lat": number,"p_lng": number,"p_scan_id": string,"p_session_hash": string }; Returns: string
                           },
"set_family_review":
{ Args: { "p_actor": string,"p_card": string,"p_days": number,"p_telegram": boolean }; Returns: string
                           },
"stop_telegram_chat":
{ Args: { "p_chat_id": number }; Returns: boolean
                           },
"team_outbox_health":
{ Args: Record<PropertyKey, never>; Returns: {
              "failures_last_hour": number,"oldest_pending_s": number,"pending": number
            }[]
                           },
"telegram_outbox_health":
{ Args: Record<PropertyKey, never>; Returns: {
              "failures_last_hour": number,"oldest_pending_s": number,"pending": number
            }[]
                           },
"telegram_tick_healthy":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"try_pin_attempt":
{ Args: { "p_card_id": string,"p_max"?: number,"p_window"?: string }; Returns: boolean
                           },
"unlink_telegram":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           }
          }
          Enums: {
            "access_level": "public"|"medic"|"emergency","family_role": "viewer"|"editor"|"sitter","medic_access_mode": "break_glass"|"pin","medical_flag_type": "pacemaker"|"epilepsy"|"autism"|"cerebral_palsy"|"diabetes"|"allergy"|"other","visibility_level": "public"|"medic"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "access_level": ["public", "medic", "emergency"],"family_role": ["viewer", "editor", "sitter"],"medic_access_mode": ["break_glass", "pin"],"medical_flag_type": ["pacemaker", "epilepsy", "autism", "cerebral_palsy", "diabetes", "allergy", "other"],"visibility_level": ["public", "medic"]
          }
        }
} as const
