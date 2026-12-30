import { beforeEach, expect, it, vi } from "vitest";
import { createWorkspace, WorkspaceUnavailableError } from "./workspaces";

const insert = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "owner" } } }) },
    from: () => ({ insert }),
  }),
}));

beforeEach(() => insert.mockReset());

it("creates a workspace without reading it before the membership trigger", async () => {
  insert.mockResolvedValueOnce({ error: null });

  const id = await createWorkspace("Example Business");

  expect(insert).toHaveBeenCalledExactlyOnceWith({
    id,
    name: "Example Business",
    slug: "example-business",
    created_by: "owner",
  });
});

it("retries a slug collision and returns the ID of the successful insert", async () => {
  insert.mockResolvedValueOnce({ error: { code: "23505" } });
  insert.mockResolvedValueOnce({ error: null });

  const id = await createWorkspace("Example Business");
  const [initial, retried] = insert.mock.calls.map(([row]) => row);

  expect(retried.id).toBe(id);
  expect(retried.id).not.toBe(initial.id);
  expect(retried.slug).toMatch(/^example-business-[0-9a-f]{8}$/);
});

it("does not expose a database error or retry an uncertain insertion", async () => {
  insert.mockResolvedValueOnce({ error: { code: "XX000", message: "private database diagnostic" } });
  await expect(createWorkspace("Example Business")).rejects.toBeInstanceOf(WorkspaceUnavailableError);
  expect(insert).toHaveBeenCalledTimes(1);
});
