/**
 * Shared product filtering & category/gender resolution helpers.
 * Single source of truth used by Shop.tsx and useCategoryProducts.ts.
 */

export type NormalizedGender = 'all' | 'male' | 'female' | 'unisex';

export function normalizeGender(raw: string | null | undefined): NormalizedGender {
  const g = (raw || '').trim().toLowerCase();
  if (g === 'male' || g === 'men' || g === 'mens' || g === "men's") return 'male';
  if (g === 'female' || g === 'women' || g === 'womens' || g === "women's") return 'female';
  if (g === 'unisex') return 'unisex';
  return 'all';
}

export function resolveCategoryIds({
  activeCategory,
  activeGender,
  categories,
  categoriesReady,
}: {
  activeCategory: string;
  activeGender: string;
  categories: any[];
  categoriesReady: boolean;
}): string[] | null {
  if (activeCategory === 'all' && activeGender === 'all') return null;
  if (!categoriesReady) return ['__loading__'];

  const normGender = normalizeGender(activeGender);
  let validCatIds: string[] = [];

  if (normGender !== 'all') {
    // Include unisex items when browsing Men or Women so mapped unisex products always appear
    const allowedGenders =
      normGender === 'male'
        ? new Set(['male', 'men', 'unisex'])
        : normGender === 'female'
          ? new Set(['female', 'women', 'unisex'])
          : new Set(['unisex']);

    validCatIds = categories
      .filter((c: any) => {
        if (!c.parent_category_id) return false;
        const n = (c.name || '').trim().toLowerCase();
        return allowedGenders.has(n);
      })
      .map((c: any) => c.id);

    if (validCatIds.length === 0) return ['__empty__'];
  }

  if (activeCategory === 'all') {
    return validCatIds.length > 0 ? validCatIds : null;
  }

  const activeTrimmed = activeCategory.trim().toLowerCase();
  let cat = categories.find(
    (c: any) => (c.slug || '').trim().toLowerCase() === activeTrimmed
  );

  if (!cat) {
    if (activeTrimmed === 'trousers') cat = categories.find((c: any) => c.slug === 'pants');
    else if (activeTrimmed === 'crop-tops') cat = categories.find((c: any) => c.slug === 'crop-top');
    else if (
      activeTrimmed === 'tshirt-and-tops' ||
      activeTrimmed === 'tshirt' ||
      activeTrimmed === 'tshirts'
    ) {
      cat = categories.find((c: any) => c.slug === 't-shirts');
    } else if (activeTrimmed === 'dresses') {
      cat = categories.find((c: any) => c.slug === 'dress' || c.slug === 'dresses');
    }
  }

  if (!cat) {
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const activeNorm = norm(activeCategory);
    cat = categories.find((c: any) => {
      const catSlugNorm = norm(c.slug || '');
      const catNameNorm = norm(c.name || '');
      return (
        catSlugNorm === activeNorm ||
        catNameNorm === activeNorm ||
        catSlugNorm + 's' === activeNorm ||
        catSlugNorm === activeNorm + 's' ||
        catNameNorm + 's' === activeNorm ||
        catNameNorm === activeNorm + 's'
      );
    });
  }

  if (!cat) return ['__empty__'];

  const catFamilyIds = categories
    .filter((c: any) => c.id === cat.id || c.parent_category_id === cat.id)
    .map((c: any) => c.id);

  if (normGender !== 'all') {
    const intersected = catFamilyIds.filter((id) => validCatIds.includes(id));
    return intersected.length > 0 ? intersected : ['__empty__'];
  }

  return catFamilyIds.length > 0 ? catFamilyIds : ['__empty__'];
}
