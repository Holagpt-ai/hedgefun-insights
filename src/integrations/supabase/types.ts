export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          attempt_count: number
          completed_at: string | null
          id: string
          last_error: string | null
          processing_started_at: string | null
          requested_at: string
          status: string
          subject_fingerprint: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          completed_at?: string | null
          id?: string
          last_error?: string | null
          processing_started_at?: string | null
          requested_at?: string
          status?: string
          subject_fingerprint: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempt_count?: number
          completed_at?: string | null
          id?: string
          last_error?: string | null
          processing_started_at?: string | null
          requested_at?: string
          status?: string
          subject_fingerprint?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      affiliate_applications: {
        Row: {
          audience_size: string | null
          email: string
          id: string
          name: string
          promotion_plan: string | null
          submitted_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          audience_size?: string | null
          email: string
          id?: string
          name: string
          promotion_plan?: string | null
          submitted_at?: string | null
          website_url?: string | null
        }
        Update: {
          audience_size?: string | null
          email?: string
          id?: string
          name?: string
          promotion_plan?: string | null
          submitted_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      after_hours_feed_state: {
        Row: {
          gainer_count: number
          generation_id: string
          loser_count: number
          provider_as_of_max: string | null
          provider_as_of_min: string | null
          session_date: string
          state_key: string
          status: string
          synced_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gainer_count: number
          generation_id: string
          loser_count: number
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          session_date: string
          state_key: string
          status: string
          synced_at: string
          updated_at: string
        }
        Update: {
          gainer_count?: number
          generation_id?: string
          loser_count?: number
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          session_date?: string
          state_key?: string
          status?: string
          synced_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      after_hours_mover_results: {
        Row: {
          change_amount: number
          change_percent: number
          company_name: string | null
          extended_last: number
          generation_id: string
          observation_source: string
          provider_as_of: string
          rank: number
          regular_close: number
          side: string
          symbol: string
          updated_at: string
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          change_amount: number
          change_percent: number
          company_name?: string | null
          extended_last: number
          generation_id: string
          observation_source: string
          provider_as_of: string
          rank: number
          regular_close: number
          side: string
          symbol: string
          updated_at: string
          volume?: number | null
        }
        Update: {
          change_amount?: number
          change_percent?: number
          company_name?: string | null
          extended_last?: number
          generation_id?: string
          observation_source?: string
          provider_as_of?: string
          rank?: number
          regular_close?: number
          side?: string
          symbol?: string
          updated_at?: string
          volume?: number | null
        }
        Relationships: []
      }
      agentic_seo_log: {
        Row: {
          audit_passed: boolean | null
          audit_score: number | null
          auditor_model: string | null
          created_at: string | null
          cts_composite_score: number | null
          generated_content: Json | null
          generator_model: string | null
          id: string
          page_type: string
          symbol: string
          tier: string | null
        }
        ComputedFields: never
        Insert: {
          audit_passed?: boolean | null
          audit_score?: number | null
          auditor_model?: string | null
          created_at?: string | null
          cts_composite_score?: number | null
          generated_content?: Json | null
          generator_model?: string | null
          id?: string
          page_type: string
          symbol: string
          tier?: string | null
        }
        Update: {
          audit_passed?: boolean | null
          audit_score?: number | null
          auditor_model?: string | null
          created_at?: string | null
          cts_composite_score?: number | null
          generated_content?: Json | null
          generator_model?: string | null
          id?: string
          page_type?: string
          symbol?: string
          tier?: string | null
        }
        Relationships: []
      }
      ai_conversation_sessions: {
        Row: {
          id: string
          last_active_at: string
          message_count: number
          metadata: NonNullable<Json>
          session_token: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_active_at?: string
          message_count?: number
          metadata?: NonNullable<Json>
          session_token: string
          started_at?: string
          user_id: string
        }
        Update: {
          id?: string
          last_active_at?: string
          message_count?: number
          metadata?: NonNullable<Json>
          session_token?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          metadata: NonNullable<Json>
          surface: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          surface?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          surface?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_daily_briefings: {
        Row: {
          briefing_date: string
          briefing_text: string
          generated_at: string
          highlights: NonNullable<Json>
          id: string
          stats: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          briefing_date?: string
          briefing_text: string
          generated_at?: string
          highlights?: NonNullable<Json>
          id?: string
          stats?: NonNullable<Json>
          user_id: string
        }
        Update: {
          briefing_date?: string
          briefing_text?: string
          generated_at?: string
          highlights?: NonNullable<Json>
          id?: string
          stats?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      ai_daily_logs: {
        Row: {
          created_at: string
          entry_type: string
          id: number
          log_date: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_type: string
          id?: number
          log_date?: string
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          entry_type?: string
          id?: number
          log_date?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          model: string | null
          role: string
          tool_calls: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          model?: string | null
          role: string
          tool_calls?: NonNullable<Json>
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          model?: string | null
          role?: string
          tool_calls?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_accounts: {
        Row: {
          asset_class: string
          asset_permissions: NonNullable<Json>
          broker_account_ref: string | null
          broker_provider: string | null
          created_at: string
          currency: string
          display_name: string | null
          environment: string
          id: string
          starting_capital: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          asset_permissions?: NonNullable<Json>
          broker_account_ref?: string | null
          broker_provider?: string | null
          created_at?: string
          currency?: string
          display_name?: string | null
          environment: string
          id?: string
          starting_capital?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          asset_class?: string
          asset_permissions?: NonNullable<Json>
          broker_account_ref?: string | null
          broker_provider?: string | null
          created_at?: string
          currency?: string
          display_name?: string | null
          environment?: string
          id?: string
          starting_capital?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_trader_audit_events: {
        Row: {
          actor_type: string
          broker_order_id: string | null
          context_snapshot_id: string | null
          created_at: string
          critic_review_id: string | null
          decision_id: string | null
          event_type: string
          id: string
          occurred_at: string
          order_intent_id: string | null
          payload: NonNullable<Json>
          position_id: string | null
          reflection_id: string | null
          risk_decision_id: string | null
          schema_version: string
          session_id: string | null
          trade_id: string | null
          trade_plan_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_type: string
          broker_order_id?: string | null
          context_snapshot_id?: string | null
          created_at?: string
          critic_review_id?: string | null
          decision_id?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          order_intent_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          reflection_id?: string | null
          risk_decision_id?: string | null
          schema_version?: string
          session_id?: string | null
          trade_id?: string | null
          trade_plan_id?: string | null
        }
        Update: {
          actor_type?: string
          broker_order_id?: string | null
          context_snapshot_id?: string | null
          created_at?: string
          critic_review_id?: string | null
          decision_id?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          order_intent_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          reflection_id?: string | null
          risk_decision_id?: string | null
          schema_version?: string
          session_id?: string | null
          trade_id?: string | null
          trade_plan_id?: string | null
        }
        Relationships: []
      }
      ai_trader_context_snapshots: {
        Row: {
          asset_class: string
          catalyst_refs: NonNullable<Json>
          context_hash: string
          created_at: string
          historical_refs: NonNullable<Json>
          id: string
          market_session: string
          market_state_json: NonNullable<Json>
          observed_at: string
          operating_mode: string
          quote_timestamp: string | null
          schema_version: string
          security_id: string | null
          session_id: string | null
          source_provenance: NonNullable<Json>
          stocksist_signals_json: NonNullable<Json>
          symbol: string
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          catalyst_refs?: NonNullable<Json>
          context_hash: string
          created_at?: string
          historical_refs?: NonNullable<Json>
          id?: string
          market_session: string
          market_state_json?: NonNullable<Json>
          observed_at: string
          operating_mode: string
          quote_timestamp?: string | null
          schema_version: string
          security_id?: string | null
          session_id?: string | null
          source_provenance?: NonNullable<Json>
          stocksist_signals_json?: NonNullable<Json>
          symbol: string
        }
        Update: {
          asset_class?: string
          catalyst_refs?: NonNullable<Json>
          context_hash?: string
          created_at?: string
          historical_refs?: NonNullable<Json>
          id?: string
          market_session?: string
          market_state_json?: NonNullable<Json>
          observed_at?: string
          operating_mode?: string
          quote_timestamp?: string | null
          schema_version?: string
          security_id?: string | null
          session_id?: string | null
          source_provenance?: NonNullable<Json>
          stocksist_signals_json?: NonNullable<Json>
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_context_snapshots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_counterfactuals: {
        Row: {
          alternative_action: string
          alternative_entry: number | null
          alternative_exit: number | null
          alternative_stop: number | null
          created_at: string
          decision_id: string | null
          estimated_outcome: NonNullable<Json>
          id: string
          limitations: string
          methodology: string
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          alternative_action: string
          alternative_entry?: number | null
          alternative_exit?: number | null
          alternative_stop?: number | null
          created_at?: string
          decision_id?: string | null
          estimated_outcome?: NonNullable<Json>
          id?: string
          limitations: string
          methodology: string
          trade_id?: string | null
        }
        Update: {
          alternative_action?: string
          alternative_entry?: number | null
          alternative_exit?: number | null
          alternative_stop?: number | null
          created_at?: string
          decision_id?: string | null
          estimated_outcome?: NonNullable<Json>
          id?: string
          limitations?: string
          methodology?: string
          trade_id?: string | null
        }
        Relationships: []
      }
      ai_trader_decision_evidence: {
        Row: {
          context_snapshot_id: string | null
          created_at: string
          decision_id: string
          episode_id: string | null
          id: string
          relevance_inputs: NonNullable<Json>
          source_id: string
          source_type: string
          used_by_role: string | null
        }
        ComputedFields: never
        Insert: {
          context_snapshot_id?: string | null
          created_at?: string
          decision_id: string
          episode_id?: string | null
          id?: string
          relevance_inputs?: NonNullable<Json>
          source_id: string
          source_type: string
          used_by_role?: string | null
        }
        Update: {
          context_snapshot_id?: string | null
          created_at?: string
          decision_id?: string
          episode_id?: string | null
          id?: string
          relevance_inputs?: NonNullable<Json>
          source_id?: string
          source_type?: string
          used_by_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_decision_evidence_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_context_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_decision_evidence_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_episodes: {
        Row: {
          asset_class: string
          context_snapshot_id: string | null
          created_at: string
          decision_id: string | null
          ended_at: string | null
          entry_price: number | null
          episode_type: string
          exit_price: number | null
          external_market_episode_id: string | null
          feature_snapshot: NonNullable<Json>
          id: string
          mae: number | null
          market_regime: string | null
          mfe: number | null
          net_pnl: number | null
          outcome: string | null
          realized_pnl: number | null
          security_id: string | null
          session_date: string
          setup_type: string | null
          source_event_key: string | null
          started_at: string
          strategy_version_id: string | null
          symbol: string
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          context_snapshot_id?: string | null
          created_at?: string
          decision_id?: string | null
          ended_at?: string | null
          entry_price?: number | null
          episode_type: string
          exit_price?: number | null
          external_market_episode_id?: string | null
          feature_snapshot?: NonNullable<Json>
          id?: string
          mae?: number | null
          market_regime?: string | null
          mfe?: number | null
          net_pnl?: number | null
          outcome?: string | null
          realized_pnl?: number | null
          security_id?: string | null
          session_date: string
          setup_type?: string | null
          source_event_key?: string | null
          started_at: string
          strategy_version_id?: string | null
          symbol: string
          trade_id?: string | null
        }
        Update: {
          asset_class?: string
          context_snapshot_id?: string | null
          created_at?: string
          decision_id?: string | null
          ended_at?: string | null
          entry_price?: number | null
          episode_type?: string
          exit_price?: number | null
          external_market_episode_id?: string | null
          feature_snapshot?: NonNullable<Json>
          id?: string
          mae?: number | null
          market_regime?: string | null
          mfe?: number | null
          net_pnl?: number | null
          outcome?: string | null
          realized_pnl?: number | null
          security_id?: string | null
          session_date?: string
          setup_type?: string | null
          source_event_key?: string | null
          started_at?: string
          strategy_version_id?: string | null
          symbol?: string
          trade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_episodes_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_context_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_episodes_strategy_version_id_fkey"
            columns: ["strategy_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_model_assignments: {
        Row: {
          active_from: string
          active_until: string | null
          approved_by: string
          approved_modes: string[]
          created_at: string
          evaluation_id: string | null
          id: string
          model: string
          model_version: string
          prompt_version: string
          provider: string
          role: string
          schema_version: string
        }
        ComputedFields: never
        Insert: {
          active_from: string
          active_until?: string | null
          approved_by: string
          approved_modes?: string[]
          created_at?: string
          evaluation_id?: string | null
          id?: string
          model: string
          model_version: string
          prompt_version: string
          provider: string
          role: string
          schema_version: string
        }
        Update: {
          active_from?: string
          active_until?: string | null
          approved_by?: string
          approved_modes?: string[]
          created_at?: string
          evaluation_id?: string | null
          id?: string
          model?: string
          model_version?: string
          prompt_version?: string
          provider?: string
          role?: string
          schema_version?: string
        }
        Relationships: []
      }
      ai_trader_observations: {
        Row: {
          asset_class: string
          context_snapshot_id: string | null
          created_at: string
          id: string
          observation_type: string
          observed_at: string
          quality_score: number | null
          retrieved_at: string | null
          security_id: string | null
          source: string
          source_event_key: string | null
          source_id: string | null
          source_timestamp: string | null
          source_type: string | null
          symbol: string
          value_json: NonNullable<Json>
          verification_state: string
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          context_snapshot_id?: string | null
          created_at?: string
          id?: string
          observation_type: string
          observed_at: string
          quality_score?: number | null
          retrieved_at?: string | null
          security_id?: string | null
          source: string
          source_event_key?: string | null
          source_id?: string | null
          source_timestamp?: string | null
          source_type?: string | null
          symbol: string
          value_json: NonNullable<Json>
          verification_state: string
        }
        Update: {
          asset_class?: string
          context_snapshot_id?: string | null
          created_at?: string
          id?: string
          observation_type?: string
          observed_at?: string
          quality_score?: number | null
          retrieved_at?: string | null
          security_id?: string | null
          source?: string
          source_event_key?: string | null
          source_id?: string | null
          source_timestamp?: string | null
          source_type?: string | null
          symbol?: string
          value_json?: NonNullable<Json>
          verification_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_observations_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_context_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_reflections: {
        Row: {
          confidence: number | null
          created_at: string
          decision_id: string | null
          earliest_failure_signal: string | null
          id: string
          lessons: NonNullable<Json>
          model_provider: string | null
          model_version: string | null
          process_quality: string
          prompt_version: string | null
          reflection_type: string
          schema_version: string
          summary: string
          trade_id: string | null
          what_failed: NonNullable<Json>
          what_worked: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          decision_id?: string | null
          earliest_failure_signal?: string | null
          id?: string
          lessons?: NonNullable<Json>
          model_provider?: string | null
          model_version?: string | null
          process_quality: string
          prompt_version?: string | null
          reflection_type: string
          schema_version?: string
          summary: string
          trade_id?: string | null
          what_failed?: NonNullable<Json>
          what_worked?: NonNullable<Json>
        }
        Update: {
          confidence?: number | null
          created_at?: string
          decision_id?: string | null
          earliest_failure_signal?: string | null
          id?: string
          lessons?: NonNullable<Json>
          model_provider?: string | null
          model_version?: string | null
          process_quality?: string
          prompt_version?: string | null
          reflection_type?: string
          schema_version?: string
          summary?: string
          trade_id?: string | null
          what_failed?: NonNullable<Json>
          what_worked?: NonNullable<Json>
        }
        Relationships: []
      }
      ai_trader_regime_profiles: {
        Row: {
          behavior_summary: string | null
          confidence: number | null
          created_at: string
          derived_metrics: NonNullable<Json>
          evidence_ids: string[]
          generated_at: string
          id: string
          is_current: boolean
          lookback_window: string
          methodology_version: string
          profile_version: string
          regime_key: string
          sample_size: number
          supersedes_id: string | null
        }
        ComputedFields: never
        Insert: {
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_ids: string[]
          generated_at: string
          id?: string
          is_current?: boolean
          lookback_window?: string
          methodology_version?: string
          profile_version: string
          regime_key: string
          sample_size: number
          supersedes_id?: string | null
        }
        Update: {
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_ids?: string[]
          generated_at?: string
          id?: string
          is_current?: boolean
          lookback_window?: string
          methodology_version?: string
          profile_version?: string
          regime_key?: string
          sample_size?: number
          supersedes_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_regime_profiles_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_regime_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_reward_assessments: {
        Row: {
          created_at: string
          decision_id: string | null
          dimensions: NonNullable<Json>
          id: string
          notes: string | null
          process_quality: string
          reflection_id: string | null
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision_id?: string | null
          dimensions?: NonNullable<Json>
          id?: string
          notes?: string | null
          process_quality: string
          reflection_id?: string | null
          trade_id?: string | null
        }
        Update: {
          created_at?: string
          decision_id?: string | null
          dimensions?: NonNullable<Json>
          id?: string
          notes?: string | null
          process_quality?: string
          reflection_id?: string | null
          trade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_reward_assessments_reflection_id_fkey"
            columns: ["reflection_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_reflections"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_runtime: {
        Row: {
          active_risk_config_id: string | null
          active_strategy_version_id: string | null
          id: number
          operating_mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active_risk_config_id?: string | null
          active_strategy_version_id?: string | null
          id: number
          operating_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active_risk_config_id?: string | null
          active_strategy_version_id?: string | null
          id?: number
          operating_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_runtime_active_strategy_version_id_fkey"
            columns: ["active_strategy_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_sessions: {
        Row: {
          account_id: string | null
          created_at: string
          ended_at: string | null
          id: string
          model_assignment_id: string | null
          operating_mode: string
          risk_config_id: string | null
          started_at: string | null
          starting_equity: number | null
          status: string
          strategy_version_id: string | null
          trading_date: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          model_assignment_id?: string | null
          operating_mode: string
          risk_config_id?: string | null
          started_at?: string | null
          starting_equity?: number | null
          status: string
          strategy_version_id?: string | null
          trading_date: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          model_assignment_id?: string | null
          operating_mode?: string
          risk_config_id?: string | null
          started_at?: string | null
          starting_equity?: number | null
          status?: string
          strategy_version_id?: string | null
          trading_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_sessions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_sessions_model_assignment_id_fkey"
            columns: ["model_assignment_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_model_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_sessions_strategy_version_id_fkey"
            columns: ["strategy_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_setup_profiles: {
        Row: {
          behavior_summary: string | null
          confidence: number | null
          created_at: string
          derived_metrics: NonNullable<Json>
          evidence_ids: string[]
          expectancy: number | null
          failure_signatures: NonNullable<Json>
          generated_at: string
          id: string
          is_current: boolean
          lookback_window: string
          median_mae: number | null
          median_mfe: number | null
          methodology_version: string
          profile_version: string
          profit_factor: number | null
          regime_breakdown: NonNullable<Json>
          sample_size: number
          setup_key: string
          strategy_version_id: string | null
          successful_conditions: NonNullable<Json>
          supersedes_id: string | null
          win_rate: number | null
        }
        ComputedFields: never
        Insert: {
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_ids: string[]
          expectancy?: number | null
          failure_signatures?: NonNullable<Json>
          generated_at: string
          id?: string
          is_current?: boolean
          lookback_window?: string
          median_mae?: number | null
          median_mfe?: number | null
          methodology_version?: string
          profile_version: string
          profit_factor?: number | null
          regime_breakdown?: NonNullable<Json>
          sample_size: number
          setup_key: string
          strategy_version_id?: string | null
          successful_conditions?: NonNullable<Json>
          supersedes_id?: string | null
          win_rate?: number | null
        }
        Update: {
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_ids?: string[]
          expectancy?: number | null
          failure_signatures?: NonNullable<Json>
          generated_at?: string
          id?: string
          is_current?: boolean
          lookback_window?: string
          median_mae?: number | null
          median_mfe?: number | null
          methodology_version?: string
          profile_version?: string
          profit_factor?: number | null
          regime_breakdown?: NonNullable<Json>
          sample_size?: number
          setup_key?: string
          strategy_version_id?: string | null
          successful_conditions?: NonNullable<Json>
          supersedes_id?: string | null
          win_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_setup_profiles_strategy_version_id_fkey"
            columns: ["strategy_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_setup_profiles_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_setup_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_strategy_candidates: {
        Row: {
          candidate_version: string
          created_at: string
          hypothesis: string
          id: string
          parent_strategy_version_id: string | null
          source_reflection_ids: string[]
          status: string
        }
        ComputedFields: never
        Insert: {
          candidate_version: string
          created_at?: string
          hypothesis: string
          id?: string
          parent_strategy_version_id?: string | null
          source_reflection_ids?: string[]
          status: string
        }
        Update: {
          candidate_version?: string
          created_at?: string
          hypothesis?: string
          id?: string
          parent_strategy_version_id?: string | null
          source_reflection_ids?: string[]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_strategy_candidates_parent_strategy_version_id_fkey"
            columns: ["parent_strategy_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_strategy_versions: {
        Row: {
          allowed_modes: string[]
          approved_at: string | null
          approved_by: string | null
          backtest_evaluation_id: string | null
          configuration_hash: string
          created_at: string
          id: string
          paper_evaluation_id: string | null
          parent_version_id: string | null
          shadow_evaluation_id: string | null
          status: string
          strategy_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          allowed_modes?: string[]
          approved_at?: string | null
          approved_by?: string | null
          backtest_evaluation_id?: string | null
          configuration_hash: string
          created_at?: string
          id?: string
          paper_evaluation_id?: string | null
          parent_version_id?: string | null
          shadow_evaluation_id?: string | null
          status: string
          strategy_id: string
          version: string
        }
        Update: {
          allowed_modes?: string[]
          approved_at?: string | null
          approved_by?: string | null
          backtest_evaluation_id?: string | null
          configuration_hash?: string
          created_at?: string
          id?: string
          paper_evaluation_id?: string | null
          parent_version_id?: string | null
          shadow_evaluation_id?: string | null
          status?: string
          strategy_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_strategy_versions_parent_version_id_fkey"
            columns: ["parent_version_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_strategy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_symbol_profiles: {
        Row: {
          asset_class: string
          behavior_summary: string | null
          confidence: number | null
          created_at: string
          derived_metrics: NonNullable<Json>
          evidence_observation_ids: string[]
          generated_at: string
          id: string
          is_current: boolean
          lookback_window: string
          methodology_version: string
          profile_version: string
          sample_size: number
          security_id: string | null
          supersedes_id: string | null
          symbol: string
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_observation_ids: string[]
          generated_at: string
          id?: string
          is_current?: boolean
          lookback_window: string
          methodology_version?: string
          profile_version: string
          sample_size: number
          security_id?: string | null
          supersedes_id?: string | null
          symbol: string
        }
        Update: {
          asset_class?: string
          behavior_summary?: string | null
          confidence?: number | null
          created_at?: string
          derived_metrics?: NonNullable<Json>
          evidence_observation_ids?: string[]
          generated_at?: string
          id?: string
          is_current?: boolean
          lookback_window?: string
          methodology_version?: string
          profile_version?: string
          sample_size?: number
          security_id?: string | null
          supersedes_id?: string | null
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_symbol_profiles_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_symbol_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_watchlist_items: {
        Row: {
          asset_class: string
          catalyst_refs: NonNullable<Json>
          confidence: number | null
          context_snapshot_id: string | null
          cooldown_until: string | null
          created_at: string
          current_priority: number
          discovered_at: string
          expires_at: string | null
          id: string
          last_evaluated_at: string
          market_evidence_refs: NonNullable<Json>
          reason_codes: string[]
          security_id: string | null
          source: string
          source_rank: number
          source_session: string | null
          state: string
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_class?: string
          catalyst_refs?: NonNullable<Json>
          confidence?: number | null
          context_snapshot_id?: string | null
          cooldown_until?: string | null
          created_at?: string
          current_priority: number
          discovered_at: string
          expires_at?: string | null
          id?: string
          last_evaluated_at: string
          market_evidence_refs?: NonNullable<Json>
          reason_codes?: string[]
          security_id?: string | null
          source: string
          source_rank: number
          source_session?: string | null
          state: string
          symbol: string
          updated_at?: string
        }
        Update: {
          asset_class?: string
          catalyst_refs?: NonNullable<Json>
          confidence?: number | null
          context_snapshot_id?: string | null
          cooldown_until?: string | null
          created_at?: string
          current_priority?: number
          discovered_at?: string
          expires_at?: string | null
          id?: string
          last_evaluated_at?: string
          market_evidence_refs?: NonNullable<Json>
          reason_codes?: string[]
          security_id?: string | null
          source?: string
          source_rank?: number
          source_session?: string | null
          state?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_watchlist_items_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_context_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_trader_watchlist_transitions: {
        Row: {
          actor_type: string
          confidence: number | null
          context_snapshot_id: string | null
          created_at: string
          evidence_ids: string[]
          id: string
          idempotency_key: string | null
          new_state: string
          occurred_at: string
          prior_state: string | null
          reason_codes: string[]
          session_id: string | null
          source: string
          source_rank: number | null
          symbol: string
          watchlist_item_id: string
        }
        ComputedFields: never
        Insert: {
          actor_type: string
          confidence?: number | null
          context_snapshot_id?: string | null
          created_at?: string
          evidence_ids?: string[]
          id?: string
          idempotency_key?: string | null
          new_state: string
          occurred_at: string
          prior_state?: string | null
          reason_codes?: string[]
          session_id?: string | null
          source: string
          source_rank?: number | null
          symbol: string
          watchlist_item_id: string
        }
        Update: {
          actor_type?: string
          confidence?: number | null
          context_snapshot_id?: string | null
          created_at?: string
          evidence_ids?: string[]
          id?: string
          idempotency_key?: string | null
          new_state?: string
          occurred_at?: string
          prior_state?: string | null
          reason_codes?: string[]
          session_id?: string | null
          source?: string
          source_rank?: number | null
          symbol?: string
          watchlist_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_trader_watchlist_transitions_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_context_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_watchlist_transitions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_trader_watchlist_transitions_watchlist_item_id_fkey"
            columns: ["watchlist_item_id"]
            isOneToOne: false
            referencedRelation: "ai_trader_watchlist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_user_memory: {
        Row: {
          extensions: NonNullable<Json>
          goals: NonNullable<Json>
          recurring_observations: NonNullable<Json>
          risk_tolerance: NonNullable<Json>
          skill_patterns: NonNullable<Json>
          tickers_of_interest: NonNullable<Json>
          trading_style: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          extensions?: NonNullable<Json>
          goals?: NonNullable<Json>
          recurring_observations?: NonNullable<Json>
          risk_tolerance?: NonNullable<Json>
          skill_patterns?: NonNullable<Json>
          tickers_of_interest?: NonNullable<Json>
          trading_style?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          extensions?: NonNullable<Json>
          goals?: NonNullable<Json>
          recurring_observations?: NonNullable<Json>
          risk_tolerance?: NonNullable<Json>
          skill_patterns?: NonNullable<Json>
          tickers_of_interest?: NonNullable<Json>
          trading_style?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      catalyst_events: {
        Row: {
          company_name: string | null
          created_at: string
          dedupe_key: string
          description: string | null
          event_date: string
          event_time: string | null
          event_type: string
          facts: NonNullable<Json>
          id: string
          provider: string
          provider_article_id: string | null
          published_at: string | null
          related_symbols: string[]
          source_name: string
          source_url: string | null
          symbol: string
          time_of_day: string | null
          title: string
          updated_at: string
          verification_state: string
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          created_at?: string
          dedupe_key: string
          description?: string | null
          event_date: string
          event_time?: string | null
          event_type: string
          facts?: NonNullable<Json>
          id?: string
          provider: string
          provider_article_id?: string | null
          published_at?: string | null
          related_symbols?: string[]
          source_name: string
          source_url?: string | null
          symbol: string
          time_of_day?: string | null
          title: string
          updated_at?: string
          verification_state?: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          dedupe_key?: string
          description?: string | null
          event_date?: string
          event_time?: string | null
          event_type?: string
          facts?: NonNullable<Json>
          id?: string
          provider?: string
          provider_article_id?: string | null
          published_at?: string | null
          related_symbols?: string[]
          source_name?: string
          source_url?: string | null
          symbol?: string
          time_of_day?: string | null
          title?: string
          updated_at?: string
          verification_state?: string
        }
        Relationships: []
      }
      catalyst_intel_bot_config: {
        Row: {
          batch_limit: number
          bot: string
          concurrency: number
          enabled: boolean
          poll_interval_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_limit?: number
          bot: string
          concurrency?: number
          enabled?: boolean
          poll_interval_seconds?: number
          updated_at?: string
        }
        Update: {
          batch_limit?: number
          bot?: string
          concurrency?: number
          enabled?: boolean
          poll_interval_seconds?: number
          updated_at?: string
        }
        Relationships: []
      }
      catalyst_intel_dedupe_guards: {
        Row: {
          acquired_at: string
          holder: string
          lock_key: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          holder: string
          lock_key: string
        }
        Update: {
          acquired_at?: string
          holder?: string
          lock_key?: string
        }
        Relationships: []
      }
      catalyst_intel_event_tickers: {
        Row: {
          confidence: number
          created_at: string
          event_id: string
          evidence_note: string | null
          id: string
          is_primary: boolean
          relation: string
          ticker: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          event_id: string
          evidence_note?: string | null
          id?: string
          is_primary?: boolean
          relation: string
          ticker: string
        }
        Update: {
          confidence?: number
          created_at?: string
          event_id?: string
          evidence_note?: string | null
          id?: string
          is_primary?: boolean
          relation?: string
          ticker?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalyst_intel_event_tickers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_distribution"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "catalyst_intel_event_tickers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_events"
            referencedColumns: ["id"]
          },
        ]
      }
      catalyst_intel_events: {
        Row: {
          announcement_at: string | null
          announcement_summary: string | null
          attribution_confidence: number
          canonical_key: string
          catalyst_state: string
          created_at: string
          distribution_status: string
          effective_at: string | null
          event_subtype: string | null
          event_type: string
          evidence_confidence: number
          first_discovered_at: string
          id: string
          lifecycle: string
          lifecycle_log: NonNullable<Json>
          materiality: number
          priority_score: number
          reaction_score: number | null
          scheduled_date: string | null
          scheduled_end_at: string | null
          scheduled_start_at: string | null
          score_components: NonNullable<Json>
          source_published_at: string | null
          summary: string | null
          timing_bucket: string
          timing_urgency: number
          title: string
          updated_at: string
          verification_state: string
        }
        ComputedFields: never
        Insert: {
          announcement_at?: string | null
          announcement_summary?: string | null
          attribution_confidence: number
          canonical_key: string
          catalyst_state: string
          created_at?: string
          distribution_status?: string
          effective_at?: string | null
          event_subtype?: string | null
          event_type: string
          evidence_confidence: number
          first_discovered_at: string
          id?: string
          lifecycle: string
          lifecycle_log?: NonNullable<Json>
          materiality: number
          priority_score: number
          reaction_score?: number | null
          scheduled_date?: string | null
          scheduled_end_at?: string | null
          scheduled_start_at?: string | null
          score_components?: NonNullable<Json>
          source_published_at?: string | null
          summary?: string | null
          timing_bucket: string
          timing_urgency: number
          title: string
          updated_at?: string
          verification_state: string
        }
        Update: {
          announcement_at?: string | null
          announcement_summary?: string | null
          attribution_confidence?: number
          canonical_key?: string
          catalyst_state?: string
          created_at?: string
          distribution_status?: string
          effective_at?: string | null
          event_subtype?: string | null
          event_type?: string
          evidence_confidence?: number
          first_discovered_at?: string
          id?: string
          lifecycle?: string
          lifecycle_log?: NonNullable<Json>
          materiality?: number
          priority_score?: number
          reaction_score?: number | null
          scheduled_date?: string | null
          scheduled_end_at?: string | null
          scheduled_start_at?: string | null
          score_components?: NonNullable<Json>
          source_published_at?: string | null
          summary?: string | null
          timing_bucket?: string
          timing_urgency?: number
          title?: string
          updated_at?: string
          verification_state?: string
        }
        Relationships: []
      }
      catalyst_intel_evidence: {
        Row: {
          authority_key: string
          canonical_url: string | null
          content_hash: string
          created_at: string
          event_id: string
          evidence_role: string
          evidence_tier: string
          id: string
          published_at: string | null
          raw_item_id: string
          source_id: string
        }
        ComputedFields: never
        Insert: {
          authority_key: string
          canonical_url?: string | null
          content_hash: string
          created_at?: string
          event_id: string
          evidence_role: string
          evidence_tier: string
          id?: string
          published_at?: string | null
          raw_item_id: string
          source_id: string
        }
        Update: {
          authority_key?: string
          canonical_url?: string | null
          content_hash?: string
          created_at?: string
          event_id?: string
          evidence_role?: string
          evidence_tier?: string
          id?: string
          published_at?: string | null
          raw_item_id?: string
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalyst_intel_evidence_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_distribution"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "catalyst_intel_evidence_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalyst_intel_evidence_raw_item_id_fkey"
            columns: ["raw_item_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_raw_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalyst_intel_evidence_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      catalyst_intel_provider_cache: {
        Row: {
          cache_key: string
          payload: NonNullable<Json>
          refreshed_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          payload: NonNullable<Json>
          refreshed_at: string
          updated_at?: string
        }
        Update: {
          cache_key?: string
          payload?: NonNullable<Json>
          refreshed_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalyst_intel_raw_items: {
        Row: {
          body_excerpt: string | null
          canonical_url: string | null
          content_hash: string
          created_at: string
          discovered_at: string
          external_id: string | null
          id: string
          metadata: NonNullable<Json>
          published_at: string | null
          source_id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          body_excerpt?: string | null
          canonical_url?: string | null
          content_hash: string
          created_at?: string
          discovered_at: string
          external_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          published_at?: string | null
          source_id: string
          title?: string | null
        }
        Update: {
          body_excerpt?: string | null
          canonical_url?: string | null
          content_hash?: string
          created_at?: string
          discovered_at?: string
          external_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          published_at?: string | null
          source_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalyst_intel_raw_items_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      catalyst_intel_reactions: {
        Row: {
          availability: string
          created_at: string
          current_price: number | null
          dollar_volume: number | null
          event_id: string
          float_turnover: number | null
          hod_distance_pct: number | null
          id: string
          intraday_high: number | null
          intraday_low: number | null
          lod_distance_pct: number | null
          observed_at: string | null
          payload: NonNullable<Json>
          percent_move: number | null
          reference_price: number | null
          rvol_5m: number | null
          time_adjusted_rvol: number | null
          updated_at: string
          volume: number | null
          volume_acceleration: number | null
          volume_velocity: number | null
          vwap: number | null
          vwap_side: string | null
          window_kind: string
        }
        ComputedFields: never
        Insert: {
          availability: string
          created_at?: string
          current_price?: number | null
          dollar_volume?: number | null
          event_id: string
          float_turnover?: number | null
          hod_distance_pct?: number | null
          id?: string
          intraday_high?: number | null
          intraday_low?: number | null
          lod_distance_pct?: number | null
          observed_at?: string | null
          payload?: NonNullable<Json>
          percent_move?: number | null
          reference_price?: number | null
          rvol_5m?: number | null
          time_adjusted_rvol?: number | null
          updated_at?: string
          volume?: number | null
          volume_acceleration?: number | null
          volume_velocity?: number | null
          vwap?: number | null
          vwap_side?: string | null
          window_kind: string
        }
        Update: {
          availability?: string
          created_at?: string
          current_price?: number | null
          dollar_volume?: number | null
          event_id?: string
          float_turnover?: number | null
          hod_distance_pct?: number | null
          id?: string
          intraday_high?: number | null
          intraday_low?: number | null
          lod_distance_pct?: number | null
          observed_at?: string | null
          payload?: NonNullable<Json>
          percent_move?: number | null
          reference_price?: number | null
          rvol_5m?: number | null
          time_adjusted_rvol?: number | null
          updated_at?: string
          volume?: number | null
          volume_acceleration?: number | null
          volume_velocity?: number | null
          vwap?: number | null
          vwap_side?: string | null
          window_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalyst_intel_reactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_distribution"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "catalyst_intel_reactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_intel_events"
            referencedColumns: ["id"]
          },
        ]
      }
      catalyst_intel_runs: {
        Row: {
          bot: string
          completed_at: string | null
          duplicates: number
          elapsed_ms: number | null
          errors: NonNullable<Json>
          events_created: number
          events_invalidated: number
          events_updated: number
          id: string
          new_items: number
          raw_items_seen: number
          sources_attempted: number
          sources_failed: number
          sources_successful: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          bot: string
          completed_at?: string | null
          duplicates?: number
          elapsed_ms?: number | null
          errors?: NonNullable<Json>
          events_created?: number
          events_invalidated?: number
          events_updated?: number
          id?: string
          new_items?: number
          raw_items_seen?: number
          sources_attempted?: number
          sources_failed?: number
          sources_successful?: number
          started_at: string
          status?: string
        }
        Update: {
          bot?: string
          completed_at?: string | null
          duplicates?: number
          elapsed_ms?: number | null
          errors?: NonNullable<Json>
          events_created?: number
          events_invalidated?: number
          events_updated?: number
          id?: string
          new_items?: number
          raw_items_seen?: number
          sources_attempted?: number
          sources_failed?: number
          sources_successful?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      catalyst_intel_sources: {
        Row: {
          authority_key: string
          backoff_until: string | null
          cik: string | null
          company_name: string | null
          created_at: string
          enabled: boolean
          evidence_tier: string
          failure_count: number
          feed_format: string
          hostname: string
          id: string
          last_content_hash: string | null
          last_error_category: string | null
          last_etag: string | null
          last_modified: string | null
          last_success_at: string | null
          metadata: NonNullable<Json>
          poll_interval_seconds: number
          priority: number
          source_key: string
          source_type: string
          ticker: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          authority_key: string
          backoff_until?: string | null
          cik?: string | null
          company_name?: string | null
          created_at?: string
          enabled?: boolean
          evidence_tier: string
          failure_count?: number
          feed_format: string
          hostname: string
          id?: string
          last_content_hash?: string | null
          last_error_category?: string | null
          last_etag?: string | null
          last_modified?: string | null
          last_success_at?: string | null
          metadata?: NonNullable<Json>
          poll_interval_seconds?: number
          priority?: number
          source_key: string
          source_type: string
          ticker?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          authority_key?: string
          backoff_until?: string | null
          cik?: string | null
          company_name?: string | null
          created_at?: string
          enabled?: boolean
          evidence_tier?: string
          failure_count?: number
          feed_format?: string
          hostname?: string
          id?: string
          last_content_hash?: string | null
          last_error_category?: string | null
          last_etag?: string | null
          last_modified?: string | null
          last_success_at?: string | null
          metadata?: NonNullable<Json>
          poll_interval_seconds?: number
          priority?: number
          source_key?: string
          source_type?: string
          ticker?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      catalyst_user_state: {
        Row: {
          created_at: string
          event_id: string
          id: string
          reviewed_at: string | null
          saved_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          reviewed_at?: string | null
          saved_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          reviewed_at?: string | null
          saved_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalyst_user_state_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catalyst_events"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_sessions: {
        Row: {
          created_at: string | null
          id: string
          last_active_at: string | null
          messages: Json | null
          session_token: string
          total_tokens_used: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          last_active_at?: string | null
          messages?: Json | null
          session_token: string
          total_tokens_used?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          last_active_at?: string | null
          messages?: Json | null
          session_token?: string
          total_tokens_used?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      community_waitlist_enrollments: {
        Row: {
          consent_version: string
          consented_at: string
          created_at: string
          email: string
          id: string
          source: string
          updated_at: string
          user_id: string | null
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          consent_version: string
          consented_at?: string
          created_at?: string
          email: string
          id?: string
          source?: string
          updated_at?: string
          user_id?: string | null
          withdrawn_at?: string | null
        }
        Update: {
          consent_version?: string
          consented_at?: string
          created_at?: string
          email?: string
          id?: string
          source?: string
          updated_at?: string
          user_id?: string | null
          withdrawn_at?: string | null
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          email: string | null
          id: string
          message: string | null
          name: string | null
          subject: string | null
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id?: string
          message?: string | null
          name?: string | null
          subject?: string | null
          submitted_at?: string | null
        }
        Update: {
          email?: string | null
          id?: string
          message?: string | null
          name?: string | null
          subject?: string | null
          submitted_at?: string | null
        }
        Relationships: []
      }
      corporate_events: {
        Row: {
          accession_id: string | null
          computed_at: string | null
          created_at: string
          event_at: string
          event_id: string
          event_type: string
          fetched_at: string | null
          freshness: string
          ingested_at: string
          metadata: Json | null
          observed_symbol: string | null
          provenance: string
          provider_event_id: string | null
          published_at: string | null
          quality: string
          security_id: string
          source: string | null
          source_as_of: string | null
          source_url: string | null
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          accession_id?: string | null
          computed_at?: string | null
          created_at: string
          event_at: string
          event_id: string
          event_type: string
          fetched_at?: string | null
          freshness: string
          ingested_at?: string
          metadata?: Json | null
          observed_symbol?: string | null
          provenance: string
          provider_event_id?: string | null
          published_at?: string | null
          quality: string
          security_id: string
          source?: string | null
          source_as_of?: string | null
          source_url?: string | null
          summary?: string | null
          title: string
        }
        Update: {
          accession_id?: string | null
          computed_at?: string | null
          created_at?: string
          event_at?: string
          event_id?: string
          event_type?: string
          fetched_at?: string | null
          freshness?: string
          ingested_at?: string
          metadata?: Json | null
          observed_symbol?: string | null
          provenance?: string
          provider_event_id?: string | null
          published_at?: string | null
          quality?: string
          security_id?: string
          source?: string | null
          source_as_of?: string | null
          source_url?: string | null
          summary?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_events_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      daily_brief_generation_state: {
        Row: {
          brief_date: string
          brief_type: string
          failed_at: string
          failure_category: string
          retryable: boolean
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief_date: string
          brief_type: string
          failed_at: string
          failure_category: string
          retryable: boolean
          status: string
          updated_at: string
        }
        Update: {
          brief_date?: string
          brief_type?: string
          failed_at?: string
          failure_category?: string
          retryable?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_briefs: {
        Row: {
          brief_date: string
          brief_type: string
          content: string
          generated_at: string
          id: string
          market_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brief_date?: string
          brief_type: string
          content: string
          generated_at?: string
          id?: string
          market_snapshot?: NonNullable<Json>
        }
        Update: {
          brief_date?: string
          brief_type?: string
          content?: string
          generated_at?: string
          id?: string
          market_snapshot?: NonNullable<Json>
        }
        Relationships: []
      }
      day_trade_qualification_events: {
        Row: {
          created_at: string
          dedupe_key: string
          event_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          session_date: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          event_at: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          session_date: string
          symbol: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          event_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          session_date?: string
          symbol?: string
        }
        Relationships: []
      }
      day_trade_qualification_state: {
        Row: {
          currently_on_desk: boolean
          ever_on_desk: boolean
          expiration_reason_codes: NonNullable<Json>
          expired_at: string | null
          first_desk_at: string | null
          first_qualified_at: string | null
          five_pillars_pass: boolean
          grace_failure_count: number
          grace_first_failure_at: string | null
          last_desk_at: string | null
          last_desk_departure_at: string | null
          last_desk_departure_reason: string | null
          last_market_data_ms: number | null
          last_qualified_at: string | null
          last_snapshot_key: string | null
          monitored_price: number | null
          monitored_volume: number | null
          monitoring_data_status: string
          monitoring_eligible: boolean
          phase: string | null
          pillar_expiration_reason_codes: NonNullable<Json>
          pillar_expired_at: string | null
          pillar_outcomes: Json | null
          pillar_phase: string | null
          prior_episodes: NonNullable<Json>
          provider_as_of: string | null
          session_date: string
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          currently_on_desk?: boolean
          ever_on_desk?: boolean
          expiration_reason_codes?: NonNullable<Json>
          expired_at?: string | null
          first_desk_at?: string | null
          first_qualified_at?: string | null
          five_pillars_pass?: boolean
          grace_failure_count?: number
          grace_first_failure_at?: string | null
          last_desk_at?: string | null
          last_desk_departure_at?: string | null
          last_desk_departure_reason?: string | null
          last_market_data_ms?: number | null
          last_qualified_at?: string | null
          last_snapshot_key?: string | null
          monitored_price?: number | null
          monitored_volume?: number | null
          monitoring_data_status?: string
          monitoring_eligible?: boolean
          phase?: string | null
          pillar_expiration_reason_codes?: NonNullable<Json>
          pillar_expired_at?: string | null
          pillar_outcomes?: Json | null
          pillar_phase?: string | null
          prior_episodes?: NonNullable<Json>
          provider_as_of?: string | null
          session_date: string
          symbol: string
          updated_at?: string
        }
        Update: {
          currently_on_desk?: boolean
          ever_on_desk?: boolean
          expiration_reason_codes?: NonNullable<Json>
          expired_at?: string | null
          first_desk_at?: string | null
          first_qualified_at?: string | null
          five_pillars_pass?: boolean
          grace_failure_count?: number
          grace_first_failure_at?: string | null
          last_desk_at?: string | null
          last_desk_departure_at?: string | null
          last_desk_departure_reason?: string | null
          last_market_data_ms?: number | null
          last_qualified_at?: string | null
          last_snapshot_key?: string | null
          monitored_price?: number | null
          monitored_volume?: number | null
          monitoring_data_status?: string
          monitoring_eligible?: boolean
          phase?: string | null
          pillar_expiration_reason_codes?: NonNullable<Json>
          pillar_expired_at?: string | null
          pillar_outcomes?: Json | null
          pillar_phase?: string | null
          prior_episodes?: NonNullable<Json>
          provider_as_of?: string | null
          session_date?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      earnings_calendar: {
        Row: {
          actual_eps: number | null
          company_name: string
          created_at: string | null
          estimate_eps: number | null
          id: string
          report_date: string
          surprise_percent: number | null
          symbol: string
          time_of_day: string | null
        }
        ComputedFields: never
        Insert: {
          actual_eps?: number | null
          company_name: string
          created_at?: string | null
          estimate_eps?: number | null
          id?: string
          report_date: string
          surprise_percent?: number | null
          symbol: string
          time_of_day?: string | null
        }
        Update: {
          actual_eps?: number | null
          company_name?: string
          created_at?: string | null
          estimate_eps?: number | null
          id?: string
          report_date?: string
          surprise_percent?: number | null
          symbol?: string
          time_of_day?: string | null
        }
        Relationships: []
      }
      economic_events: {
        Row: {
          actual_reported_at: string | null
          actual_value: string | null
          consensus_estimate: string | null
          country: string | null
          dedupe_key: string | null
          description: string | null
          event_date: string
          event_name: string
          event_time: string | null
          fetched_at: string
          id: string
          importance: string | null
          previous_value: string | null
          provider: string | null
          source: string | null
          source_url: string | null
          units: string | null
        }
        ComputedFields: never
        Insert: {
          actual_reported_at?: string | null
          actual_value?: string | null
          consensus_estimate?: string | null
          country?: string | null
          dedupe_key?: string | null
          description?: string | null
          event_date: string
          event_name: string
          event_time?: string | null
          fetched_at?: string
          id?: string
          importance?: string | null
          previous_value?: string | null
          provider?: string | null
          source?: string | null
          source_url?: string | null
          units?: string | null
        }
        Update: {
          actual_reported_at?: string | null
          actual_value?: string | null
          consensus_estimate?: string | null
          country?: string | null
          dedupe_key?: string | null
          description?: string | null
          event_date?: string
          event_name?: string
          event_time?: string | null
          fetched_at?: string
          id?: string
          importance?: string | null
          previous_value?: string | null
          provider?: string | null
          source?: string | null
          source_url?: string | null
          units?: string | null
        }
        Relationships: []
      }
      economic_sync_status: {
        Row: {
          id: number
          last_error_class: string | null
          last_row_count: number
          last_success_at: string | null
          last_window_from: string | null
          last_window_to: string | null
          provider: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_error_class?: string | null
          last_row_count?: number
          last_success_at?: string | null
          last_window_from?: string | null
          last_window_to?: string | null
          provider?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          last_error_class?: string | null
          last_row_count?: number
          last_success_at?: string | null
          last_window_from?: string | null
          last_window_to?: string | null
          provider?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      episode_intraday_reconstruction: {
        Row: {
          after_hours_high: number | null
          after_hours_low: number | null
          bar_granularity: string
          bars_available: number | null
          bars_expected: number | null
          close_at: string | null
          close_position: number | null
          close_price: number | null
          close_vs_hod_pct: number | null
          completeness_state: string
          computed_at: string
          episode_id: string
          fetched_at: string | null
          first_halt_at: string | null
          first_major_move_at: string | null
          first_vwap_break_at: string | null
          freshness: string
          halt_count: number | null
          halt_data_available: boolean
          hod_at: string | null
          hod_price: number | null
          hod_session_phase: string | null
          hod_vs_vwap_pct: number | null
          largest_bar_volume: number | null
          largest_pullback_pct: number | null
          largest_volume_burst_at: string | null
          lod_at: string | null
          lod_price: number | null
          major_pullback_count: number | null
          max_drawdown_from_hod_pct: number | null
          momentum_leg_count: number | null
          move_open_to_hod_pct: number | null
          open_price: number | null
          post_momentum_forward_outcomes: Json | null
          premarket_high: number | null
          premarket_low: number | null
          provenance: string
          provider: string | null
          quality: string
          recovered_from_pullback: boolean | null
          reg_bars_available: number | null
          reg_bars_expected: number | null
          regular_high: number | null
          regular_low: number | null
          seconds_above_vwap: number | null
          seconds_below_vwap: number | null
          security_id: string
          session_coverage_pct: number | null
          session_date: string
          session_open_at: string | null
          source: string | null
          source_as_of: string | null
          total_intraday_volume: number | null
          volume_after_hod: number | null
          volume_before_hod: number | null
          volume_concentration_top5_pct: number | null
          vwap_at_close: number | null
          vwap_reclaim_count: number | null
        }
        ComputedFields: never
        Insert: {
          after_hours_high?: number | null
          after_hours_low?: number | null
          bar_granularity?: string
          bars_available?: number | null
          bars_expected?: number | null
          close_at?: string | null
          close_position?: number | null
          close_price?: number | null
          close_vs_hod_pct?: number | null
          completeness_state: string
          computed_at: string
          episode_id: string
          fetched_at?: string | null
          first_halt_at?: string | null
          first_major_move_at?: string | null
          first_vwap_break_at?: string | null
          freshness: string
          halt_count?: number | null
          halt_data_available?: boolean
          hod_at?: string | null
          hod_price?: number | null
          hod_session_phase?: string | null
          hod_vs_vwap_pct?: number | null
          largest_bar_volume?: number | null
          largest_pullback_pct?: number | null
          largest_volume_burst_at?: string | null
          lod_at?: string | null
          lod_price?: number | null
          major_pullback_count?: number | null
          max_drawdown_from_hod_pct?: number | null
          momentum_leg_count?: number | null
          move_open_to_hod_pct?: number | null
          open_price?: number | null
          post_momentum_forward_outcomes?: Json | null
          premarket_high?: number | null
          premarket_low?: number | null
          provenance: string
          provider?: string | null
          quality: string
          recovered_from_pullback?: boolean | null
          reg_bars_available?: number | null
          reg_bars_expected?: number | null
          regular_high?: number | null
          regular_low?: number | null
          seconds_above_vwap?: number | null
          seconds_below_vwap?: number | null
          security_id: string
          session_coverage_pct?: number | null
          session_date: string
          session_open_at?: string | null
          source?: string | null
          source_as_of?: string | null
          total_intraday_volume?: number | null
          volume_after_hod?: number | null
          volume_before_hod?: number | null
          volume_concentration_top5_pct?: number | null
          vwap_at_close?: number | null
          vwap_reclaim_count?: number | null
        }
        Update: {
          after_hours_high?: number | null
          after_hours_low?: number | null
          bar_granularity?: string
          bars_available?: number | null
          bars_expected?: number | null
          close_at?: string | null
          close_position?: number | null
          close_price?: number | null
          close_vs_hod_pct?: number | null
          completeness_state?: string
          computed_at?: string
          episode_id?: string
          fetched_at?: string | null
          first_halt_at?: string | null
          first_major_move_at?: string | null
          first_vwap_break_at?: string | null
          freshness?: string
          halt_count?: number | null
          halt_data_available?: boolean
          hod_at?: string | null
          hod_price?: number | null
          hod_session_phase?: string | null
          hod_vs_vwap_pct?: number | null
          largest_bar_volume?: number | null
          largest_pullback_pct?: number | null
          largest_volume_burst_at?: string | null
          lod_at?: string | null
          lod_price?: number | null
          major_pullback_count?: number | null
          max_drawdown_from_hod_pct?: number | null
          momentum_leg_count?: number | null
          move_open_to_hod_pct?: number | null
          open_price?: number | null
          post_momentum_forward_outcomes?: Json | null
          premarket_high?: number | null
          premarket_low?: number | null
          provenance?: string
          provider?: string | null
          quality?: string
          recovered_from_pullback?: boolean | null
          reg_bars_available?: number | null
          reg_bars_expected?: number | null
          regular_high?: number | null
          regular_low?: number | null
          seconds_above_vwap?: number | null
          seconds_below_vwap?: number | null
          security_id?: string
          session_coverage_pct?: number | null
          session_date?: string
          session_open_at?: string | null
          source?: string | null
          source_as_of?: string | null
          total_intraday_volume?: number | null
          volume_after_hod?: number | null
          volume_before_hod?: number | null
          volume_concentration_top5_pct?: number | null
          vwap_at_close?: number | null
          vwap_reclaim_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "episode_intraday_reconstruction_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: true
            referencedRelation: "market_behavior_episodes"
            referencedColumns: ["episode_id"]
          },
          {
            foreignKeyName: "episode_intraday_reconstruction_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      etfs: {
        Row: {
          asset_class: string | null
          change_percent: number | null
          expense_ratio: number | null
          holdings: number | null
          id: string
          inception_date: string | null
          name: string
          price: number | null
          provider: string | null
          symbol: string
          total_assets: number | null
          updated_at: string | null
          volume: number | null
          ytd_return: number | null
        }
        ComputedFields: never
        Insert: {
          asset_class?: string | null
          change_percent?: number | null
          expense_ratio?: number | null
          holdings?: number | null
          id?: string
          inception_date?: string | null
          name: string
          price?: number | null
          provider?: string | null
          symbol: string
          total_assets?: number | null
          updated_at?: string | null
          volume?: number | null
          ytd_return?: number | null
        }
        Update: {
          asset_class?: string | null
          change_percent?: number | null
          expense_ratio?: number | null
          holdings?: number | null
          id?: string
          inception_date?: string | null
          name?: string
          price?: number | null
          provider?: string | null
          symbol?: string
          total_assets?: number | null
          updated_at?: string | null
          volume?: number | null
          ytd_return?: number | null
        }
        Relationships: []
      }
      event_reaction_links: {
        Row: {
          confidence: number | null
          created_at: string
          episode_id: string
          event_id: string
          evidence: string | null
          link_id: string
          provenance: string
          relation_type: string
          security_id: string
          source: string | null
          source_as_of: string | null
          time_delta_minutes: number | null
          time_delta_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at: string
          episode_id: string
          event_id: string
          evidence?: string | null
          link_id: string
          provenance: string
          relation_type: string
          security_id: string
          source?: string | null
          source_as_of?: string | null
          time_delta_minutes?: number | null
          time_delta_seconds?: number | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          episode_id?: string
          event_id?: string
          evidence?: string | null
          link_id?: string
          provenance?: string
          relation_type?: string
          security_id?: string
          source?: string | null
          source_as_of?: string | null
          time_delta_minutes?: number | null
          time_delta_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "event_reaction_links_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "market_behavior_episodes"
            referencedColumns: ["episode_id"]
          },
          {
            foreignKeyName: "event_reaction_links_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "corporate_events"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "event_reaction_links_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      forward_outcomes: {
        Row: {
          availability_state: string | null
          broke_episode_low: boolean | null
          close_position: number | null
          closed_above_episode_close: boolean | null
          closed_below_episode_close: boolean | null
          computed_at: string | null
          data_available: boolean
          episode_id: string
          episode_session_date: string | null
          exceeded_episode_high: boolean | null
          fetched_at: string | null
          freshness: string
          gap_pct: number | null
          high_price: number | null
          horizon: string
          horizon_session_date: string | null
          horizon_session_move_pct: number | null
          low_price: number | null
          max_drawdown_pct: number | null
          max_gain_pct: number | null
          open_to_close_return_pct: number | null
          outcome_price: number | null
          provenance: string
          quality: string
          reference_price: number | null
          reference_timestamp: string | null
          return_pct: number | null
          rvol: number | null
          security_id: string | null
          session_volume: number | null
          source: string | null
          source_as_of: string | null
        }
        ComputedFields: never
        Insert: {
          availability_state?: string | null
          broke_episode_low?: boolean | null
          close_position?: number | null
          closed_above_episode_close?: boolean | null
          closed_below_episode_close?: boolean | null
          computed_at?: string | null
          data_available: boolean
          episode_id: string
          episode_session_date?: string | null
          exceeded_episode_high?: boolean | null
          fetched_at?: string | null
          freshness: string
          gap_pct?: number | null
          high_price?: number | null
          horizon: string
          horizon_session_date?: string | null
          horizon_session_move_pct?: number | null
          low_price?: number | null
          max_drawdown_pct?: number | null
          max_gain_pct?: number | null
          open_to_close_return_pct?: number | null
          outcome_price?: number | null
          provenance: string
          quality: string
          reference_price?: number | null
          reference_timestamp?: string | null
          return_pct?: number | null
          rvol?: number | null
          security_id?: string | null
          session_volume?: number | null
          source?: string | null
          source_as_of?: string | null
        }
        Update: {
          availability_state?: string | null
          broke_episode_low?: boolean | null
          close_position?: number | null
          closed_above_episode_close?: boolean | null
          closed_below_episode_close?: boolean | null
          computed_at?: string | null
          data_available?: boolean
          episode_id?: string
          episode_session_date?: string | null
          exceeded_episode_high?: boolean | null
          fetched_at?: string | null
          freshness?: string
          gap_pct?: number | null
          high_price?: number | null
          horizon?: string
          horizon_session_date?: string | null
          horizon_session_move_pct?: number | null
          low_price?: number | null
          max_drawdown_pct?: number | null
          max_gain_pct?: number | null
          open_to_close_return_pct?: number | null
          outcome_price?: number | null
          provenance?: string
          quality?: string
          reference_price?: number | null
          reference_timestamp?: string | null
          return_pct?: number | null
          rvol?: number | null
          security_id?: string | null
          session_volume?: number | null
          source?: string | null
          source_as_of?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forward_outcomes_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "market_behavior_episodes"
            referencedColumns: ["episode_id"]
          },
          {
            foreignKeyName: "forward_outcomes_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      game_config: {
        Row: {
          id: string
          key: string
          season_id: string | null
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          season_id?: string | null
          updated_at?: string
          value: string
        }
        Update: {
          id?: string
          key?: string
          season_id?: string | null
          updated_at?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_config_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_leaderboard: {
        Row: {
          cash_balance: number
          display_name: string
          id: string
          pnl_pct: number
          position_count: number
          rank: number | null
          season_id: string
          total_pnl: number
          total_value: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cash_balance?: number
          display_name: string
          id?: string
          pnl_pct?: number
          position_count?: number
          rank?: number | null
          season_id: string
          total_pnl?: number
          total_value?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cash_balance?: number
          display_name?: string
          id?: string
          pnl_pct?: number
          position_count?: number
          rank?: number | null
          season_id?: string
          total_pnl?: number
          total_value?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_leaderboard_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_portfolios: {
        Row: {
          cash_balance: number
          display_name: string
          id: string
          joined_at: string
          rank: number | null
          realized_pnl: number
          season_id: string
          total_value: number
          unrealized_pnl: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cash_balance?: number
          display_name: string
          id?: string
          joined_at?: string
          rank?: number | null
          realized_pnl?: number
          season_id: string
          total_value?: number
          unrealized_pnl?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cash_balance?: number
          display_name?: string
          id?: string
          joined_at?: string
          rank?: number | null
          realized_pnl?: number
          season_id?: string
          total_value?: number
          unrealized_pnl?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_portfolios_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_positions: {
        Row: {
          avg_cost_price: number
          current_price: number
          id: string
          market_value: number
          opened_at: string
          portfolio_id: string
          season_id: string
          shares: number
          symbol: string
          unrealized_pnl: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_cost_price?: number
          current_price?: number
          id?: string
          market_value?: number
          opened_at?: string
          portfolio_id: string
          season_id: string
          shares?: number
          symbol: string
          unrealized_pnl?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          avg_cost_price?: number
          current_price?: number
          id?: string
          market_value?: number
          opened_at?: string
          portfolio_id?: string
          season_id?: string
          shares?: number
          symbol?: string
          unrealized_pnl?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_positions_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "game_portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_positions_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_season_invite_codes: {
        Row: {
          created_at: string
          invite_code: string
          season_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invite_code: string
          season_id: string
        }
        Update: {
          created_at?: string
          invite_code?: string
          season_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_season_invite_codes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: true
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_season_results: {
        Row: {
          created_at: string
          display_name: string
          final_pnl: number
          final_pnl_pct: number
          final_rank: number
          final_total_value: number
          id: string
          prize_eligible: boolean
          prize_status: string
          season_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          final_pnl: number
          final_pnl_pct: number
          final_rank: number
          final_total_value: number
          id?: string
          prize_eligible?: boolean
          prize_status?: string
          season_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          final_pnl?: number
          final_pnl_pct?: number
          final_rank?: number
          final_total_value?: number
          id?: string
          prize_eligible?: boolean
          prize_status?: string
          season_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_season_results_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      game_seasons: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          name: string
          prize_description: string | null
          room_type: string
          starts_at: string
          status: string
          winner_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          name: string
          prize_description?: string | null
          room_type?: string
          starts_at: string
          status?: string
          winner_user_id?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          name?: string
          prize_description?: string | null
          room_type?: string
          starts_at?: string
          status?: string
          winner_user_id?: string | null
        }
        Relationships: []
      }
      game_trades: {
        Row: {
          action: string
          cash_after: number
          cash_before: number
          executed_at: string
          id: string
          portfolio_id: string
          price_at_execution: number
          season_id: string
          shares: number
          symbol: string
          total_value: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          cash_after: number
          cash_before: number
          executed_at?: string
          id?: string
          portfolio_id: string
          price_at_execution: number
          season_id: string
          shares: number
          symbol: string
          total_value: number
          user_id: string
        }
        Update: {
          action?: string
          cash_after?: number
          cash_before?: number
          executed_at?: string
          id?: string
          portfolio_id?: string
          price_at_execution?: number
          season_id?: string
          shares?: number
          symbol?: string
          total_value?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_trades_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "game_portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_trades_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_ai_budget_v1: {
        Row: {
          budget_date: string
          deep_count: number
          minute_bucket: number
          minute_count: number
          request_count: number
          scope: string
        }
        ComputedFields: never
        Insert: {
          budget_date: string
          deep_count?: number
          minute_bucket?: number
          minute_count?: number
          request_count?: number
          scope: string
        }
        Update: {
          budget_date?: string
          deep_count?: number
          minute_bucket?: number
          minute_count?: number
          request_count?: number
          scope?: string
        }
        Relationships: []
      }
      ipo_list: {
        Row: {
          created_at: string | null
          exchange: string | null
          id: string
          ipo_date: string
          name: string
          offer_price: number | null
          price_range: string | null
          status: string | null
          symbol: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          exchange?: string | null
          id?: string
          ipo_date: string
          name: string
          offer_price?: number | null
          price_range?: string | null
          status?: string | null
          symbol?: string | null
        }
        Update: {
          created_at?: string | null
          exchange?: string | null
          id?: string
          ipo_date?: string
          name?: string
          offer_price?: number | null
          price_range?: string | null
          status?: string | null
          symbol?: string | null
        }
        Relationships: []
      }
      journal_account_balance_snapshots: {
        Row: {
          account_id: string
          buying_power: number | null
          cash_balance: number | null
          created_at: string
          currency: string
          equity: number | null
          id: string
          snapshot_at: string
          source: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          buying_power?: number | null
          cash_balance?: number | null
          created_at?: string
          currency?: string
          equity?: number | null
          id?: string
          snapshot_at: string
          source?: string | null
          user_id: string
        }
        Update: {
          account_id?: string
          buying_power?: number | null
          cash_balance?: number | null
          created_at?: string
          currency?: string
          equity?: number | null
          id?: string
          snapshot_at?: string
          source?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_account_balance_snapshots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_accounts: {
        Row: {
          account_type: string | null
          base_currency: string
          broker: string | null
          closed_at: string | null
          created_at: string
          id: string
          is_paper: boolean
          is_primary: boolean
          metadata: NonNullable<Json>
          name: string
          opened_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string | null
          base_currency?: string
          broker?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          is_paper?: boolean
          is_primary?: boolean
          metadata?: NonNullable<Json>
          name: string
          opened_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: string | null
          base_currency?: string
          broker?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          is_paper?: boolean
          is_primary?: boolean
          metadata?: NonNullable<Json>
          name?: string
          opened_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_ai_conversations: {
        Row: {
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_ai_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          insight_id: string | null
          message_id: string | null
          rating: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          insight_id?: string | null
          message_id?: string | null
          rating?: number | null
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          insight_id?: string | null
          message_id?: string | null
          rating?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_ai_feedback_insight_id_fkey"
            columns: ["insight_id"]
            isOneToOne: false
            referencedRelation: "journal_ai_insights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_ai_feedback_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "journal_ai_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_ai_insights: {
        Row: {
          body: string | null
          created_at: string
          id: string
          payload: NonNullable<Json>
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          title?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      journal_ai_jobs: {
        Row: {
          created_at: string
          error_message: string | null
          finished_at: string | null
          id: string
          job_type: string
          payload: NonNullable<Json>
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          job_type: string
          payload?: NonNullable<Json>
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          job_type?: string
          payload?: NonNullable<Json>
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_ai_memories: {
        Row: {
          content: string
          created_at: string
          embedding_ref: string | null
          id: string
          memory_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          embedding_ref?: string | null
          id?: string
          memory_type: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          embedding_ref?: string | null
          id?: string
          memory_type?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_ai_memory_evidence: {
        Row: {
          created_at: string
          id: string
          memory_id: string
          source_ref: string | null
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          memory_id: string
          source_ref?: string | null
          trade_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          memory_id?: string
          source_ref?: string | null
          trade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_ai_memory_evidence_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "journal_ai_memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_ai_memory_evidence_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "journal_ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_ai_usage: {
        Row: {
          cost_estimate: number | null
          created_at: string
          id: string
          model: string | null
          occurred_at: string
          tokens_in: number | null
          tokens_out: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_estimate?: number | null
          created_at?: string
          id?: string
          model?: string | null
          occurred_at?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id: string
        }
        Update: {
          cost_estimate?: number | null
          created_at?: string
          id?: string
          model?: string | null
          occurred_at?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string
        }
        Relationships: []
      }
      journal_analytics_cache: {
        Row: {
          cache_key: string
          computed_at: string
          id: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          computed_at?: string
          id?: string
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          cache_key?: string
          computed_at?: string
          id?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      journal_attachments: {
        Row: {
          byte_size: number | null
          content_type: string | null
          created_at: string
          filename: string | null
          id: string
          storage_path: string
          trade_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          byte_size?: number | null
          content_type?: string | null
          created_at?: string
          filename?: string | null
          id?: string
          storage_path: string
          trade_id?: string | null
          user_id: string
        }
        Update: {
          byte_size?: number | null
          content_type?: string | null
          created_at?: string
          filename?: string | null
          id?: string
          storage_path?: string
          trade_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_attachments_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_balance_reconciliations: {
        Row: {
          account_id: string
          as_of: string
          created_at: string
          derived_equity: number | null
          difference: number | null
          id: string
          notes: string | null
          reported_balance: number | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          as_of: string
          created_at?: string
          derived_equity?: number | null
          difference?: number | null
          id?: string
          notes?: string | null
          reported_balance?: number | null
          state?: string
          user_id: string
        }
        Update: {
          account_id?: string
          as_of?: string
          created_at?: string
          derived_equity?: number | null
          difference?: number | null
          id?: string
          notes?: string | null
          reported_balance?: number | null
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_balance_reconciliations_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_calculation_lineage: {
        Row: {
          calculation_run_id: string
          created_at: string
          exclusions: string[]
          id: string
          input_hash: string | null
          observations: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          calculation_run_id: string
          created_at?: string
          exclusions?: string[]
          id?: string
          input_hash?: string | null
          observations?: NonNullable<Json>
        }
        Update: {
          calculation_run_id?: string
          created_at?: string
          exclusions?: string[]
          id?: string
          input_hash?: string | null
          observations?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "journal_calculation_lineage_calculation_run_id_fkey"
            columns: ["calculation_run_id"]
            isOneToOne: false
            referencedRelation: "journal_calculation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_calculation_runs: {
        Row: {
          calculation_version: string
          created_at: string
          fees: number | null
          gross_pnl: number | null
          id: string
          initial_risk: number | null
          input_version: string
          net_pnl: number | null
          outcome: string | null
          over_exit_blocked: boolean
          plan_multiplier: number | null
          planned_quantity: number | null
          planned_risk_source: string | null
          r_multiple: number | null
          remaining_qty: number | null
          result: NonNullable<Json>
          risk_per_share: number | null
          state: string
          trade_id: string
          user_id: string
          weighted_avg_entry: number | null
          weighted_avg_exit: number | null
        }
        ComputedFields: never
        Insert: {
          calculation_version?: string
          created_at?: string
          fees?: number | null
          gross_pnl?: number | null
          id?: string
          initial_risk?: number | null
          input_version?: string
          net_pnl?: number | null
          outcome?: string | null
          over_exit_blocked?: boolean
          plan_multiplier?: number | null
          planned_quantity?: number | null
          planned_risk_source?: string | null
          r_multiple?: number | null
          remaining_qty?: number | null
          result?: NonNullable<Json>
          risk_per_share?: number | null
          state?: string
          trade_id: string
          user_id: string
          weighted_avg_entry?: number | null
          weighted_avg_exit?: number | null
        }
        Update: {
          calculation_version?: string
          created_at?: string
          fees?: number | null
          gross_pnl?: number | null
          id?: string
          initial_risk?: number | null
          input_version?: string
          net_pnl?: number | null
          outcome?: string | null
          over_exit_blocked?: boolean
          plan_multiplier?: number | null
          planned_quantity?: number | null
          planned_risk_source?: string | null
          r_multiple?: number | null
          remaining_qty?: number | null
          result?: NonNullable<Json>
          risk_per_share?: number | null
          state?: string
          trade_id?: string
          user_id?: string
          weighted_avg_entry?: number | null
          weighted_avg_exit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_calculation_runs_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_cash_ledger_entries: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          currency: string
          entry_type: string
          external_id: string | null
          id: string
          memo: string | null
          occurred_at: string
          trade_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          currency?: string
          entry_type: string
          external_id?: string | null
          id?: string
          memo?: string | null
          occurred_at: string
          trade_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          currency?: string
          entry_type?: string
          external_id?: string | null
          id?: string
          memo?: string | null
          occurred_at?: string
          trade_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_cash_ledger_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_cash_ledger_entries_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_coaching_commitments: {
        Row: {
          body: string | null
          created_at: string
          ends_on: string | null
          id: string
          starts_on: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_currency_conversions: {
        Row: {
          as_of: string
          created_at: string
          from_currency: string
          id: string
          rate: number
          source: string | null
          to_currency: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          created_at?: string
          from_currency: string
          id?: string
          rate: number
          source?: string | null
          to_currency: string
          user_id: string
        }
        Update: {
          as_of?: string
          created_at?: string
          from_currency?: string
          id?: string
          rate?: number
          source?: string | null
          to_currency?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_daily_metrics: {
        Row: {
          average_r: number | null
          breakevens: number
          created_at: string
          fees: number
          gross_pnl: number
          id: string
          losses: number
          metric_date: string
          net_pnl: number
          trade_count: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          average_r?: number | null
          breakevens?: number
          created_at?: string
          fees?: number
          gross_pnl?: number
          id?: string
          losses?: number
          metric_date: string
          net_pnl?: number
          trade_count?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          average_r?: number | null
          breakevens?: number
          created_at?: string
          fees?: number
          gross_pnl?: number
          id?: string
          losses?: number
          metric_date?: string
          net_pnl?: number
          trade_count?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      journal_daily_reviews: {
        Row: {
          body: string | null
          created_at: string
          followed_process: boolean | null
          grade: string | null
          id: string
          review_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          followed_process?: boolean | null
          grade?: string | null
          id?: string
          review_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          followed_process?: boolean | null
          grade?: string | null
          id?: string
          review_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_data_quality_issues: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          issue_code: string
          resolved_at: string | null
          severity: string
          trade_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          issue_code: string
          resolved_at?: string | null
          severity?: string
          trade_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          issue_code?: string
          resolved_at?: string | null
          severity?: string
          trade_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_data_quality_issues_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_dead_letters: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          payload: NonNullable<Json>
          resolved_at: string | null
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          resolved_at?: string | null
          source: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          resolved_at?: string | null
          source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      journal_domain_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          occurred_at: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          occurred_at?: string
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          occurred_at?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      journal_equity_snapshots: {
        Row: {
          created_at: string
          cumulative_pnl: number
          id: string
          snapshot_date: string
          trade_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cumulative_pnl?: number
          id?: string
          snapshot_date: string
          trade_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          cumulative_pnl?: number
          id?: string
          snapshot_date?: string
          trade_count?: number
          user_id?: string
        }
        Relationships: []
      }
      journal_event_outbox: {
        Row: {
          attempts: number
          created_at: string
          destination: string
          event_id: string | null
          id: string
          next_attempt_at: string | null
          payload: NonNullable<Json>
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          destination: string
          event_id?: string | null
          id?: string
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          destination?: string
          event_id?: string | null
          id?: string
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_event_outbox_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "journal_domain_events"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_execution_fees: {
        Row: {
          account_currency_amount: number | null
          amount: number
          conversion_rate: number | null
          conversion_source: string | null
          conversion_timestamp: string | null
          created_at: string
          currency: string
          execution_id: string
          id: string
          kind: string
          native_amount: number | null
          native_currency: string | null
        }
        ComputedFields: never
        Insert: {
          account_currency_amount?: number | null
          amount: number
          conversion_rate?: number | null
          conversion_source?: string | null
          conversion_timestamp?: string | null
          created_at?: string
          currency?: string
          execution_id: string
          id?: string
          kind: string
          native_amount?: number | null
          native_currency?: string | null
        }
        Update: {
          account_currency_amount?: number | null
          amount?: number
          conversion_rate?: number | null
          conversion_source?: string | null
          conversion_timestamp?: string | null
          created_at?: string
          currency?: string
          execution_id?: string
          id?: string
          kind?: string
          native_amount?: number | null
          native_currency?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_execution_fees_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "journal_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_executions: {
        Row: {
          action: string
          commission: number | null
          created_at: string
          external_execution_id: string | null
          fee_currency: string | null
          id: string
          idempotency_key: string | null
          import_job_id: string | null
          leg_id: string | null
          multiplier: number
          note: string | null
          occurred_at: string | null
          occurred_at_utc: string | null
          order_type: string | null
          other_fee: number | null
          price: number
          quantity: number
          regulatory_fee: number | null
          sequence_index: number
          source: string | null
          timezone: string | null
          trade_id: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          commission?: number | null
          created_at?: string
          external_execution_id?: string | null
          fee_currency?: string | null
          id?: string
          idempotency_key?: string | null
          import_job_id?: string | null
          leg_id?: string | null
          multiplier?: number
          note?: string | null
          occurred_at?: string | null
          occurred_at_utc?: string | null
          order_type?: string | null
          other_fee?: number | null
          price: number
          quantity: number
          regulatory_fee?: number | null
          sequence_index?: number
          source?: string | null
          timezone?: string | null
          trade_id: string
          venue?: string | null
        }
        Update: {
          action?: string
          commission?: number | null
          created_at?: string
          external_execution_id?: string | null
          fee_currency?: string | null
          id?: string
          idempotency_key?: string | null
          import_job_id?: string | null
          leg_id?: string | null
          multiplier?: number
          note?: string | null
          occurred_at?: string | null
          occurred_at_utc?: string | null
          order_type?: string | null
          other_fee?: number | null
          price?: number
          quantity?: number
          regulatory_fee?: number | null
          sequence_index?: number
          source?: string | null
          timezone?: string | null
          trade_id?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_executions_import_job_id_fkey"
            columns: ["import_job_id"]
            isOneToOne: false
            referencedRelation: "journal_import_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_executions_leg_id_fkey"
            columns: ["leg_id"]
            isOneToOne: false
            referencedRelation: "journal_trade_legs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_executions_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_goals: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          max_daily_loss: number | null
          max_drawdown: number | null
          notes: string | null
          period_end: string | null
          period_start: string | null
          period_type: string
          status: string
          target_pnl: number | null
          target_r: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          max_daily_loss?: number | null
          max_drawdown?: number | null
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          period_type?: string
          status?: string
          target_pnl?: number | null
          target_r?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          max_daily_loss?: number | null
          max_drawdown?: number | null
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          period_type?: string
          status?: string
          target_pnl?: number | null
          target_r?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_goals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_import_jobs: {
        Row: {
          created_at: string
          duplicate_count: number
          error_message: string | null
          failed_count: number
          filename: string | null
          finished_at: string | null
          id: string
          imported_count: number
          invalid_count: number
          row_count: number | null
          source: string
          started_at: string | null
          status: string
          total_count: number
          user_id: string
          valid_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duplicate_count?: number
          error_message?: string | null
          failed_count?: number
          filename?: string | null
          finished_at?: string | null
          id?: string
          imported_count?: number
          invalid_count?: number
          row_count?: number | null
          source?: string
          started_at?: string | null
          status?: string
          total_count?: number
          user_id: string
          valid_count?: number
        }
        Update: {
          created_at?: string
          duplicate_count?: number
          error_message?: string | null
          failed_count?: number
          filename?: string | null
          finished_at?: string | null
          id?: string
          imported_count?: number
          invalid_count?: number
          row_count?: number | null
          source?: string
          started_at?: string | null
          status?: string
          total_count?: number
          user_id?: string
          valid_count?: number
        }
        Relationships: []
      }
      journal_import_mappings: {
        Row: {
          broker: string
          created_at: string
          id: string
          mapping: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          broker: string
          created_at?: string
          id?: string
          mapping?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          broker?: string
          created_at?: string
          id?: string
          mapping?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_import_rows: {
        Row: {
          created_execution_id: string | null
          created_trade_id: string | null
          error_code: string | null
          error_message: string | null
          external_id: string | null
          id: string
          identity_key: string | null
          import_job_id: string
          parsed: Json | null
          prior_trade_id: string | null
          raw: Json | null
          row_index: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_execution_id?: string | null
          created_trade_id?: string | null
          error_code?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          identity_key?: string | null
          import_job_id: string
          parsed?: Json | null
          prior_trade_id?: string | null
          raw?: Json | null
          row_index: number
          status?: string
        }
        Update: {
          created_execution_id?: string | null
          created_trade_id?: string | null
          error_code?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          identity_key?: string | null
          import_job_id?: string
          parsed?: Json | null
          prior_trade_id?: string | null
          raw?: Json | null
          row_index?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_import_rows_created_execution_id_fkey"
            columns: ["created_execution_id"]
            isOneToOne: false
            referencedRelation: "journal_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_import_rows_created_trade_id_fkey"
            columns: ["created_trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_import_rows_import_job_id_fkey"
            columns: ["import_job_id"]
            isOneToOne: false
            referencedRelation: "journal_import_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_imports: {
        Row: {
          broker: string | null
          error_message: string | null
          filename: string | null
          id: string
          imported_at: string
          row_count: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          broker?: string | null
          error_message?: string | null
          filename?: string | null
          id?: string
          imported_at?: string
          row_count?: number | null
          status?: string
          user_id: string
        }
        Update: {
          broker?: string | null
          error_message?: string | null
          filename?: string | null
          id?: string
          imported_at?: string
          row_count?: number | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_integrations: {
        Row: {
          created_at: string
          id: string
          provider: string
          settings: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          provider: string
          settings?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          provider?: string
          settings?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_market_context: {
        Row: {
          as_of: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          symbol: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          symbol?: string | null
          user_id: string
        }
        Update: {
          as_of?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          symbol?: string | null
          user_id?: string
        }
        Relationships: []
      }
      journal_market_context_sources: {
        Row: {
          captured_at: string
          id: string
          market_context_id: string
          source_name: string
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          market_context_id: string
          source_name: string
          source_url?: string | null
        }
        Update: {
          captured_at?: string
          id?: string
          market_context_id?: string
          source_name?: string
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_market_context_sources_market_context_id_fkey"
            columns: ["market_context_id"]
            isOneToOne: false
            referencedRelation: "journal_market_context"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_metric_definitions: {
        Row: {
          category: string | null
          created_at: string
          definition_en: string
          definition_es: string
          id: string
          metric_key: string
          name_en: string
          name_es: string
          unit: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          definition_en: string
          definition_es: string
          id?: string
          metric_key: string
          name_en: string
          name_es: string
          unit?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          definition_en?: string
          definition_es?: string
          id?: string
          metric_key?: string
          name_en?: string
          name_es?: string
          unit?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      journal_metric_formula_versions: {
        Row: {
          created_at: string
          expression: string | null
          formula_version: string
          id: string
          metric_definition_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expression?: string | null
          formula_version: string
          id?: string
          metric_definition_id: string
        }
        Update: {
          created_at?: string
          expression?: string | null
          formula_version?: string
          id?: string
          metric_definition_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_metric_formula_versions_metric_definition_id_fkey"
            columns: ["metric_definition_id"]
            isOneToOne: false
            referencedRelation: "journal_metric_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_notebook_entries: {
        Row: {
          body: string | null
          created_at: string
          entry_date: string | null
          id: string
          notebook_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          entry_date?: string | null
          id?: string
          notebook_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          entry_date?: string | null
          id?: string
          notebook_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_notebook_entries_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "journal_notebooks"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_notebook_links: {
        Row: {
          created_at: string
          entry_id: string
          id: string
          playbook_id: string | null
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_id: string
          id?: string
          playbook_id?: string | null
          trade_id?: string | null
        }
        Update: {
          created_at?: string
          entry_id?: string
          id?: string
          playbook_id?: string | null
          trade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_notebook_links_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_notebook_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_notebook_links_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "journal_playbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_notebook_links_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_notebooks: {
        Row: {
          created_at: string
          id: string
          kind: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          note_type: string
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          note_type?: string
          trade_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          note_type?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_notes_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_performance_insights: {
        Row: {
          body: string | null
          created_at: string
          generated_at: string
          id: string
          insight_type: string
          payload: NonNullable<Json>
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          generated_at?: string
          id?: string
          insight_type: string
          payload?: NonNullable<Json>
          title?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          generated_at?: string
          id?: string
          insight_type?: string
          payload?: NonNullable<Json>
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      journal_playbook_check_results: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          passed: boolean | null
          rule_id: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          passed?: boolean | null
          rule_id: string
          trade_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          passed?: boolean | null
          rule_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_playbook_check_results_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "journal_playbook_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_playbook_check_results_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_playbook_rules: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_required: boolean
          playbook_id: string
          rule_key: string
          user_id: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_required?: boolean
          playbook_id: string
          rule_key: string
          user_id: string
          version_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_required?: boolean
          playbook_id?: string
          rule_key?: string
          user_id?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_playbook_rules_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "journal_playbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_playbook_rules_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "journal_playbook_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_playbook_versions: {
        Row: {
          created_at: string
          id: string
          playbook_id: string
          rules_snapshot: NonNullable<Json>
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          playbook_id: string
          rules_snapshot?: NonNullable<Json>
          user_id: string
          version_number?: number
        }
        Update: {
          created_at?: string
          id?: string
          playbook_id?: string
          rules_snapshot?: NonNullable<Json>
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "journal_playbook_versions_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "journal_playbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_playbooks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_price_observations: {
        Row: {
          created_at: string
          id: string
          observed_at: string
          price: number
          source: string | null
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          observed_at: string
          price: number
          source?: string | null
          symbol: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          observed_at?: string
          price?: number
          source?: string | null
          symbol?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_process_score_components: {
        Row: {
          applicable: boolean
          component_key: string
          created_at: string
          id: string
          process_score_id: string
          reason: string | null
          score: number | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          applicable?: boolean
          component_key: string
          created_at?: string
          id?: string
          process_score_id: string
          reason?: string | null
          score?: number | null
          weight?: number | null
        }
        Update: {
          applicable?: boolean
          component_key?: string
          created_at?: string
          id?: string
          process_score_id?: string
          reason?: string | null
          score?: number | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_process_score_components_process_score_id_fkey"
            columns: ["process_score_id"]
            isOneToOne: false
            referencedRelation: "journal_process_scores"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_process_scores: {
        Row: {
          confidence: string | null
          created_at: string
          id: string
          review_date: string | null
          session_id: string | null
          state: string | null
          total: number | null
          trade_id: string | null
          user_id: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: string | null
          created_at?: string
          id?: string
          review_date?: string | null
          session_id?: string | null
          state?: string | null
          total?: number | null
          trade_id?: string | null
          user_id: string
          version?: string | null
        }
        Update: {
          confidence?: string | null
          created_at?: string
          id?: string
          review_date?: string | null
          session_id?: string | null
          state?: string | null
          total?: number | null
          trade_id?: string | null
          user_id?: string
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_process_scores_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "journal_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_process_scores_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_provider_accounts: {
        Row: {
          account_id: string | null
          created_at: string
          display_name: string | null
          external_account_id: string
          id: string
          integration_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          display_name?: string | null
          external_account_id: string
          id?: string
          integration_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          display_name?: string | null
          external_account_id?: string
          id?: string
          integration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_provider_accounts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_provider_accounts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "journal_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_report_exports: {
        Row: {
          created_at: string
          format: string
          id: string
          report_run_id: string | null
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          format?: string
          id?: string
          report_run_id?: string | null
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          format?: string
          id?: string
          report_run_id?: string | null
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_report_exports_report_run_id_fkey"
            columns: ["report_run_id"]
            isOneToOne: false
            referencedRelation: "journal_report_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_report_run_rows: {
        Row: {
          id: string
          payload: NonNullable<Json>
          report_run_id: string
          row_index: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          payload?: NonNullable<Json>
          report_run_id: string
          row_index: number
        }
        Update: {
          id?: string
          payload?: NonNullable<Json>
          report_run_id?: string
          row_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "journal_report_run_rows_report_run_id_fkey"
            columns: ["report_run_id"]
            isOneToOne: false
            referencedRelation: "journal_report_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_report_runs: {
        Row: {
          created_at: string
          error_message: string | null
          finished_at: string | null
          id: string
          saved_report_id: string | null
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          saved_report_id?: string | null
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          saved_report_id?: string | null
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_report_runs_saved_report_id_fkey"
            columns: ["saved_report_id"]
            isOneToOne: false
            referencedRelation: "journal_saved_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_report_schedules: {
        Row: {
          created_at: string
          cron: string | null
          id: string
          is_active: boolean
          last_run_at: string | null
          saved_report_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cron?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          saved_report_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          cron?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          saved_report_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_report_schedules_saved_report_id_fkey"
            columns: ["saved_report_id"]
            isOneToOne: false
            referencedRelation: "journal_saved_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_report_templates: {
        Row: {
          created_at: string
          id: string
          name: string
          template: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          template?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          template?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: []
      }
      journal_risk_rules: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          is_active: boolean
          params: NonNullable<Json>
          rule_key: string
          rule_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          params?: NonNullable<Json>
          rule_key: string
          rule_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          params?: NonNullable<Json>
          rule_key?: string
          rule_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_risk_rules_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_risk_violations: {
        Row: {
          account_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          occurred_at: string
          rule_id: string | null
          severity: string
          trade_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          occurred_at?: string
          rule_id?: string | null
          severity?: string
          trade_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          occurred_at?: string
          rule_id?: string | null
          severity?: string
          trade_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_risk_violations_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_risk_violations_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "journal_risk_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_risk_violations_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_saved_reports: {
        Row: {
          created_at: string
          id: string
          name: string
          params: NonNullable<Json>
          template_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          params?: NonNullable<Json>
          template_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          params?: NonNullable<Json>
          template_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_saved_reports_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "journal_report_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_sessions: {
        Row: {
          account_id: string | null
          created_at: string
          ended_at: string | null
          id: string
          notes: string | null
          session_date: string
          started_at: string | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          notes?: string | null
          session_date: string
          started_at?: string | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          notes?: string | null
          session_date?: string
          started_at?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_sessions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_stats_cache: {
        Row: {
          avg_loss_dollars: number | null
          avg_win_dollars: number | null
          id: string
          largest_loss: number | null
          largest_win: number | null
          losses: number
          period_end: string | null
          period_start: string | null
          total_pnl: number | null
          total_trades: number
          updated_at: string
          user_id: string
          wash_trades: number
          win_rate: number | null
          wins: number
        }
        ComputedFields: never
        Insert: {
          avg_loss_dollars?: number | null
          avg_win_dollars?: number | null
          id?: string
          largest_loss?: number | null
          largest_win?: number | null
          losses?: number
          period_end?: string | null
          period_start?: string | null
          total_pnl?: number | null
          total_trades?: number
          updated_at?: string
          user_id: string
          wash_trades?: number
          win_rate?: number | null
          wins?: number
        }
        Update: {
          avg_loss_dollars?: number | null
          avg_win_dollars?: number | null
          id?: string
          largest_loss?: number | null
          largest_win?: number | null
          losses?: number
          period_end?: string | null
          period_start?: string | null
          total_pnl?: number | null
          total_trades?: number
          updated_at?: string
          user_id?: string
          wash_trades?: number
          win_rate?: number | null
          wins?: number
        }
        Relationships: []
      }
      journal_sync_cursors: {
        Row: {
          cursor_key: string
          cursor_value: string | null
          id: string
          integration_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cursor_key: string
          cursor_value?: string | null
          id?: string
          integration_id: string
          updated_at?: string
        }
        Update: {
          cursor_key?: string
          cursor_value?: string | null
          id?: string
          integration_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_sync_cursors_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "journal_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_tag_assignments: {
        Row: {
          created_at: string
          id: string
          tag_id: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tag_id: string
          trade_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tag_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "journal_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_tag_assignments_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_trade_cash_flows: {
        Row: {
          amount: number
          created_at: string
          currency: string
          flow_type: string
          id: string
          occurred_at: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          flow_type: string
          id?: string
          occurred_at: string
          trade_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          flow_type?: string
          id?: string
          occurred_at?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_cash_flows_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_context: {
        Row: {
          captured_at: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          trade_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          trade_id?: string | null
          user_id: string
        }
        Update: {
          captured_at?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          trade_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_context_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_legs: {
        Row: {
          action: string
          contracts: number | null
          created_at: string
          expiration: string | null
          id: string
          multiplier: number
          occ_symbol: string | null
          right: string | null
          sequence_index: number
          status: string
          strike: number | null
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          contracts?: number | null
          created_at?: string
          expiration?: string | null
          id?: string
          multiplier?: number
          occ_symbol?: string | null
          right?: string | null
          sequence_index?: number
          status?: string
          strike?: number | null
          trade_id: string
        }
        Update: {
          action?: string
          contracts?: number | null
          created_at?: string
          expiration?: string | null
          id?: string
          multiplier?: number
          occ_symbol?: string | null
          right?: string | null
          sequence_index?: number
          status?: string
          strike?: number | null
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_legs_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_markers: {
        Row: {
          created_at: string
          id: string
          marker_type: string
          note: string | null
          occurred_at: string | null
          price: number | null
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          marker_type: string
          note?: string | null
          occurred_at?: string | null
          price?: number | null
          trade_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          marker_type?: string
          note?: string | null
          occurred_at?: string | null
          price?: number | null
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_markers_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_plans: {
        Row: {
          created_at: string
          id: string
          planned_entry: number | null
          planned_risk: number | null
          planned_size: number | null
          planned_stop: number | null
          planned_target: number | null
          thesis: string | null
          trade_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          planned_entry?: number | null
          planned_risk?: number | null
          planned_size?: number | null
          planned_stop?: number | null
          planned_target?: number | null
          thesis?: string | null
          trade_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          planned_entry?: number | null
          planned_risk?: number | null
          planned_size?: number | null
          planned_stop?: number | null
          planned_target?: number | null
          thesis?: string | null
          trade_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_plans_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: true
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_relationships: {
        Row: {
          created_at: string
          from_trade_id: string
          id: string
          relationship_type: string
          to_trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_trade_id: string
          id?: string
          relationship_type: string
          to_trade_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_trade_id?: string
          id?: string
          relationship_type?: string
          to_trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_relationships_from_trade_id_fkey"
            columns: ["from_trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trade_relationships_to_trade_id_fkey"
            columns: ["to_trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_reviews: {
        Row: {
          body: string | null
          created_at: string
          emotions: string | null
          followed_plan: boolean | null
          id: string
          lessons: string | null
          rating: number | null
          reviewed_at: string
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          emotions?: string | null
          followed_plan?: boolean | null
          id?: string
          lessons?: string | null
          rating?: number | null
          reviewed_at?: string
          trade_id: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          emotions?: string | null
          followed_plan?: boolean | null
          id?: string
          lessons?: string | null
          rating?: number | null
          reviewed_at?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_reviews_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trade_sequence_metrics: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          trade_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          trade_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          trade_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trade_sequence_metrics_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: true
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_trader_profiles: {
        Row: {
          created_at: string
          default_currency: string
          default_timezone: string
          display_name: string | null
          experience_level: string | null
          id: string
          locale: string
          preferences: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_currency?: string
          default_timezone?: string
          display_name?: string | null
          experience_level?: string | null
          id?: string
          locale?: string
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_currency?: string
          default_timezone?: string
          display_name?: string | null
          experience_level?: string | null
          id?: string
          locale?: string
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      journal_trades: {
        Row: {
          account_id: string | null
          archived_at: string | null
          asset_class: string | null
          calculation_version: string | null
          context_snapshot_id: string | null
          created_at: string
          demo_forbidden: boolean
          direction: string | null
          discovery_source: string | null
          entry_date: string
          entry_price: number
          exit_date: string | null
          exit_price: number | null
          hold_duration_minutes: number | null
          id: string
          import_job_id: string | null
          instrument: string | null
          is_wash: boolean
          lifecycle_status: string | null
          parent_trade_id: string | null
          planned_entry: number | null
          planned_risk: number | null
          planned_size: number | null
          planned_stop: number | null
          planned_target: number | null
          playbook_id: string | null
          playbook_version_id: string | null
          qty: number
          return_dollars: number | null
          return_pct: number | null
          reviewed_at: string | null
          session_date: string | null
          setup_tag: string | null
          side: string
          source: string
          status: string
          stop_price: number | null
          symbol: string
          target_price: number | null
          thesis: string | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          archived_at?: string | null
          asset_class?: string | null
          calculation_version?: string | null
          context_snapshot_id?: string | null
          created_at?: string
          demo_forbidden?: boolean
          direction?: string | null
          discovery_source?: string | null
          entry_date: string
          entry_price: number
          exit_date?: string | null
          exit_price?: number | null
          hold_duration_minutes?: number | null
          id?: string
          import_job_id?: string | null
          instrument?: string | null
          is_wash?: boolean
          lifecycle_status?: string | null
          parent_trade_id?: string | null
          planned_entry?: number | null
          planned_risk?: number | null
          planned_size?: number | null
          planned_stop?: number | null
          planned_target?: number | null
          playbook_id?: string | null
          playbook_version_id?: string | null
          qty: number
          return_dollars?: number | null
          return_pct?: number | null
          reviewed_at?: string | null
          session_date?: string | null
          setup_tag?: string | null
          side: string
          source?: string
          status?: string
          stop_price?: number | null
          symbol: string
          target_price?: number | null
          thesis?: string | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          archived_at?: string | null
          asset_class?: string | null
          calculation_version?: string | null
          context_snapshot_id?: string | null
          created_at?: string
          demo_forbidden?: boolean
          direction?: string | null
          discovery_source?: string | null
          entry_date?: string
          entry_price?: number
          exit_date?: string | null
          exit_price?: number | null
          hold_duration_minutes?: number | null
          id?: string
          import_job_id?: string | null
          instrument?: string | null
          is_wash?: boolean
          lifecycle_status?: string | null
          parent_trade_id?: string | null
          planned_entry?: number | null
          planned_risk?: number | null
          planned_size?: number | null
          planned_stop?: number | null
          planned_target?: number | null
          playbook_id?: string | null
          playbook_version_id?: string | null
          qty?: number
          return_dollars?: number | null
          return_pct?: number | null
          reviewed_at?: string | null
          session_date?: string | null
          setup_tag?: string | null
          side?: string
          source?: string
          status?: string
          stop_price?: number | null
          symbol?: string
          target_price?: number | null
          thesis?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_trades_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trades_context_snapshot_id_fkey"
            columns: ["context_snapshot_id"]
            isOneToOne: false
            referencedRelation: "journal_trade_context"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trades_import_job_id_fkey"
            columns: ["import_job_id"]
            isOneToOne: false
            referencedRelation: "journal_import_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trades_parent_trade_id_fkey"
            columns: ["parent_trade_id"]
            isOneToOne: false
            referencedRelation: "journal_trades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trades_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "journal_playbooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_trades_playbook_version_id_fkey"
            columns: ["playbook_version_id"]
            isOneToOne: false
            referencedRelation: "journal_playbook_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_valuation_snapshots: {
        Row: {
          account_id: string | null
          as_of: string
          created_at: string
          currency: string
          equity: number | null
          id: string
          open_pnl: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          as_of: string
          created_at?: string
          currency?: string
          equity?: number | null
          id?: string
          open_pnl?: number | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          as_of?: string
          created_at?: string
          currency?: string
          equity?: number | null
          id?: string
          open_pnl?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_valuation_snapshots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "journal_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_webhook_deliveries: {
        Row: {
          created_at: string
          delivered_at: string | null
          endpoint_id: string
          error_message: string | null
          id: string
          payload_hash: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          endpoint_id: string
          error_message?: string | null
          id?: string
          payload_hash?: string | null
          status: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          endpoint_id?: string
          error_message?: string | null
          id?: string
          payload_hash?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "journal_webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_webhook_endpoints: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      late_session_continuation_handoffs: {
        Row: {
          after_hours_extends: boolean | null
          capture_freshness_class: string | null
          catalyst_present: boolean | null
          close_distance_from_hod_pct: number | null
          comparable_episode_count: number | null
          created_at: string
          dollar_volume: number | null
          evidence_labels: NonNullable<Json>
          float_turnover: number | null
          historical_context_available: boolean
          id: string
          last_price: number | null
          most_recent_comparable_date: string | null
          profile_freshness: string
          rvol: number | null
          sample_size_quality: string | null
          security_id: string | null
          session_move_pct: number | null
          source_category: string
          source_session_date: string
          source_timestamp: string
          symbol: string
          updated_at: string
          valid_from_session_date: string
          valid_through_session_date: string
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          after_hours_extends?: boolean | null
          capture_freshness_class?: string | null
          catalyst_present?: boolean | null
          close_distance_from_hod_pct?: number | null
          comparable_episode_count?: number | null
          created_at?: string
          dollar_volume?: number | null
          evidence_labels?: NonNullable<Json>
          float_turnover?: number | null
          historical_context_available?: boolean
          id?: string
          last_price?: number | null
          most_recent_comparable_date?: string | null
          profile_freshness?: string
          rvol?: number | null
          sample_size_quality?: string | null
          security_id?: string | null
          session_move_pct?: number | null
          source_category: string
          source_session_date: string
          source_timestamp: string
          symbol: string
          updated_at?: string
          valid_from_session_date: string
          valid_through_session_date: string
          volume?: number | null
        }
        Update: {
          after_hours_extends?: boolean | null
          capture_freshness_class?: string | null
          catalyst_present?: boolean | null
          close_distance_from_hod_pct?: number | null
          comparable_episode_count?: number | null
          created_at?: string
          dollar_volume?: number | null
          evidence_labels?: NonNullable<Json>
          float_turnover?: number | null
          historical_context_available?: boolean
          id?: string
          last_price?: number | null
          most_recent_comparable_date?: string | null
          profile_freshness?: string
          rvol?: number | null
          sample_size_quality?: string | null
          security_id?: string | null
          session_move_pct?: number | null
          source_category?: string
          source_session_date?: string
          source_timestamp?: string
          symbol?: string
          updated_at?: string
          valid_from_session_date?: string
          valid_through_session_date?: string
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "late_session_continuation_handoffs_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      market_behavior_episodes: {
        Row: {
          close_strength: number | null
          computed_at: string | null
          created_at: string
          detected_by: string | null
          direction: string
          dollar_volume: number | null
          end_price: number | null
          episode_end: string | null
          episode_id: string
          episode_start: string
          fetched_at: string | null
          float_turnover: number | null
          freshness: string
          halt_count: number | null
          high_price: number | null
          low_price: number | null
          max_negative_move_pct: number | null
          max_positive_move_pct: number | null
          observed_symbol: string | null
          origin: string
          provenance: string
          quality: string
          rvol: number | null
          security_id: string
          source: string | null
          source_as_of: string | null
          start_price: number | null
          tier: string
          updated_at: string
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          close_strength?: number | null
          computed_at?: string | null
          created_at: string
          detected_by?: string | null
          direction: string
          dollar_volume?: number | null
          end_price?: number | null
          episode_end?: string | null
          episode_id: string
          episode_start: string
          fetched_at?: string | null
          float_turnover?: number | null
          freshness: string
          halt_count?: number | null
          high_price?: number | null
          low_price?: number | null
          max_negative_move_pct?: number | null
          max_positive_move_pct?: number | null
          observed_symbol?: string | null
          origin: string
          provenance: string
          quality: string
          rvol?: number | null
          security_id: string
          source?: string | null
          source_as_of?: string | null
          start_price?: number | null
          tier: string
          updated_at: string
          volume?: number | null
        }
        Update: {
          close_strength?: number | null
          computed_at?: string | null
          created_at?: string
          detected_by?: string | null
          direction?: string
          dollar_volume?: number | null
          end_price?: number | null
          episode_end?: string | null
          episode_id?: string
          episode_start?: string
          fetched_at?: string | null
          float_turnover?: number | null
          freshness?: string
          halt_count?: number | null
          high_price?: number | null
          low_price?: number | null
          max_negative_move_pct?: number | null
          max_positive_move_pct?: number | null
          observed_symbol?: string | null
          origin?: string
          provenance?: string
          quality?: string
          rvol?: number | null
          security_id?: string
          source?: string | null
          source_as_of?: string | null
          start_price?: number | null
          tier?: string
          updated_at?: string
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "market_behavior_episodes_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      market_indexes: {
        Row: {
          change_amount: number | null
          change_percent: number | null
          current_value: number | null
          id: string
          name: string
          sparkline_data: Json | null
          symbol: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          change_amount?: number | null
          change_percent?: number | null
          current_value?: number | null
          id?: string
          name: string
          sparkline_data?: Json | null
          symbol: string
          updated_at?: string | null
        }
        Update: {
          change_amount?: number | null
          change_percent?: number | null
          current_value?: number | null
          id?: string
          name?: string
          sparkline_data?: Json | null
          symbol?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      market_movers: {
        Row: {
          change_percent: number | null
          id: string
          name: string
          price: number | null
          session_date: string | null
          symbol: string
          type: string | null
          updated_at: string | null
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          change_percent?: number | null
          id?: string
          name: string
          price?: number | null
          session_date?: string | null
          symbol: string
          type?: string | null
          updated_at?: string | null
          volume?: number | null
        }
        Update: {
          change_percent?: number | null
          id?: string
          name?: string
          price?: number | null
          session_date?: string | null
          symbol?: string
          type?: string | null
          updated_at?: string | null
          volume?: number | null
        }
        Relationships: []
      }
      market_news: {
        Row: {
          category: string | null
          description: string | null
          headline: string
          id: string
          image_url: string | null
          published_at: string | null
          publisher_favicon: string | null
          source: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          description?: string | null
          headline: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          publisher_favicon?: string | null
          source?: string | null
          url?: string | null
        }
        Update: {
          category?: string | null
          description?: string | null
          headline?: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          publisher_favicon?: string | null
          source?: string | null
          url?: string | null
        }
        Relationships: []
      }
      market_session_calendar: {
        Row: {
          after_hours_end_et: string
          holiday_name: string | null
          market_status: string
          provider_as_of: string
          regular_close_et: string
          regular_open_et: string
          session_date: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          after_hours_end_et: string
          holiday_name?: string | null
          market_status: string
          provider_as_of: string
          regular_close_et: string
          regular_open_et: string
          session_date: string
          source: string
          updated_at: string
        }
        Update: {
          after_hours_end_et?: string
          holiday_name?: string | null
          market_status?: string
          provider_as_of?: string
          regular_close_et?: string
          regular_open_et?: string
          session_date?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_delivery_recipients: {
        Row: {
          attempt_count: number
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          delivery_error: string | null
          delivery_key: string
          edition_id: string
          email: string
          id: string
          last_attempt_at: string | null
          provider_idempotency_key: string | null
          provider_message_id: string | null
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_key: string
          edition_id: string
          email: string
          id?: string
          last_attempt_at?: string | null
          provider_idempotency_key?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempt_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          delivery_error?: string | null
          delivery_key?: string
          edition_id?: string
          email?: string
          id?: string
          last_attempt_at?: string | null
          provider_idempotency_key?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_delivery_recipients_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "newsletter_editions"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_editions: {
        Row: {
          assembled_at: string
          content_json: NonNullable<Json>
          created_at: string
          edition_key: string
          html_body: string
          id: string
          subject: string
          text_body: string
          trading_session: string
        }
        ComputedFields: never
        Insert: {
          assembled_at?: string
          content_json?: NonNullable<Json>
          created_at?: string
          edition_key: string
          html_body: string
          id?: string
          subject: string
          text_body: string
          trading_session: string
        }
        Update: {
          assembled_at?: string
          content_json?: NonNullable<Json>
          created_at?: string
          edition_key?: string
          html_body?: string
          id?: string
          subject?: string
          text_body?: string
          trading_session?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          consent_at: string | null
          consent_version: string | null
          email: string
          id: string
          source: string | null
          subscribed_at: string | null
          unsubscribed_at: string | null
          welcome_delivery_status: string | null
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_version?: string | null
          email: string
          id?: string
          source?: string | null
          subscribed_at?: string | null
          unsubscribed_at?: string | null
          welcome_delivery_status?: string | null
          welcome_sent_at?: string | null
        }
        Update: {
          consent_at?: string | null
          consent_version?: string | null
          email?: string
          id?: string
          source?: string | null
          subscribed_at?: string | null
          unsubscribed_at?: string | null
          welcome_delivery_status?: string | null
          welcome_sent_at?: string | null
        }
        Relationships: []
      }
      penny_continuation_workflow_handoffs: {
        Row: {
          badge_payload: NonNullable<Json>
          capture_at: string
          continuation_qualified: boolean
          created_at: string
          generation_sync_at: string
          generation_sync_ms: number
          handoff_version: string
          id: string
          integration_version: string
          model_version: string
          observation_generation_id: string
          publication_idempotency_key: string
          publication_suppressed: boolean
          qualification_evidence_kind: string
          rank_snapshot: NonNullable<Json>
          revoked_at: string | null
          security_id: string | null
          source_session_date: string
          symbol: string
          symbol_observation_at: string | null
          updated_at: string
          valid_from_session_date: string
          valid_through_session_date: string
        }
        ComputedFields: never
        Insert: {
          badge_payload: NonNullable<Json>
          capture_at: string
          continuation_qualified?: boolean
          created_at?: string
          generation_sync_at: string
          generation_sync_ms: number
          handoff_version: string
          id?: string
          integration_version: string
          model_version: string
          observation_generation_id?: string
          publication_idempotency_key: string
          publication_suppressed?: boolean
          qualification_evidence_kind: string
          rank_snapshot?: NonNullable<Json>
          revoked_at?: string | null
          security_id?: string | null
          source_session_date: string
          symbol: string
          symbol_observation_at?: string | null
          updated_at?: string
          valid_from_session_date: string
          valid_through_session_date: string
        }
        Update: {
          badge_payload?: NonNullable<Json>
          capture_at?: string
          continuation_qualified?: boolean
          created_at?: string
          generation_sync_at?: string
          generation_sync_ms?: number
          handoff_version?: string
          id?: string
          integration_version?: string
          model_version?: string
          observation_generation_id?: string
          publication_idempotency_key?: string
          publication_suppressed?: boolean
          qualification_evidence_kind?: string
          rank_snapshot?: NonNullable<Json>
          revoked_at?: string | null
          security_id?: string | null
          source_session_date?: string
          symbol?: string
          symbol_observation_at?: string | null
          updated_at?: string
          valid_from_session_date?: string
          valid_through_session_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "penny_continuation_workflow_handoffs_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          current_period_end: string | null
          email: string | null
          full_name: string | null
          id: string
          plan: string | null
          preferred_language: string | null
          preferred_theme: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          current_period_end?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          plan?: string | null
          preferred_language?: string | null
          preferred_theme?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          current_period_end?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          plan?: string | null
          preferred_language?: string | null
          preferred_theme?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      radar_v22_archive: {
        Row: {
          archived_at: string
          generation_id: string | null
          lifecycle: string
          peak_volume_15s: number | null
          provider_as_of: string | null
          rolling_volume_15s: number | null
          rolling_volume_60s: number | null
          session_date: string
          session_volume: number | null
          symbol: string
        }
        ComputedFields: never
        Insert: {
          archived_at: string
          generation_id?: string | null
          lifecycle: string
          peak_volume_15s?: number | null
          provider_as_of?: string | null
          rolling_volume_15s?: number | null
          rolling_volume_60s?: number | null
          session_date: string
          session_volume?: number | null
          symbol: string
        }
        Update: {
          archived_at?: string
          generation_id?: string | null
          lifecycle?: string
          peak_volume_15s?: number | null
          provider_as_of?: string | null
          rolling_volume_15s?: number | null
          rolling_volume_60s?: number | null
          session_date?: string
          session_volume?: number | null
          symbol?: string
        }
        Relationships: []
      }
      radar_v22_board: {
        Row: {
          acceleration_5m: number | null
          change_percent: number
          company_name: string | null
          day_high: number
          day_low: number
          generation_id: string
          lifecycle: string
          peak_volume_15s: number | null
          price: number
          prior_session_volume: number
          provider_as_of: string
          rank: number
          rolling_dollar_volume_60s: number
          rolling_volume_15s: number
          rolling_volume_5s: number
          rolling_volume_60s: number
          session_vwap: number | null
          signal_status: string
          symbol: string
          updated_at: string
          volume: number
          volume_ratio_prior_session: number
        }
        ComputedFields: never
        Insert: {
          acceleration_5m?: number | null
          change_percent: number
          company_name?: string | null
          day_high: number
          day_low: number
          generation_id: string
          lifecycle: string
          peak_volume_15s?: number | null
          price: number
          prior_session_volume: number
          provider_as_of: string
          rank: number
          rolling_dollar_volume_60s: number
          rolling_volume_15s: number
          rolling_volume_5s: number
          rolling_volume_60s: number
          session_vwap?: number | null
          signal_status: string
          symbol: string
          updated_at: string
          volume: number
          volume_ratio_prior_session: number
        }
        Update: {
          acceleration_5m?: number | null
          change_percent?: number
          company_name?: string | null
          day_high?: number
          day_low?: number
          generation_id?: string
          lifecycle?: string
          peak_volume_15s?: number | null
          price?: number
          prior_session_volume?: number
          provider_as_of?: string
          rank?: number
          rolling_dollar_volume_60s?: number
          rolling_volume_15s?: number
          rolling_volume_5s?: number
          rolling_volume_60s?: number
          session_vwap?: number | null
          signal_status?: string
          symbol?: string
          updated_at?: string
          volume?: number
          volume_ratio_prior_session?: number
        }
        Relationships: []
      }
      radar_v22_candidates: {
        Row: {
          acceleration_5m: number | null
          distance_from_hod_pct: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m: number | null
          freshness_age_ms: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at: string | null
          last_hod_attempt_at: string | null
          last_hod_break_at: string | null
          last_hod_reject_at: string | null
          last_new_hod_at: string | null
          last_price: number | null
          last_price_at: string | null
          last_price_move_at: string | null
          last_volume_burst_at: string | null
          last_vwap_cross_at: string | null
          last_vwap_loss_at: string | null
          last_vwap_reclaim_at: string | null
          lifecycle: string
          lifecycle_entered_at: string | null
          move_15s_pct: number | null
          move_60s_pct: number | null
          participation_baseline_session_count: number | null
          participation_calculated_at: string | null
          participation_source_as_of: string | null
          participation_state: string | null
          previous_close: number | null
          primary_scanner_event: string | null
          primary_scanner_event_at: string | null
          prior_session_volume: number | null
          promoted_at: string | null
          promotion_reason: Json | null
          provider_as_of: string | null
          radar_engine_events: Json | null
          radar_event_lifecycle: string | null
          rvol_5m: number | null
          scanner_events: Json | null
          session_high: number | null
          session_kind: string
          session_low: number | null
          session_volume: number
          session_vwap: number | null
          signal_status: string
          symbol: string
          time_adjusted_rvol: number | null
          trading_date: string
          updated_at: string
          volume_15m: number | null
          volume_15s: number
          volume_5m: number | null
          volume_5s: number
          volume_60m: number | null
          volume_60s: number
          volume_acceleration_pct: number | null
          volume_velocity: number | null
          volume_velocity_15m: number | null
          volume_velocity_5m: number | null
          volume_velocity_60m: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        ComputedFields: never
        Insert: {
          acceleration_5m?: number | null
          distance_from_hod_pct?: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind: string
          session_low?: number | null
          session_volume: number
          session_vwap?: number | null
          signal_status: string
          symbol: string
          time_adjusted_rvol?: number | null
          trading_date: string
          updated_at: string
          volume_15m?: number | null
          volume_15s: number
          volume_5m?: number | null
          volume_5s: number
          volume_60m?: number | null
          volume_60s: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        Update: {
          acceleration_5m?: number | null
          distance_from_hod_pct?: number | null
          dollar_volume_60s?: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class?: string
          generation_id?: string
          geometry_partial?: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle?: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind?: string
          session_low?: number | null
          session_volume?: number
          session_vwap?: number | null
          signal_status?: string
          symbol?: string
          time_adjusted_rvol?: number | null
          trading_date?: string
          updated_at?: string
          volume_15m?: number | null
          volume_15s?: number
          volume_5m?: number | null
          volume_5s?: number
          volume_60m?: number | null
          volume_60s?: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial?: boolean
          vwap_side?: string
        }
        Relationships: []
      }
      radar_v22_carryover_snapshot: {
        Row: {
          acceleration_5m: number | null
          archived_at: string
          captured_at: string
          distance_from_hod_pct: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m: number | null
          freshness_age_ms: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at: string | null
          last_hod_attempt_at: string | null
          last_hod_break_at: string | null
          last_hod_reject_at: string | null
          last_new_hod_at: string | null
          last_price: number | null
          last_price_at: string | null
          last_price_move_at: string | null
          last_volume_burst_at: string | null
          last_vwap_cross_at: string | null
          last_vwap_loss_at: string | null
          last_vwap_reclaim_at: string | null
          lifecycle: string
          lifecycle_entered_at: string | null
          move_15s_pct: number | null
          move_60s_pct: number | null
          participation_baseline_session_count: number | null
          participation_calculated_at: string | null
          participation_source_as_of: string | null
          participation_state: string | null
          previous_close: number | null
          primary_scanner_event: string | null
          primary_scanner_event_at: string | null
          prior_session_volume: number | null
          promoted_at: string | null
          promotion_reason: Json | null
          provider_as_of: string | null
          radar_engine_events: Json | null
          radar_event_lifecycle: string | null
          rvol_5m: number | null
          scanner_events: Json | null
          session_high: number | null
          session_kind: string
          session_low: number | null
          session_volume: number
          session_vwap: number | null
          signal_status: string
          snapshot_kind: string
          symbol: string
          time_adjusted_rvol: number | null
          trading_date: string
          updated_at: string
          volume_15m: number | null
          volume_15s: number
          volume_5m: number | null
          volume_5s: number
          volume_60m: number | null
          volume_60s: number
          volume_acceleration_pct: number | null
          volume_velocity: number | null
          volume_velocity_15m: number | null
          volume_velocity_5m: number | null
          volume_velocity_60m: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        ComputedFields: never
        Insert: {
          acceleration_5m?: number | null
          archived_at?: string
          captured_at: string
          distance_from_hod_pct?: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind: string
          session_low?: number | null
          session_volume: number
          session_vwap?: number | null
          signal_status: string
          snapshot_kind?: string
          symbol: string
          time_adjusted_rvol?: number | null
          trading_date: string
          updated_at: string
          volume_15m?: number | null
          volume_15s: number
          volume_5m?: number | null
          volume_5s: number
          volume_60m?: number | null
          volume_60s: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        Update: {
          acceleration_5m?: number | null
          archived_at?: string
          captured_at?: string
          distance_from_hod_pct?: number | null
          dollar_volume_60s?: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class?: string
          generation_id?: string
          geometry_partial?: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle?: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind?: string
          session_low?: number | null
          session_volume?: number
          session_vwap?: number | null
          signal_status?: string
          snapshot_kind?: string
          symbol?: string
          time_adjusted_rvol?: number | null
          trading_date?: string
          updated_at?: string
          volume_15m?: number | null
          volume_15s?: number
          volume_5m?: number | null
          volume_5s?: number
          volume_60m?: number | null
          volume_60s?: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial?: boolean
          vwap_side?: string
        }
        Relationships: []
      }
      radar_v22_closed_snapshot: {
        Row: {
          acceleration_5m: number | null
          captured_at: string
          distance_from_hod_pct: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m: number | null
          freshness_age_ms: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at: string | null
          last_hod_attempt_at: string | null
          last_hod_break_at: string | null
          last_hod_reject_at: string | null
          last_new_hod_at: string | null
          last_price: number | null
          last_price_at: string | null
          last_price_move_at: string | null
          last_volume_burst_at: string | null
          last_vwap_cross_at: string | null
          last_vwap_loss_at: string | null
          last_vwap_reclaim_at: string | null
          lifecycle: string
          lifecycle_entered_at: string | null
          move_15s_pct: number | null
          move_60s_pct: number | null
          participation_baseline_session_count: number | null
          participation_calculated_at: string | null
          participation_source_as_of: string | null
          participation_state: string | null
          previous_close: number | null
          primary_scanner_event: string | null
          primary_scanner_event_at: string | null
          prior_session_volume: number | null
          promoted_at: string | null
          promotion_reason: Json | null
          provider_as_of: string | null
          radar_engine_events: Json | null
          radar_event_lifecycle: string | null
          rvol_5m: number | null
          scanner_events: Json | null
          session_high: number | null
          session_kind: string
          session_low: number | null
          session_volume: number
          session_vwap: number | null
          signal_status: string
          snapshot_kind: string
          symbol: string
          time_adjusted_rvol: number | null
          trading_date: string
          updated_at: string
          volume_15m: number | null
          volume_15s: number
          volume_5m: number | null
          volume_5s: number
          volume_60m: number | null
          volume_60s: number
          volume_acceleration_pct: number | null
          volume_velocity: number | null
          volume_velocity_15m: number | null
          volume_velocity_5m: number | null
          volume_velocity_60m: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        ComputedFields: never
        Insert: {
          acceleration_5m?: number | null
          captured_at: string
          distance_from_hod_pct?: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind: string
          session_low?: number | null
          session_volume: number
          session_vwap?: number | null
          signal_status: string
          snapshot_kind?: string
          symbol: string
          time_adjusted_rvol?: number | null
          trading_date: string
          updated_at: string
          volume_15m?: number | null
          volume_15s: number
          volume_5m?: number | null
          volume_5s: number
          volume_60m?: number | null
          volume_60s: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial: boolean
          vwap_side: string
        }
        Update: {
          acceleration_5m?: number | null
          captured_at?: string
          distance_from_hod_pct?: number | null
          dollar_volume_60s?: number
          dollar_volume_velocity_5m?: number | null
          freshness_age_ms?: number | null
          freshness_class?: string
          generation_id?: string
          geometry_partial?: boolean
          last_acceleration_at?: string | null
          last_hod_attempt_at?: string | null
          last_hod_break_at?: string | null
          last_hod_reject_at?: string | null
          last_new_hod_at?: string | null
          last_price?: number | null
          last_price_at?: string | null
          last_price_move_at?: string | null
          last_volume_burst_at?: string | null
          last_vwap_cross_at?: string | null
          last_vwap_loss_at?: string | null
          last_vwap_reclaim_at?: string | null
          lifecycle?: string
          lifecycle_entered_at?: string | null
          move_15s_pct?: number | null
          move_60s_pct?: number | null
          participation_baseline_session_count?: number | null
          participation_calculated_at?: string | null
          participation_source_as_of?: string | null
          participation_state?: string | null
          previous_close?: number | null
          primary_scanner_event?: string | null
          primary_scanner_event_at?: string | null
          prior_session_volume?: number | null
          promoted_at?: string | null
          promotion_reason?: Json | null
          provider_as_of?: string | null
          radar_engine_events?: Json | null
          radar_event_lifecycle?: string | null
          rvol_5m?: number | null
          scanner_events?: Json | null
          session_high?: number | null
          session_kind?: string
          session_low?: number | null
          session_volume?: number
          session_vwap?: number | null
          signal_status?: string
          snapshot_kind?: string
          symbol?: string
          time_adjusted_rvol?: number | null
          trading_date?: string
          updated_at?: string
          volume_15m?: number | null
          volume_15s?: number
          volume_5m?: number | null
          volume_5s?: number
          volume_60m?: number | null
          volume_60s?: number
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
          volume_velocity_15m?: number | null
          volume_velocity_5m?: number | null
          volume_velocity_60m?: number | null
          vwap_partial?: boolean
          vwap_side?: string
        }
        Relationships: []
      }
      radar_v22_events: {
        Row: {
          event_at: string
          event_type: string
          generation_id: string | null
          recorded_at: string
          session_kind: string
          symbol: string
          trading_date: string
        }
        ComputedFields: never
        Insert: {
          event_at: string
          event_type: string
          generation_id?: string | null
          recorded_at?: string
          session_kind: string
          symbol: string
          trading_date: string
        }
        Update: {
          event_at?: string
          event_type?: string
          generation_id?: string | null
          recorded_at?: string
          session_kind?: string
          symbol?: string
          trading_date?: string
        }
        Relationships: []
      }
      radar_v22_feed_state: {
        Row: {
          candidate_count: number
          feed_connection_state: string | null
          feed_last_message_at: string | null
          feed_latency_ms: number | null
          feed_stale: boolean
          feed_telemetry_stale: boolean
          generation_id: string | null
          last_provider_event_at: string | null
          last_receive_at: string | null
          market_data_feed_mode: string | null
          market_data_provider: string | null
          provider_as_of_max: string | null
          provider_as_of_min: string | null
          sentinel_enabled: boolean
          session_date: string | null
          session_kind: string | null
          state_key: string
          status: string
          symbol_count: number
          synced_at: string
          updated_at: string
          v2_generation_id: string | null
          v2_synced_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_count?: number
          feed_connection_state?: string | null
          feed_last_message_at?: string | null
          feed_latency_ms?: number | null
          feed_stale?: boolean
          feed_telemetry_stale?: boolean
          generation_id?: string | null
          last_provider_event_at?: string | null
          last_receive_at?: string | null
          market_data_feed_mode?: string | null
          market_data_provider?: string | null
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          sentinel_enabled?: boolean
          session_date?: string | null
          session_kind?: string | null
          state_key: string
          status: string
          symbol_count?: number
          synced_at: string
          updated_at: string
          v2_generation_id?: string | null
          v2_synced_at?: string | null
        }
        Update: {
          candidate_count?: number
          feed_connection_state?: string | null
          feed_last_message_at?: string | null
          feed_latency_ms?: number | null
          feed_stale?: boolean
          feed_telemetry_stale?: boolean
          generation_id?: string | null
          last_provider_event_at?: string | null
          last_receive_at?: string | null
          market_data_feed_mode?: string | null
          market_data_provider?: string | null
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          sentinel_enabled?: boolean
          session_date?: string | null
          session_kind?: string | null
          state_key?: string
          status?: string
          symbol_count?: number
          synced_at?: string
          updated_at?: string
          v2_generation_id?: string | null
          v2_synced_at?: string | null
        }
        Relationships: []
      }
      radar_v22_lease: {
        Row: {
          expires_at: string
          heartbeat_at: string
          holder_id: string
          lease_key: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          heartbeat_at: string
          holder_id: string
          lease_key: string
        }
        Update: {
          expires_at?: string
          heartbeat_at?: string
          holder_id?: string
          lease_key?: string
        }
        Relationships: []
      }
      scanner_intelligence_alert_user_state: {
        Row: {
          alert_id: string
          created_at: string
          dismissed_at: string | null
          id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          alert_id?: string
          created_at?: string
          dismissed_at?: string | null
          id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scanner_intelligence_alert_user_state_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "scanner_intelligence_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      scanner_intelligence_alerts: {
        Row: {
          catalyst_id: string | null
          catalyst_type: string | null
          comparable_episode_count: number | null
          created_at: string
          dedupe_key: string
          distance_from_hod_pct: number | null
          event_at: string
          event_type: string
          headline: string
          historical_catalyst_type: string | null
          historical_match_count: number | null
          id: string
          last_episode_hod_time: string | null
          last_episode_move_pct: number | null
          last_episode_volume: number | null
          last_significant_episode_date: string | null
          last_significant_episode_id: string | null
          metadata: NonNullable<Json>
          move_pct: number | null
          price: number | null
          prior_volume: number | null
          rvol_5m: number | null
          session_kind: string
          severity: string
          summary: string
          symbol: string
          today_volume: number | null
          trading_date: string
          vol_prior: number | null
          volume_acceleration_pct: number | null
          volume_velocity: number | null
        }
        ComputedFields: never
        Insert: {
          catalyst_id?: string | null
          catalyst_type?: string | null
          comparable_episode_count?: number | null
          created_at?: string
          dedupe_key: string
          distance_from_hod_pct?: number | null
          event_at: string
          event_type: string
          headline: string
          historical_catalyst_type?: string | null
          historical_match_count?: number | null
          id?: string
          last_episode_hod_time?: string | null
          last_episode_move_pct?: number | null
          last_episode_volume?: number | null
          last_significant_episode_date?: string | null
          last_significant_episode_id?: string | null
          metadata?: NonNullable<Json>
          move_pct?: number | null
          price?: number | null
          prior_volume?: number | null
          rvol_5m?: number | null
          session_kind: string
          severity?: string
          summary: string
          symbol: string
          today_volume?: number | null
          trading_date: string
          vol_prior?: number | null
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
        }
        Update: {
          catalyst_id?: string | null
          catalyst_type?: string | null
          comparable_episode_count?: number | null
          created_at?: string
          dedupe_key?: string
          distance_from_hod_pct?: number | null
          event_at?: string
          event_type?: string
          headline?: string
          historical_catalyst_type?: string | null
          historical_match_count?: number | null
          id?: string
          last_episode_hod_time?: string | null
          last_episode_move_pct?: number | null
          last_episode_volume?: number | null
          last_significant_episode_date?: string | null
          last_significant_episode_id?: string | null
          metadata?: NonNullable<Json>
          move_pct?: number | null
          price?: number | null
          prior_volume?: number | null
          rvol_5m?: number | null
          session_kind?: string
          severity?: string
          summary?: string
          symbol?: string
          today_volume?: number | null
          trading_date?: string
          vol_prior?: number | null
          volume_acceleration_pct?: number | null
          volume_velocity?: number | null
        }
        Relationships: []
      }
      screener_52w_baseline_exclusions: {
        Row: {
          generation_id: string
          min_sessions: number
          provider_as_of: string
          reason: string
          sessions_observed: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          min_sessions: number
          provider_as_of: string
          reason: string
          sessions_observed: number
          symbol: string
        }
        Update: {
          generation_id?: string
          min_sessions?: number
          provider_as_of?: string
          reason?: string
          sessions_observed?: number
          symbol?: string
        }
        Relationships: []
      }
      screener_52w_baseline_job: {
        Row: {
          dates_applied: number
          dates_total: number
          generation_id: string
          job_key: string
          last_applied_date: string | null
          period_end: string
          period_start: string
          provider_as_of: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dates_applied: number
          dates_total: number
          generation_id: string
          job_key: string
          last_applied_date?: string | null
          period_end: string
          period_start: string
          provider_as_of: string
          status: string
          updated_at: string
        }
        Update: {
          dates_applied?: number
          dates_total?: number
          generation_id?: string
          job_key?: string
          last_applied_date?: string | null
          period_end?: string
          period_start?: string
          provider_as_of?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      screener_52w_baseline_job_dates: {
        Row: {
          generation_id: string
          session_date: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          session_date: string
        }
        Update: {
          generation_id?: string
          session_date?: string
        }
        Relationships: []
      }
      screener_52w_baseline_publish_exclusions: {
        Row: {
          generation_id: string
          min_sessions: number
          provider_as_of: string
          reason: string
          sessions_observed: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          min_sessions: number
          provider_as_of: string
          reason: string
          sessions_observed: number
          symbol: string
        }
        Update: {
          generation_id?: string
          min_sessions?: number
          provider_as_of?: string
          reason?: string
          sessions_observed?: number
          symbol?: string
        }
        Relationships: []
      }
      screener_52w_baseline_publish_job: {
        Row: {
          created_at: string
          expected_baseline_count: number
          expected_exclusion_count: number
          generation_id: string
          job_key: string
          min_sessions: number
          period_end: string
          period_start: string
          provider_as_of: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_baseline_count: number
          expected_exclusion_count: number
          generation_id: string
          job_key: string
          min_sessions: number
          period_end: string
          period_start: string
          provider_as_of: string
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expected_baseline_count?: number
          expected_exclusion_count?: number
          generation_id?: string
          job_key?: string
          min_sessions?: number
          period_end?: string
          period_start?: string
          provider_as_of?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      screener_52w_baseline_publish_rows: {
        Row: {
          generation_id: string
          high_52w: number
          high_candidates: NonNullable<Json>
          low_52w: number
          low_candidates: NonNullable<Json>
          period_end: string
          period_start: string
          provider_as_of: string
          sessions_observed: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          high_52w: number
          high_candidates: NonNullable<Json>
          low_52w: number
          low_candidates: NonNullable<Json>
          period_end: string
          period_start: string
          provider_as_of: string
          sessions_observed: number
          symbol: string
        }
        Update: {
          generation_id?: string
          high_52w?: number
          high_candidates?: NonNullable<Json>
          low_52w?: number
          low_candidates?: NonNullable<Json>
          period_end?: string
          period_start?: string
          provider_as_of?: string
          sessions_observed?: number
          symbol?: string
        }
        Relationships: []
      }
      screener_52w_baseline_run_lease: {
        Row: {
          expires_at: string
          holder_id: string
          lease_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          holder_id: string
          lease_key: string
          updated_at: string
        }
        Update: {
          expires_at?: string
          holder_id?: string
          lease_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      screener_52w_baseline_staging: {
        Row: {
          generation_id: string
          high_52w: number
          high_date: string
          low_52w: number
          low_date: string
          sessions_observed: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          high_52w: number
          high_date: string
          low_52w: number
          low_date: string
          sessions_observed: number
          symbol: string
        }
        Update: {
          generation_id?: string
          high_52w?: number
          high_date?: string
          low_52w?: number
          low_date?: string
          sessions_observed?: number
          symbol?: string
        }
        Relationships: []
      }
      screener_52w_baseline_state: {
        Row: {
          current_generation_id: string | null
          period_end: string | null
          period_start: string | null
          policy_excluded_count: number | null
          policy_min_sessions: number | null
          provider_as_of: string | null
          state_key: string
          status: string
          symbol_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_generation_id?: string | null
          period_end?: string | null
          period_start?: string | null
          policy_excluded_count?: number | null
          policy_min_sessions?: number | null
          provider_as_of?: string | null
          state_key: string
          status: string
          symbol_count: number
          updated_at: string
        }
        Update: {
          current_generation_id?: string | null
          period_end?: string | null
          period_start?: string | null
          policy_excluded_count?: number | null
          policy_min_sessions?: number | null
          provider_as_of?: string | null
          state_key?: string
          status?: string
          symbol_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      screener_52w_baselines: {
        Row: {
          generation_id: string
          high_52w: number
          high_candidates: NonNullable<Json>
          low_52w: number
          low_candidates: NonNullable<Json>
          period_end: string
          period_start: string
          provider_as_of: string
          sessions_observed: number
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          high_52w: number
          high_candidates: NonNullable<Json>
          low_52w: number
          low_candidates: NonNullable<Json>
          period_end: string
          period_start: string
          provider_as_of: string
          sessions_observed: number
          symbol: string
          updated_at: string
        }
        Update: {
          generation_id?: string
          high_52w?: number
          high_candidates?: NonNullable<Json>
          low_52w?: number
          low_candidates?: NonNullable<Json>
          period_end?: string
          period_start?: string
          provider_as_of?: string
          sessions_observed?: number
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      screener_daily_volume_history: {
        Row: {
          created_at: string
          generation_id: string
          provider_as_of: string
          session_date: string
          symbol: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generation_id: string
          provider_as_of: string
          session_date: string
          symbol: string
          volume: number
        }
        Update: {
          created_at?: string
          generation_id?: string
          provider_as_of?: string
          session_date?: string
          symbol?: string
          volume?: number
        }
        Relationships: []
      }
      screener_daily_volume_job_dates: {
        Row: {
          generation_id: string
          session_date: string
        }
        ComputedFields: never
        Insert: {
          generation_id: string
          session_date: string
        }
        Update: {
          generation_id?: string
          session_date?: string
        }
        Relationships: []
      }
      screener_feed_state: {
        Row: {
          nhl_baseline_status: string | null
          provider_as_of_max: string | null
          provider_as_of_min: string | null
          rows_inserted: number
          state_key: string
          status: string
          sync_run_id: string
          synced_at: string
          tab_counts: NonNullable<Json>
          tab_evaluation_evidence: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          nhl_baseline_status?: string | null
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          rows_inserted: number
          state_key: string
          status: string
          sync_run_id: string
          synced_at: string
          tab_counts: NonNullable<Json>
          tab_evaluation_evidence?: Json | null
          updated_at: string
        }
        Update: {
          nhl_baseline_status?: string | null
          provider_as_of_max?: string | null
          provider_as_of_min?: string | null
          rows_inserted?: number
          state_key?: string
          status?: string
          sync_run_id?: string
          synced_at?: string
          tab_counts?: NonNullable<Json>
          tab_evaluation_evidence?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      screener_results: {
        Row: {
          avg_volume: number | null
          avg_volume_20d: number | null
          change_percent: number | null
          company_name: string | null
          day_high: number | null
          day_low: number | null
          float_shares: number | null
          gap_percent: number | null
          high_52w: number | null
          id: string
          low_52w: number | null
          market_cap: number | null
          price: number | null
          prior_session_volume: number | null
          provider_as_of: string | null
          range_event: string | null
          rvol: number | null
          rvol_20d: number | null
          rvol_5m: number | null
          symbol: string
          sync_run_id: string | null
          tab_id: string
          updated_at: string | null
          volume: number | null
          volume_ratio_prior_session: number | null
        }
        ComputedFields: never
        Insert: {
          avg_volume?: number | null
          avg_volume_20d?: number | null
          change_percent?: number | null
          company_name?: string | null
          day_high?: number | null
          day_low?: number | null
          float_shares?: number | null
          gap_percent?: number | null
          high_52w?: number | null
          id?: string
          low_52w?: number | null
          market_cap?: number | null
          price?: number | null
          prior_session_volume?: number | null
          provider_as_of?: string | null
          range_event?: string | null
          rvol?: number | null
          rvol_20d?: number | null
          rvol_5m?: number | null
          symbol: string
          sync_run_id?: string | null
          tab_id: string
          updated_at?: string | null
          volume?: number | null
          volume_ratio_prior_session?: number | null
        }
        Update: {
          avg_volume?: number | null
          avg_volume_20d?: number | null
          change_percent?: number | null
          company_name?: string | null
          day_high?: number | null
          day_low?: number | null
          float_shares?: number | null
          gap_percent?: number | null
          high_52w?: number | null
          id?: string
          low_52w?: number | null
          market_cap?: number | null
          price?: number | null
          prior_session_volume?: number | null
          provider_as_of?: string | null
          range_event?: string | null
          rvol?: number | null
          rvol_20d?: number | null
          rvol_5m?: number | null
          symbol?: string
          sync_run_id?: string | null
          tab_id?: string
          updated_at?: string | null
          volume?: number | null
          volume_ratio_prior_session?: number | null
        }
        Relationships: []
      }
      screener_sync_generation_jobs: {
        Row: {
          abort_evidence: Json | null
          abort_reason: string | null
          all_tickers: NonNullable<Json>
          chunk_size: number
          continue_last_at: string | null
          continue_last_error: string | null
          created_at: string
          finalize_lease_expires_at: string | null
          finalize_lease_token: string | null
          gainers: NonNullable<Json>
          id: string
          lease_expires_at: string | null
          lease_token: string | null
          losers: NonNullable<Json>
          merged_artifacts: NonNullable<Json>
          next_chunk_index: number
          nhl_baseline_loaded: boolean
          nhl_baseline_snapshot: Json | null
          observation: NonNullable<Json>
          publish_rows_inserted: number | null
          publish_rpc_recorded_at: string | null
          published_nhl_baseline_status: string | null
          published_synced_at: string | null
          state_version: number
          status: string
          sync_run_id: string
          tab_evaluation_evidence: Json | null
          total_chunks: number
          updated_at: string
          screener_sync_job_control_v1: Json | null
        }
        ComputedFields: "screener_sync_job_control_v1"
        Insert: {
          abort_evidence?: Json | null
          abort_reason?: string | null
          all_tickers: NonNullable<Json>
          chunk_size: number
          continue_last_at?: string | null
          continue_last_error?: string | null
          created_at?: string
          finalize_lease_expires_at?: string | null
          finalize_lease_token?: string | null
          gainers?: NonNullable<Json>
          id?: string
          lease_expires_at?: string | null
          lease_token?: string | null
          losers?: NonNullable<Json>
          merged_artifacts?: NonNullable<Json>
          next_chunk_index?: number
          nhl_baseline_loaded?: boolean
          nhl_baseline_snapshot?: Json | null
          observation: NonNullable<Json>
          publish_rows_inserted?: number | null
          publish_rpc_recorded_at?: string | null
          published_nhl_baseline_status?: string | null
          published_synced_at?: string | null
          state_version?: number
          status: string
          sync_run_id: string
          tab_evaluation_evidence?: Json | null
          total_chunks: number
          updated_at?: string
        }
        Update: {
          abort_evidence?: Json | null
          abort_reason?: string | null
          all_tickers?: NonNullable<Json>
          chunk_size?: number
          continue_last_at?: string | null
          continue_last_error?: string | null
          created_at?: string
          finalize_lease_expires_at?: string | null
          finalize_lease_token?: string | null
          gainers?: NonNullable<Json>
          id?: string
          lease_expires_at?: string | null
          lease_token?: string | null
          losers?: NonNullable<Json>
          merged_artifacts?: NonNullable<Json>
          next_chunk_index?: number
          nhl_baseline_loaded?: boolean
          nhl_baseline_snapshot?: Json | null
          observation?: NonNullable<Json>
          publish_rows_inserted?: number | null
          publish_rpc_recorded_at?: string | null
          published_nhl_baseline_status?: string | null
          published_synced_at?: string | null
          state_version?: number
          status?: string
          sync_run_id?: string
          tab_evaluation_evidence?: Json | null
          total_chunks?: number
          updated_at?: string
        }
        Relationships: []
      }
      screener_volume_baselines: {
        Row: {
          avg_volume_20d: number | null
          generation_id: string
          provider_as_of: string
          symbol: string
          updated_at: string
          volume_sessions_used: number
          window_end_date: string | null
          window_start_date: string | null
        }
        ComputedFields: never
        Insert: {
          avg_volume_20d?: number | null
          generation_id: string
          provider_as_of: string
          symbol: string
          updated_at: string
          volume_sessions_used: number
          window_end_date?: string | null
          window_start_date?: string | null
        }
        Update: {
          avg_volume_20d?: number | null
          generation_id?: string
          provider_as_of?: string
          symbol?: string
          updated_at?: string
          volume_sessions_used?: number
          window_end_date?: string | null
          window_start_date?: string | null
        }
        Relationships: []
      }
      sec_edgar_gap_recovery_insertions: {
        Row: {
          dedupe_key: string
          inserted_at: string
          partition_date: string
          recovery_id: string
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          inserted_at?: string
          partition_date: string
          recovery_id: string
        }
        Update: {
          dedupe_key?: string
          inserted_at?: string
          partition_date?: string
          recovery_id?: string
        }
        Relationships: []
      }
      sec_edgar_gap_recovery_state: {
        Row: {
          anchors_missing: NonNullable<Json>
          anchors_recovered: NonNullable<Json>
          bridge_evidence: NonNullable<Json>
          canonical_checkpoint_revision: number | null
          coverage_end: string
          coverage_start: string
          fresh_anchor_accessions: NonNullable<Json>
          historical_anchor_accessions: NonNullable<Json>
          independent_validation: NonNullable<Json>
          last_error: string | null
          lease_expires_at: string | null
          lease_holder: string | null
          next_partition_date: string
          partition_outcomes: NonNullable<Json>
          partitions_completed: NonNullable<Json>
          reconciled_at: string | null
          reconciliation_status: string
          recovery_acceptance: NonNullable<Json>
          recovery_id: string
          required_anchor_accessions: NonNullable<Json>
          rows_inserted: number
          status: string
          stream_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchors_missing?: NonNullable<Json>
          anchors_recovered?: NonNullable<Json>
          bridge_evidence?: NonNullable<Json>
          canonical_checkpoint_revision?: number | null
          coverage_end: string
          coverage_start: string
          fresh_anchor_accessions?: NonNullable<Json>
          historical_anchor_accessions?: NonNullable<Json>
          independent_validation?: NonNullable<Json>
          last_error?: string | null
          lease_expires_at?: string | null
          lease_holder?: string | null
          next_partition_date: string
          partition_outcomes?: NonNullable<Json>
          partitions_completed?: NonNullable<Json>
          reconciled_at?: string | null
          reconciliation_status?: string
          recovery_acceptance?: NonNullable<Json>
          recovery_id?: string
          required_anchor_accessions?: NonNullable<Json>
          rows_inserted?: number
          status?: string
          stream_key?: string
          updated_at?: string
        }
        Update: {
          anchors_missing?: NonNullable<Json>
          anchors_recovered?: NonNullable<Json>
          bridge_evidence?: NonNullable<Json>
          canonical_checkpoint_revision?: number | null
          coverage_end?: string
          coverage_start?: string
          fresh_anchor_accessions?: NonNullable<Json>
          historical_anchor_accessions?: NonNullable<Json>
          independent_validation?: NonNullable<Json>
          last_error?: string | null
          lease_expires_at?: string | null
          lease_holder?: string | null
          next_partition_date?: string
          partition_outcomes?: NonNullable<Json>
          partitions_completed?: NonNullable<Json>
          reconciled_at?: string | null
          reconciliation_status?: string
          recovery_acceptance?: NonNullable<Json>
          recovery_id?: string
          required_anchor_accessions?: NonNullable<Json>
          rows_inserted?: number
          status?: string
          stream_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      sec_edgar_issuer_filing_evidence: {
        Row: {
          accepted_at: string | null
          accession_number: string
          attribution_reason: string
          candidate_securities: NonNullable<Json>
          cik: string
          company_name: string | null
          created_at: string
          filing_date: string | null
          form_type: string
          issuer_identity: string
          partition_date: string | null
          provenance: NonNullable<Json>
          publication_timestamp_status: string
          recovery_id: string | null
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accession_number: string
          attribution_reason: string
          candidate_securities: NonNullable<Json>
          cik: string
          company_name?: string | null
          created_at?: string
          filing_date?: string | null
          form_type: string
          issuer_identity: string
          partition_date?: string | null
          provenance: NonNullable<Json>
          publication_timestamp_status: string
          recovery_id?: string | null
          source_url?: string | null
        }
        Update: {
          accepted_at?: string | null
          accession_number?: string
          attribution_reason?: string
          candidate_securities?: NonNullable<Json>
          cik?: string
          company_name?: string | null
          created_at?: string
          filing_date?: string | null
          form_type?: string
          issuer_identity?: string
          partition_date?: string | null
          provenance?: NonNullable<Json>
          publication_timestamp_status?: string
          recovery_id?: string | null
          source_url?: string | null
        }
        Relationships: []
      }
      sec_edgar_massive_checkpoint: {
        Row: {
          allowed_empty_dates: string[]
          canonical_revision: number
          generation: number
          issuer_universe: NonNullable<Json>
          replay_date: string
          singleton: boolean
          through_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_empty_dates?: string[]
          canonical_revision: number
          generation?: number
          issuer_universe: NonNullable<Json>
          replay_date: string
          singleton?: boolean
          through_date: string
          updated_at?: string
        }
        Update: {
          allowed_empty_dates?: string[]
          canonical_revision?: number
          generation?: number
          issuer_universe?: NonNullable<Json>
          replay_date?: string
          singleton?: boolean
          through_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      sec_edgar_massive_day_observation: {
        Row: {
          eligible_pairs: NonNullable<Json>
          filing_date: string
        }
        ComputedFields: never
        Insert: {
          eligible_pairs: NonNullable<Json>
          filing_date: string
        }
        Update: {
          eligible_pairs?: NonNullable<Json>
          filing_date?: string
        }
        Relationships: []
      }
      sec_edgar_sync_lease: {
        Row: {
          acquired_at: string
          expires_at: string
          holder_id: string
          stream_key: string
        }
        ComputedFields: never
        Insert: {
          acquired_at: string
          expires_at: string
          holder_id: string
          stream_key: string
        }
        Update: {
          acquired_at?: string
          expires_at?: string
          holder_id?: string
          stream_key?: string
        }
        Relationships: []
      }
      sec_edgar_sync_runs: {
        Row: {
          created_at: string
          duration_ms: number
          error_code: string | null
          finished_at: string
          id: string
          mode: string
          started_at: string
          status: string
          stream_key: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms: number
          error_code?: string | null
          finished_at: string
          id?: string
          mode: string
          started_at: string
          status: string
          stream_key: string
          summary?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          duration_ms?: number
          error_code?: string | null
          finished_at?: string
          id?: string
          mode?: string
          started_at?: string
          status?: string
          stream_key?: string
          summary?: NonNullable<Json>
        }
        Relationships: []
      }
      sec_edgar_sync_state: {
        Row: {
          anchor_accessions: NonNullable<Json>
          anchor_observed_at: string
          consecutive_failures: number
          created_at: string
          failure_pause_threshold: number
          head_updated_at: string | null
          ingestion_pause_reason: string | null
          ingestion_paused: boolean
          ingestion_paused_at: string | null
          last_success_at: string
          pages_fetched: number
          revision: number
          stream_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_accessions: NonNullable<Json>
          anchor_observed_at: string
          consecutive_failures?: number
          created_at?: string
          failure_pause_threshold?: number
          head_updated_at?: string | null
          ingestion_pause_reason?: string | null
          ingestion_paused?: boolean
          ingestion_paused_at?: string | null
          last_success_at: string
          pages_fetched?: number
          revision?: number
          stream_key: string
          updated_at?: string
        }
        Update: {
          anchor_accessions?: NonNullable<Json>
          anchor_observed_at?: string
          consecutive_failures?: number
          created_at?: string
          failure_pause_threshold?: number
          head_updated_at?: string | null
          ingestion_pause_reason?: string | null
          ingestion_paused?: boolean
          ingestion_paused_at?: string | null
          last_success_at?: string
          pages_fetched?: number
          revision?: number
          stream_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      sec_v1c_remediation_audit: {
        Row: {
          action: string
          applied_at: string
          batch_id: string
          dedupe_key: string
          facts_patch: NonNullable<Json>
          id: string
          new_verification_state: string
          policy_version: string
          previous_verification_state: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          action: string
          applied_at?: string
          batch_id: string
          dedupe_key: string
          facts_patch?: NonNullable<Json>
          id?: string
          new_verification_state: string
          policy_version: string
          previous_verification_state: string
          reason: string
        }
        Update: {
          action?: string
          applied_at?: string
          batch_id?: string
          dedupe_key?: string
          facts_patch?: NonNullable<Json>
          id?: string
          new_verification_state?: string
          policy_version?: string
          previous_verification_state?: string
          reason?: string
        }
        Relationships: []
      }
      securities: {
        Row: {
          active: boolean
          adr_status: string
          country: string | null
          created_at: string
          current_symbol: string
          exchange: string | null
          issuer_name: string | null
          resolution_state: string
          security_id: string
          security_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active: boolean
          adr_status: string
          country?: string | null
          created_at: string
          current_symbol: string
          exchange?: string | null
          issuer_name?: string | null
          resolution_state: string
          security_id: string
          security_type: string
          updated_at: string
        }
        Update: {
          active?: boolean
          adr_status?: string
          country?: string | null
          created_at?: string
          current_symbol?: string
          exchange?: string | null
          issuer_name?: string | null
          resolution_state?: string
          security_id?: string
          security_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_backfill_jobs: {
        Row: {
          completed_at: string | null
          cursor_date: string | null
          cursor_token: string | null
          date_from: string
          date_to: string
          error_count: number
          job_id: string
          job_type: string
          metadata: Json | null
          processed_count: number
          started_at: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          cursor_date?: string | null
          cursor_token?: string | null
          date_from: string
          date_to: string
          error_count: number
          job_id: string
          job_type: string
          metadata?: Json | null
          processed_count: number
          started_at?: string | null
          state: string
          updated_at: string
        }
        Update: {
          completed_at?: string | null
          cursor_date?: string | null
          cursor_token?: string | null
          date_from?: string
          date_to?: string
          error_count?: number
          job_id?: string
          job_type?: string
          metadata?: Json | null
          processed_count?: number
          started_at?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_behavior_profiles: {
        Row: {
          average_episode_move_pct: number | null
          computed_at: string
          continuation_sample_size: number
          created_at: string
          episode_count: number
          episodes_per_30_sessions: number | null
          episodes_per_90_sessions: number | null
          episodes_with_d1_outcome: number
          episodes_with_d5_outcome: number
          extreme_count: number
          forward_outcome_coverage_pct_d1: number | null
          forward_outcome_coverage_pct_d5: number | null
          forward_outcome_d1_count: number
          forward_outcome_d5_count: number
          history_end_date: string | null
          history_start_date: string | null
          latest_episode_date_used: string | null
          latest_source_history_date: string | null
          max_episode_rvol: number | null
          max_negative_episode_move_pct: number | null
          max_positive_episode_move_pct: number | null
          median_absolute_move_pct: number | null
          median_d1_max_drawdown_pct: number | null
          median_d1_max_gain_pct: number | null
          median_d1_return_pct: number | null
          median_d5_max_drawdown_pct: number | null
          median_d5_max_gain_pct: number | null
          median_d5_return_pct: number | null
          median_days_between_episodes: number | null
          median_episode_dollar_volume: number | null
          median_episode_move_pct: number | null
          median_episode_rvol: number | null
          median_episode_volume: number | null
          mixed_episode_count: number
          most_recent_episode_date: string | null
          negative_close_near_low_pct: number | null
          negative_d1_count: number
          negative_d1_pct: number | null
          negative_d5_count: number
          negative_d5_pct: number | null
          negative_episode_count: number
          negative_episode_pct: number | null
          next_session_negative_continuation_count: number
          next_session_negative_continuation_rate: number | null
          next_session_positive_continuation_count: number
          next_session_positive_continuation_rate: number | null
          notable_count: number
          observed_next_session_negative_pct: number | null
          observed_next_session_positive_pct: number | null
          observed_next_session_sample_size: number
          observed_symbol: string | null
          positive_close_near_high_pct: number | null
          positive_close_upper_quartile_pct: number | null
          positive_d1_count: number
          positive_d1_pct: number | null
          positive_d5_count: number
          positive_d5_pct: number | null
          positive_episode_count: number
          positive_episode_pct: number | null
          prior_comparable_episode_count: number
          profile_version: string
          sample_size_quality: string
          security_id: string
          sessions_observed: number
          significant_count: number
          source_daily_row_count: number
          source_episode_count: number
          updated_at: string
          zero_d1_count: number
          zero_d5_count: number
        }
        ComputedFields: never
        Insert: {
          average_episode_move_pct?: number | null
          computed_at: string
          continuation_sample_size?: number
          created_at?: string
          episode_count?: number
          episodes_per_30_sessions?: number | null
          episodes_per_90_sessions?: number | null
          episodes_with_d1_outcome?: number
          episodes_with_d5_outcome?: number
          extreme_count?: number
          forward_outcome_coverage_pct_d1?: number | null
          forward_outcome_coverage_pct_d5?: number | null
          forward_outcome_d1_count?: number
          forward_outcome_d5_count?: number
          history_end_date?: string | null
          history_start_date?: string | null
          latest_episode_date_used?: string | null
          latest_source_history_date?: string | null
          max_episode_rvol?: number | null
          max_negative_episode_move_pct?: number | null
          max_positive_episode_move_pct?: number | null
          median_absolute_move_pct?: number | null
          median_d1_max_drawdown_pct?: number | null
          median_d1_max_gain_pct?: number | null
          median_d1_return_pct?: number | null
          median_d5_max_drawdown_pct?: number | null
          median_d5_max_gain_pct?: number | null
          median_d5_return_pct?: number | null
          median_days_between_episodes?: number | null
          median_episode_dollar_volume?: number | null
          median_episode_move_pct?: number | null
          median_episode_rvol?: number | null
          median_episode_volume?: number | null
          mixed_episode_count?: number
          most_recent_episode_date?: string | null
          negative_close_near_low_pct?: number | null
          negative_d1_count?: number
          negative_d1_pct?: number | null
          negative_d5_count?: number
          negative_d5_pct?: number | null
          negative_episode_count?: number
          negative_episode_pct?: number | null
          next_session_negative_continuation_count?: number
          next_session_negative_continuation_rate?: number | null
          next_session_positive_continuation_count?: number
          next_session_positive_continuation_rate?: number | null
          notable_count?: number
          observed_next_session_negative_pct?: number | null
          observed_next_session_positive_pct?: number | null
          observed_next_session_sample_size?: number
          observed_symbol?: string | null
          positive_close_near_high_pct?: number | null
          positive_close_upper_quartile_pct?: number | null
          positive_d1_count?: number
          positive_d1_pct?: number | null
          positive_d5_count?: number
          positive_d5_pct?: number | null
          positive_episode_count?: number
          positive_episode_pct?: number | null
          prior_comparable_episode_count?: number
          profile_version?: string
          sample_size_quality: string
          security_id: string
          sessions_observed?: number
          significant_count?: number
          source_daily_row_count?: number
          source_episode_count?: number
          updated_at?: string
          zero_d1_count?: number
          zero_d5_count?: number
        }
        Update: {
          average_episode_move_pct?: number | null
          computed_at?: string
          continuation_sample_size?: number
          created_at?: string
          episode_count?: number
          episodes_per_30_sessions?: number | null
          episodes_per_90_sessions?: number | null
          episodes_with_d1_outcome?: number
          episodes_with_d5_outcome?: number
          extreme_count?: number
          forward_outcome_coverage_pct_d1?: number | null
          forward_outcome_coverage_pct_d5?: number | null
          forward_outcome_d1_count?: number
          forward_outcome_d5_count?: number
          history_end_date?: string | null
          history_start_date?: string | null
          latest_episode_date_used?: string | null
          latest_source_history_date?: string | null
          max_episode_rvol?: number | null
          max_negative_episode_move_pct?: number | null
          max_positive_episode_move_pct?: number | null
          median_absolute_move_pct?: number | null
          median_d1_max_drawdown_pct?: number | null
          median_d1_max_gain_pct?: number | null
          median_d1_return_pct?: number | null
          median_d5_max_drawdown_pct?: number | null
          median_d5_max_gain_pct?: number | null
          median_d5_return_pct?: number | null
          median_days_between_episodes?: number | null
          median_episode_dollar_volume?: number | null
          median_episode_move_pct?: number | null
          median_episode_rvol?: number | null
          median_episode_volume?: number | null
          mixed_episode_count?: number
          most_recent_episode_date?: string | null
          negative_close_near_low_pct?: number | null
          negative_d1_count?: number
          negative_d1_pct?: number | null
          negative_d5_count?: number
          negative_d5_pct?: number | null
          negative_episode_count?: number
          negative_episode_pct?: number | null
          next_session_negative_continuation_count?: number
          next_session_negative_continuation_rate?: number | null
          next_session_positive_continuation_count?: number
          next_session_positive_continuation_rate?: number | null
          notable_count?: number
          observed_next_session_negative_pct?: number | null
          observed_next_session_positive_pct?: number | null
          observed_next_session_sample_size?: number
          observed_symbol?: string | null
          positive_close_near_high_pct?: number | null
          positive_close_upper_quartile_pct?: number | null
          positive_d1_count?: number
          positive_d1_pct?: number | null
          positive_d5_count?: number
          positive_d5_pct?: number | null
          positive_episode_count?: number
          positive_episode_pct?: number | null
          prior_comparable_episode_count?: number
          profile_version?: string
          sample_size_quality?: string
          security_id?: string
          sessions_observed?: number
          significant_count?: number
          source_daily_row_count?: number
          source_episode_count?: number
          updated_at?: string
          zero_d1_count?: number
          zero_d5_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "security_behavior_profiles_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: true
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      security_daily_history: {
        Row: {
          close: number | null
          computed_at: string | null
          dollar_volume: number | null
          exchange: string | null
          fetched_at: string | null
          freshness: string
          high: number | null
          low: number | null
          move_pct: number | null
          observed_symbol: string | null
          open: number | null
          previous_close: number | null
          provenance: string
          quality: string
          security_id: string
          session_date: string
          source: string | null
          source_as_of: string | null
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          close?: number | null
          computed_at?: string | null
          dollar_volume?: number | null
          exchange?: string | null
          fetched_at?: string | null
          freshness: string
          high?: number | null
          low?: number | null
          move_pct?: number | null
          observed_symbol?: string | null
          open?: number | null
          previous_close?: number | null
          provenance: string
          quality: string
          security_id: string
          session_date: string
          source?: string | null
          source_as_of?: string | null
          volume?: number | null
        }
        Update: {
          close?: number | null
          computed_at?: string | null
          dollar_volume?: number | null
          exchange?: string | null
          fetched_at?: string | null
          freshness?: string
          high?: number | null
          low?: number | null
          move_pct?: number | null
          observed_symbol?: string | null
          open?: number | null
          previous_close?: number | null
          provenance?: string
          quality?: string
          security_id?: string
          session_date?: string
          source?: string | null
          source_as_of?: string | null
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "security_daily_history_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      security_episode_events: {
        Row: {
          created_at: string
          episode_event_id: string
          episode_id: string
          event_at: string
          event_type: string
          metadata: Json | null
          price: number | null
          provenance: string
          security_id: string
          source: string | null
          source_as_of: string | null
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          created_at: string
          episode_event_id: string
          episode_id: string
          event_at: string
          event_type: string
          metadata?: Json | null
          price?: number | null
          provenance: string
          security_id: string
          source?: string | null
          source_as_of?: string | null
          volume?: number | null
        }
        Update: {
          created_at?: string
          episode_event_id?: string
          episode_id?: string
          event_at?: string
          event_type?: string
          metadata?: Json | null
          price?: number | null
          provenance?: string
          security_id?: string
          source?: string | null
          source_as_of?: string | null
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "security_episode_events_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "market_behavior_episodes"
            referencedColumns: ["episode_id"]
          },
          {
            foreignKeyName: "security_episode_events_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      security_historical_coverage_gaps: {
        Row: {
          backfill_job_id: string | null
          coverage_state: string
          created_at: string
          date_from: string
          date_to: string
          gap_id: string
          observed_at: string
          observed_symbol: string
          provider: string
          provider_message: string | null
          provider_request_id: string | null
          provider_status: string | null
          resolution_state: string
          restriction_reason: string
          security_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          backfill_job_id?: string | null
          coverage_state: string
          created_at?: string
          date_from: string
          date_to: string
          gap_id?: string
          observed_at: string
          observed_symbol: string
          provider: string
          provider_message?: string | null
          provider_request_id?: string | null
          provider_status?: string | null
          resolution_state?: string
          restriction_reason: string
          security_id: string
          updated_at?: string
        }
        Update: {
          backfill_job_id?: string | null
          coverage_state?: string
          created_at?: string
          date_from?: string
          date_to?: string
          gap_id?: string
          observed_at?: string
          observed_symbol?: string
          provider?: string
          provider_message?: string | null
          provider_request_id?: string | null
          provider_status?: string | null
          resolution_state?: string
          restriction_reason?: string
          security_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "security_historical_coverage_gaps_backfill_job_id_fkey"
            columns: ["backfill_job_id"]
            isOneToOne: false
            referencedRelation: "security_backfill_jobs"
            referencedColumns: ["job_id"]
          },
          {
            foreignKeyName: "security_historical_coverage_gaps_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      security_reference_identifiers: {
        Row: {
          fetched_at: string | null
          identifier_kind: string
          identifier_value: string
          observed_at: string | null
          provenance: string
          security_id: string
          source: string | null
          source_as_of: string | null
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string | null
          identifier_kind: string
          identifier_value: string
          observed_at?: string | null
          provenance: string
          security_id: string
          source?: string | null
          source_as_of?: string | null
        }
        Update: {
          fetched_at?: string | null
          identifier_kind?: string
          identifier_value?: string
          observed_at?: string | null
          provenance?: string
          security_id?: string
          source?: string | null
          source_as_of?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_reference_identifiers_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      security_symbol_history: {
        Row: {
          effective_from: string
          effective_to: string | null
          exchange: string | null
          fetched_at: string | null
          history_id: string
          observed_at: string | null
          provenance: string
          security_id: string
          source: string | null
          source_as_of: string | null
          symbol: string
        }
        ComputedFields: never
        Insert: {
          effective_from: string
          effective_to?: string | null
          exchange?: string | null
          fetched_at?: string | null
          history_id: string
          observed_at?: string | null
          provenance: string
          security_id: string
          source?: string | null
          source_as_of?: string | null
          symbol: string
        }
        Update: {
          effective_from?: string
          effective_to?: string | null
          exchange?: string | null
          fetched_at?: string | null
          history_id?: string
          observed_at?: string | null
          provenance?: string
          security_id?: string
          source?: string | null
          source_as_of?: string | null
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "security_symbol_history_security_id_fkey"
            columns: ["security_id"]
            isOneToOne: false
            referencedRelation: "securities"
            referencedColumns: ["security_id"]
          },
        ]
      }
      stocks: {
        Row: {
          beta: number | null
          change_amount: number | null
          change_percent: number | null
          description: string | null
          eps: number | null
          exchange: string | null
          id: string
          industry: string | null
          logo_url: string | null
          market_cap: number | null
          name: string
          pe_ratio: number | null
          price: number | null
          revenue: number | null
          sector: string | null
          symbol: string
          updated_at: string | null
          volume: number | null
          website: string | null
          week_52_high: number | null
          week_52_low: number | null
        }
        ComputedFields: never
        Insert: {
          beta?: number | null
          change_amount?: number | null
          change_percent?: number | null
          description?: string | null
          eps?: number | null
          exchange?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          market_cap?: number | null
          name: string
          pe_ratio?: number | null
          price?: number | null
          revenue?: number | null
          sector?: string | null
          symbol: string
          updated_at?: string | null
          volume?: number | null
          website?: string | null
          week_52_high?: number | null
          week_52_low?: number | null
        }
        Update: {
          beta?: number | null
          change_amount?: number | null
          change_percent?: number | null
          description?: string | null
          eps?: number | null
          exchange?: string | null
          id?: string
          industry?: string | null
          logo_url?: string | null
          market_cap?: number | null
          name?: string
          pe_ratio?: number | null
          price?: number | null
          revenue?: number | null
          sector?: string | null
          symbol?: string
          updated_at?: string | null
          volume?: number | null
          website?: string | null
          week_52_high?: number | null
          week_52_low?: number | null
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          created_at: string | null
          email: string
          id: string
          payment_customer_id: string | null
          payment_price_id: string | null
          payment_provider: string | null
          payment_subscription_id: string | null
          plan: string | null
          plan_period_end: string | null
          plan_status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          payment_customer_id?: string | null
          payment_price_id?: string | null
          payment_provider?: string | null
          payment_subscription_id?: string | null
          plan?: string | null
          plan_period_end?: string | null
          plan_status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          payment_customer_id?: string | null
          payment_price_id?: string | null
          payment_provider?: string | null
          payment_subscription_id?: string | null
          plan?: string | null
          plan_period_end?: string | null
          plan_status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan: string | null
          status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      symbol_free_float_observations: {
        Row: {
          float_shares: number
          measurement_date: string | null
          observed_at: string
          provider_status: string
          security_id: string | null
          source: string
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          float_shares: number
          measurement_date?: string | null
          observed_at?: string
          provider_status?: string
          security_id?: string | null
          source?: string
          symbol: string
          updated_at?: string
        }
        Update: {
          float_shares?: number
          measurement_date?: string | null
          observed_at?: string
          provider_status?: string
          security_id?: string | null
          source?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      ticker_search: {
        Row: {
          active: boolean | null
          exchange: string | null
          id: string
          market: string | null
          market_cap: number | null
          name: string
          symbol: string
          type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          exchange?: string | null
          id?: string
          market?: string | null
          market_cap?: number | null
          name: string
          symbol: string
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          exchange?: string | null
          id?: string
          market?: string | null
          market_cap?: number | null
          name?: string
          symbol?: string
          type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      trade_tag_assignments: {
        Row: {
          id: string
          tag_id: string
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          tag_id: string
          trade_id: string
          user_id: string
        }
        Update: {
          id?: string
          tag_id?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "trade_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_tag_assignments_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      trades: {
        Row: {
          confidence: number | null
          created_at: string
          emotion: number | null
          entry_date: string
          entry_price: number
          exit_date: string | null
          exit_price: number | null
          id: string
          notes: string | null
          pnl: number | null
          quantity: number
          setup_type: string | null
          side: string
          status: string
          symbol: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          emotion?: number | null
          entry_date?: string
          entry_price: number
          exit_date?: string | null
          exit_price?: number | null
          id?: string
          notes?: string | null
          pnl?: never
          quantity: number
          setup_type?: string | null
          side: string
          status?: string
          symbol: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          emotion?: number | null
          entry_date?: string
          entry_price?: number
          exit_date?: string | null
          exit_price?: number | null
          id?: string
          notes?: string | null
          pnl?: never
          quantity?: number
          setup_type?: string | null
          side?: string
          status?: string
          symbol?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_price_alert_triggers: {
        Row: {
          alert_id: string
          condition_type: string
          data_latency: string
          delivery_channel: string
          delivery_error: string | null
          delivery_status: string
          id: string
          market_context: NonNullable<Json>
          observed_move_pct: number | null
          observed_price: number
          quote_observed_at: string | null
          seen_at: string | null
          symbol: string
          threshold: number
          triggered_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          condition_type: string
          data_latency: string
          delivery_channel?: string
          delivery_error?: string | null
          delivery_status?: string
          id?: string
          market_context?: NonNullable<Json>
          observed_move_pct?: number | null
          observed_price: number
          quote_observed_at?: string | null
          seen_at?: string | null
          symbol: string
          threshold: number
          triggered_at?: string
          user_id: string
        }
        Update: {
          alert_id?: string
          condition_type?: string
          data_latency?: string
          delivery_channel?: string
          delivery_error?: string | null
          delivery_status?: string
          id?: string
          market_context?: NonNullable<Json>
          observed_move_pct?: number | null
          observed_price?: number
          quote_observed_at?: string | null
          seen_at?: string | null
          symbol?: string
          threshold?: number
          triggered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_price_alert_triggers_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "user_price_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_price_alerts: {
        Row: {
          armed: boolean
          condition_type: string
          cooldown_minutes: number
          created_at: string
          data_latency: string
          id: string
          last_evaluated_at: string | null
          last_observed_price: number | null
          last_quote_at: string | null
          last_quote_price: number | null
          last_triggered_at: string | null
          market_context: NonNullable<Json>
          note: string | null
          recurrence: string
          reference_price: number | null
          status: string
          symbol: string
          threshold: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          armed?: boolean
          condition_type: string
          cooldown_minutes?: number
          created_at?: string
          data_latency?: string
          id?: string
          last_evaluated_at?: string | null
          last_observed_price?: number | null
          last_quote_at?: string | null
          last_quote_price?: number | null
          last_triggered_at?: string | null
          market_context?: NonNullable<Json>
          note?: string | null
          recurrence?: string
          reference_price?: number | null
          status?: string
          symbol: string
          threshold: number
          updated_at?: string
          user_id: string
        }
        Update: {
          armed?: boolean
          condition_type?: string
          cooldown_minutes?: number
          created_at?: string
          data_latency?: string
          id?: string
          last_evaluated_at?: string | null
          last_observed_price?: number | null
          last_quote_at?: string | null
          last_quote_price?: number | null
          last_triggered_at?: string | null
          market_context?: NonNullable<Json>
          note?: string | null
          recurrence?: string
          reference_price?: number | null
          status?: string
          symbol?: string
          threshold?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      watchlist_ai_alerts: {
        Row: {
          alert_type: string
          confidence: number | null
          created_at: string
          id: string
          reason: string
          reasoning: NonNullable<Json>
          score_from: number | null
          score_to: number | null
          sentiment_from: string | null
          sentiment_to: string | null
          ticker: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          confidence?: number | null
          created_at?: string
          id?: string
          reason: string
          reasoning?: NonNullable<Json>
          score_from?: number | null
          score_to?: number | null
          sentiment_from?: string | null
          sentiment_to?: string | null
          ticker: string
        }
        Update: {
          alert_type?: string
          confidence?: number | null
          created_at?: string
          id?: string
          reason?: string
          reasoning?: NonNullable<Json>
          score_from?: number | null
          score_to?: number | null
          sentiment_from?: string | null
          sentiment_to?: string | null
          ticker?: string
        }
        Relationships: []
      }
      watchlist_ai_analysis: {
        Row: {
          analyzed_at: string
          confidence: number
          hf_score: number
          hf_score_prev: number | null
          prev_analyzed_at: string | null
          reasoning: NonNullable<Json>
          score_delta: number | null
          sentiment: string
          sentiment_prev: string | null
          signals: NonNullable<Json>
          smart_tags: NonNullable<Json>
          summary: string
          ticker: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          confidence: number
          hf_score: number
          hf_score_prev?: number | null
          prev_analyzed_at?: string | null
          reasoning?: NonNullable<Json>
          score_delta?: never
          sentiment: string
          sentiment_prev?: string | null
          signals?: NonNullable<Json>
          smart_tags?: NonNullable<Json>
          summary: string
          ticker: string
        }
        Update: {
          analyzed_at?: string
          confidence?: number
          hf_score?: number
          hf_score_prev?: number | null
          prev_analyzed_at?: string | null
          reasoning?: NonNullable<Json>
          score_delta?: never
          sentiment?: string
          sentiment_prev?: string | null
          signals?: NonNullable<Json>
          smart_tags?: NonNullable<Json>
          summary?: string
          ticker?: string
        }
        Relationships: []
      }
      watchlist_alerts_v2: {
        Row: {
          alert_type: string
          created_at: string
          dedupe_key: string
          event_time: string
          facts: NonNullable<Json>
          id: string
          reason: string
          session_date: string | null
          ticker: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string
          dedupe_key: string
          event_time?: string
          facts?: NonNullable<Json>
          id?: string
          reason: string
          session_date?: string | null
          ticker: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          dedupe_key?: string
          event_time?: string
          facts?: NonNullable<Json>
          id?: string
          reason?: string
          session_date?: string | null
          ticker?: string
        }
        Relationships: []
      }
      watchlist_analysis_history: {
        Row: {
          analyzed_at: string
          direction: Database["public"]["Enums"]["watchlist_direction"]
          explanation: string
          id: string
          market_signals: NonNullable<Json>
          run_id: string | null
          session_date: string
          session_type: Database["public"]["Enums"]["watchlist_session"]
          ticker: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          direction: Database["public"]["Enums"]["watchlist_direction"]
          explanation: string
          id?: string
          market_signals?: NonNullable<Json>
          run_id?: string | null
          session_date: string
          session_type: Database["public"]["Enums"]["watchlist_session"]
          ticker: string
        }
        Update: {
          analyzed_at?: string
          direction?: Database["public"]["Enums"]["watchlist_direction"]
          explanation?: string
          id?: string
          market_signals?: NonNullable<Json>
          run_id?: string | null
          session_date?: string
          session_type?: Database["public"]["Enums"]["watchlist_session"]
          ticker?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_analysis_history_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "watchlist_analysis_runs"
            referencedColumns: ["run_id"]
          },
        ]
      }
      watchlist_analysis_requests: {
        Row: {
          completed_at: string | null
          error_code: string | null
          id: string
          lease_expires_at: string | null
          requested_at: string
          session_date: string | null
          session_type: Database["public"]["Enums"]["watchlist_session"] | null
          source: string
          status: string
          ticker: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error_code?: string | null
          id?: string
          lease_expires_at?: string | null
          requested_at?: string
          session_date?: string | null
          session_type?: Database["public"]["Enums"]["watchlist_session"] | null
          source: string
          status?: string
          ticker: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          error_code?: string | null
          id?: string
          lease_expires_at?: string | null
          requested_at?: string
          session_date?: string | null
          session_type?: Database["public"]["Enums"]["watchlist_session"] | null
          source?: string
          status?: string
          ticker?: string
          user_id?: string
        }
        Relationships: []
      }
      watchlist_analysis_runs: {
        Row: {
          cursor_end: string | null
          cursor_start: string | null
          finished_at: string | null
          mode: string
          reason_codes: NonNullable<Json>
          run_id: string
          session_type: Database["public"]["Enums"]["watchlist_session"] | null
          started_at: string
          status: string
          tickers_error: number
          tickers_ok: number
          tickers_total: number
          tickers_unavailable: number
        }
        ComputedFields: never
        Insert: {
          cursor_end?: string | null
          cursor_start?: string | null
          finished_at?: string | null
          mode: string
          reason_codes?: NonNullable<Json>
          run_id?: string
          session_type?: Database["public"]["Enums"]["watchlist_session"] | null
          started_at?: string
          status: string
          tickers_error?: number
          tickers_ok?: number
          tickers_total?: number
          tickers_unavailable?: number
        }
        Update: {
          cursor_end?: string | null
          cursor_start?: string | null
          finished_at?: string | null
          mode?: string
          reason_codes?: NonNullable<Json>
          run_id?: string
          session_type?: Database["public"]["Enums"]["watchlist_session"] | null
          started_at?: string
          status?: string
          tickers_error?: number
          tickers_ok?: number
          tickers_total?: number
          tickers_unavailable?: number
        }
        Relationships: []
      }
      watchlist_analysis_v2: {
        Row: {
          analyzed_at: string
          change_pct: number | null
          contract_version: number
          direction: Database["public"]["Enums"]["watchlist_direction"]
          driver_ids: NonNullable<Json>
          explanation: string
          failure_reason: string | null
          inputs_quality: NonNullable<Json>
          intraday: NonNullable<Json>
          key_levels: NonNullable<Json>
          market_signals: NonNullable<Json>
          price: number | null
          recent_events: NonNullable<Json>
          run_id: string | null
          rvol: number | null
          rvol_class: string | null
          session_date: string
          session_type: Database["public"]["Enums"]["watchlist_session"]
          ticker: string
          valid_through: string
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          change_pct?: number | null
          contract_version?: number
          direction: Database["public"]["Enums"]["watchlist_direction"]
          driver_ids?: NonNullable<Json>
          explanation: string
          failure_reason?: string | null
          inputs_quality?: NonNullable<Json>
          intraday?: NonNullable<Json>
          key_levels?: NonNullable<Json>
          market_signals?: NonNullable<Json>
          price?: number | null
          recent_events?: NonNullable<Json>
          run_id?: string | null
          rvol?: number | null
          rvol_class?: string | null
          session_date: string
          session_type: Database["public"]["Enums"]["watchlist_session"]
          ticker: string
          valid_through: string
          volume?: number | null
        }
        Update: {
          analyzed_at?: string
          change_pct?: number | null
          contract_version?: number
          direction?: Database["public"]["Enums"]["watchlist_direction"]
          driver_ids?: NonNullable<Json>
          explanation?: string
          failure_reason?: string | null
          inputs_quality?: NonNullable<Json>
          intraday?: NonNullable<Json>
          key_levels?: NonNullable<Json>
          market_signals?: NonNullable<Json>
          price?: number | null
          recent_events?: NonNullable<Json>
          run_id?: string | null
          rvol?: number | null
          rvol_class?: string | null
          session_date?: string
          session_type?: Database["public"]["Enums"]["watchlist_session"]
          ticker?: string
          valid_through?: string
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_analysis_v2_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "watchlist_analysis_runs"
            referencedColumns: ["run_id"]
          },
        ]
      }
      watchlist_rvol_baseline: {
        Row: {
          baseline_date: string
          computed_at: string
          curve: NonNullable<Json>
          sessions_used: number
          ticker: string
        }
        ComputedFields: never
        Insert: {
          baseline_date: string
          computed_at?: string
          curve: NonNullable<Json>
          sessions_used: number
          ticker: string
        }
        Update: {
          baseline_date?: string
          computed_at?: string
          curve?: NonNullable<Json>
          sessions_used?: number
          ticker?: string
        }
        Relationships: []
      }
      watchlists: {
        Row: {
          added_at: string | null
          id: string
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          id?: string
          symbol: string
          user_id: string
        }
        Update: {
          added_at?: string | null
          id?: string
          symbol?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      catalyst_intel_distribution: {
        Row: {
          announcement_at: string | null
          catalyst_state: string | null
          distribution_status: string | null
          event_id: string | null
          event_subtype: string | null
          event_type: string | null
          evidence_confidence: number | null
          lifecycle: string | null
          materiality: number | null
          percent_move: number | null
          priority_score: number | null
          reaction_availability: string | null
          reaction_observed_at: string | null
          reaction_score: number | null
          rvol_5m: number | null
          scheduled_date: string | null
          scheduled_start_at: string | null
          score_components: Json | null
          summary: string | null
          ticker: string | null
          timing_bucket: string | null
          timing_urgency: number | null
          title: string | null
          verification_state: string | null
          volume: number | null
          volume_velocity: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      game_leaderboard_public: {
        Row: {
          display_name: string | null
          id: string | null
          pnl_pct: number | null
          position_count: number | null
          rank: number | null
          season_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          id?: string | null
          pnl_pct?: number | null
          position_count?: number | null
          rank?: number | null
          season_id?: string | null
          updated_at?: string | null
        }
        Update: {
          display_name?: string | null
          id?: string | null
          pnl_pct?: number | null
          position_count?: number | null
          rank?: number | null
          season_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_leaderboard_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "game_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _wl_v2_has_forbidden_key: { Args: { p_val: Json }; Returns: boolean }
      advance_screener_sync_chunk_v1: {
        Args: {
          p_expected_chunk_index: number
          p_expected_state_version: number
          p_job_id: string
          p_lease_token: string
          p_merged_artifacts: Json
          p_now: string
        }
        Returns: Json
      }
      ai_trader_apply_watchlist_transition_v1: {
        Args: { p_row: Json }
        Returns: Json
      }
      ai_trader_replace_regime_profile_v1: {
        Args: { p_row: Json }
        Returns: string
      }
      ai_trader_replace_setup_profile_v1: {
        Args: { p_row: Json }
        Returns: string
      }
      ai_trader_replace_symbol_profile_v1: {
        Args: { p_row: Json }
        Returns: string
      }
      append_screener_52w_baseline_exclusions_v1: {
        Args: { p_exclusions: Json; p_generation_id: string }
        Returns: number
      }
      append_screener_52w_baseline_rows_v1: {
        Args: { p_generation_id: string; p_rows: Json }
        Returns: number
      }
      append_screener_daily_volume_history_v1: {
        Args: {
          p_generation_id: string
          p_provider_as_of: string
          p_rows: Json
        }
        Returns: number
      }
      apply_screener_52w_baseline_day_v1: {
        Args: {
          p_bars: Json
          p_generation_id: string
          p_provider_as_of: string
          p_session_date: string
        }
        Returns: Json
      }
      apply_screener_daily_volume_day_v1: {
        Args: {
          p_bars: Json
          p_generation_id: string
          p_provider_as_of: string
          p_session_date: string
        }
        Returns: Json
      }
      apply_sec_edgar_gap_recovery_state_v1: {
        Args: { p_lease_holder: string; p_payload: Json; p_recovery_id: string }
        Returns: boolean
      }
      apply_sec_edgar_sync_run_outcome_v1: {
        Args: { p_stream_key: string; p_success: boolean }
        Returns: Json
      }
      apply_sec_v1c_attribution_invalidation: {
        Args: { p_dry_run?: boolean; p_items: Json; p_policy_version: string }
        Returns: Json
      }
      apply_user_price_alert_evaluation_v1: {
        Args: {
          p_alert_id: string
          p_expected_updated_at: string
          p_observation_patch: Json
          p_should_trigger: boolean
          p_trigger: Json
          p_user_id: string
        }
        Returns: Json
      }
      assert_screener_tab_evaluation_evidence_v1: {
        Args: { p_tab_evaluation_evidence: Json }
        Returns: undefined
      }
      behavior_profile_list_candidates_v1: {
        Args: { p_after_security_id: string; p_limit: number }
        Returns: {
          daily_row_count: number
          episode_row_count: number
          forward_outcome_d1_count: number
          forward_outcome_d5_count: number
          max_episode_date: string
          max_history_date: string
          profile_computed_at: string
          profile_forward_outcome_d1_count: number
          profile_forward_outcome_d5_count: number
          profile_latest_episode_date: string
          profile_latest_history_date: string
          profile_version: string
          security_id: string
        }[]
      }
      behavior_profile_list_stale_v1: {
        Args: {
          p_after_security_id?: string
          p_cutoff?: string
          p_include_missing?: boolean
          p_limit?: number
        }
        Returns: {
          computed_at: string
          freshness_class: string
          max_episode_date: string
          max_history_date: string
          profile_version: string
          security_id: string
        }[]
      }
      behavior_profile_upsert_v1: { Args: { p_row: Json }; Returns: undefined }
      catalyst_intel_acquire_dedupe_lock: {
        Args: { p_lock_key: string; p_owner: string }
        Returns: undefined
      }
      catalyst_intel_due_sources: {
        Args: {
          p_allow: string[]
          p_limit: number
          p_now: string
          p_source_type: string
        }
        Returns: {
          authority_key: string
          backoff_until: string | null
          cik: string | null
          company_name: string | null
          created_at: string
          enabled: boolean
          evidence_tier: string
          failure_count: number
          feed_format: string
          hostname: string
          id: string
          last_content_hash: string | null
          last_error_category: string | null
          last_etag: string | null
          last_modified: string | null
          last_success_at: string | null
          metadata: NonNullable<Json>
          poll_interval_seconds: number
          priority: number
          source_key: string
          source_type: string
          ticker: string | null
          updated_at: string
          url: string
        }[]
        SetofOptions: {
          from: "*"
          to: "catalyst_intel_sources"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      catalyst_intel_latest_radar: {
        Args: { p_symbols: string[] }
        Returns: {
          acceleration_5m: number | null
          distance_from_hod_pct: number | null
          dollar_volume_60s: number
          dollar_volume_velocity_5m: number | null
          freshness_age_ms: number | null
          freshness_class: string
          generation_id: string
          geometry_partial: boolean
          last_acceleration_at: string | null
          last_hod_attempt_at: string | null
          last_hod_break_at: string | null
          last_hod_reject_at: string | null
          last_new_hod_at: string | null
          last_price: number | null
          last_price_at: string | null
          last_price_move_at: string | null
          last_volume_burst_at: string | null
          last_vwap_cross_at: string | null
          last_vwap_loss_at: string | null
          last_vwap_reclaim_at: string | null
          lifecycle: string
          lifecycle_entered_at: string | null
          move_15s_pct: number | null
          move_60s_pct: number | null
          participation_baseline_session_count: number | null
          participation_calculated_at: string | null
          participation_source_as_of: string | null
          participation_state: string | null
          previous_close: number | null
          primary_scanner_event: string | null
          primary_scanner_event_at: string | null
          prior_session_volume: number | null
          promoted_at: string | null
          promotion_reason: Json | null
          provider_as_of: string | null
          radar_engine_events: Json | null
          radar_event_lifecycle: string | null
          rvol_5m: number | null
          scanner_events: Json | null
          session_high: number | null
          session_kind: string
          session_low: number | null
          session_volume: number
          session_vwap: number | null
          signal_status: string
          symbol: string
          time_adjusted_rvol: number | null
          trading_date: string
          updated_at: string
          volume_15m: number | null
          volume_15s: number
          volume_5m: number | null
          volume_5s: number
          volume_60m: number | null
          volume_60s: number
          volume_acceleration_pct: number | null
          volume_velocity: number | null
          volume_velocity_15m: number | null
          volume_velocity_5m: number | null
          volume_velocity_60m: number | null
          vwap_partial: boolean
          vwap_side: string
        }[]
        SetofOptions: {
          from: "*"
          to: "radar_v22_candidates"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      catalyst_intel_release_dedupe_lock: {
        Args: { p_lock_key: string; p_owner: string }
        Returns: undefined
      }
      check_user_price_alert_triggers_unique_index_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      checkpoint_wl_v2_cursor: {
        Args: { p_cursor: string; p_run_id: string }
        Returns: undefined
      }
      claim_screener_sync_lease_v1: {
        Args: {
          p_job_id: string
          p_lease_expires_at: string
          p_lease_token: string
          p_mode: string
          p_now: string
        }
        Returns: Json
      }
      claim_watchlist_v2_ticker_lease: {
        Args: {
          p_lease_seconds: number
          p_request_id: string
          p_session_date: string
          p_session_type: Database["public"]["Enums"]["watchlist_session"]
          p_ticker: string
        }
        Returns: Json
      }
      claim_wl_v2_analysis_cycle: {
        Args: {
          p_lease_seconds: number
          p_scope: string
          p_session_type: Database["public"]["Enums"]["watchlist_session"]
        }
        Returns: {
          cursor_start: string
          run_id: string
        }[]
      }
      claim_wl_v2_worker: {
        Args: { p_lease_seconds: number; p_scope: string; p_worker: string }
        Returns: {
          cursor_start: string
          run_id: string
        }[]
      }
      cleanup_stale_screener_volume_generations_v1: {
        Args: { p_keep_generation_id: string }
        Returns: undefined
      }
      commit_sec_edgar_gap_partition_outcome_v1: {
        Args: {
          p_already_present: number
          p_anchors_accounted: Json
          p_expected_eligible: number
          p_lease_holder: string
          p_newly_inserted: number
          p_outcome: Json
          p_partition_date: string
          p_recovery_id: string
        }
        Returns: boolean
      }
      commit_sec_edgar_massive_window_v1: {
        Args: {
          p_days: Json
          p_generation: number
          p_replay_date: string
          p_through_date: string
        }
        Returns: Json
      }
      community_waitlist_enroll_v1: {
        Args: {
          p_consent_version: string
          p_email: string
          p_source?: string
          p_user_id: string
        }
        Returns: Json
      }
      community_waitlist_withdraw_all_for_user_v1: {
        Args: { p_user_id: string }
        Returns: Json
      }
      community_waitlist_withdraw_v1: {
        Args: { p_email: string; p_user_id: string }
        Returns: Json
      }
      complete_screener_sync_publish_v1: {
        Args: {
          p_expected_state_version: number
          p_finalize_lease_token: string
          p_job_id: string
          p_now: string
        }
        Returns: Json
      }
      complete_wl_v2_run: {
        Args: { p_cursor_end: string; p_run_id: string; p_status: string }
        Returns: undefined
      }
      copy_screener_daily_volume_history_for_finalize_v1: {
        Args: { p_target_generation_id: string }
        Returns: number
      }
      copy_screener_daily_volume_history_from_current_v1: {
        Args: { p_target_generation_id: string }
        Returns: number
      }
      corporate_event_apply_batch_v1: { Args: { p_rows: Json }; Returns: Json }
      corporate_event_list_for_security_v1: {
        Args: {
          p_after_event_at?: string
          p_limit?: number
          p_security_id: string
        }
        Returns: {
          accession_id: string | null
          computed_at: string | null
          created_at: string
          event_at: string
          event_id: string
          event_type: string
          fetched_at: string | null
          freshness: string
          ingested_at: string
          metadata: Json | null
          observed_symbol: string | null
          provenance: string
          provider_event_id: string | null
          published_at: string | null
          quality: string
          security_id: string
          source: string | null
          source_as_of: string | null
          source_url: string | null
          summary: string | null
          title: string
        }[]
        SetofOptions: {
          from: "*"
          to: "corporate_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cutover_sec_edgar_massive_v1: {
        Args: {
          p_activate: boolean
          p_boundary: string
          p_days: Json
          p_issuer_universe: Json
          p_official_pairs: Json
        }
        Returns: Json
      }
      day_trade_qualification_apply_batch_v1: {
        Args: { p_batch: Json }
        Returns: number
      }
      day_trade_qualification_event_insert_v1: {
        Args: { p_row: Json }
        Returns: boolean
      }
      day_trade_qualification_list_v1: {
        Args: { p_session_date: string }
        Returns: {
          currently_on_desk: boolean
          ever_on_desk: boolean
          expiration_reason_codes: NonNullable<Json>
          expired_at: string | null
          first_desk_at: string | null
          first_qualified_at: string | null
          five_pillars_pass: boolean
          grace_failure_count: number
          grace_first_failure_at: string | null
          last_desk_at: string | null
          last_desk_departure_at: string | null
          last_desk_departure_reason: string | null
          last_market_data_ms: number | null
          last_qualified_at: string | null
          last_snapshot_key: string | null
          monitored_price: number | null
          monitored_volume: number | null
          monitoring_data_status: string
          monitoring_eligible: boolean
          phase: string | null
          pillar_expiration_reason_codes: NonNullable<Json>
          pillar_expired_at: string | null
          pillar_outcomes: Json | null
          pillar_phase: string | null
          prior_episodes: NonNullable<Json>
          provider_as_of: string | null
          session_date: string
          symbol: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "day_trade_qualification_state"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      day_trade_qualification_state_upsert_v1: {
        Args: { p_row: Json }
        Returns: undefined
      }
      event_reaction_link_apply_batch_v1: {
        Args: { p_rows: Json }
        Returns: Json
      }
      event_reaction_link_list_for_episodes_v1: {
        Args: { p_episode_ids: string[] }
        Returns: {
          created_at: string
          episode_id: string
          event_at: string
          event_id: string
          event_source: string
          event_type: string
          evidence: string
          link_id: string
          provenance: string
          provider_event_id: string
          published_at: string
          relation_type: string
          security_id: string
          source: string
          source_as_of: string
          source_url: string
          time_delta_minutes: number
          time_delta_seconds: number
          title: string
        }[]
      }
      expire_screener_sync_stale_jobs_v1: {
        Args: { p_job_ttl?: string; p_now: string }
        Returns: Json
      }
      extend_sec_edgar_gap_recovery_coverage_v1: {
        Args: {
          p_expected_revision: number
          p_lease_holder: string
          p_new_coverage_end: string
          p_recovery_id: string
        }
        Returns: boolean
      }
      fail_watchlist_analysis_v2: {
        Args: { p_error_code: string; p_request_id: string; p_user_id: string }
        Returns: Json
      }
      finalize_screener_52w_baseline_job_v1: {
        Args: {
          p_generation_id: string
          p_min_sessions: number
          p_provider_as_of: string
        }
        Returns: Json
      }
      finalize_screener_52w_baseline_publish_v1: {
        Args: { p_generation_id: string }
        Returns: number
      }
      finalize_watchlist_analysis_v2: {
        Args: {
          p_alerts: Json
          p_payload: Json
          p_request_id: string
          p_run_id: string
          p_ticker: string
          p_user_id: string
        }
        Returns: Json
      }
      forward_outcome_aggregate_for_security_v1: {
        Args: { p_security_id: string }
        Returns: Json
      }
      forward_outcome_apply_batch_v1: { Args: { p_rows: Json }; Returns: Json }
      forward_outcome_list_by_episodes_v1: {
        Args: { p_episode_ids: string[] }
        Returns: {
          availability_state: string | null
          broke_episode_low: boolean | null
          close_position: number | null
          closed_above_episode_close: boolean | null
          closed_below_episode_close: boolean | null
          computed_at: string | null
          data_available: boolean
          episode_id: string
          episode_session_date: string | null
          exceeded_episode_high: boolean | null
          fetched_at: string | null
          freshness: string
          gap_pct: number | null
          high_price: number | null
          horizon: string
          horizon_session_date: string | null
          horizon_session_move_pct: number | null
          low_price: number | null
          max_drawdown_pct: number | null
          max_gain_pct: number | null
          open_to_close_return_pct: number | null
          outcome_price: number | null
          provenance: string
          quality: string
          reference_price: number | null
          reference_timestamp: string | null
          return_pct: number | null
          rvol: number | null
          security_id: string | null
          session_volume: number | null
          source: string | null
          source_as_of: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "forward_outcomes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      forward_outcome_list_candidates_v1: {
        Args: { p_after_security_id?: string; p_limit?: number }
        Returns: {
          episode_count: number
          max_history_date: string
          outcome_row_count: number
          security_id: string
        }[]
      }
      get_ops_scanner_diagnostics_v1: {
        Args: { p_job_limit?: number }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      heartbeat_radar_v22_lease_v1: {
        Args: { p_holder_id: string; p_lease_key: string; p_ttl_ms: number }
        Returns: boolean
      }
      historical_apply_coverage_gap_batch: {
        Args: { p_rows: Json }
        Returns: undefined
      }
      historical_apply_daily_batch: {
        Args: { p_rows: Json }
        Returns: undefined
      }
      historical_apply_episode_batch: {
        Args: { p_rows: Json }
        Returns: undefined
      }
      historical_daily_facts_match: {
        Args: {
          p_existing: Omit<
            Database["public"]["Tables"]["security_daily_history"]["Row"],
            Database["public"]["Tables"]["security_daily_history"]["ComputedFields"]
          >
          p_row: Json
        }
        Returns: boolean
      }
      historical_find_interrupted_backfill_job: {
        Args: { p_date_from: string; p_date_to: string }
        Returns: {
          job_id: string
          state: string
        }[]
      }
      historical_identity_apply_diff: {
        Args: {
          p_history_inserts: Json
          p_history_updates: Json
          p_identifier_inserts: Json
          p_securities: Json
        }
        Returns: undefined
      }
      historical_rollout_backfilled_symbols: {
        Args: { p_date_from: string; p_date_to: string; p_min_sessions: number }
        Returns: {
          symbol: string
        }[]
      }
      historical_rollout_symbols_current_through: {
        Args: { p_date_from: string; p_date_to: string }
        Returns: {
          latest_session: string
          session_count: number
          symbol: string
        }[]
      }
      historical_symbol_history_facts_match: {
        Args: {
          p_existing: Omit<
            Database["public"]["Tables"]["security_symbol_history"]["Row"],
            Database["public"]["Tables"]["security_symbol_history"]["ComputedFields"]
          >
          p_row: Json
        }
        Returns: boolean
      }
      insert_sec_edgar_gap_recovery_filings_v1: {
        Args: {
          p_expected_revision: number
          p_lease_holder: string
          p_recovery_id: string
          p_rows: Json
        }
        Returns: number
      }
      insert_sec_edgar_issuer_filing_evidence_v1: {
        Args: {
          p_expected_revision: number
          p_lease_holder: string
          p_recovery_id: string
          p_rows: Json
          p_source: string
        }
        Returns: number
      }
      insert_sec_edgar_stream_issuer_evidence_v1: {
        Args: { p_rows: Json }
        Returns: number
      }
      intraday_episode_event_apply_batch_v1: {
        Args: { p_rows: Json }
        Returns: Json
      }
      intraday_reconstruction_apply_batch_v1: {
        Args: { p_rows: Json }
        Returns: Json
      }
      intraday_reconstruction_list_by_episodes_v1: {
        Args: { p_episode_ids: string[] }
        Returns: {
          after_hours_high: number | null
          after_hours_low: number | null
          bar_granularity: string
          bars_available: number | null
          bars_expected: number | null
          close_at: string | null
          close_position: number | null
          close_price: number | null
          close_vs_hod_pct: number | null
          completeness_state: string
          computed_at: string
          episode_id: string
          fetched_at: string | null
          first_halt_at: string | null
          first_major_move_at: string | null
          first_vwap_break_at: string | null
          freshness: string
          halt_count: number | null
          halt_data_available: boolean
          hod_at: string | null
          hod_price: number | null
          hod_session_phase: string | null
          hod_vs_vwap_pct: number | null
          largest_bar_volume: number | null
          largest_pullback_pct: number | null
          largest_volume_burst_at: string | null
          lod_at: string | null
          lod_price: number | null
          major_pullback_count: number | null
          max_drawdown_from_hod_pct: number | null
          momentum_leg_count: number | null
          move_open_to_hod_pct: number | null
          open_price: number | null
          post_momentum_forward_outcomes: Json | null
          premarket_high: number | null
          premarket_low: number | null
          provenance: string
          provider: string | null
          quality: string
          recovered_from_pullback: boolean | null
          reg_bars_available: number | null
          reg_bars_expected: number | null
          regular_high: number | null
          regular_low: number | null
          seconds_above_vwap: number | null
          seconds_below_vwap: number | null
          security_id: string
          session_coverage_pct: number | null
          session_date: string
          session_open_at: string | null
          source: string | null
          source_as_of: string | null
          total_intraday_volume: number | null
          volume_after_hod: number | null
          volume_before_hod: number | null
          volume_concentration_top5_pct: number | null
          vwap_at_close: number | null
          vwap_reclaim_count: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "episode_intraday_reconstruction"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      intraday_reconstruction_list_episodes_v1: {
        Args: {
          p_after_episode_id?: string
          p_include_reconstructed?: boolean
          p_limit?: number
        }
        Returns: {
          direction: string
          episode_id: string
          observed_symbol: string
          security_id: string
          session_date: string
          tier: string
        }[]
      }
      journal_backfill_accounts_and_executions: {
        Args: { p_user_id?: string }
        Returns: Json
      }
      journal_calculate_trade_v1: {
        Args: { p_trade_id: string }
        Returns: Json
      }
      journal_import_finalize_v1: { Args: { p_job_id: string }; Returns: Json }
      journal_import_rollback: { Args: { p_job_id: string }; Returns: Json }
      journal_import_row_v1: {
        Args: { p_job_id: string; p_payload: Json; p_row_id: string }
        Returns: Json
      }
      journal_import_start_v1: { Args: { p_payload: Json }; Returns: Json }
      journal_migrate_legacy_trades: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      journal_refresh_derived: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      journal_save_trade_v1: { Args: { p_payload: Json }; Returns: Json }
      jsonb_patch_boolean: {
        Args: { current_val: boolean; key: string; patch: Json }
        Returns: boolean
      }
      jsonb_patch_jsonb: {
        Args: { current_val: Json; key: string; patch: Json }
        Returns: Json
      }
      jsonb_patch_numeric: {
        Args: { current_val: number; key: string; patch: Json }
        Returns: number
      }
      jsonb_patch_text: {
        Args: { current_val: string; key: string; patch: Json }
        Returns: string
      }
      jsonb_patch_timestamptz: {
        Args: { current_val: string; key: string; patch: Json }
        Returns: string
      }
      late_session_handoff_expire_stale_v1: {
        Args: { p_as_of_session_date: string }
        Returns: number
      }
      late_session_handoff_list_active_v1: {
        Args: { p_am_session_date: string }
        Returns: {
          after_hours_extends: boolean | null
          capture_freshness_class: string | null
          catalyst_present: boolean | null
          close_distance_from_hod_pct: number | null
          comparable_episode_count: number | null
          created_at: string
          dollar_volume: number | null
          evidence_labels: NonNullable<Json>
          float_turnover: number | null
          historical_context_available: boolean
          id: string
          last_price: number | null
          most_recent_comparable_date: string | null
          profile_freshness: string
          rvol: number | null
          sample_size_quality: string | null
          security_id: string | null
          session_move_pct: number | null
          source_category: string
          source_session_date: string
          source_timestamp: string
          symbol: string
          updated_at: string
          valid_from_session_date: string
          valid_through_session_date: string
          volume: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "late_session_continuation_handoffs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      late_session_handoff_upsert_v1: {
        Args: { p_row: Json }
        Returns: undefined
      }
      merge_screener_52w_high: {
        Args: { p_bar_high: number; p_existing_high: number }
        Returns: number
      }
      merge_screener_52w_low: {
        Args: { p_bar_low: number; p_existing_low: number }
        Returns: number
      }
      newsletter_list_dispatch_candidates_v1: {
        Args: { p_edition_key: string; p_limit: number }
        Returns: {
          attempt_count: number
          claim_token: string
          claimed_at: string
          consent_at: string
          consent_version: string
          email: string
          ledger_status: string
          unsubscribed_at: string
        }[]
      }
      newsletter_try_claim_delivery_v1: {
        Args: {
          p_claim_token: string
          p_delivery_key: string
          p_edition_id: string
          p_email: string
        }
        Returns: boolean
      }
      ops_diagnostics_redact_v1: {
        Args: { p_max: number; p_text: string }
        Returns: string
      }
      penny_continuation_handoff_expire_stale_v1: {
        Args: { p_as_of_session_date: string }
        Returns: number
      }
      penny_continuation_handoff_list_active_v1: {
        Args: { p_am_session_date: string; p_pairs: Json }
        Returns: Json
      }
      penny_continuation_handoff_revoke_v1: {
        Args: { p_source_session_date: string; p_symbol: string }
        Returns: boolean
      }
      penny_continuation_handoff_upsert_v1: {
        Args: { p_row: Json }
        Returns: Json
      }
      prune_cron_job_run_details_v1: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      public_catalyst_calendar_range_v1: {
        Args: {
          p_from: string
          p_limit?: number
          p_offset?: number
          p_to: string
        }
        Returns: Json
      }
      public_sec_filing_coverage_v1: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      publish_screener_sync_staged_generation_v1: {
        Args: {
          p_expected_state_version: number
          p_finalize_lease_token: string
          p_job_id: string
          p_nhl_baseline_status: string
          p_now: string
          p_rows: Json
          p_sync_run_id: string
          p_synced_at: string
          p_tab_evaluation_evidence: Json
        }
        Returns: Json
      }
      publish_screener_volume_baselines_v1: {
        Args: { p_generation_id: string; p_provider_as_of: string }
        Returns: number
      }
      purge_radar_v22_events_v1: {
        Args: { p_retain_days?: number }
        Returns: number
      }
      reconcile_screener_sync_staged_publish_v1: {
        Args: {
          p_expected_state_version: number
          p_job_id: string
          p_now: string
        }
        Returns: Json
      }
      reconcile_sec_edgar_gap_checkpoint_v1: {
        Args: {
          p_expected_revision: number
          p_fresh_anchors: Json
          p_head_updated_at: string
          p_lease_holder: string
          p_observed_at: string
          p_recovery_id: string
          p_write_authorized: boolean
        }
        Returns: string
      }
      reconcile_sec_edgar_gap_checkpoint_v2: {
        Args: {
          p_expected_revision: number
          p_fresh_anchors: Json
          p_head_updated_at: string
          p_independent_boundary_reached: boolean
          p_lease_holder: string
          p_observed_at: string
          p_recovery_id: string
          p_write_authorized: boolean
        }
        Returns: string
      }
      record_screener_sync_publish_rpc_v1: {
        Args: {
          p_expected_state_version: number
          p_finalize_lease_token: string
          p_job_id: string
          p_now: string
          p_rows_inserted: number
          p_sync_run_id: string
        }
        Returns: Json
      }
      record_sec_edgar_gap_bridge_v1: {
        Args: {
          p_evidence: Json
          p_lease_holder: string
          p_recovery_id: string
        }
        Returns: boolean
      }
      record_sec_edgar_gap_independent_validation_v1: {
        Args: {
          p_boundary_reached: boolean
          p_revision: number
          p_stream_key: string
        }
        Returns: boolean
      }
      record_wl_v2_baseline_written: {
        Args: { p_run_id: string; p_ticker: string }
        Returns: undefined
      }
      record_wl_v2_claude_decision: {
        Args: { p_decision: string; p_run_id: string }
        Returns: undefined
      }
      record_wl_v2_provider_call: {
        Args: {
          p_input_tokens: number
          p_latency_ms: number
          p_model: string
          p_ok: boolean
          p_output_tokens: number
          p_provider: string
          p_retry_count: number
          p_run_id: string
        }
        Returns: undefined
      }
      record_wl_v2_run_error: {
        Args: { p_code: string; p_run_id: string; p_ticker: string }
        Returns: undefined
      }
      refresh_journal_stats: { Args: { p_user_id: string }; Returns: undefined }
      release_radar_v22_lease_v1: {
        Args: { p_holder_id: string; p_lease_key: string }
        Returns: undefined
      }
      release_screener_52w_baseline_run_lease_v1: {
        Args: { p_holder_id: string }
        Returns: undefined
      }
      release_screener_sync_finalize_lease_cas_v1: {
        Args: {
          p_expected_finalize_lease_token: string
          p_expected_state_version: number
          p_job_id: string
          p_now: string
        }
        Returns: Json
      }
      release_sec_edgar_gap_recovery_lease_v1: {
        Args: { p_holder_id: string; p_recovery_id: string }
        Returns: boolean
      }
      release_sec_edgar_sync_lease_v1: {
        Args: { p_holder_id: string; p_stream_key: string }
        Returns: boolean
      }
      release_watchlist_v2_ticker_lease: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      replace_after_hours_generation_v1: {
        Args: {
          p_generation_id: string
          p_rows: Json
          p_session_date: string
          p_status: string
          p_synced_at: string
        }
        Returns: number
      }
      replace_market_session_calendar_exceptions_v1: {
        Args: { p_as_of_date: string; p_provider_as_of: string; p_rows: Json }
        Returns: number
      }
      replace_radar_v22_candidates_v1: {
        Args: {
          p_candidates: Json
          p_events: Json
          p_feed_connection_state?: string
          p_feed_last_message_at?: string
          p_feed_latency_ms?: number
          p_feed_telemetry_stale?: boolean
          p_generation_id: string
          p_last_provider_event_at: string
          p_last_receive_at: string
          p_market_data_feed_mode?: string
          p_market_data_provider?: string
          p_sentinel_enabled: boolean
          p_session_kind: string
          p_synced_at: string
          p_trading_date: string
        }
        Returns: Json
      }
      replace_radar_v22_generation_v1: {
        Args: {
          p_archive: Json
          p_generation_id: string
          p_last_provider_event_at: string
          p_rows: Json
          p_session_date: string
          p_status: string
          p_synced_at: string
        }
        Returns: number
      }
      replace_screener_52w_baseline_generation_v1: {
        Args: {
          p_generation_id: string
          p_period_end: string
          p_period_start: string
          p_provider_as_of: string
          p_rows: Json
          p_status: string
        }
        Returns: number
      }
      replace_screener_52w_baseline_generation_with_exclusions_v1: {
        Args: {
          p_exclusions: Json
          p_generation_id: string
          p_min_sessions: number
          p_period_end: string
          p_period_start: string
          p_provider_as_of: string
          p_rows: Json
          p_status: string
        }
        Returns: number
      }
      replace_screener_results_generation_v1: {
        Args: {
          p_nhl_baseline_status?: string
          p_rows: Json
          p_sync_run_id: string
          p_synced_at: string
          p_tab_evaluation_evidence?: Json
        }
        Returns: number
      }
      reserve_homepage_ai_budget_v1: {
        Args: {
          p_deep_limit: number
          p_request_deep: boolean
          p_user_id: string
          p_user_limit: number
        }
        Returns: Json
      }
      restate_screener_legacy_high: {
        Args: { p_legacy_high: number; p_session_high: number }
        Returns: number
      }
      restate_screener_legacy_low: {
        Args: { p_legacy_low: number; p_session_low: number }
        Returns: number
      }
      resume_sec_edgar_ingestion_v1: {
        Args: { p_stream_key: string }
        Returns: boolean
      }
      rollback_sec_v1c_attribution_invalidation: {
        Args: { p_batch_id: string; p_dry_run?: boolean }
        Returns: Json
      }
      scanner_intelligence_alert_upsert_v1: {
        Args: { p_row: Json }
        Returns: undefined
      }
      screener_near_integer_scale_factor: {
        Args: { p_ratio: number }
        Returns: number
      }
      screener_sync_job_control_v1: {
        Args: {
          j: Omit<
            Database["public"]["Tables"]["screener_sync_generation_jobs"]["Row"],
            Database["public"]["Tables"]["screener_sync_generation_jobs"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      sec_edgar_issuer_evidence_present_v1: {
        Args: { p_identities: string[] }
        Returns: string[]
      }
      sec_edgar_issuer_identity_key: {
        Args: { p_accession: string; p_cik: string }
        Returns: string
      }
      sec_edgar_sync_cron_should_invoke_v1: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      set_radar_v22_feed_status_v1: {
        Args: {
          p_last_provider_event_at: string
          p_status: string
          p_synced_at: string
        }
        Returns: undefined
      }
      skip_watchlist_analysis_v2: {
        Args: {
          p_decision: string
          p_extend_valid_through: string
          p_request_id: string
          p_run_id: string
          p_ticker: string
          p_user_id: string
        }
        Returns: Json
      }
      start_screener_52w_baseline_job_v1: {
        Args: {
          p_dates_total: number
          p_generation_id: string
          p_period_end: string
          p_period_start: string
          p_provider_as_of: string
        }
        Returns: Json
      }
      start_screener_52w_baseline_publish_v1: {
        Args: {
          p_expected_baseline_count: number
          p_expected_exclusion_count: number
          p_generation_id: string
          p_min_sessions: number
          p_period_end: string
          p_period_start: string
          p_provider_as_of: string
        }
        Returns: Json
      }
      trim_screener_daily_volume_history_v1: {
        Args: { p_generation_id: string; p_symbols: string[] }
        Returns: undefined
      }
      try_acquire_radar_v22_lease_v1: {
        Args: { p_holder_id: string; p_lease_key: string; p_ttl_ms: number }
        Returns: boolean
      }
      try_acquire_screener_52w_baseline_run_lease_v1: {
        Args: { p_holder_id: string; p_ttl_ms: number }
        Returns: boolean
      }
      try_acquire_sec_edgar_gap_recovery_lease_v1: {
        Args: {
          p_holder_id: string
          p_recovery_id: string
          p_ttl_seconds?: number
        }
        Returns: boolean
      }
      try_acquire_sec_edgar_sync_lease_v1: {
        Args: {
          p_holder_id: string
          p_stream_key: string
          p_ttl_seconds?: number
        }
        Returns: boolean
      }
      try_screener_bar_numeric: { Args: { p_raw: string }; Returns: number }
      validate_screener_feed_reconcile_evidence_v1: {
        Args: { p_gappers_result_rows: number; p_tab_evaluation_evidence: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      watchlist_direction:
        | "bullish"
        | "bearish"
        | "neutral"
        | "data_unavailable"
      watchlist_session: "premarket" | "rth" | "postclose"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      watchlist_direction: [
        "bullish",
        "bearish",
        "neutral",
        "data_unavailable",
      ],
      watchlist_session: ["premarket", "rth", "postclose"],
    },
  },
} as const
