import "server-only";
import { algoliasearch, type SearchClient } from "algoliasearch";
import { env, integrations } from "@/lib/server/env";
import { algoliaFilters, localSearch, type ParcelSearchDoc, type SearchFilters } from "@/lib/search/documents";

const g = globalThis as unknown as { __zcAlgolia?: SearchClient };

function client(): SearchClient | null {
  if (!integrations.search) return null;
  return (g.__zcAlgolia ??= algoliasearch(env.ALGOLIA_APP_ID!, env.ALGOLIA_ADMIN_KEY!));
}

/** Search parcels/listings. Algolia when configured, the local sample registry otherwise. */
export async function searchParcels(query: string, filters: SearchFilters, limit = 20): Promise<{ hits: ParcelSearchDoc[]; source: "algolia" | "local" }> {
  const c = client();
  if (!c) return { hits: localSearch(query, filters, limit), source: "local" };
  const res = await c.searchSingleIndex<ParcelSearchDoc>({
    indexName: env.ALGOLIA_INDEX_PARCELS,
    searchParams: { query, filters: algoliaFilters(filters) || undefined, hitsPerPage: limit },
  });
  return { hits: res.hits as unknown as ParcelSearchDoc[], source: "algolia" };
}
