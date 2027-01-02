CREATE TABLE "daily_priorities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_date" date NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_priorities_slot_unique" UNIQUE("user_id","routine_date","position"),
	CONSTRAINT "daily_priorities_position_check" CHECK ("daily_priorities"."position" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "daily_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_date" date NOT NULL,
	"went_well" text,
	"did_not_go_well" text,
	"learned" text,
	"distractions" text,
	"gratitude" text,
	"improve_tomorrow" text,
	"rating" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_reviews_day_unique" UNIQUE("user_id","routine_date"),
	CONSTRAINT "daily_reviews_rating_check" CHECK ("daily_reviews"."rating" is null or "daily_reviews"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_kobo" bigint NOT NULL,
	"category" text NOT NULL,
	"spent_on" date NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_amount_check" CHECK ("expenses"."amount_kobo" > 0)
);
--> statement-breakpoint
CREATE TABLE "habit_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"habit_id" uuid NOT NULL,
	"routine_date" date NOT NULL,
	"amount" integer DEFAULT 1 NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habit_records_source_unique" UNIQUE("user_id","source","source_id"),
	CONSTRAINT "habit_records_amount_check" CHECK ("habit_records"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"type" text DEFAULT 'boolean' NOT NULL,
	"target" integer DEFAULT 1 NOT NULL,
	"unit" text,
	"weekdays" integer DEFAULT 127 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"paused_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habits_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "habits_type_check" CHECK ("habits"."type" in ('boolean','duration','quantity','check_in')),
	CONSTRAINT "habits_target_check" CHECK ("habits"."target" > 0),
	CONSTRAINT "habits_weekdays_check" CHECK ("habits"."weekdays" between 1 and 127)
);
--> statement-breakpoint
CREATE TABLE "income" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_kobo" bigint NOT NULL,
	"source" text NOT NULL,
	"category" text,
	"received_on" date NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "income_amount_check" CHECK ("income"."amount_kobo" > 0)
);
--> statement-breakpoint
CREATE TABLE "notification_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"source_id" uuid,
	"local_time" time NOT NULL,
	"weekdays" integer DEFAULT 127 NOT NULL,
	"interval_min_minutes" integer,
	"interval_max_minutes" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_schedules_weekdays_check" CHECK ("notification_schedules"."weekdays" between 1 and 127)
);
--> statement-breakpoint
CREATE TABLE "personal_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" text,
	"period" text NOT NULL,
	"target" integer,
	"progress" integer DEFAULT 0 NOT NULL,
	"deadline" date,
	"completed_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personal_goals_period_check" CHECK ("personal_goals"."period" in ('daily','weekly','monthly','yearly')),
	CONSTRAINT "personal_goals_progress_check" CHECK ("personal_goals"."progress" >= 0)
);
--> statement-breakpoint
CREATE TABLE "routine_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"start_time" time NOT NULL,
	"duration_minutes" integer NOT NULL,
	"weekdays" integer DEFAULT 127 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"reminders_enabled" boolean DEFAULT true NOT NULL,
	"advance_minutes" integer DEFAULT 0 NOT NULL,
	"habit_id" uuid,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routine_activities_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "routine_activities_duration_check" CHECK ("routine_activities"."duration_minutes" between 1 and 1440),
	CONSTRAINT "routine_activities_weekdays_check" CHECK ("routine_activities"."weekdays" between 1 and 127),
	CONSTRAINT "routine_activities_advance_check" CHECK ("routine_activities"."advance_minutes" between 0 and 180)
);
--> statement-breakpoint
CREATE TABLE "routine_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"routine_date" date NOT NULL,
	"status" text NOT NULL,
	"rescheduled_to" time,
	"title_snapshot" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routine_entries_day_unique" UNIQUE("activity_id","routine_date"),
	CONSTRAINT "routine_entries_status_check" CHECK ("routine_entries"."status" in ('completed','skipped','rescheduled'))
);
--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "theme" text DEFAULT 'dark' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "day_start" time DEFAULT '03:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "wake_time" time DEFAULT '05:30' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "bed_time" time DEFAULT '00:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "quiet_start" time DEFAULT '00:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "quiet_end" time DEFAULT '05:30' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "personality" text DEFAULT 'friendly' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "privacy_mode" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "daily_reminder_limit" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "google_sub" text;--> statement-breakpoint
ALTER TABLE "daily_priorities" ADD CONSTRAINT "daily_priorities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_reviews" ADD CONSTRAINT "daily_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_records" ADD CONSTRAINT "habit_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_records" ADD CONSTRAINT "habit_records_habit_id_user_id_habits_id_user_id_fk" FOREIGN KEY ("habit_id","user_id") REFERENCES "public"."habits"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income" ADD CONSTRAINT "income_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_schedules" ADD CONSTRAINT "notification_schedules_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_goals" ADD CONSTRAINT "personal_goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_activities" ADD CONSTRAINT "routine_activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_activities" ADD CONSTRAINT "routine_activities_habit_id_user_id_habits_id_user_id_fk" FOREIGN KEY ("habit_id","user_id") REFERENCES "public"."habits"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_entries" ADD CONSTRAINT "routine_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_entries" ADD CONSTRAINT "routine_entries_activity_id_user_id_routine_activities_id_user_id_fk" FOREIGN KEY ("activity_id","user_id") REFERENCES "public"."routine_activities"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expenses_date_index" ON "expenses" USING btree ("user_id","spent_on");--> statement-breakpoint
CREATE INDEX "habit_records_day_index" ON "habit_records" USING btree ("user_id","routine_date");--> statement-breakpoint
CREATE INDEX "habits_user_index" ON "habits" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "income_date_index" ON "income" USING btree ("user_id","received_on");--> statement-breakpoint
CREATE INDEX "notification_schedules_user_index" ON "notification_schedules" USING btree ("user_id","enabled");--> statement-breakpoint
CREATE INDEX "personal_goals_user_index" ON "personal_goals" USING btree ("user_id","period");--> statement-breakpoint
CREATE INDEX "routine_activities_user_index" ON "routine_activities" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "routine_entries_day_index" ON "routine_entries" USING btree ("user_id","routine_date");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_google_sub_unique" UNIQUE("google_sub");