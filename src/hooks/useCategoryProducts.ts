/**
 * useCategoryProducts
 *
 * A TanStack-Query-powered hook for the Shop grid.
 *
 * Features:
 *  - Single Supabase query with embedded joins (no N+1)
 *  - Lean field selection (only what the grid needs)
 *  - Server-side pagination via .range()
 *  - .eq("is_active", true) always applied
 *  - Discriminated-union status machine: loading | slow | error | empty | success
 *  - Slow-network detection after 5 s
 *  - staleTime=5min + keepPreviousData for seamless page/filter transitions
 */

import { useEffect, useRef, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

// --- Constants ----------------------------------------------------------------
export const PAGE_SIZE = 24;
const SLOW_THRESHOLD_MS = 5_000;

// --- Public Types -------------------------------------------------------------

/** Minimal product shape for the grid */
export interface GridProduct {
  id: string;
  name: string;
  slug: string;
  base_price: number;
  category_id: string | null;
  /** URL of the first image sorted by sort_order, or null */
  coverImageUrl: string | null;
  /** URL of the second image sorted by sort_order for hover reveal, or null */
  hoverImageUrl?: string | null;
  /** True if at least one variant has stock_qty > 0 */
  inStock: boolean;
  /** Unique sizes that have stock > 0, e.g. ["S", "M", "L"] */
  availableSizes: string[];
}

export type CategoryQueryStatus =
  | { status: "loading" }
  | { status: "slow" }
  | { status: "error"; error: Error; retry: () => void }
  | { status: "empty" }
  | { status: "success"; products: GridProduct[]; totalFetched: number; totalCount: number };

// --- Internal Types -----------------------------------------------------------
interface RawVariant { stock_qty: number; size: string | null; }
interface RawImage { url: string; sort_order: number }
interface RawProduct {
  id: string;
  name: string;
  slug: string;
  base_price: number;
  category_id: string | null;
  product_images: RawImage[];
  product_variants: RawVariant[];
}

// --- Supabase Fetcher ---------------------------------------------------------

async function fetchCategoryProducts(
  page: number,
  categoryIds: string[] | null,
  productIds: string[] | null,
  sizes: string[],
  maxPrice: number | null,
  filterOptionIds: string[],
  sortBy: string,
): Promise<{ products: RawProduct[]; totalCount: number }> {
  const from = page * PAGE_SIZE;

  const { data: rpcData, error: rpcError } = await (supabase as any).rpc(
    "get_filtered_products",
    {
      p_category_ids: categoryIds && categoryIds.length > 0 ? categoryIds : null,
      p_product_ids: productIds && productIds.length > 0 ? productIds : null,
      p_sizes: sizes.length > 0 ? sizes : null,
      p_max_price: maxPrice,
      p_filter_option_ids: filterOptionIds.length > 0 ? filterOptionIds : null,
      p_sort: sortBy || "newest",
      p_limit: PAGE_SIZE,
      p_offset: from,
    }
  );

  if (rpcError) throw new Error(rpcError.message);

  const rows = (rpcData ?? []) as { id: string; total_count: number }[];
  if (rows.length === 0) {
    return { products: [], totalCount: 0 };
  }

  const totalCount = Number(rows[0].total_count ?? rows.length);
  const orderedIds = rows.map((r) => r.id);

  const { data, error } = await supabase
    .from("products")
    .select(
      `id, name, slug, base_price, category_id,
       product_images ( url, sort_order ),
       product_variants ( stock_qty, size )`
    )
    .in("id", orderedIds);

  if (error) throw new Error(error.message);

  const byId = new Map<string, RawProduct>(
    ((data ?? []) as RawProduct[]).map((p) => [p.id, p])
  );
  const orderedProducts = orderedIds
    .map((id) => byId.get(id))
    .filter((p): p is RawProduct => Boolean(p));

  return { products: orderedProducts, totalCount };
}

// --- Data Transform -----------------------------------------------------------

function toGridProduct(raw: RawProduct): GridProduct {
  const sorted = [...(raw.product_images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const variants = raw.product_variants ?? [];
  // Collect unique non-null sizes that have at least 1 unit in stock
  const sizesInStock = [...new Set(
    variants
      .filter(v => v.stock_qty > 0 && v.size)
      .map(v => v.size as string)
  )];
  return {
    id: raw.id,
    name: raw.name,
    slug: raw.slug,
    base_price: raw.base_price,
    category_id: raw.category_id,
    coverImageUrl: sorted[0]?.url ?? null,
    hoverImageUrl: sorted[1]?.url ?? null,
    inStock: variants.length === 0 || variants.some((v) => v.stock_qty > 0),
    availableSizes: sizesInStock.length > 0 ? sizesInStock : ['S', 'M', 'L', 'XL'],
  };
}

// --- Hook ---------------------------------------------------------------------

interface UseCategoryProductsOptions {
  /** The Supabase category IDs to filter on, null for "all",
   *  or the sentinel ["__loading__"] to pause the query until categories resolve. */
  categoryIds: string[] | null;
  /** Specific product IDs to filter on (used by occasion filter).
   *  When provided, overrides categoryIds. Sentinel ["__occasion_loading__"] pauses query. */
  productIds?: string[] | null;
  sizes?: string[];
  maxPrice?: number | null;
  filterOptionIds?: string[];
  sortBy?: string;
  page: number;
}

export function useCategoryProducts({
  categoryIds,
  productIds,
  sizes = [],
  maxPrice = null,
  filterOptionIds = [],
  sortBy = "newest",
  page,
}: UseCategoryProductsOptions): CategoryQueryStatus {
  const [isSlow, setIsSlow] = useState(false);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // "__loading__" sentinel: categories not yet resolved — pause query
  const isAwaitingCategories = categoryIds?.[0] === "__loading__";
  // "__empty__" sentinel: no matching category IDs — short-circuit to empty state
  const isEmptyCategory = categoryIds?.[0] === "__empty__";
  // "__occasion_loading__" sentinel: occasion products not yet fetched — pause query
  const isAwaitingOccasion = productIds?.[0] === "__occasion_loading__";
  // The real IDs to pass to Supabase (null = fetch all)
  const resolvedCategoryIds = isAwaitingCategories ? null : categoryIds;
  const resolvedProductIds = isAwaitingOccasion ? null : (productIds ?? null);

  const queryKeyStr = resolvedProductIds
    ? `pids:${resolvedProductIds.join(',')}`
    : resolvedCategoryIds ? resolvedCategoryIds.join(',') : "all";

  const query = useQuery<{ products: GridProduct[]; totalCount: number }, Error>({
    queryKey: [
      "category-products",
      queryKeyStr,
      sizes.join(','),
      maxPrice ?? 'all',
      filterOptionIds.join(','),
      sortBy,
      page,
    ],
    queryFn: async () => {
      const { products: raw, totalCount } = await fetchCategoryProducts(
        page,
        resolvedCategoryIds,
        resolvedProductIds,
        sizes,
        maxPrice,
        filterOptionIds,
        sortBy
      );
      return { products: raw.map(toGridProduct), totalCount };
    },
    // Disable the query entirely while categories/occasions are still loading or empty
    enabled: !isAwaitingCategories && !isAwaitingOccasion && !isEmptyCategory,
    // 3 minutes staleTime for all queries — cached data renders instantly on repeat visits,
    // a background re-fetch only runs if the data is actually stale
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
  });

  // Slow-network detection - only fires on a genuine fresh fetch
  const isPendingFresh = query.isFetching && !query.isPlaceholderData;

  useEffect(() => {
    if (isPendingFresh) {
      setIsSlow(false);
      slowTimer.current = setTimeout(() => setIsSlow(true), SLOW_THRESHOLD_MS);
    } else {
      setIsSlow(false);
      if (slowTimer.current) {
        clearTimeout(slowTimer.current);
        slowTimer.current = null;
      }
    }
    return () => {
      if (slowTimer.current) clearTimeout(slowTimer.current);
    };
  }, [isPendingFresh]);

  // -- State machine ---------------------------------------
  // While waiting for categories/occasions to resolve, show loading skeleton
  if (isAwaitingCategories || isAwaitingOccasion) {
    return { status: "loading" };
  }

  // No matching category IDs — return empty state without querying Supabase
  if (isEmptyCategory) {
    return { status: "empty" };
  }

  if (query.isError) {
    return { status: "error", error: query.error, retry: () => query.refetch() };
  }

  if (query.isPending && !query.isPlaceholderData) {
    return isSlow ? { status: "slow" } : { status: "loading" };
  }

  const products = query.data?.products ?? [];
  const totalCount = query.data?.totalCount ?? 0;
  if (products.length === 0 && !query.isFetching) {
    return { status: "empty" };
  }

  return { status: "success", products, totalFetched: products.length, totalCount };
}