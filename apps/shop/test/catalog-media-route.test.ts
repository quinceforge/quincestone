import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/catalog-media/[id]/route";
import { readCatalog } from "../api/commerce-catalog";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const product = "f2000000-0000-4000-8000-000000000001";
const id = "f3000000-0000-4000-8000-000000000001";
const path = `private/${product}/${id}.png`;
const row = { id, product_id: product, storage_path: path };
const url = "https://catalog.example.invalid";
const fetchImage = () => GET(new Request(url), { params: Promise.resolve({ id }) });
const download = vi.fn();
const bucket = vi.fn(() => ({ download }));
const lookup = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
};

describe("Shop media and catalog access", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public-fixture");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "storage-fixture");
    lookup.select.mockReturnThis();
    lookup.eq.mockReturnThis();
    bucket.mockReturnValue({ download });
    createClient.mockReturnValueOnce({ from: () => lookup })
      .mockReturnValueOnce({ storage: { from: bucket } });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("does not fall back to a privileged key for the catalog", async () => {
    const result = await readCatalog({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: "storage-fixture" });
    expect(result.status).toBe(503);
    expect(createClient).not.toHaveBeenCalled();
  });

  it.each([null, { ...row, storage_path: "private/other/file.png" }])(
    "keeps hidden or mismatched media inaccessible", async data => {
      lookup.maybeSingle.mockResolvedValue({ data, error: null });
      expect((await fetchImage()).status).toBe(404);
      expect(createClient).toHaveBeenCalledTimes(1);
      expect(createClient.mock.calls[0][1]).toBe("public-fixture");
      expect(download).not.toHaveBeenCalled();
    },
  );

  it("requires public product and media approval before a private download", async () => {
    lookup.maybeSingle.mockResolvedValue({ data: row, error: null });
    download.mockResolvedValue({ data: new Blob(["fixture"], { type: "image/png" }) });
    const result = await fetchImage();
    expect(createClient.mock.calls.map(call => call[1])).toEqual(["public-fixture", "storage-fixture"]);
    expect(Object.fromEntries(lookup.eq.mock.calls)).toEqual({
      id, rights_status: "approved", verification_status: "verified",
      publication_status: "published", publication_permission: true,
      "commerce_products.lifecycle_status": "active",
      "commerce_products.merchandising_status": "published",
      "commerce_products.publication_state": "published",
    });
    expect(bucket).toHaveBeenCalledWith("commerce-product-media-private");
    expect(download).toHaveBeenCalledWith(path);
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(result.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
