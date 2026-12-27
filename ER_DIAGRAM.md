# ILOX CRM — Entity Relationship Diagram (Phase 0)

**Date:** 2026-11-20  
**Notation:** Mermaid `erDiagram` (logical model). All tenant-owned entities include `tenant_id` and are RLS-scoped; PKs are UUIDs unless noted.

---

## 1. Logical ER Diagram (core domains)

```mermaid
erDiagram
    %% ===================== PLATFORM / TENANCY =====================
    TENANTS ||--|| TENANT_SETTINGS : has
    TENANTS ||--o{ TENANT_DOMAINS : has
    TENANTS ||--|| TENANT_BRANDING : has
    TENANTS ||--o{ SUBSCRIPTIONS : subscribes
    SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : defines
    TENANTS ||--o{ SUBSCRIPTION_USAGE : meters
    SUBSCRIPTIONS ||--o{ INVOICES : generates
    TENANTS ||--o{ INVOICES : billed
    TENANTS ||--o{ BILLING_EVENTS : records

    %% ===================== IAM =====================
    PROFILES ||--o{ MEMBERSHIPS : joins
    TENANTS ||--o{ MEMBERSHIPS : contains
    ROLES ||--o{ MEMBERSHIPS : assigned
    TENANTS ||--o{ ROLES : defines
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included
    TENANTS ||--o{ USER_INVITATIONS : issues
    ROLES ||--o{ USER_INVITATIONS : invites_for
    PROFILES ||--o{ USER_SESSIONS : owns
    TENANTS ||--o{ USER_SESSIONS : scopes
    TENANTS ||--o{ AUDIT_LOGS : records
    PROFILES ||--o{ AUDIT_LOGS : acts_as

    %% ===================== CRM CORE =====================
    TENANTS ||--o{ LEADS : owns
    LEAD_SOURCES ||--o{ LEADS : attributes
    LEAD_STATUSES ||--o{ LEADS : classifies
    PROFILES ||--o{ LEADS : assigned_to
    LEADS ||--o{ CONTACTS : has
    COMPANIES ||--o{ CONTACTS : employs
    TENANTS ||--o{ COMPANIES : owns
    TENANTS ||--o{ CONTACTS : owns
    LEADS ||--o{ LEAD_ASSIGNMENTS : history
    PROFILES ||--o{ LEAD_ASSIGNMENTS : assignee
    LEADS ||--o{ LEAD_SCORES : scored
    LEADS ||--o{ LEAD_DUPLICATES : candidate
    LEADS ||--o{ LEAD_NOTES : annotated
    LEADS ||--o{ LEAD_ACTIVITIES : timeline
    LEADS ||--o{ LEAD_CONSENT_RECORDS : consent
    TAGS ||--o{ LEAD_TAGS : tagged
    LEADS ||--o{ LEAD_TAGS : tagged
    TENANTS ||--o{ TAGS : owns
    CUSTOM_FIELD_DEFINITIONS ||--o{ LEAD_CUSTOM_FIELDS : defines
    LEADS ||--o{ LEAD_CUSTOM_FIELDS : values
    TENANTS ||--o{ CUSTOM_FIELD_DEFINITIONS : configures

    %% ===================== SALES =====================
    TENANTS ||--o{ PIPELINES : owns
    PIPELINES ||--o{ PIPELINE_STAGES : contains
    PIPELINES ||--o{ DEALS : tracks
    PIPELINE_STAGES ||--o{ DEALS : stage
    LEADS ||--o{ DEALS : converts_to
    CONTACTS ||--o{ DEALS : involves
    COMPANIES ||--o{ DEALS : involves
    PROFILES ||--o{ DEALS : owns
    LOST_REASONS ||--o{ DEALS : explains
    DEALS ||--o{ DEAL_PRODUCTS : includes
    DEALS ||--o{ DEAL_ACTIVITIES : timeline
    TENANTS ||--o{ SALES_TARGETS : sets
    TENANTS ||--o{ SALES_FORECASTS : projects

    %% ===================== COMMUNICATION =====================
    TENANTS ||--o{ CONVERSATIONS : owns
    LEADS ||--o{ CONVERSATIONS : relates
    CONTACTS ||--o{ CONVERSATIONS : relates
    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : includes
    CONVERSATIONS ||--o{ MESSAGES : contains
    MESSAGES ||--o{ MESSAGE_ATTACHMENTS : attaches
    STORED_FILES ||--o{ MESSAGE_ATTACHMENTS : referenced
    TENANTS ||--o{ COMMUNICATION_CHANNELS : configures
    TENANTS ||--o{ EMAIL_ACCOUNTS : connects
    TENANTS ||--o{ PHONE_CALL_LOGS : logs
    LEADS ||--o{ PHONE_CALL_LOGS : relates
    TENANTS ||--o{ WHATSAPP_TEMPLATES : manages
    TENANTS ||--o{ COMMUNICATION_EVENTS : records
    MESSAGES ||--o{ COMMUNICATION_EVENTS : emits

    %% ===================== INTEGRATIONS =====================
    TENANTS ||--o{ INTEGRATIONS : connects
    INTEGRATIONS ||--o{ INTEGRATION_CREDENTIALS : secured_by
    INTEGRATIONS ||--o{ INTEGRATION_ACCOUNTS : selects
    INTEGRATIONS ||--o{ INTEGRATION_SYNC_LOGS : syncs
    TENANTS ||--o{ INBOUND_WEBHOOK_EVENTS : receives
    TENANTS ||--o{ OUTBOUND_WEBHOOK_EVENTS : queues
    TENANTS ||--o{ WEBHOOK_ENDPOINTS : subscribes
    WEBHOOK_ENDPOINTS ||--o{ WEBHOOK_DELIVERIES : delivers
    OUTBOUND_WEBHOOK_EVENTS ||--o{ WEBHOOK_DELIVERIES : attempts
    TENANTS ||--o{ EXTERNAL_ID_MAPPINGS : maps

    %% ===================== AUTOMATION =====================
    TENANTS ||--o{ AUTOMATION_WORKFLOWS : defines
    AUTOMATION_WORKFLOWS ||--o{ AUTOMATION_TRIGGERS : triggered_by
    AUTOMATION_WORKFLOWS ||--o{ AUTOMATION_CONDITIONS : filtered_by
    AUTOMATION_WORKFLOWS ||--o{ AUTOMATION_ACTIONS : executes
    AUTOMATION_WORKFLOWS ||--o{ AUTOMATION_EXECUTIONS : runs
    TENANTS ||--o{ SCHEDULED_TASKS : schedules
    TENANTS ||--o{ NOTIFICATION_TEMPLATES : templates
    TENANTS ||--o{ NOTIFICATIONS : notifies
    PROFILES ||--o{ NOTIFICATIONS : receives

    %% ===================== AI =====================
    TENANTS ||--o{ AI_PROVIDER_SETTINGS : configures
    TENANTS ||--o{ AI_USAGE_LOGS : tracks
    TENANTS ||--o{ AI_CONVERSATION_SUMMARIES : summarizes
    LEADS ||--o{ AI_LEAD_INSIGHTS : insights
    TENANTS ||--o{ AI_GENERATED_ACTIONS : proposes
    AI_GENERATED_ACTIONS ||--o{ AI_APPROVAL_REQUESTS : requires
    PROFILES ||--o{ AI_APPROVAL_REQUESTS : decides
    TENANTS ||--o{ AI_KNOWLEDGE_SOURCES : sources

    %% ===================== FILES / REPORTING =====================
    TENANTS ||--o{ STORED_FILES : stores
    TENANTS ||--o{ REPORT_DEFINITIONS : defines
    REPORT_DEFINITIONS ||--o{ REPORT_SCHEDULES : schedules
    TENANTS ||--o{ SAVED_FILTERS : saves
    TENANTS ||--o{ DASHBOARD_PREFERENCES : personalizes
    PROFILES ||--o{ DASHBOARD_PREFERENCES : for_user
    TENANTS ||--o{ EXPORT_JOBS : exports
    STORED_FILES ||--o{ EXPORT_JOBS : output

    %% ===================== ENTITY DEFINITIONS (key attributes) =====================
    TENANTS {
      uuid id PK
      string name
      string slug UK
      string industry
      string status
      string timezone
      timestamptz created_at
    }
    PROFILES {
      uuid id PK
      string email
      string full_name
      string status
      timestamptz last_login_at
    }
    MEMBERSHIPS {
      uuid id PK
      uuid tenant_id FK
      uuid user_id FK
      uuid role_id FK
      string status
      timestamptz joined_at
    }
    ROLES {
      uuid id PK
      uuid tenant_id FK
      string name
      string slug
      bool is_system
    }
    PERMISSIONS {
      uuid id PK
      string key UK
      string module
    }
    LEADS {
      uuid id PK
      uuid tenant_id FK
      string lead_code
      string first_name
      string last_name
      string email_normalized
      string phone_normalized
      uuid source_id FK
      uuid status_id FK
      uuid assigned_to FK
      string priority
      int score
      timestamptz next_follow_up_at
      timestamptz deleted_at
    }
    CONTACTS {
      uuid id PK
      uuid tenant_id FK
      uuid lead_id FK
      uuid company_id FK
      string name
      string email_normalized
      string phone_normalized
    }
    COMPANIES {
      uuid id PK
      uuid tenant_id FK
      string name
      string domain
      string industry
    }
    PIPELINES {
      uuid id PK
      uuid tenant_id FK
      string name
      bool is_default
    }
    PIPELINE_STAGES {
      uuid id PK
      uuid tenant_id FK
      uuid pipeline_id FK
      string name
      int sort_order
      bool is_won
      bool is_lost
    }
    DEALS {
      uuid id PK
      uuid tenant_id FK
      uuid lead_id FK
      uuid pipeline_id FK
      uuid stage_id FK
      uuid owner_id FK
      decimal value
      string currency
      date expected_close_date
      decimal probability
      uuid lost_reason_id FK
      timestamptz deleted_at
    }
    CONVERSATIONS {
      uuid id PK
      uuid tenant_id FK
      uuid lead_id FK
      string channel
      string status
      timestamptz last_message_at
    }
    MESSAGES {
      uuid id PK
      uuid tenant_id FK
      uuid conversation_id FK
      string direction
      string channel
      string provider_message_id
      string status
      timestamptz sent_at
    }
    INTEGRATIONS {
      uuid id PK
      uuid tenant_id FK
      string provider
      string status
      timestamptz connected_at
    }
    INBOUND_WEBHOOK_EVENTS {
      uuid id PK
      uuid tenant_id FK
      string provider
      string external_event_id UK
      bool signature_valid
      string status
      timestamptz received_at
    }
    AUTOMATION_WORKFLOWS {
      uuid id PK
      uuid tenant_id FK
      string name
      bool enabled
      jsonb definition
    }
    AUTOMATION_EXECUTIONS {
      uuid id PK
      uuid tenant_id FK
      uuid workflow_id FK
      string status
      timestamptz started_at
      timestamptz finished_at
    }
    AI_GENERATED_ACTIONS {
      uuid id PK
      uuid tenant_id FK
      string action_type
      jsonb draft_payload
      string status
    }
    AI_APPROVAL_REQUESTS {
      uuid id PK
      uuid tenant_id FK
      uuid generated_action_id FK
      uuid approver_id FK
      string status
      timestamptz decided_at
      timestamptz expires_at
    }
    SUBSCRIPTIONS {
      uuid id PK
      uuid tenant_id FK
      uuid plan_id FK
      string status
      timestamptz trial_ends_at
      timestamptz current_period_end
    }
    STORED_FILES {
      uuid id PK
      uuid tenant_id FK
      string bucket
      string path
      string mime
      int size
      timestamptz deleted_at
    }
    AUDIT_LOGS {
      uuid id PK
      uuid tenant_id FK
      uuid actor_user_id FK
      string action
      string entity_type
      uuid entity_id
      jsonb before
      jsonb after
      timestamptz created_at
    }
```

---

## 2. Relationship Notes & Cardinality Highlights

- **Tenancy:** `tenants` 1—N almost all business entities; `tenant_settings`/`tenant_branding` are 1—1 per tenant.
- **Users & access:** `profiles` (global/auth-linked) N—M `tenants` via `memberships`; `memberships` N—1 `roles`; `roles` N—M `permissions` via `role_permissions`.
- **CRM core:** `leads` optionally linked to `companies` (directly or via conversion context) and 1—N `contacts`, `notes`, `activities`, `assignments`, `scores`, `consent_records`, `custom_field values`, and `tags` (via `lead_tags`).
- **Sales:** `pipelines` 1—N `pipeline_stages` and 1—N `deals`; `deals` may link to `leads/contacts/companies`, belong to a stage, have 1—N `deal_products` and `deal_activities`, and optionally a `lost_reason`.
- **Communication:** `conversations` 1—N `messages`; `messages` 1—N `attachments` and 0—N `communication_events`; conversations/calls may associate to leads/contacts.
- **Integrations:** `integrations` 1—N credentials/accounts/sync logs; webhook subscriptions 1—N deliveries; `external_id_mappings` resolve provider IDs to internal entities; inbound/outbound webhook events support idempotent processing and retries.
- **Automation:** `automation_workflows` 1—N triggers/conditions/actions and 1—N `automation_executions`; `scheduled_tasks` support time-based runs; `notifications` target users.
- **AI & approvals:** `ai_generated_actions` 1—N (typically 1 active) `ai_approval_requests`; insights/summaries associate to leads/entities; usage and provider settings tracked per tenant.
- **Files/reporting:** `stored_files` referenced by attachments/branding/exports; reports have definitions, schedules, saved filters, preferences, and export jobs.

---

## 3. Integrity & Isolation Annotations

- **Composite uniqueness (examples):** `(tenant_id, user_id)` on memberships, `(tenant_id, provider, entity_type, external_id)` on external mappings, `(provider, external_event_id)` on inbound webhooks, `(tenant_id, slug/key)` on configurable entities.
- **Soft-delete entities:** leads, contacts, companies, deals, notes, stored_files (and others as specified) use `deleted_at` with filtered indexes for active views.
- **RLS boundary:** every row-access path must resolve tenant membership from verified server-side identity; cross-tenant joins/exports prevented by policy and service checks.
- **History preservation:** assignments, activities, executions, deliveries, audit logs, and billing events are append-oriented/immutable where required.
