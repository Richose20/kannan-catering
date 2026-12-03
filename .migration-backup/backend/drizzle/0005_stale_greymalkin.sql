ALTER TYPE "public"."expense_cat" ADD VALUE 'rice';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'vegetables';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'grocery';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'oil';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'meat';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'seafood';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'staff_wages';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'fuel';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'cooking';--> statement-breakpoint
ALTER TYPE "public"."expense_cat" ADD VALUE 'equipment_rental';--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "estimated_cost" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "payment_method" text;--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "receipt_url" text;