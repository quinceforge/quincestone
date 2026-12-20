-- Hosted Data API ACLs differ from the clean migration replay's defaults.
-- These are the exact service-only reads used by edge-workspace, the public
-- installation gateway, and the shared read-only decision pipeline. No browser
-- role grants and no new authority to edit workspace, policy or knowledge data.
grant select (id,name,slug) on public.workspaces to service_role;
grant select (workspace_id,description,offerings,primary_customers,operating_region,website,updated_at) on public.workspace_business_context to service_role;
grant select (id,workspace_id,title,content,version,status,updated_at) on public.knowledge_documents to service_role;
grant select (id,workspace_id,name,description,effect,priority,status) on public.policies to service_role;
-- Demo intelligence persists only its own trace payload (no new read grant).
grant insert (trace_id,mode,tenant_key,intent,qualification,policy,workflow,escalation,outcome,status,duration_ms) on public.intelligence_traces to service_role;
