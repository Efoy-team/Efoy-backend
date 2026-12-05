-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('PATIENT', 'THERAPIST', 'ADMIN');

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'DISABLED');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "workspace_status" AS ENUM ('PENDING', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "invitation_status" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "consent_type" AS ENUM ('AI_PROCESSING', 'JOURNAL_SHARING', 'THERAPIST_ACCESS', 'DATA_SHARING');

-- CreateEnum
CREATE TYPE "session_mode" AS ENUM ('VIDEO', 'AUDIO', 'IN_PERSON');

-- CreateEnum
CREATE TYPE "appointment_status" AS ENUM ('SCHEDULED', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "session_status" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('APPOINTMENT', 'MESSAGE', 'WORKSPACE', 'EXERCISE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('UNREAD', 'READ', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "exercise_status" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "completion_status" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "check_in_status" AS ENUM ('SCHEDULED', 'PROCESSING', 'COMPLETED', 'SKIPPED', 'FAILED');

-- CreateEnum
CREATE TYPE "activation_type" AS ENUM ('SCHEDULED', 'USER_INITIATED');

-- CreateEnum
CREATE TYPE "review_status" AS ENUM ('PENDING', 'REVIEWED', 'FLAGGED');

-- CreateEnum
CREATE TYPE "sharing_status" AS ENUM ('PRIVATE', 'WORKSPACE', 'SHARED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL,
    "status" "account_status" NOT NULL DEFAULT 'PENDING',
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "display_name" TEXT,
    "language" VARCHAR(16) NOT NULL DEFAULT 'en',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',

    CONSTRAINT "patient_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "bio" TEXT,
    "years_experience" INTEGER NOT NULL DEFAULT 0,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "consultation_fee" DECIMAL(10,2) NOT NULL,
    "availability" JSONB NOT NULL,
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "therapist_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "job_title" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_verifications" (
    "id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "document_url" TEXT NOT NULL,
    "status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,

    CONSTRAINT "therapist_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specializations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "specializations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_specializations" (
    "therapist_id" UUID NOT NULL,
    "specialization_id" UUID NOT NULL,

    CONSTRAINT "therapist_specializations_pkey" PRIMARY KEY ("therapist_id","specialization_id")
);

-- CreateTable
CREATE TABLE "patient_concerns" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "categories" JSONB NOT NULL DEFAULT '[]',
    "share_with_therapist" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_concerns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_requests" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "concern_id" UUID,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMPTZ(6),

    CONSTRAINT "contact_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspaces" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "contact_request_id" UUID NOT NULL,
    "display_name" TEXT NOT NULL,
    "status" "workspace_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activated_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_invitations" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "invited_user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" "invitation_status" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),

    CONSTRAINT "workspace_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "workspace_id" UUID,
    "type" "consent_type" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "mode" "session_mode" NOT NULL,
    "status" "appointment_status" NOT NULL DEFAULT 'SCHEDULED',
    "recurrence_rule" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_sessions" (
    "id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "room_name" TEXT,
    "mode" "session_mode" NOT NULL,
    "status" "session_status" NOT NULL DEFAULT 'SCHEDULED',
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "therapy_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "workspace_id" UUID,
    "contact_request_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMPTZ(6),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "notification_type" NOT NULL,
    "title" TEXT NOT NULL,
    "payload" JSONB,
    "status" "notification_status" NOT NULL DEFAULT 'UNREAD',
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(120) NOT NULL,
    "resource_type" VARCHAR(120) NOT NULL,
    "resource_id" UUID,
    "ip_address" VARCHAR(45),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "frequency" VARCHAR(80),
    "due_at" TIMESTAMPTZ(6),
    "status" "exercise_status" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_submissions" (
    "id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "completion_status" "completion_status" NOT NULL DEFAULT 'NOT_STARTED',
    "reflection" TEXT,
    "submitted_at" TIMESTAMPTZ(6),
    "reviewed_at" TIMESTAMPTZ(6),

    CONSTRAINT "exercise_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_feedback" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "comment" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_questionnaires" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "journal_questionnaires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_questions" (
    "id" UUID NOT NULL,
    "questionnaire_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "current_version_id" UUID,
    "category" VARCHAR(120),
    "frequency" VARCHAR(80),
    "priority" INTEGER NOT NULL DEFAULT 0,
    "allow_followup" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "active_from" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),

    CONSTRAINT "journal_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_question_versions" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "question_text" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_question_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_settings" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "ai_enabled" BOOLEAN NOT NULL DEFAULT false,
    "scheduled_checkins_enabled" BOOLEAN NOT NULL DEFAULT false,
    "checkin_interval_minutes" INTEGER NOT NULL DEFAULT 60,
    "allowed_start_time" TIME(0),
    "allowed_end_time" TIME(0),
    "quiet_hours" JSONB,
    "max_duration_minutes" INTEGER NOT NULL DEFAULT 15,
    "wake_word_enabled" BOOLEAN NOT NULL DEFAULT false,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "language" VARCHAR(16) NOT NULL DEFAULT 'en',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_checkin_schedules" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "check_in_status" NOT NULL DEFAULT 'SCHEDULED',
    "idempotency_key" TEXT NOT NULL,
    "handled_at" TIMESTAMPTZ(6),

    CONSTRAINT "ai_checkin_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_sessions" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "workspace_id" UUID,
    "checkin_id" UUID,
    "activation_type" "activation_type" NOT NULL,
    "status" "session_status" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(6),
    "end_reason" VARCHAR(160),

    CONSTRAINT "ai_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_entries" (
    "id" UUID NOT NULL,
    "ai_session_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "workspace_id" UUID,
    "reported_data" JSONB NOT NULL DEFAULT '{}',
    "ai_observations" JSONB NOT NULL DEFAULT '{}',
    "summary" TEXT,
    "is_ai_generated" BOOLEAN NOT NULL DEFAULT true,
    "review_status" "review_status" NOT NULL DEFAULT 'PENDING',
    "sharing_status" "sharing_status" NOT NULL DEFAULT 'PRIVATE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_responses" (
    "id" UUID NOT NULL,
    "journal_entry_id" UUID NOT NULL,
    "question_version_id" UUID NOT NULL,
    "answer_text" TEXT,
    "is_unknown" BOOLEAN NOT NULL DEFAULT false,
    "is_followup" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "journal_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_corrections" (
    "id" UUID NOT NULL,
    "journal_entry_id" UUID NOT NULL,
    "field_path" VARCHAR(255) NOT NULL,
    "previous_value" JSONB NOT NULL,
    "new_value" JSONB NOT NULL,
    "corrected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_reports" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "content" JSONB NOT NULL,
    "is_ai_generated" BOOLEAN NOT NULL DEFAULT false,
    "source_entry_ids" JSONB NOT NULL DEFAULT '[]',
    "generated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "therapist_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "patient_profiles_user_id_key" ON "patient_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "therapist_profiles_user_id_key" ON "therapist_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "admin_profiles_user_id_key" ON "admin_profiles"("user_id");

-- CreateIndex
CREATE INDEX "therapist_verifications_therapist_id_status_idx" ON "therapist_verifications"("therapist_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "specializations_name_key" ON "specializations"("name");

-- CreateIndex
CREATE INDEX "therapist_specializations_specialization_id_idx" ON "therapist_specializations"("specialization_id");

-- CreateIndex
CREATE INDEX "patient_concerns_patient_id_created_at_idx" ON "patient_concerns"("patient_id", "created_at");

-- CreateIndex
CREATE INDEX "contact_requests_patient_id_created_at_idx" ON "contact_requests"("patient_id", "created_at");

-- CreateIndex
CREATE INDEX "contact_requests_therapist_id_status_created_at_idx" ON "contact_requests"("therapist_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "workspaces_contact_request_id_key" ON "workspaces"("contact_request_id");

-- CreateIndex
CREATE INDEX "workspaces_patient_id_status_idx" ON "workspaces"("patient_id", "status");

-- CreateIndex
CREATE INDEX "workspaces_therapist_id_status_idx" ON "workspaces"("therapist_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_invitations_token_hash_key" ON "workspace_invitations"("token_hash");

-- CreateIndex
CREATE INDEX "workspace_invitations_workspace_id_status_idx" ON "workspace_invitations"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "workspace_invitations_invited_user_id_status_idx" ON "workspace_invitations"("invited_user_id", "status");

-- CreateIndex
CREATE INDEX "consents_patient_id_type_recorded_at_idx" ON "consents"("patient_id", "type", "recorded_at");

-- CreateIndex
CREATE INDEX "consents_workspace_id_type_idx" ON "consents"("workspace_id", "type");

-- CreateIndex
CREATE INDEX "appointments_therapist_id_starts_at_idx" ON "appointments"("therapist_id", "starts_at");

-- CreateIndex
CREATE INDEX "appointments_workspace_id_starts_at_idx" ON "appointments"("workspace_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "therapy_sessions_appointment_id_key" ON "therapy_sessions"("appointment_id");

-- CreateIndex
CREATE INDEX "therapy_sessions_workspace_id_status_idx" ON "therapy_sessions"("workspace_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_workspace_id_key" ON "conversations"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_contact_request_id_key" ON "conversations"("contact_request_id");

-- CreateIndex
CREATE INDEX "messages_conversation_id_sent_at_idx" ON "messages"("conversation_id", "sent_at");

-- CreateIndex
CREATE INDEX "messages_sender_id_sent_at_idx" ON "messages"("sender_id", "sent_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_status_created_at_idx" ON "notifications"("user_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_resource_type_resource_id_created_at_idx" ON "audit_logs"("resource_type", "resource_id", "created_at");

-- CreateIndex
CREATE INDEX "exercises_workspace_id_status_idx" ON "exercises"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "exercise_submissions_patient_id_completion_status_idx" ON "exercise_submissions"("patient_id", "completion_status");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_submissions_exercise_id_patient_id_key" ON "exercise_submissions"("exercise_id", "patient_id");

-- CreateIndex
CREATE INDEX "exercise_feedback_submission_id_created_at_idx" ON "exercise_feedback"("submission_id", "created_at");

-- CreateIndex
CREATE INDEX "journal_questionnaires_workspace_id_is_active_idx" ON "journal_questionnaires"("workspace_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "journal_questions_current_version_id_key" ON "journal_questions"("current_version_id");

-- CreateIndex
CREATE INDEX "journal_questions_questionnaire_id_is_active_idx" ON "journal_questions"("questionnaire_id", "is_active");

-- CreateIndex
CREATE INDEX "journal_questions_workspace_id_is_active_idx" ON "journal_questions"("workspace_id", "is_active");

-- CreateIndex
CREATE INDEX "journal_question_versions_created_by_created_at_idx" ON "journal_question_versions"("created_by", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "journal_question_versions_question_id_version_number_key" ON "journal_question_versions"("question_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "ai_settings_patient_id_key" ON "ai_settings"("patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_checkin_schedules_idempotency_key_key" ON "ai_checkin_schedules"("idempotency_key");

-- CreateIndex
CREATE INDEX "ai_checkin_schedules_status_scheduled_at_idx" ON "ai_checkin_schedules"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "ai_checkin_schedules_patient_id_scheduled_at_idx" ON "ai_checkin_schedules"("patient_id", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_sessions_checkin_id_key" ON "ai_sessions"("checkin_id");

-- CreateIndex
CREATE INDEX "ai_sessions_patient_id_started_at_idx" ON "ai_sessions"("patient_id", "started_at");

-- CreateIndex
CREATE INDEX "ai_sessions_workspace_id_started_at_idx" ON "ai_sessions"("workspace_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "journal_entries_ai_session_id_key" ON "journal_entries"("ai_session_id");

-- CreateIndex
CREATE INDEX "journal_entries_patient_id_created_at_idx" ON "journal_entries"("patient_id", "created_at");

-- CreateIndex
CREATE INDEX "journal_entries_workspace_id_sharing_status_created_at_idx" ON "journal_entries"("workspace_id", "sharing_status", "created_at");

-- CreateIndex
CREATE INDEX "journal_responses_journal_entry_id_idx" ON "journal_responses"("journal_entry_id");

-- CreateIndex
CREATE INDEX "journal_responses_question_version_id_idx" ON "journal_responses"("question_version_id");

-- CreateIndex
CREATE INDEX "journal_corrections_journal_entry_id_corrected_at_idx" ON "journal_corrections"("journal_entry_id", "corrected_at");

-- CreateIndex
CREATE INDEX "therapist_reports_workspace_id_period_start_period_end_idx" ON "therapist_reports"("workspace_id", "period_start", "period_end");

-- AddForeignKey
ALTER TABLE "patient_profiles" ADD CONSTRAINT "patient_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_profiles" ADD CONSTRAINT "admin_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_verifications" ADD CONSTRAINT "therapist_verifications_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_verifications" ADD CONSTRAINT "therapist_verifications_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "admin_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_specializations" ADD CONSTRAINT "therapist_specializations_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_specializations" ADD CONSTRAINT "therapist_specializations_specialization_id_fkey" FOREIGN KEY ("specialization_id") REFERENCES "specializations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_concerns" ADD CONSTRAINT "patient_concerns_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_concern_id_fkey" FOREIGN KEY ("concern_id") REFERENCES "patient_concerns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_contact_request_id_fkey" FOREIGN KEY ("contact_request_id") REFERENCES "contact_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_invitations" ADD CONSTRAINT "workspace_invitations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_invitations" ADD CONSTRAINT "workspace_invitations_invited_user_id_fkey" FOREIGN KEY ("invited_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_sessions" ADD CONSTRAINT "therapy_sessions_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_sessions" ADD CONSTRAINT "therapy_sessions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contact_request_id_fkey" FOREIGN KEY ("contact_request_id") REFERENCES "contact_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_submissions" ADD CONSTRAINT "exercise_submissions_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_submissions" ADD CONSTRAINT "exercise_submissions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_feedback" ADD CONSTRAINT "exercise_feedback_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "exercise_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_feedback" ADD CONSTRAINT "exercise_feedback_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_questionnaires" ADD CONSTRAINT "journal_questionnaires_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_questions" ADD CONSTRAINT "journal_questions_questionnaire_id_fkey" FOREIGN KEY ("questionnaire_id") REFERENCES "journal_questionnaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_questions" ADD CONSTRAINT "journal_questions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_questions" ADD CONSTRAINT "journal_questions_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "journal_question_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_question_versions" ADD CONSTRAINT "journal_question_versions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "journal_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_question_versions" ADD CONSTRAINT "journal_question_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_settings" ADD CONSTRAINT "ai_settings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_checkin_schedules" ADD CONSTRAINT "ai_checkin_schedules_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_checkin_id_fkey" FOREIGN KEY ("checkin_id") REFERENCES "ai_checkin_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_ai_session_id_fkey" FOREIGN KEY ("ai_session_id") REFERENCES "ai_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_responses" ADD CONSTRAINT "journal_responses_journal_entry_id_fkey" FOREIGN KEY ("journal_entry_id") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_responses" ADD CONSTRAINT "journal_responses_question_version_id_fkey" FOREIGN KEY ("question_version_id") REFERENCES "journal_question_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_corrections" ADD CONSTRAINT "journal_corrections_journal_entry_id_fkey" FOREIGN KEY ("journal_entry_id") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_reports" ADD CONSTRAINT "therapist_reports_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

