# Quincestone — Identity and Access

Supabase Auth is the currently inspected identity provider. No alternative identity provider is a canonical migration target without a separate architecture decision and verified cutover plan.

All Quincestone surfaces use this single identity authority in the canonical `quincestone` project. Products may own distinct relationship experiences and authorization rules, but must not create competing person identities. One authenticated identity can be related to Shop, Deals, and one or more workspaces through canonical identifiers and separately authorized relationships.

## Identity is not authority

1. Authentication establishes the person.
2. The target App Personal context exposes that person's profile and relationship; legacy Account retains its responsibilities during migration.
3. App Business context access requires a server-authoritative workspace-membership lookup.
4. Role and policy constrain actions within that workspace.
5. Quincestone Admin requires separate platform-operator authorization.

Safe return destinations may reconnect Account to Shop, Deals or Business OS. A return URL cannot elevate authority and must be allowlisted.

Browser-supplied workspace IDs, user IDs, roles and admin claims are selectors or untrusted input. Server authorization and RLS decide access.

## Context authority

Personal is the default. A remembered context is a preference, not an authorization grant. Verify membership, role and resource ownership on the server before Business access; show business selection only for multiple authorized memberships. Revoked access falls back safely to Personal. Personal purchases and profile records remain private. API scopes never bypass resource authorization or RLS. Preserve identity identifiers, safe callbacks and records throughout migration; require parity, rollback, independent acceptance and explicit retirement approval. See [QS-ALIGN-001](QS-ALIGN-001.md).
