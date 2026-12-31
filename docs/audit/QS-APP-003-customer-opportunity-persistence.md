# QS-APP-003.3 — Customer and Opportunity persistence contract (design only)

Status: **not deployed, not an active migration**. The current App has validated customer and opportunity domain contracts, but no verified canonical write schema for them. Do not pretend the `interactions` table is a customer CRM or insert into guessed columns.

## Proposed canonical tables (requires schema/recovery review)

- `business_customers`: `id uuid PK`, `workspace_id uuid NOT NULL`, `name text`, `email text NULL`, `phone text NULL`, `notes text NULL`, `created_by uuid`, `created_at timestamptz`, `updated_at timestamptz`.
- `business_opportunities`: `id uuid PK`, `workspace_id uuid NOT NULL`, `customer_id uuid NOT NULL`, `title text`, `currency char(3)`, `estimated_amount_minor integer NULL`, `stage text`, `version integer NOT NULL DEFAULT 1`, `created_by uuid`, timestamps.
- Customer FK must bind `(workspace_id,customer_id)` to the same workspace. Never permit cross-workspace references.
- Enforce RLS with current verified workspace membership and least-privilege operations. Client-supplied `workspace_id`, role, owner, version or status must never grant authority.
- Opportunity stage transitions and version increment must be atomic in a governed RPC or guarded update; the TypeScript domain contract alone does not prevent races.
- Customer create/update requires validated contact data, authenticated membership and server-side role checks; all writes audited and idempotency handled where relevant.
- No payment or revenue can be inferred from opportunity estimates; `won` does not imply collected funds.

## Required implementation gate

1. Inventory existing production, Dev and migration schemas; reconcile recovery-bound PR #219 and unified PR #240 before proposing DDL.
2. Prove role isolation and FK integrity using disposable/restored PostgreSQL tests, including malicious workspace IDs and concurrent transitions.
3. Implement typed Supabase repository, server actions, real customer/opportunity screens and empty/error states.
4. Test new-user, multi-workspace, member-versus-admin and denied-role journeys.
5. Independent security and release acceptance; no hosted migration or production deployment without separate approval.

The proposed fields are a design specification, **not proof that these tables exist**.
