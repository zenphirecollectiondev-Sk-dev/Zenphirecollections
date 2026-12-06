/**
 * Shared aspect-ratio utility class for all product card image wrappers.
 * Used across Shop, Home, Wishlist, ProductDetail recommendations, Search, and Skeletons.
 */
export const PRODUCT_CARD_IMAGE_ASPECT = "aspect-[3/4]";

/**
 * Shared decorative ambient backdrop classes for product image containers.
 * High blur + soft low opacity dissolves edges into a subtle color-matched wash.
 */
export const PRODUCT_CARD_BLUR_BG =
  "absolute inset-0 h-full w-full object-cover scale-125 blur-3xl opacity-25 brightness-110 saturate-[1.1] pointer-events-none";

