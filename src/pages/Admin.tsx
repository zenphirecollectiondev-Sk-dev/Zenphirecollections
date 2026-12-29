import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase, deleteStorageImage } from '../lib/supabase';
import { dataCache } from '../lib/dataCache';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  Check,
  RefreshCw,
  X,
  Search,
  Activity,
  DollarSign,
  Loader2,
  Calendar,
  LayoutDashboard,
  ShoppingBag,
  Tag,
  BarChart2,
  Layers,
  ClipboardList,
  Sparkles,
  Truck,
  Settings2,
  ShoppingCart,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  SlidersHorizontal,
  Filter,
  GripVertical,
  Pencil,
} from 'lucide-react';


interface ProductImage {
  id?: string;
  url: string;
  sort_order: number;
}

interface ProductVariant {
  id?: string;
  size: string;
  color: string;
  stock_qty: number;
  sku: string;
}

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', 'XXL', '3XL', 'XXXL', 'FREE SIZE', 'FS', '26', '28', '30', '32', '34', '36', '38', '40', '42'];

const sortVariants = (variants: ProductVariant[]): ProductVariant[] => {
  return [...variants].sort((a, b) => {
    const sizeA = (a.size || '').toUpperCase().trim();
    const sizeB = (b.size || '').toUpperCase().trim();
    const idxA = SIZE_ORDER.indexOf(sizeA);
    const idxB = SIZE_ORDER.indexOf(sizeB);

    if (idxA !== -1 && idxB !== -1) {
      if (idxA !== idxB) return idxA - idxB;
    } else if (idxA !== -1) {
      return -1;
    } else if (idxB !== -1) {
      return 1;
    } else {
      const cmp = sizeA.localeCompare(sizeB, undefined, { numeric: true });
      if (cmp !== 0) return cmp;
    }

    return (a.color || '').localeCompare(b.color || '');
  });
};

interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  base_price: number;
  category_id: string | null;
  is_active: boolean;
  size_guide_type: string;
  custom_size_guide_html: string | null;
  product_images: ProductImage[];
  product_variants: ProductVariant[];
}

interface Category {
  id: string;
  name: string;
  slug: string;
  parent_category_id: string | null;
  size_guide_html: string | null;
  image_url: string | null;
}

interface SizeGuideTemplate {
  id: string;
  name: string;
  image_url: string;
}



interface OccasionItem {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order: number;
}

// ─── Filter system types ───────────────────────────────────────────────────
interface ProductFilter {
  id: string;
  name: string;
  slug: string;
  filter_type: 'multi-select' | 'single-select' | 'boolean';
  gender_scope?: string[];
  is_active: boolean;
  sort_order: number;
  filter_options?: FilterOption[];
  filter_category_scope?: { category_id: string }[];
}
interface FilterOption {
  id: string;
  filter_id: string;
  value: string;
  sort_order: number;
}

export default function Admin() {
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'categories' | 'inventory' | 'orders' | 'coupons' | 'couriers' | 'homepage' | 'occasions' | 'filters'>('overview');

  // Coupons state
  const [coupons, setCoupons] = useState<any[]>([]);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [couponCodeForm, setCouponCodeForm] = useState('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponValue, setCouponValue] = useState('');
  const [couponExpiry, setCouponExpiry] = useState('');
  const [couponMinOrder, setCouponMinOrder] = useState('');
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);

  // Courier Partners state
  const [courierPartners, setCourierPartners] = useState<any[]>([]);
  const [isCourierModalOpen, setIsCourierModalOpen] = useState(false);
  const [courierNameForm, setCourierNameForm] = useState('');
  const [courierTrackingTemplate, setCourierTrackingTemplate] = useState('');
  const [editingCourier, setEditingCourier] = useState<any | null>(null);

  // Order Fulfillment courier selection state
  const [selectedCourierPartner, setSelectedCourierPartner] = useState('');

  // Loading states
  const [loadingData, setLoadingData] = useState(true);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // Stats
  const [revenue, setRevenue] = useState(0);
  const [ordersCount, setOrdersCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [productsCount, setProductsCount] = useState(0);

  // Collections
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Forms toggles
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  // Product Form State
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodActive, setProdActive] = useState(true);
  const [prodSizeGuideType, setProdSizeGuideType] = useState('category');
  const [prodCustomSizeGuide, setProdCustomSizeGuide] = useState('');
  const [prodImages, setProdImages] = useState<ProductImage[]>([]);
  const [prodVariants, setProdVariants] = useState<ProductVariant[]>([]);
  const [prodOccasion, setProdOccasion] = useState<string>('');

  // Image Size Guide States
  const defaultSizeGuides: SizeGuideTemplate[] = [
    {
      id: 'sg-hoodie',
      name: 'Size Guide for Hoodie / Sweatshirt',
      image_url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80'
    },
    {
      id: 'sg-tshirt',
      name: 'Size Guide for Oversized T-Shirt',
      image_url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80'
    },
    {
      id: 'sg-pants',
      name: 'Size Guide for Trousers & Jeans',
      image_url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80'
    }
  ];
  const [sizeGuideTemplates, setSizeGuideTemplates] = useState<SizeGuideTemplate[]>(defaultSizeGuides);
  const [sizeGuideMode, setSizeGuideMode] = useState<'template' | 'new' | 'legacy'>('template');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [newSizeGuideName, setNewSizeGuideName] = useState<string>('');
  const [newSizeGuideImageUrl, setNewSizeGuideImageUrl] = useState<string>('');
  const [isUploadingSizeGuide, setIsUploadingSizeGuide] = useState<boolean>(false);

  // Product creation wizard states
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [selectedParentCatId, setSelectedParentCatId] = useState<string>('');
  const [selectedGender, setSelectedGender] = useState<'Male' | 'Female' | 'Unisex' | ''>('');
  const [newParentCatName, setNewParentCatName] = useState<string>('');

  // New Variant inputs inside form
  const [varSize, setVarSize] = useState('M');
  const [bottomWearOverride, setBottomWearOverride] = useState<boolean | null>(null);
  const [varColor, setVarColor] = useState('White');
  const [varStock, setVarStock] = useState('20');

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catParent, setCatParent] = useState('');
  const [catSizeGuide, setCatSizeGuide] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [isUploadingCategory, setIsUploadingCategory] = useState(false);
  const [uploadingCatId, setUploadingCatId] = useState<string | null>(null);
  const [isUploadingProductImage, setIsUploadingProductImage] = useState(false);

  // Inventory inline edit state (SET absolute value)
  const [inlineEditStock, setInlineEditStock] = useState<Record<string, number>>({});
  const [savingStockIds, setSavingStockIds] = useState<Record<string, boolean>>({});

  // Quick-add stock state (ADD to existing value — additive, never overwrites)
  const [quickAddStock, setQuickAddStock] = useState<Record<string, string>>({});
  const [quickAddSaving, setQuickAddSaving] = useState<Record<string, boolean>>({});

  // Order Management states
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<any[]>([]);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderUpdateStatus, setOrderUpdateStatus] = useState('');
  const [orderUpdateTracking, setOrderUpdateTracking] = useState('');
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);
  const [orderSearchQuery, setOrderSearchQuery] = useState('');

  // Order Deletion states
  const [isDeleteAllOrdersModalOpen, setIsDeleteAllOrdersModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<any | null>(null);
  const [isDeletingOrders, setIsDeletingOrders] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');

  // Toast notification queue
  const [toasts, setToasts] = useState<{ id: number; msg: string; isError: boolean }[]>([]);
  const toastCounter = useRef(0);



  // Homepage state variables
  interface AdminHeroSlide {
    id: string;
    url: string;
    position: string;
    alt?: string;
    titlePart1?: string;
    titleHighlight1?: string;
    titlePart2?: string;
    titleHighlight2?: string;
    description?: string;
    buttonText?: string;
    buttonLink?: string;
  }
  const [heroSlidesList, setHeroSlidesList] = useState<AdminHeroSlide[]>([
    { id: 'slide-1', url: '', position: 'center', alt: 'Zenphire Showcase 1' }
  ]);
  const [uploadingSlideIdx, setUploadingSlideIdx] = useState<number | null>(null);
  const [activeDragSlideIdx, setActiveDragSlideIdx] = useState<number | null>(null);
  const slideContainerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [heroImagePosition, setHeroImagePosition] = useState('center');
  const [heroImageUrl2, setHeroImageUrl2] = useState('');
  const [heroImagePosition2, setHeroImagePosition2] = useState('center');
  const [theEditImageUrl, setTheEditImageUrl] = useState('');
  const [theEditImagePosition, setTheEditImagePosition] = useState('center');
  const [bestSellersIds, setBestSellersIds] = useState<string[]>([]);
  const [newArrivalsIds, setNewArrivalsIds] = useState<string[]>([]);
  const [menImageUrl, setMenImageUrl] = useState('');
  const [womenImageUrl, setWomenImageUrl] = useState('');
  const [unisexImageUrl, setUnisexImageUrl] = useState('');
  const [shirtImageUrl, setShirtImageUrl] = useState('');
  const [tshirtImageUrl, setTshirtImageUrl] = useState('');
  const [coordsImageUrl, setCoordsImageUrl] = useState('');
  const [pantsImageUrl, setPantsImageUrl] = useState('');
  const [isSavingHomepage, setIsSavingHomepage] = useState(false);
  const [isUploadingTheEdit, setIsUploadingTheEdit] = useState(false);
  const [isUploadingMen, setIsUploadingMen] = useState(false);
  const [isUploadingWomen, setIsUploadingWomen] = useState(false);
  const [isUploadingUnisex, setIsUploadingUnisex] = useState(false);

  const [theEditDragActive, setTheEditDragActive] = useState(false);

  const editContainerRef = useRef<HTMLDivElement>(null);

  // Search queries for selectors
  const [bestSellersSearch, setBestSellersSearch] = useState('');
  const [newArrivalsSearch, setNewArrivalsSearch] = useState('');

  // Occasions state variables
  const [occasionsList, setOccasionsList] = useState<OccasionItem[]>([
    { id: '1', name: 'Casuals', slug: 'casuals', is_active: true, sort_order: 1 },
    { id: '2', name: 'Formal', slug: 'formal', is_active: true, sort_order: 2 },
    { id: '3', name: 'Ethnic', slug: 'ethnic', is_active: true, sort_order: 3 },
    { id: '4', name: 'Party Wear', slug: 'party-wear', is_active: true, sort_order: 4 }
  ]);
  const [occasionProducts, setOccasionProducts] = useState<any[]>([]);
  const [selectedOccasion, setSelectedOccasion] = useState<string>('casuals');
  const [occasionSearch, setOccasionSearch] = useState('');
  const [isAddingOccasion, setIsAddingOccasion] = useState(false);
  const [isOccasionModalOpen, setIsOccasionModalOpen] = useState(false);
  const [editingOccasion, setEditingOccasion] = useState<OccasionItem | null>(null);
  const [occFormName, setOccFormName] = useState('');
  const [occFormSlug, setOccFormSlug] = useState('');

  // ── Filter system state ─────────────────────────────────────────────────────
  const [productFilters, setProductFilters] = useState<ProductFilter[]>([]);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<ProductFilter | null>(null);
  // Filter builder form
  const [filterBuilderStep, setFilterBuilderStep] = useState<1 | 2 | 3>(1);
  const [filterName, setFilterName] = useState('');
  const [filterSlug, setFilterSlug] = useState('');
  const [filterType, setFilterType] = useState<'multi-select' | 'single-select' | 'boolean'>('multi-select');
  const [filterIsActive, setFilterIsActive] = useState(true);
  const [filterGenderScope, setFilterGenderScope] = useState<string[]>([]); // e.g. ['male', 'female'] or [] for all
  const [filterScopeIds, setFilterScopeIds] = useState<string[]>([]); // selected category ids
  const [filterOptions, setFilterOptions] = useState<{ tempId: string; value: string }[]>([]);
  const [filterOptionInput, setFilterOptionInput] = useState('');
  const [isSavingFilter, setIsSavingFilter] = useState(false);
  // Product-level filter values (for product modal)
  const [prodFilterValues, setProdFilterValues] = useState<Record<string, string[]>>({}); // { filterSlug: [optionId, ...] }
  const [scopedFilters, setScopedFilters] = useState<ProductFilter[]>([]); // filters for current product category
  // Bulk assign
  const [bulkAssignFilter, setBulkAssignFilter] = useState('');
  const [bulkAssignOption, setBulkAssignOption] = useState('');
  const [bulkAssignProductIds, setBulkAssignProductIds] = useState<string[]>([]);
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);


  // Fetch Dashboard Stats & Data
  const fetchData = async () => {
    setLoadingData(true);

    try {
      // 1. Fetch Categories
      const { data: catData, error: catErr } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true });
      if (catErr) throw catErr;
      setCategories(catData || []);
      dataCache.set('categories', catData || []);

      // 2. Fetch Products, variants and images as SEPARATE queries so a timeout
      //    on product_images doesn't bring down the entire data load.
      const { data: prodData, error: prodErr } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (prodErr) throw prodErr;

      // Fetch variants (fast, no lock)
      const { data: variantsData } = await supabase
        .from('product_variants')
        .select('*');

      // Fetch images independently — if this times out, we still show products + variants
      let imagesData: any[] = [];
      try {
        const { data: imgData, error: imgErr } = await supabase
          .from('product_images')
          .select('*')
          .order('sort_order', { ascending: true });
        if (!imgErr) imagesData = imgData || [];
        else console.warn('product_images fetch failed (non-critical):', imgErr.message);
      } catch (imgEx: any) {
        console.warn('product_images timed out (non-critical):', imgEx.message);
      }

      // Stitch together in memory
      const stitchedProducts = (prodData || []).map((p: any) => ({
        ...p,
        product_images: imagesData.filter((img: any) => img.product_id === p.id),
        product_variants: (variantsData || []).filter((v: any) => v.product_id === p.id)
      }));
      setProducts(stitchedProducts as any[]);
      setProductsCount(stitchedProducts.length);

      // 3. Fetch Orders
      const { data: orderData, error: orderErr } = await supabase
        .from('orders')
        .select(`
          *,
          profiles (name, phone),
          addresses (recipient_name, phone_primary, line1, city, state, pincode)
        `)
        .order('created_at', { ascending: false });
      if (orderErr) throw orderErr;
      setRecentOrders(orderData || []);
      setOrdersCount(orderData?.length || 0);

      // Sum Revenue
      const rev = (orderData || [])
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.total || 0), 0);
      setRevenue(rev);

      // 4. Fetch Low Stock Count
      const { data: varData, error: varErr } = await supabase
        .from('product_variants')
        .select('*')
        .lt('stock_qty', 10);
      if (varErr) throw varErr;
      setLowStockCount(varData?.length || 0);

      // 5. Fetch Coupons
      try {
        const { data: couponData, error: couponErr } = await supabase
          .from('coupons')
          .select('*')
          .order('created_at', { ascending: false });
        if (couponErr) throw couponErr;
        setCoupons(couponData || []);
      } catch (cErr) {
        console.warn('Coupons table fetch failed or not yet created.', cErr);
        setCoupons([]);
      }

      // 6. Fetch Courier Partners (with safety fallback to default partners)
      const defaultPartners = [
        { id: '1', name: 'Delhivery', tracking_url_template: 'https://www.delhivery.com/track?id=' },
        { id: '2', name: 'Blue Dart', tracking_url_template: 'https://www.bluedart.com/tracking?id=' },
        { id: '3', name: 'DHL Express', tracking_url_template: 'https://www.dhl.com/en/express/tracking.html?AWB=' },
        { id: '4', name: 'FedEx', tracking_url_template: 'https://www.fedex.com/apps/fedextrack/?tracknumbers=' }
      ];
      try {
        const { data: partnerData, error: partnerErr } = await supabase
          .from('courier_partners' as any)
          .select('*')
          .order('name', { ascending: true });
        if (partnerErr) throw partnerErr;
        setCourierPartners(partnerData && partnerData.length > 0 ? partnerData : defaultPartners);
      } catch (pErr) {
        console.warn('Courier partners fetch failed. Using default placeholders.', pErr);
        setCourierPartners(defaultPartners);
      }

      // 7. Fetch Homepage Config (graceful table error fallback)
      try {
        const { data, error: hpErr } = await supabase
          .from('homepage_config' as any)
          .select('*')
          .eq('id', 'global')
          .maybeSingle();
        if (hpErr) throw hpErr;
        const hpData = data as any;
        
        let localBackup: any = null;
        try {
          const raw = localStorage.getItem('zenphire_homepage_config');
          if (raw) localBackup = JSON.parse(raw);
        } catch (e) {}

        const merged = hpData || localBackup
          ? {
              ...localBackup,
              ...hpData,
              hero_image_url_2: hpData?.hero_image_url_2 || localBackup?.hero_image_url_2 || '',
            }
          : null;

        if (merged) {
          let s1 = merged.hero_image_url || '';
          let s2 = merged.hero_image_url_2 || '';
          let p1 = merged.hero_image_position || 'center';
          let p2 = merged.hero_image_position_2 || 'center';

          if (s1.includes(':::')) {
            const parts = s1.split(':::');
            s1 = parts[0] || '';
            s2 = parts[1] || s2;
          }
          if (p1.includes(':::')) {
            const posParts = p1.split(':::');
            p1 = posParts[0] || 'center';
            p2 = posParts[1] || p2;
          }

          setHeroImageUrl(s1);
          setHeroImagePosition(p1);
          setHeroImageUrl2(s2);
          setHeroImagePosition2(p2);

          // Populate heroSlidesList with rich data or derived from columns
          if (Array.isArray(merged.hero_slides) && merged.hero_slides.length > 0) {
            setHeroSlidesList(
              merged.hero_slides.map((s: any, idx: number) => ({
                id: s.id || `slide-${idx + 1}`,
                url: s.url || '',
                position: s.position || 'center',
                alt: s.alt || `Zenphire Slide ${idx + 1}`,
                titlePart1: s.titlePart1 || '',
                titleHighlight1: s.titleHighlight1 || '',
                titlePart2: s.titlePart2 || '',
                titleHighlight2: s.titleHighlight2 || '',
                description: s.description || '',
                buttonText: s.buttonText || '',
                buttonLink: s.buttonLink || '',
              }))
            );
          } else {
            const initSlides: AdminHeroSlide[] = [];
            const rawHero = merged.hero_image_url || '';
            const rawPos = merged.hero_image_position || 'center';
            if (rawHero) {
              const urlParts = rawHero.includes(':::')
                ? rawHero.split(':::').map((u: string) => u.trim()).filter(Boolean)
                : [rawHero.trim()];
              const posParts = rawPos.includes(':::')
                ? rawPos.split(':::').map((p: string) => p.trim())
                : [rawPos.trim()];

              urlParts.forEach((u: string, idx: number) => {
                initSlides.push({
                  id: `slide-${idx + 1}`,
                  url: u,
                  position: posParts[idx] || 'center',
                  alt: `Zenphire Slide ${idx + 1}`,
                });
              });
            }
            if (s2 && !initSlides.some(s => s.url === s2)) {
              initSlides.push({
                id: `slide-${initSlides.length + 1}`,
                url: s2,
                position: p2 || 'center',
                alt: `Zenphire Slide ${initSlides.length + 1}`,
              });
            }
            if (initSlides.length === 0) {
              initSlides.push({ id: 'slide-1', url: '', position: 'center', alt: 'Zenphire Slide 1' });
            }
            setHeroSlidesList(initSlides);
          }

          setTheEditImageUrl(merged.the_edit_image_url || '');
          setTheEditImagePosition(merged.the_edit_image_position || 'center');
          setBestSellersIds(merged.best_sellers_ids || []);
          setNewArrivalsIds(merged.new_arrivals_ids || []);
          setMenImageUrl(merged.men_collection_image_url || '');
          setWomenImageUrl(merged.women_collection_image_url || '');
          setUnisexImageUrl(merged.unisex_collection_image_url || '');
          setShirtImageUrl(merged.shirt_category_image_url || '');
          setTshirtImageUrl(merged.tshirt_category_image_url || '');
          setCoordsImageUrl(merged.coords_category_image_url || '');
          setPantsImageUrl(merged.pants_category_image_url || '');
        }
      } catch (hErr) {
        console.warn('homepage_config table fetch failed or not yet created. Using defaults.', hErr);
      }

      // 8. Fetch Occasions & Occasion Products
      try {
        const { data: occListData, error: occListErr } = await supabase
          .from('occasions' as any)
          .select('*')
          .order('sort_order', { ascending: true });
        if (!occListErr && occListData && (occListData as any).length > 0) {
          const list = occListData as any as OccasionItem[];
          setOccasionsList(list);
          // Default selection to first active occasion if current selection is invalid
          setSelectedOccasion(prev => {
            const exists = list.some((o: any) => o.slug === prev);
            return exists ? prev : list[0].slug;
          });
        }
      } catch (occListErr) {
        console.warn('occasions table fetch warning:', occListErr);
      }

      try {
        const { data: occData, error: occErr } = await supabase
          .from('occasion_products' as any)
          .select('*');
        if (!occErr && occData) {
          setOccasionProducts(occData);
        }
      } catch (occErr) {
        console.warn('occasion_products table fetch failed or not yet created.', occErr);
      }

      // 9. Fetch Size Guides from Supabase
      try {
        const { data: sgData, error: sgErr } = await supabase
          .from('size_guides' as any)
          .select('*')
          .order('name', { ascending: true });
        if (!sgErr && sgData && sgData.length > 0) {
          setSizeGuideTemplates(sgData as any);
        }
      } catch (sgErr) {
        console.warn('size_guides table fetch failed or not created yet.', sgErr);
      }

      // 10. Fetch Product Filters with their options and category scope
      try {
        const { data: filtersData, error: filtersErr } = await (supabase as any)
          .from('product_filters')
          .select(`
            *,
            filter_options ( id, filter_id, value, sort_order ),
            filter_category_scope ( category_id )
          `)
          .order('sort_order', { ascending: true });
        if (!filtersErr && filtersData) {
          setProductFilters(filtersData as any);
        }
      } catch (fErr) {
        console.warn('product_filters table not yet created. Run the migration SQL first.', fErr);
      }

    } catch (err: any) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  // ── Fetch filters scoped to a given parent category & optional gender ─────
  const fetchScopedFilters = async (parentCategoryId: string, productGender?: string) => {
    if (!parentCategoryId) { setScopedFilters([]); setProdFilterValues({}); return; }
    try {
      // Find the parent category and all its children
      const familyIds = categories
        .filter(c => c.id === parentCategoryId || c.parent_category_id === parentCategoryId)
        .map(c => c.id);

      const { data, error } = await (supabase as any)
        .from('product_filters')
        .select(`
          *,
          filter_options ( id, filter_id, value, sort_order ),
          filter_category_scope!inner ( category_id )
        `)
        .eq('is_active', true)
        .in('filter_category_scope.category_id', familyIds.length > 0 ? familyIds : ['__none__'])
        .order('sort_order', { ascending: true });

      if (!error && data) {
        let list = data as any[];
        if (productGender) {
          const norm = productGender.toLowerCase();
          list = list.filter((f: any) => {
            const gScope = f.gender_scope || [];
            if (gScope.length === 0) return true; // applies to all genders
            return gScope.map((g: string) => g.toLowerCase()).includes(norm);
          });
        }
        setScopedFilters(list);
      } else {
        setScopedFilters([]);
      }
    } catch (err) {
      console.warn('Failed to fetch scoped filters:', err);
      setScopedFilters([]);
    }
  };

  // ── Load existing filter values for a product being edited ──────────────────
  const loadProductFilterValues = async (productId: string) => {
    try {
      const { data, error } = await (supabase as any)
        .from('product_filter_values')
        .select('filter_option_id, filter_options ( id, filter_id, value, product_filters ( slug ) )')
        .eq('product_id', productId);
      if (error || !data) return;
      const grouped: Record<string, string[]> = {};
      (data as any[]).forEach((row: any) => {
        const slug = row.filter_options?.product_filters?.slug;
        if (slug) {
          if (!grouped[slug]) grouped[slug] = [];
          grouped[slug].push(row.filter_option_id);
        }
      });
      setProdFilterValues(grouped);
    } catch (err) {
      console.warn('Failed to load product filter values:', err);
    }
  };

  // ── Save product filter values (called inside handleProductSubmit) ──────────
  const saveProductFilterValues = async (productId: string) => {
    try {
      // Delete existing assignments
      await (supabase as any).from('product_filter_values').delete().eq('product_id', productId);
      // Build new assignments
      const rows: any[] = [];
      Object.values(prodFilterValues).forEach(optionIds => {
        optionIds.forEach(optionId => {
          rows.push({ product_id: productId, filter_option_id: optionId });
        });
      });
      if (rows.length > 0) {
        await (supabase as any).from('product_filter_values').insert(rows);
      }
    } catch (err) {
      console.warn('Failed to save product filter values (non-critical):', err);
    }
  };

  // ── Filter CRUD handlers ────────────────────────────────────────────────────

  const openNewFilterModal = () => {
    setEditingFilter(null);
    setFilterBuilderStep(1);
    setFilterName('');
    setFilterSlug('');
    setFilterType('multi-select');
    setFilterIsActive(true);
    setFilterGenderScope([]);
    setFilterScopeIds([]);
    setFilterOptions([]);
    setFilterOptionInput('');
    setIsFilterModalOpen(true);
  };

  const openEditFilterModal = (f: ProductFilter) => {
    setEditingFilter(f);
    setFilterBuilderStep(1);
    setFilterName(f.name);
    setFilterSlug(f.slug);
    setFilterType(f.filter_type);
    setFilterIsActive(f.is_active);
    setFilterGenderScope(f.gender_scope || []);
    setFilterScopeIds((f.filter_category_scope || []).map(s => s.category_id));
    setFilterOptions(
      (f.filter_options || [])
        .sort((a, b) => a.sort_order - b.sort_order)
        .map(o => ({ tempId: o.id, value: o.value }))
    );
    setFilterOptionInput('');
    setIsFilterModalOpen(true);
  };

  const handleAddFilterOption = () => {
    const val = filterOptionInput.trim();
    if (!val) return;
    if (filterOptions.some(o => o.value.toLowerCase() === val.toLowerCase())) {
      triggerNotification('This option already exists.', true);
      return;
    }
    setFilterOptions(prev => [...prev, { tempId: `tmp-${Date.now()}`, value: val }]);
    setFilterOptionInput('');
  };

  const handleRemoveFilterOption = (tempId: string) => {
    setFilterOptions(prev => prev.filter(o => o.tempId !== tempId));
  };

  const handleMoveFilterOption = (idx: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= filterOptions.length) return;
    setFilterOptions(prev => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleSaveFilter = async () => {
    if (!filterName.trim()) { triggerNotification('Filter name is required.', true); return; }
    setIsSavingFilter(true);
    try {
      const slug = filterSlug.trim() || generateSlug(filterName);
      let filterId = editingFilter?.id;

      if (editingFilter) {
        const { error } = await (supabase as any)
          .from('product_filters')
          .update({ name: filterName.trim(), slug, filter_type: filterType, is_active: filterIsActive, gender_scope: filterGenderScope })
          .eq('id', filterId);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase as any)
          .from('product_filters')
          .insert({ name: filterName.trim(), slug, filter_type: filterType, is_active: filterIsActive, gender_scope: filterGenderScope, sort_order: productFilters.length })
          .select().single();
        if (error) throw error;
        filterId = (data as any).id;
      }

      // Sync scope
      await (supabase as any).from('filter_category_scope').delete().eq('filter_id', filterId);
      if (filterScopeIds.length > 0) {
        await (supabase as any).from('filter_category_scope').insert(
          filterScopeIds.map(catId => ({ filter_id: filterId, category_id: catId }))
        );
      }

      // Sync options (delete all, re-insert in order)
      await (supabase as any).from('filter_options').delete().eq('filter_id', filterId);
      if (filterOptions.length > 0) {
        await (supabase as any).from('filter_options').insert(
          filterOptions.map((o, i) => ({ filter_id: filterId, value: o.value, sort_order: i }))
        );
      }

      triggerNotification(`Filter "${filterName}" saved successfully.`);
      setIsFilterModalOpen(false);
      fetchData();
    } catch (err: any) {
      triggerNotification(err.message || 'Failed to save filter.', true);
    } finally {
      setIsSavingFilter(false);
    }
  };

  const handleDeleteFilter = async (filterId: string, filterNameLabel: string) => {
    if (!confirm(`Delete filter "${filterNameLabel}"? This will also remove all option assignments from products.`)) return;
    try {
      const { error } = await (supabase as any).from('product_filters').delete().eq('id', filterId);
      if (error) throw error;
      triggerNotification(`Filter "${filterNameLabel}" deleted.`);
      fetchData();
    } catch (err: any) {
      triggerNotification(err.message || 'Failed to delete filter.', true);
    }
  };

  const handleToggleFilterActive = async (filterId: string, current: boolean) => {
    try {
      await (supabase as any).from('product_filters').update({ is_active: !current }).eq('id', filterId);
      setProductFilters(prev => prev.map(f => f.id === filterId ? { ...f, is_active: !current } : f));
    } catch (err: any) {
      triggerNotification('Failed to toggle filter.', true);
    }
  };

  const handleBulkAssign = async () => {
    if (!bulkAssignFilter || !bulkAssignOption || bulkAssignProductIds.length === 0) {
      triggerNotification('Select a filter, option, and at least one product.', true);
      return;
    }
    setIsBulkAssigning(true);
    try {
      const rows = bulkAssignProductIds.map(pid => ({
        product_id: pid,
        filter_option_id: bulkAssignOption
      }));
      await (supabase as any).from('product_filter_values').upsert(rows, { onConflict: 'product_id,filter_option_id' });
      triggerNotification(`Assigned to ${bulkAssignProductIds.length} product(s) successfully.`);
      setBulkAssignProductIds([]);
    } catch (err: any) {
      triggerNotification(err.message || 'Bulk assign failed.', true);
    } finally {
      setIsBulkAssigning(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchOrderDetails = async (order: any) => {
    setSelectedOrder(order);
    setOrderUpdateStatus(order.status);
    const existingTracking = order.tracking_id && (order.tracking_id.toUpperCase().startsWith('ZPN-') || order.tracking_id.toUpperCase().startsWith('ZP-'))
      ? ''
      : (order.tracking_id || '');
    setOrderUpdateTracking(existingTracking);
    setSelectedCourierPartner(order.courier_name || '');
    setLoadingOrderItems(true);
    setIsOrderModalOpen(true);
    try {
      const { data, error } = await supabase
        .from('order_items')
        .select(`
          *,
          product_variants (
            size,
            color,
            sku,
            products (
              name
            )
          )
        `)
        .eq('order_id', order.id);

      if (error) throw error;
      setSelectedOrderItems(data || []);
    } catch (err: any) {
      console.error('Error fetching order items:', err);
      triggerNotification(err.message || 'Could not fetch order items.', true);
    } finally {
      setLoadingOrderItems(false);
    }
  };

  const handleUpdateOrder = async () => {
    if (!selectedOrder) return;
    try {
      // Store the partner's base tracking website URL — customer will copy their ID and paste it there
      const partnerObj = courierPartners.find(p => p.name === selectedCourierPartner);
      const trackingWebsiteUrl = partnerObj ? partnerObj.tracking_url_template : null;

      const { error } = await supabase
        .from('orders' as any)
        .update({
          status: orderUpdateStatus as any,
          tracking_id: orderUpdateTracking || null,
          courier_name: selectedCourierPartner || null,
          courier_tracking_url: trackingWebsiteUrl
        } as any)
        .eq('id', selectedOrder.id);

      if (error) throw error;

      triggerNotification('Order updated successfully.');
      setIsOrderModalOpen(false);
      fetchData(); // Refresh the list
    } catch (err: any) {
      console.error('Error updating order:', err);
      triggerNotification(err.message || 'Could not update order status.', true);
    }
  };

  // Delete a single order and its items
  const handleDeleteOrder = async (orderId: string) => {
    if (!orderId) return;
    setIsDeletingOrders(true);
    try {
      // 1. Try serverless backend endpoint first (uses SUPABASE_SERVICE_ROLE_KEY)
      let apiSuccess = false;
      try {
        const res = await fetch('/api/delete-test-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId }),
        });
        if (res.ok) {
          apiSuccess = true;
        }
      } catch (apiErr) {
        console.warn('API deletion fallback to client:', apiErr);
      }

      // 2. If API was unavailable, execute direct Supabase client delete
      if (!apiSuccess) {
        // Delete order items first to satisfy foreign key constraints
        const { error: itemsErr } = await supabase
          .from('order_items')
          .delete()
          .eq('order_id', orderId);
        if (itemsErr) throw itemsErr;

        const { error: orderErr } = await supabase
          .from('orders')
          .delete()
          .eq('id', orderId);
        if (orderErr) throw orderErr;
      }

      triggerNotification('Order and associated transaction records deleted.');
      setOrderToDelete(null);
      if (selectedOrder?.id === orderId) {
        setIsOrderModalOpen(false);
        setSelectedOrder(null);
      }
      fetchData();
    } catch (err: any) {
      console.error('Error deleting order:', err);
      triggerNotification(err.message || 'Failed to delete order.', true);
    } finally {
      setIsDeletingOrders(false);
    }
  };

  // Delete ALL test orders and transaction records
  const handleDeleteAllOrders = async () => {
    setIsDeletingOrders(true);
    try {
      // 1. Try serverless backend endpoint first (uses SUPABASE_SERVICE_ROLE_KEY)
      let apiSuccess = false;
      try {
        const res = await fetch('/api/delete-test-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ all: true }),
        });
        if (res.ok) {
          apiSuccess = true;
        }
      } catch (apiErr) {
        console.warn('API bulk delete fallback to client:', apiErr);
      }

      // 2. If API was unavailable, execute direct Supabase client delete
      if (!apiSuccess) {
        // Delete all order_items first
        const { error: itemsErr } = await supabase
          .from('order_items')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');
        if (itemsErr) throw itemsErr;

        // Delete all orders
        const { error: ordersErr } = await supabase
          .from('orders')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');
        if (ordersErr) throw ordersErr;
      }

      triggerNotification('✅ All test orders and transaction records deleted successfully.');
      setIsDeleteAllOrdersModalOpen(false);
      setDeleteConfirmInput('');
      setSelectedOrder(null);
      setIsOrderModalOpen(false);
      setRecentOrders([]);
      setOrdersCount(0);
      setRevenue(0);
      fetchData();
    } catch (err: any) {
      console.error('Error deleting all orders:', err);
      triggerNotification(err.message || 'Failed to delete all orders.', true);
    } finally {
      setIsDeletingOrders(false);
    }
  };

  // Handle Coupon Submit
  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeForm.trim() || !couponValue || !couponExpiry) {
      triggerNotification('Please fill out all coupon fields.', true);
      return;
    }

    const payload = {
      code: couponCodeForm.trim().toUpperCase(),
      discount_type: couponDiscountType,
      value: parseFloat(couponValue),
      expiry: new Date(couponExpiry).toISOString(),
      min_order_value: parseFloat(couponMinOrder || '0')
    };

    try {
      if (editingCoupon) {
        const { error } = await supabase
          .from('coupons')
          .update(payload)
          .eq('id', editingCoupon.id);
        if (error) throw error;
        triggerNotification(`Coupon "${couponCodeForm}" updated successfully.`);
      } else {
        const { error } = await supabase
          .from('coupons')
          .insert(payload);
        if (error) throw error;
        triggerNotification(`Coupon "${couponCodeForm}" created successfully.`);
      }
      setIsCouponModalOpen(false);
      fetchData();
    } catch (err: any) {
      console.error('Error saving coupon:', err);
      triggerNotification(err.message || 'Failed to save coupon.', true);
    }
  };

  // Handle Courier Submit
  const handleCourierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courierNameForm.trim() || !courierTrackingTemplate.trim()) {
      triggerNotification('Please fill out all courier partner fields.', true);
      return;
    }

    const payload = {
      name: courierNameForm.trim(),
      tracking_url_template: courierTrackingTemplate.trim()
    };

    // Check if editingCourier has a real UUID (36 chars with hyphens)
    // Fallback default partners have simple numeric string IDs like '1', '2'
    const isRealDbEntry = editingCourier &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(editingCourier.id);

    try {
      if (isRealDbEntry) {
        // Real DB record — update it
        const { error } = await supabase
          .from('courier_partners' as any)
          .update(payload)
          .eq('id', editingCourier.id);
        if (error) throw error;
        triggerNotification(`Courier Partner "${courierNameForm}" updated successfully.`);
      } else {
        // No real DB ID (new entry or fallback placeholder) — insert new record
        const { error } = await supabase
          .from('courier_partners' as any)
          .insert(payload as any);
        if (error) throw error;
        triggerNotification(`Courier Partner "${courierNameForm}" saved successfully.`);
      }
      setIsCourierModalOpen(false);
      fetchData();
    } catch (err: any) {
      console.error('Error saving courier partner:', err);
      triggerNotification(err.message || 'Failed to save courier partner.', true);
    }
  };

  // Find product search matches for Best Sellers
  const bestSellersMatches = useMemo(() => {
    if (!bestSellersSearch.trim()) return [];
    return products.filter(p =>
      p.name.toLowerCase().includes(bestSellersSearch.toLowerCase()) &&
      !bestSellersIds.includes(p.id)
    );
  }, [products, bestSellersSearch, bestSellersIds]);

  // Find product search matches for New Arrivals
  const newArrivalsMatches = useMemo(() => {
    if (!newArrivalsSearch.trim()) return [];
    return products.filter(p =>
      p.name.toLowerCase().includes(newArrivalsSearch.toLowerCase()) &&
      !newArrivalsIds.includes(p.id)
    );
  }, [products, newArrivalsSearch, newArrivalsIds]);

  // Find product search matches for Occasions
  const occasionMatches = useMemo(() => {
    if (!occasionSearch.trim()) return [];
    const alreadyAdded = occasionProducts
      .filter(op => op.occasion === selectedOccasion)
      .map(op => op.product_id);
    return products.filter(p =>
      p.name.toLowerCase().includes(occasionSearch.toLowerCase()) &&
      !alreadyAdded.includes(p.id)
    ).slice(0, 8);
  }, [products, occasionSearch, selectedOccasion, occasionProducts]);

  // Helper to compress and resize image on the client side before storage/base64 upload
  const compressImage = async (
    file: File,
    maxWidth = 1920,
    maxHeight = 1920,
    quality = 0.85
  ): Promise<{ blob: Blob; dataUrl: string }> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new window.Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            if (width / height > maxWidth / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            canvas.toBlob(
              (blob) => {
                resolve({
                  blob: blob || file,
                  dataUrl
                });
              },
              'image/jpeg',
              quality
            );
          } else {
            resolve({ blob: file, dataUrl: (e.target?.result as string) || '' });
          }
        };
        img.onerror = () => {
          resolve({ blob: file, dataUrl: (e.target?.result as string) || '' });
        };
        img.src = (e.target?.result as string) || '';
      };
      reader.onerror = () => {
        resolve({ blob: file, dataUrl: '' });
      };
      reader.readAsDataURL(file);
    });
  };

  // Helper to remove obsolete image assets from Supabase Storage when replaced or deleted
  const deleteOldStorageAsset = async (url?: string | null) => {
    if (!url || typeof url !== 'string' || !url.includes('/storage/v1/object/public/')) return;
    try {
      const match = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
      if (match) {
        const bucket = match[1];
        const rawPath = match[2].split('?')[0];
        const filePath = decodeURIComponent(rawPath);
        await supabase.storage.from(bucket).remove([filePath]);
      }
    } catch (err) {
      console.warn('Failed to delete old storage asset:', err);
    }
  };

  // Handle local image upload to Supabase Storage with Base64 fallback
  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'edit' | 'men' | 'women' | 'unisex' | 'category' | 'shirt' | 'tshirt' | 'coords' | 'pants' | 'sizeguide' | string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isSpecificCategory = type.startsWith('cat-');
    const specificCatId = isSpecificCategory ? type.replace('cat-', '') : '';
    const specificCat = isSpecificCategory ? categories.find(c => c.id === specificCatId) : null;

    const previousUrl =
      isSpecificCategory ? (specificCat?.image_url || '') :
        type === 'edit' ? theEditImageUrl :
          type === 'men' ? menImageUrl :
            type === 'women' ? womenImageUrl :
              type === 'unisex' ? unisexImageUrl :
                type === 'shirt' ? shirtImageUrl :
                  type === 'tshirt' ? tshirtImageUrl :
                    type === 'coords' ? coordsImageUrl :
                      type === 'pants' ? pantsImageUrl :
                        type === 'category' ? catImageUrl :
                          type === 'sizeguide' ? newSizeGuideImageUrl : '';

    if (isSpecificCategory) {
      setUploadingCatId(specificCatId);
    } else {
      const setLoader =
        type === 'edit' ? setIsUploadingTheEdit :
          type === 'men' ? setIsUploadingMen :
            type === 'women' ? setIsUploadingWomen :
              type === 'unisex' ? setIsUploadingUnisex :
                type === 'sizeguide' ? setIsUploadingSizeGuide :
                  setIsUploadingCategory;
      setLoader(true);
    }

    const assignUrl = (url: string) => {
      if (isSpecificCategory) {
        setCategories(prev => prev.map(c => c.id === specificCatId ? { ...c, image_url: url } : c));
        // Also persist directly to supabase
        supabase.from('categories').update({ image_url: url }).eq('id', specificCatId).then(() => {
          dataCache.delete('categories');
          dataCache.invalidate('categories');
        });
        // Sync legacy states if name matches
        if (specificCat) {
          const n = specificCat.name.toLowerCase();
          if (n.includes('t-shirt') || n.includes('tshirt')) setTshirtImageUrl(url);
          else if (n.includes('shirt')) setShirtImageUrl(url);
          else if (n.includes('coord') || n.includes('co-ord')) setCoordsImageUrl(url);
          else if (n.includes('pant') || n.includes('trouser')) setPantsImageUrl(url);
        }
      } else if (type === 'edit') setTheEditImageUrl(url);
      else if (type === 'men') setMenImageUrl(url);
      else if (type === 'women') setWomenImageUrl(url);
      else if (type === 'unisex') setUnisexImageUrl(url);
      else if (type === 'shirt') setShirtImageUrl(url);
      else if (type === 'tshirt') setTshirtImageUrl(url);
      else if (type === 'coords') setCoordsImageUrl(url);
      else if (type === 'pants') setPantsImageUrl(url);
      else if (type === 'category') setCatImageUrl(url);
      else if (type === 'sizeguide') setNewSizeGuideImageUrl(url);
    };

    const readableName =
      isSpecificCategory ? `${specificCat?.name || 'Category'} Showcase` :
        type === 'edit' ? 'The Edit' :
          type === 'men' ? 'Men Collection' :
            type === 'women' ? 'Women Collection' :
              type === 'unisex' ? 'Unisex Collection' :
                type === 'shirt' ? 'Shirt Category' :
                  type === 'tshirt' ? 'T-Shirt Category' :
                    type === 'coords' ? 'Co-ords Category' :
                      type === 'pants' ? 'Pants Category' :
                        type === 'sizeguide' ? 'Size Guide' : 'Category';

    try {
      // 1. Optimize / compress image client-side to ensure small payload size & fast upload
      const { blob: compressedBlob, dataUrl: compressedDataUrl } = await compressImage(file, 1920, 1920, 0.85);

      const fileExt = file.name.split('.').pop() || 'jpg';
      const fileName = `${type}-${Date.now()}.${fileExt}`;
      const filePath = `banners/${fileName}`;

      let publicUrl = '';
      try {
        const { error: uploadError } = await supabase.storage
          .from('homepage-assets')
          .upload(filePath, compressedBlob, {
            cacheControl: '3600',
            upsert: true
          });

        if (!uploadError) {
          const { data } = supabase.storage
            .from('homepage-assets')
            .getPublicUrl(filePath);
          publicUrl = data.publicUrl;
        } else {
          // Attempt fallback bucket if homepage-assets fails
          const { error: uploadError2 } = await supabase.storage
            .from('product-images')
            .upload(filePath, compressedBlob, {
              cacheControl: '3600',
              upsert: true
            });
          if (!uploadError2) {
            const { data } = supabase.storage
              .from('product-images')
              .getPublicUrl(filePath);
            publicUrl = data.publicUrl;
          }
        }
      } catch (storageErr) {
        console.warn('Supabase storage upload failed:', storageErr);
      }

      if (publicUrl) {
        if (previousUrl && previousUrl !== publicUrl) {
          deleteOldStorageAsset(previousUrl);
        }
        assignUrl(publicUrl);

        // Auto-save the new mockup to the database instantly
        if (!isSpecificCategory && type !== 'category' && type !== 'sizeguide') {
          const fieldMap: Record<string, string> = {
            edit: 'the_edit_image_url',
            men: 'men_collection_image_url',
            women: 'women_collection_image_url',
            unisex: 'unisex_collection_image_url',
            shirt: 'shirt_category_image_url',
            tshirt: 'tshirt_category_image_url',
            coords: 'coords_category_image_url',
            pants: 'pants_category_image_url',
          };
          const dbField = fieldMap[type];
          if (dbField) {
            supabase.from('homepage_config' as any).update({ [dbField]: publicUrl }).eq('id', 'global').then();
          }
        }

        if (isSpecificCategory) {
          triggerNotification(`${readableName} mockup updated and saved successfully!`);
        } else if (type === 'category') {
          triggerNotification('Category cover image uploaded. Click "Save Category" to persist.');
        } else {
          triggerNotification(`${readableName} image uploaded and saved automatically!`);
        }
      } else {
        // Safe compressed Data URL fallback
        assignUrl(compressedDataUrl);
        if (isSpecificCategory) {
          triggerNotification(`${readableName} mockup image loaded.`);
        } else if (type === 'category') {
          triggerNotification('Category cover image loaded. Click "Save Category" to persist.');
        } else {
          triggerNotification(`${readableName} image loaded. Click "Save Homepage Settings" to persist.`);
        }
      }
    } catch (err: any) {
      console.error('Error processing image:', err);
      triggerNotification(err.message || 'Error processing image upload', true);
    } finally {
      if (isSpecificCategory) {
        setUploadingCatId(null);
      } else {
        const setLoader =
          type === 'edit' ? setIsUploadingTheEdit :
            type === 'men' ? setIsUploadingMen :
              type === 'women' ? setIsUploadingWomen :
                type === 'unisex' ? setIsUploadingUnisex :
                  type === 'sizeguide' ? setIsUploadingSizeGuide :
                    setIsUploadingCategory;
        setLoader(false);
      }
      e.target.value = '';
    }
  };

  const handleSizeGuideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleImageUpload(e, 'sizeguide');
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingProductImage(true);

    try {
      const uploadedImages: ProductImage[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const { blob: compressedBlob, dataUrl: compressedDataUrl } = await compressImage(file, 1400, 1400, 0.85);

        const fileExt = file.name.split('.').pop() || 'jpg';
        const fileName = `product-${Date.now()}-${i}.${fileExt}`;
        const filePath = `products/${fileName}`;

        let publicUrl = '';
        try {
          const { error: uploadError } = await supabase.storage
            .from('product-images')
            .upload(filePath, compressedBlob, {
              cacheControl: '3600',
              upsert: true
            });

          if (!uploadError) {
            const { data } = supabase.storage
              .from('product-images')
              .getPublicUrl(filePath);
            publicUrl = data.publicUrl;
          } else {
            const { error: uploadError2 } = await supabase.storage
              .from('homepage-assets')
              .upload(filePath, compressedBlob, {
                cacheControl: '3600',
                upsert: true
              });
            if (!uploadError2) {
              const { data } = supabase.storage
                .from('homepage-assets')
                .getPublicUrl(filePath);
              publicUrl = data.publicUrl;
            }
          }
        } catch (storageErr) {
          console.warn('Storage bucket upload failed, using Data URL fallback.', storageErr);
        }

        if (publicUrl) {
          uploadedImages.push({
            url: publicUrl,
            sort_order: prodImages.length + uploadedImages.length
          });
        } else {
          uploadedImages.push({
            url: compressedDataUrl,
            sort_order: prodImages.length + uploadedImages.length
          });
        }
      }

      if (uploadedImages.length > 0) {
        setProdImages((prev) => [...prev, ...uploadedImages]);
        triggerNotification(`${uploadedImages.length} image(s) processed successfully!`);
      }
    } catch (err: any) {
      console.error('Error uploading product images:', err);
      triggerNotification(err.message || 'Error uploading product images', true);
    } finally {
      setIsUploadingProductImage(false);
      e.target.value = '';
    }
  };

  const handleMoveImage = (index: number, direction: 'left' | 'right') => {
    const nextImages = [...prodImages];
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= nextImages.length) return;

    const temp = nextImages[index];
    nextImages[index] = nextImages[targetIndex];
    nextImages[targetIndex] = temp;

    const reordered = nextImages.map((img, idx) => ({
      ...img,
      sort_order: idx
    }));

    setProdImages(reordered);
  };

  const getCategoryCode = (categoryName: string): string => {
    const name = categoryName.trim().toUpperCase();
    if (name.includes('SHIRT') || name.includes('TOP')) return 'SHR';
    if (name.includes('PANT') || name.includes('TROUSER') || name.includes('JEAN')) return 'PAN';
    if (name.includes('CO-ORD') || name.includes('COORD')) return 'CRD';
    if (name.includes('T-SHIRT') || name.includes('TSHIRT')) return 'TEE';
    if (name.includes('JACKET') || name.includes('COAT') || name.includes('OUTER')) return 'JKT';
    if (name.includes('DRESS')) return 'DRS';
    if (name.includes('HOODIE')) return 'HOD';
    return name.replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'X');
  };

  const getNextDresscode = (categoryCode: string): string => {
    const codes = new Set<number>();
    products.forEach(p => {
      p.product_variants?.forEach(v => {
        if (v.sku) {
          const parts = v.sku.split('-');
          if (parts.length >= 4 && parts[1] === categoryCode) {
            const num = parseInt(parts[2], 10);
            if (!isNaN(num)) {
              codes.add(num);
            }
          }
        }
      });
    });

    prodVariants.forEach(v => {
      if (v.sku) {
        const parts = v.sku.split('-');
        if (parts.length >= 4 && parts[1] === categoryCode) {
          const num = parseInt(parts[2], 10);
          if (!isNaN(num)) {
            codes.add(num);
          }
        }
      }
    });

    let nextNum = 1;
    while (codes.has(nextNum)) {
      nextNum++;
    }
    return String(nextNum).padStart(3, '0');
  };

  const autoIsPantsProduct = useMemo(() => {
    const nameLower = prodName?.toLowerCase() || '';
    const slugLower = prodSlug?.toLowerCase() || '';
    if (nameLower.includes('pant') || nameLower.includes('trouser') || nameLower.includes('jeans') || slugLower.includes('pant') || slugLower.includes('trouser') || slugLower.includes('jeans')) {
      return true;
    }
    if (selectedParentCatId) {
      const parentCat = categories.find(c => c.id === selectedParentCatId);
      const parentNameLower = parentCat?.name?.toLowerCase() || '';
      const parentSlugLower = parentCat?.slug?.toLowerCase() || '';
      if (parentNameLower.includes('pant') || parentNameLower.includes('trouser') || parentNameLower.includes('jeans') || parentSlugLower.includes('pant') || parentSlugLower.includes('trouser') || parentSlugLower.includes('jeans')) {
        return true;
      }
    }
    if (newParentCatName) {
      const newNameLower = newParentCatName.toLowerCase();
      if (newNameLower.includes('pant') || newNameLower.includes('trouser') || newNameLower.includes('jeans')) {
        return true;
      }
    }
    return false;
  }, [prodName, prodSlug, selectedParentCatId, newParentCatName, categories]);

  const isPantsProduct = bottomWearOverride !== null ? bottomWearOverride : autoIsPantsProduct;

  const computedDresscode = useMemo(() => {
    for (const v of prodVariants) {
      if (v.sku) {
        const parts = v.sku.split('-');
        if (parts.length >= 4) {
          return parts[2];
        }
      }
    }
    if (editingProduct && editingProduct.product_variants) {
      for (const v of editingProduct.product_variants) {
        if (v.sku) {
          const parts = v.sku.split('-');
          if (parts.length >= 4) {
            return parts[2];
          }
        }
      }
    }
    const catNameStr = newParentCatName.trim() || categories.find(c => c.id === selectedParentCatId)?.name || '';
    const catCode = getCategoryCode(catNameStr);
    return getNextDresscode(catCode);
  }, [prodVariants, editingProduct, newParentCatName, selectedParentCatId, categories, products]);

  const computedSku = useMemo(() => {
    const catNameStr = newParentCatName.trim() || categories.find(c => c.id === selectedParentCatId)?.name || '';
    const catCode = getCategoryCode(catNameStr);
    const colorCode = varColor.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return colorCode
      ? `ZP-${catCode}-${computedDresscode}-${varSize}-${colorCode}`
      : `ZP-${catCode}-${computedDresscode}-${varSize}`;
  }, [selectedParentCatId, newParentCatName, categories, computedDresscode, varSize, varColor]);

  // Adjust default variant size when category switches between pants and other clothing
  useEffect(() => {
    if (isPantsProduct) {
      if (!['26', '28', '30', '32', '34', '36', '38', '40', '42', 'Free Size', 'FREE SIZE', 'FS'].includes(varSize)) {
        setVarSize('30');
      }
    } else {
      if (!['XS', 'S', 'M', 'L', 'XL', '2XL', 'XXL', '3XL', 'Free Size', 'FREE SIZE', 'FS'].includes(varSize)) {
        setVarSize('M');
      }
    }
  }, [isPantsProduct, varSize]);

  const handleSlideDrag = (e: React.MouseEvent<HTMLDivElement>, index: number) => {
    if (activeDragSlideIdx !== index) return;
    const ref = slideContainerRefs.current[index];
    if (!ref) return;
    const rect = ref.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const posX = Math.max(0, Math.min(100, Math.round(x)));
    const posY = Math.max(0, Math.min(100, Math.round(y)));
    const pos = `${posX}% ${posY}%`;
    setHeroSlidesList(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], position: pos };
      return copy;
    });
    if (index === 0) setHeroImagePosition(pos);
    if (index === 1) setHeroImagePosition2(pos);
  };

  const handleSlideTouchDrag = (e: React.TouchEvent<HTMLDivElement>, index: number) => {
    const ref = slideContainerRefs.current[index];
    if (!ref) return;
    const touch = e.touches[0];
    const rect = ref.getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * 100;
    const y = ((touch.clientY - rect.top) / rect.height) * 100;
    const posX = Math.max(0, Math.min(100, Math.round(x)));
    const posY = Math.max(0, Math.min(100, Math.round(y)));
    const pos = `${posX}% ${posY}%`;
    setHeroSlidesList(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], position: pos };
      return copy;
    });
    if (index === 0) setHeroImagePosition(pos);
    if (index === 1) setHeroImagePosition2(pos);
  };

  const handleAddSlide = () => {
    setHeroSlidesList(prev => [
      ...prev,
      {
        id: `slide-${Date.now()}`,
        url: '',
        position: 'center',
        alt: `Zenphire Slide ${prev.length + 1}`,
      }
    ]);
  };

  const handleDeleteSlide = (index: number) => {
    const slide = heroSlidesList[index];
    if (slide?.url) deleteOldStorageAsset(slide.url);
    setHeroSlidesList(prev => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        return [{ id: 'slide-1', url: '', position: 'center', alt: 'Zenphire Slide 1' }];
      }
      return next;
    });
  };

  const handleMoveSlide = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= heroSlidesList.length) return;
    setHeroSlidesList(prev => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleSlideImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, slideIdx: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlideIdx(slideIdx);
    const oldUrl = heroSlidesList[slideIdx]?.url;
    try {
      const { blob: compressedBlob, dataUrl: compressedDataUrl } = await compressImage(file, 1920, 1920, 0.85);
      const fileExt = file.name.split('.').pop() || 'jpg';
      const fileName = `hero-slide-${slideIdx + 1}-${Date.now()}.${fileExt}`;
      const filePath = `banners/${fileName}`;

      let publicUrl = '';
      try {
        const { error: uploadError } = await supabase.storage
          .from('homepage-assets')
          .upload(filePath, compressedBlob, { cacheControl: '3600', upsert: true });

        if (!uploadError) {
          const { data } = supabase.storage.from('homepage-assets').getPublicUrl(filePath);
          publicUrl = data.publicUrl;
        } else {
          const { error: uploadError2 } = await supabase.storage
            .from('product-images')
            .upload(filePath, compressedBlob, { cacheControl: '3600', upsert: true });
          if (!uploadError2) {
            const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
            publicUrl = data.publicUrl;
          }
        }
      } catch (storageErr) {
        console.warn('Storage upload error:', storageErr);
      }

      const finalUrl = publicUrl || compressedDataUrl;
      if (publicUrl && oldUrl && oldUrl !== publicUrl) {
        deleteOldStorageAsset(oldUrl);
      }

      setHeroSlidesList(prev => {
        const copy = [...prev];
        copy[slideIdx] = { ...copy[slideIdx], url: finalUrl };
        
        // Auto-save to DB instantly
        if (publicUrl) {
          const validSlides = copy.filter(s => s.url && s.url.trim());
          const combinedHeroUrl = validSlides.map(s => s.url.trim()).join(':::') || null;
          const combinedHeroPos = validSlides.map(s => s.position || 'center').join(':::') || 'center';
          supabase.from('homepage_config' as any).update({
            hero_slides: validSlides.length > 0 ? validSlides : copy,
            hero_image_url: combinedHeroUrl,
            hero_image_position: combinedHeroPos
          }).eq('id', 'global').then();
        }

        return copy;
      });
      if (slideIdx === 0) setHeroImageUrl(finalUrl);
      if (slideIdx === 1) setHeroImageUrl2(finalUrl);

      triggerNotification(`Slide ${slideIdx + 1} image uploaded! Click "Save Homepage Settings" to persist.`);
    } catch (err: any) {
      console.error('Error uploading slide image:', err);
      triggerNotification(err.message || 'Error uploading slide image', true);
    } finally {
      setUploadingSlideIdx(null);
      e.target.value = '';
    }
  };

  const handleEditDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!theEditDragActive || !editContainerRef.current) return;
    const rect = editContainerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const posX = Math.max(0, Math.min(100, Math.round(x)));
    const posY = Math.max(0, Math.min(100, Math.round(y)));
    setTheEditImagePosition(`${posX}% ${posY}%`);
  };

  const handleEditTouchDrag = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!editContainerRef.current) return;
    const touch = e.touches[0];
    const rect = editContainerRef.current.getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * 100;
    const y = ((touch.clientY - rect.top) / rect.height) * 100;
    const posX = Math.max(0, Math.min(100, Math.round(x)));
    const posY = Math.max(0, Math.min(100, Math.round(y)));
    setTheEditImagePosition(`${posX}% ${posY}%`);
  };

  // Save Homepage Settings
  const handleSaveHomepage = async () => {
    setIsSavingHomepage(true);
    const validSlides = heroSlidesList.filter(s => s.url && s.url.trim());
    const combinedHeroUrl = validSlides.map(s => s.url.trim()).join(':::') || (heroImageUrl.trim() || null);
    const combinedHeroPos = validSlides.map(s => s.position || 'center').join(':::') || heroImagePosition;
    const slide2Url = validSlides[1]?.url?.trim() || heroImageUrl2.trim() || null;
    const slide2Pos = validSlides[1]?.position || heroImagePosition2 || 'center';

    const configPayload: any = {
      id: 'global',
      hero_slides: validSlides.length > 0 ? validSlides : heroSlidesList,
      hero_image_url: combinedHeroUrl,
      hero_image_position: combinedHeroPos,
      hero_image_url_2: slide2Url,
      hero_image_position_2: slide2Pos,
      the_edit_image_url: theEditImageUrl.trim() || null,
      the_edit_image_position: theEditImagePosition,
      best_sellers_ids: bestSellersIds,
      new_arrivals_ids: newArrivalsIds,
      men_collection_image_url: menImageUrl.trim() || null,
      women_collection_image_url: womenImageUrl.trim() || null,
      unisex_collection_image_url: unisexImageUrl.trim() || null,
      shirt_category_image_url: shirtImageUrl.trim() || null,
      tshirt_category_image_url: tshirtImageUrl.trim() || null,
      coords_category_image_url: coordsImageUrl.trim() || null,
      pants_category_image_url: pantsImageUrl.trim() || null,
      updated_at: new Date().toISOString()
    };
    try {
      const { error } = await supabase
        .from('homepage_config' as any)
        .upsert(configPayload);

      if (error) {
        console.warn('Full homepage upsert fallback to core columns:', error);
        // Fallback with core columns in case new columns are not yet added in Supabase schema
        const corePayload = {
          id: 'global',
          hero_image_url: combinedHeroUrl,
          hero_image_position: combinedHeroPos,
          the_edit_image_url: theEditImageUrl.trim() || null,
          the_edit_image_position: theEditImagePosition,
          best_sellers_ids: bestSellersIds,
          new_arrivals_ids: newArrivalsIds,
          men_collection_image_url: menImageUrl.trim() || null,
          women_collection_image_url: womenImageUrl.trim() || null,
          unisex_collection_image_url: unisexImageUrl.trim() || null,
          updated_at: new Date().toISOString()
        };
        const fallbackRes = await supabase
          .from('homepage_config' as any)
          .upsert(corePayload);
        if (fallbackRes.error) {
          throw fallbackRes.error;
        }
        triggerNotification('Homepage configuration saved successfully!');
      } else {
        triggerNotification('Homepage configuration saved successfully!');
      }

      dataCache.set('homepage_config', configPayload);
      try {
        localStorage.setItem('zenphire_homepage_config', JSON.stringify(configPayload));
      } catch (e) {}
    } catch (err: any) {
      console.error('Error saving homepage config:', err);
      triggerNotification(err.message || 'Failed to save homepage settings.', true);
    } finally {
      setIsSavingHomepage(false);
    }
  };

  const triggerNotification = (msg: string, isError = false) => {
    const id = ++toastCounter.current;
    setToasts(prev => [...prev, { id, msg, isError }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Helper to generate slug
  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  // Helper to ensure category slug is unique in DB
  const getUniqueCategorySlug = async (baseSlug: string, excludeId?: string, parentId?: string | null): Promise<string> => {
    let cleanBase = generateSlug(baseSlug);
    if (!cleanBase) cleanBase = 'category';

    let slugCandidate = cleanBase;

    // If subcategory has a parent, try prefixing parent's slug if baseSlug doesn't already contain it
    if (parentId) {
      const parentObj = categories.find(c => c.id === parentId);
      if (parentObj?.slug && !slugCandidate.startsWith(parentObj.slug)) {
        slugCandidate = `${parentObj.slug}-${slugCandidate}`;
      }
    }

    let testSlug = slugCandidate;
    let counter = 1;

    while (counter < 100) {
      // 1. Check in client memory state
      const memoryMatch = categories.find(c => c.slug.toLowerCase() === testSlug.toLowerCase() && c.id !== excludeId);
      if (memoryMatch) {
        testSlug = `${slugCandidate}-${counter}`;
        counter++;
        continue;
      }

      // 2. Check directly in Supabase DB
      const { data, error } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', testSlug)
        .maybeSingle();

      if (error) {
        console.warn('Error checking category slug uniqueness in DB:', error);
        break;
      }

      if (!data || data.id === excludeId) {
        return testSlug;
      }

      testSlug = `${slugCandidate}-${counter}`;
      counter++;
    }

    return `${slugCandidate}-${Date.now().toString(36)}`;
  };

  // Open Edit Product form
  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setBottomWearOverride(null);
    setProdName(prod.name);
    setProdSlug(prod.slug);
    setProdPrice(prod.base_price.toString());
    setProdDesc(prod.description || '');
    setProdActive(prod.is_active);
    setProdSizeGuideType(prod.size_guide_type || 'category');
    setProdCustomSizeGuide(prod.custom_size_guide_html || '');
    setProdImages(prod.product_images || []);
    setProdVariants(sortVariants(prod.product_variants || []));

    const existingOcc = occasionProducts.find(op => op.product_id === prod.id);
    setProdOccasion(existingOcc ? existingOcc.occasion : '');

    // Parse Size Guide
    const sgVal = prod.custom_size_guide_html || '';
    if (sgVal.startsWith('SIZE_GUIDE_IMG::')) {
      const parts = sgVal.split('::');
      const imgUrl = parts[1] || '';
      const name = parts[2] || '';
      const matched = sizeGuideTemplates.find(t => t.image_url === imgUrl);
      if (matched) {
        setSizeGuideMode('template');
        setSelectedTemplateId(matched.id);
      } else {
        setSizeGuideMode('new');
        setNewSizeGuideName(name);
        setNewSizeGuideImageUrl(imgUrl);
      }
    } else if (sgVal.trim()) {
      setSizeGuideMode('legacy');
    } else {
      setSizeGuideMode('template');
      setSelectedTemplateId('');
    }

    // Wizard setup: resolve main & sub-category from prod.category_id
    const productCategoryObj = categories.find(c => c.id === prod.category_id);
    if (productCategoryObj) {
      if (productCategoryObj.parent_category_id) {
        setSelectedParentCatId(productCategoryObj.parent_category_id);
        setSelectedGender(productCategoryObj.name as any);
      } else {
        setSelectedParentCatId(productCategoryObj.id);
        setSelectedGender('');
      }
    } else {
      setSelectedParentCatId('');
      setSelectedGender('');
    }
    setNewParentCatName('');
    setWizardStep(3); // Start directly at step 3 when editing
    setIsProductModalOpen(true);
    // Load filters scoped to this product's category and gender
    const parentId = productCategoryObj?.parent_category_id
      ? productCategoryObj.parent_category_id
      : productCategoryObj?.id || '';
    const prodGender = productCategoryObj?.parent_category_id ? productCategoryObj.name : selectedGender;
    fetchScopedFilters(parentId, prodGender);
    loadProductFilterValues(prod.id);
  };

  // Open Add Product form
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setBottomWearOverride(null);
    setProdName('');
    setProdSlug('');
    setProdPrice('');
    setProdDesc('');
    setProdActive(true);
    setProdSizeGuideType('category');
    setProdCustomSizeGuide('');
    setProdImages([]);
    setProdVariants([]);
    setProdOccasion('');

    setSizeGuideMode('template');
    setSelectedTemplateId('');
    setNewSizeGuideName('');
    setNewSizeGuideImageUrl('');

    // Wizard resets
    setWizardStep(1);
    setSelectedParentCatId('');
    setSelectedGender('');
    setNewParentCatName('');
    setScopedFilters([]);
    setProdFilterValues({});
    setIsProductModalOpen(true);
  };



  // Delete image from list inside modal
  const handleDeleteImage = (index: number) => {
    const target = prodImages[index];
    if (target?.url) {
      deleteOldStorageAsset(target.url);
    }
    const updated = prodImages.filter((_, i) => i !== index);
    setProdImages(updated);
  };

  // Add variant inside modal
  const handleAddVariant = () => {
    const qty = parseInt(varStock);
    const targetSku = computedSku.trim();
    if (!targetSku) {
      alert('SKU generation failed. Please specify category details.');
      return;
    }
    if (prodVariants.some(v => v.sku === targetSku)) {
      alert(`Variant SKU "${targetSku}" already exists in the ledger.`);
      return;
    }
    const newVar: ProductVariant = {
      size: varSize,
      color: varColor,
      stock_qty: isNaN(qty) ? 0 : qty,
      sku: targetSku
    };
    setProdVariants(sortVariants([...prodVariants, newVar]));
  };

  // Delete variant from list inside modal
  const handleDeleteVariant = (index: number) => {
    const updated = prodVariants.filter((_, i) => i !== index);
    setProdVariants(updated);
  };

  // Save Product Submit (Add / Edit)
  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodPrice.trim()) {
      triggerNotification('Product Name and Price are required', true);
      return;
    }
    if (isSavingProduct) return; // Prevent double-submit

    setIsSavingProduct(true);
    try {
      let finalCategoryId: string | null = null;

      // 1. Resolve Category ID from wizard selections
      if (newParentCatName.trim()) {
        const parentSlug = generateSlug(newParentCatName);
        let parentId: string | null = null;

        // Check memory or DB for existing parent with same slug
        const existingParentMem = categories.find(c => c.slug.toLowerCase() === parentSlug.toLowerCase());
        if (existingParentMem) {
          parentId = existingParentMem.id;
        } else {
          const { data: dbParent } = await supabase
            .from('categories')
            .select('id')
            .eq('slug', parentSlug)
            .maybeSingle();

          if (dbParent) {
            parentId = dbParent.id;
          } else {
            const safeParentSlug = await getUniqueCategorySlug(parentSlug);
            const { data: newParent, error: parentErr } = await supabase
              .from('categories')
              .insert({
                name: newParentCatName.trim().toUpperCase(),
                slug: safeParentSlug,
                parent_category_id: null
              })
              .select()
              .single();
            if (parentErr) throw parentErr;
            parentId = newParent.id;
            dataCache.delete('categories');
            dataCache.invalidate('categories');
          }
        }

        if (selectedGender && parentId) {
          const childSlug = `${parentSlug}-${selectedGender.toLowerCase()}`;
          const existingChildMem = categories.find(c => c.slug.toLowerCase() === childSlug.toLowerCase());
          if (existingChildMem) {
            finalCategoryId = existingChildMem.id;
          } else {
            const { data: dbChild } = await supabase
              .from('categories')
              .select('id')
              .eq('slug', childSlug)
              .maybeSingle();

            if (dbChild) {
              finalCategoryId = dbChild.id;
            } else {
              const safeChildSlug = await getUniqueCategorySlug(childSlug, undefined, parentId);
              const { data: newChild, error: childErr } = await supabase
                .from('categories')
                .insert({
                  name: selectedGender,
                  slug: safeChildSlug,
                  parent_category_id: parentId
                })
                .select()
                .single();
              if (childErr) throw childErr;
              finalCategoryId = newChild.id;
            }
          }
        } else {
          finalCategoryId = parentId || null;
        }
      } else if (selectedParentCatId) {
        const parentCatObj = categories.find(c => c.id === selectedParentCatId);
        if (parentCatObj) {
          if (selectedGender) {
            const childSlug = `${parentCatObj.slug}-${selectedGender.toLowerCase()}`;
            const existingChildMem = categories.find(c => c.slug.toLowerCase() === childSlug.toLowerCase());
            if (existingChildMem) {
              finalCategoryId = existingChildMem.id;
            } else {
              const { data: dbChild } = await supabase
                .from('categories')
                .select('id')
                .eq('slug', childSlug)
                .maybeSingle();

              if (dbChild) {
                finalCategoryId = dbChild.id;
              } else {
                const safeChildSlug = await getUniqueCategorySlug(childSlug, undefined, parentCatObj.id);
                const { data: newChild, error: childErr } = await supabase
                  .from('categories')
                  .insert({
                    name: selectedGender,
                    slug: safeChildSlug,
                    parent_category_id: parentCatObj.id
                  })
                  .select()
                  .single();
                if (childErr) throw childErr;
                finalCategoryId = newChild.id;
              }
            }
          } else {
            finalCategoryId = parentCatObj.id;
          }
        }
      }

      // Compute Size Guide output
      let computedSizeGuideHtml: string | null = null;
      if (sizeGuideMode === 'template' && selectedTemplateId) {
        const sg = sizeGuideTemplates.find(t => t.id === selectedTemplateId);
        if (sg) {
          computedSizeGuideHtml = `SIZE_GUIDE_IMG::${sg.image_url}::${sg.name}`;
        }
      } else if (sizeGuideMode === 'new' && newSizeGuideImageUrl) {
        const name = newSizeGuideName.trim() || 'Size Guide';
        computedSizeGuideHtml = `SIZE_GUIDE_IMG::${newSizeGuideImageUrl}::${name}`;

        const newTemplate: SizeGuideTemplate = {
          id: `sg-${Date.now()}`,
          name: name,
          image_url: newSizeGuideImageUrl
        };

        try {
          const { data: insertedSg } = await supabase
            .from('size_guides' as any)
            .insert({ name: name, image_url: newSizeGuideImageUrl })
            .select()
            .single();
          if (insertedSg) {
            newTemplate.id = (insertedSg as any).id;
          }
        } catch (sgInsErr) {
          console.warn('Could not insert to size_guides table, saving locally:', sgInsErr);
        }

        setSizeGuideTemplates(prev => [newTemplate, ...prev.filter(t => t.image_url !== newSizeGuideImageUrl)]);
      } else if (sizeGuideMode === 'legacy' && prodCustomSizeGuide.trim()) {
        computedSizeGuideHtml = prodCustomSizeGuide.trim();
      }

      let productId: string = '';
      const payload = {
        name: prodName.trim(),
        slug: prodSlug.trim() || generateSlug(prodName),
        base_price: parseFloat(prodPrice),
        description: prodDesc.trim() || null,
        category_id: finalCategoryId,
        is_active: prodActive,
        size_guide_type: computedSizeGuideHtml ? 'custom' : prodSizeGuideType || 'category',
        custom_size_guide_html: computedSizeGuideHtml
      };

      if (editingProduct) {
        productId = editingProduct.id;
        // 1. Update Product core details
        const { error: updateErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', productId);
        if (updateErr) throw new Error(`Failed to update product: ${updateErr.message}`);

        // 1.5. Fetch existing images to delete the removed ones from storage
        const { data: existingImages } = await supabase
          .from('product_images')
          .select('url')
          .eq('product_id', productId);
        
        if (existingImages) {
          const newImageUrls = prodImages.map(img => img.url);
          const imagesToDelete = existingImages.filter(img => !newImageUrls.includes(img.url));
          for (const img of imagesToDelete) {
            await deleteStorageImage(img.url);
          }
        }

        // 2. Delete existing images from DB (with error check)
        const { error: delImgErr } = await supabase
          .from('product_images')
          .delete()
          .eq('product_id', productId);
        if (delImgErr) throw new Error(`Failed to clear old images: ${delImgErr.message}`);

        // 3. Delete existing variants (with error check)
        const { error: delVarErr } = await supabase
          .from('product_variants')
          .delete()
          .eq('product_id', productId);
        if (delVarErr) throw new Error(`Failed to clear old variants: ${delVarErr.message}`);
      } else {
        // Insert new Product
        const { data, error: insertErr } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single();
        if (insertErr) throw new Error(`Failed to create product: ${insertErr.message}`);
        productId = data.id;
      }

      // 4. Insert Images (non-critical — warn but don't fail)
      if (prodImages.length > 0) {
        const imagesInsert = prodImages.map((img, idx) => ({
          product_id: productId,
          url: img.url,
          sort_order: idx
        }));
        const { error: imgInsertErr } = await supabase.from('product_images').insert(imagesInsert);
        if (imgInsertErr) {
          console.warn('Images could not be saved (non-critical):', imgInsertErr.message);
          triggerNotification(`Product saved, but images failed to save: ${imgInsertErr.message}`, true);
        }
      }

      // 5. Insert Variants (Auto-generate standard S, M, L, XL with 50 stock if none explicitly specified)
      const variantsToSave = prodVariants.length > 0
        ? prodVariants
        : [
            { size: 'S', color: 'Default', stock_qty: 50, sku: `${payload.slug}-S` },
            { size: 'M', color: 'Default', stock_qty: 50, sku: `${payload.slug}-M` },
            { size: 'L', color: 'Default', stock_qty: 50, sku: `${payload.slug}-L` },
            { size: 'XL', color: 'Default', stock_qty: 50, sku: `${payload.slug}-XL` }
          ];

      const variantsInsert = variantsToSave.map((v) => ({
        product_id: productId,
        size: v.size,
        color: v.color,
        stock_qty: v.stock_qty,
        sku: v.sku
      }));
      const { error: varInsertErr } = await supabase.from('product_variants').insert(variantsInsert);
      if (varInsertErr) throw new Error(`Failed to save variants: ${varInsertErr.message}`);

      // 6. Sync Occasion mapping
      try {
        await supabase
          .from('occasion_products' as any)
          .delete()
          .eq('product_id', productId);

        if (prodOccasion) {
          await supabase
            .from('occasion_products' as any)
            .insert({
              product_id: productId,
              occasion: prodOccasion
            });
        }
      } catch (occSyncErr: any) {
        console.warn('Occasion sync non-critical warning:', occSyncErr);
      }

      // 7. Sync Filter values
      await saveProductFilterValues(productId);

      setIsProductModalOpen(false);
      triggerNotification(`✅ Product "${prodName}" saved successfully!`);
      fetchData(); // Refresh using split-query approach (resilient)
    } catch (err: any) {
      console.error('Error saving product:', err);
      triggerNotification(err.message || 'Error occurred while saving product', true);
    } finally {
      setIsSavingProduct(false);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product? All variants and images will be lost.')) return;
    try {
      // 1. Fetch images to delete from storage
      const { data: existingImages } = await supabase
        .from('product_images')
        .select('url')
        .eq('product_id', id);

      if (existingImages) {
        for (const img of existingImages) {
          await deleteStorageImage(img.url);
        }
      }

      // 2. Delete product from DB
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      triggerNotification('Product deleted successfully');
      fetchData();
    } catch (err: any) {
      triggerNotification(err.message || 'Error deleting product', true);
    }
  };

  // Open Edit Category
  const handleOpenEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatParent(cat.parent_category_id || '');
    setCatSizeGuide(cat.size_guide_html || '');
    setCatImageUrl(cat.image_url || '');
    setIsCategoryModalOpen(true);
  };

  // Open Add Category
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCatName('');
    setCatSlug('');
    setCatParent('');
    setCatSizeGuide('');
    setCatImageUrl('');
    setIsCategoryModalOpen(true);
  };

  // Save Category Submit (Add / Edit)
  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      triggerNotification('Category Name is required', true);
      return;
    }

    try {
      const rawSlug = catSlug.trim() || generateSlug(catName);
      const safeSlug = await getUniqueCategorySlug(rawSlug, editingCategory?.id, catParent || null);

      const payload = {
        name: catName.trim(),
        slug: safeSlug,
        parent_category_id: catParent || null,
        size_guide_html: catSizeGuide.trim() || null,
        image_url: catImageUrl.trim() || null
      };

      if (editingCategory) {
        const { error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingCategory.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('categories')
          .insert(payload);
        if (error) throw error;
      }

      dataCache.delete('categories');
      dataCache.invalidate('categories');

      setIsCategoryModalOpen(false);
      if (safeSlug !== rawSlug && !editingCategory) {
        triggerNotification(`Category "${catName}" saved with unique slug "${safeSlug}"`);
      } else {
        triggerNotification(`Category "${catName}" saved successfully`);
      }
      fetchData();
    } catch (err: any) {
      if (err.message?.includes('categories_slug_key')) {
        triggerNotification('A category with this slug already exists. Please choose a different slug.', true);
      } else {
        triggerNotification(err.message || 'Error occurred saving category', true);
      }
    }
  };

  // Delete Category
  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      const categoryToDelete = categories.find(c => c.id === id);
      
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;

      if (categoryToDelete?.image_url) {
        await deleteOldStorageAsset(categoryToDelete.image_url);
      }

      dataCache.delete('categories');
      dataCache.invalidate('categories');
      triggerNotification('Category deleted successfully');
      fetchData();
    } catch (err: any) {
      triggerNotification(err.message || 'Error deleting category', true);
    }
  };

  // Quick-add stock to a single variant (ADDITIVE — never overwrites)
  const handleQuickAddStock = async (variantId: string, productName: string, _currentQty: number) => {
    const rawVal = quickAddStock[variantId];
    const addQty = parseInt(rawVal || '0', 10);
    if (!addQty || addQty <= 0) {
      triggerNotification('Enter a quantity greater than 0 to add.', true);
      return;
    }

    setQuickAddSaving(prev => ({ ...prev, [variantId]: true }));
    try {
      // Use atomic DB function — adds to existing stock, not overwrites
      const { data: newQty, error } = await supabase.rpc('increment_stock', {
        p_variant_id: variantId,
        p_qty: addQty
      });
      if (error) throw error;

      triggerNotification(`+${addQty} units added to ${productName}. New stock: ${newQty}`);

      // Update local state immediately — no full fetch needed
      setProducts(prev => prev.map(p => ({
        ...p,
        product_variants: p.product_variants.map(v =>
          v.id === variantId ? { ...v, stock_qty: newQty as number } : v
        )
      })));

      // Update low stock count
      const newLowCount = products
        .flatMap(p => p.product_variants)
        .filter(v => (v.id === variantId ? (newQty as number) : v.stock_qty) < 10)
        .length;
      setLowStockCount(newLowCount);

      // Clear the quick-add input for this variant
      setQuickAddStock(prev => { const n = { ...prev }; delete n[variantId]; return n; });
    } catch (err: any) {
      triggerNotification(err.message || 'Failed to add stock.', true);
    } finally {
      setQuickAddSaving(prev => ({ ...prev, [variantId]: false }));
    }
  };

  // Save Stock inline update
  const handleInlineStockSave = async (variantId: string, originalQty: number) => {
    const val = inlineEditStock[variantId];
    if (val === undefined || val === originalQty) return;

    setSavingStockIds(prev => ({ ...prev, [variantId]: true }));
    try {
      const { error } = await supabase
        .from('product_variants')
        .update({ stock_qty: val })
        .eq('id', variantId);
      if (error) throw error;

      triggerNotification('Stock level updated successfully');

      // Update local state locally to avoid full fetch
      setProducts(prevProducts => {
        return prevProducts.map(p => ({
          ...p,
          product_variants: p.product_variants.map(v =>
            v.id === variantId ? { ...v, stock_qty: val } : v
          )
        }));
      });

      // Clear inline edit state for this variant
      setInlineEditStock(prev => {
        const next = { ...prev };
        delete next[variantId];
        return next;
      });
    } catch (err: any) {
      triggerNotification(err.message || 'Failed to save variant stock', true);
    } finally {
      setSavingStockIds(prev => ({ ...prev, [variantId]: false }));
    }
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.product_variants.some(v => v.sku.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchSearch;
    });
  }, [products, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:py-16 font-sans antialiased text-slate-800">

      {/* ── Premium Toast Notification Stack (fixed bottom-right) ── */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 60, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              className={`pointer-events-auto relative flex items-start gap-3 min-w-[280px] max-w-sm px-4 py-3.5 shadow-2xl border overflow-hidden ${
                toast.isError
                  ? 'bg-white border-red-200 text-red-700'
                  : 'bg-white border-emerald-200 text-emerald-800'
              }`}
            >
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${toast.isError ? 'bg-red-500' : 'bg-emerald-500'}`} />
              <div className={`mt-0.5 flex-shrink-0 rounded-full p-1 ${toast.isError ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                {toast.isError ? <AlertTriangle size={13} strokeWidth={2.5} /> : <Check size={13} strokeWidth={2.5} />}
              </div>
              <p className="text-[11px] font-semibold leading-snug flex-1 pr-1">{toast.msg}</p>
              <button
                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                className={`flex-shrink-0 mt-0.5 rounded-full p-0.5 transition-colors cursor-pointer ${toast.isError ? 'hover:bg-red-50 text-red-400' : 'hover:bg-emerald-50 text-emerald-400'}`}
              >
                <X size={12} />
              </button>
              <div className={`absolute bottom-0 left-0 right-0 h-[2px] ${toast.isError ? 'bg-red-100' : 'bg-emerald-100'}`}>
                <div className={`h-full ${toast.isError ? 'bg-red-400' : 'bg-emerald-400'} animate-[progress_4s_linear_forwards]`} style={{ transformOrigin: 'left' }} />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* ══════════════ ADMIN SHELL ══════════════ */}
      <div className="border border-border/80 bg-white shadow-[0_1px_16px_rgba(0,0,0,0.06)] mb-8">

        {/* ── Header bar ── */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-accent flex items-center justify-center flex-shrink-0">
              <Settings2 size={15} className="text-white" />
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-[0.18em] text-text-secondary/70 font-black">Admin Console</p>
              <h1 className="text-base md:text-lg font-heading font-black uppercase tracking-wide text-text-primary leading-tight">
                Store Management
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Customer Orders — always-visible priority CTA */}
            <button
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest transition-all cursor-pointer border ${
                activeTab === 'orders'
                  ? 'bg-accent text-white border-accent shadow-md'
                  : 'bg-white text-text-primary border-border hover:border-accent/70 hover:bg-bg-subtle'
              }`}
            >
              <ShoppingCart size={12} />
              Orders
              <span className={`inline-flex items-center justify-center h-4 min-w-[16px] px-1 text-[9px] font-black rounded-sm ${
                activeTab === 'orders' ? 'bg-white/25 text-white' : 'bg-accent text-white'
              }`}>
                {recentOrders.length}
              </span>
            </button>

            <button
              onClick={fetchData}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 border border-border bg-white text-text-secondary px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest hover:text-text-primary hover:bg-bg-subtle transition-all disabled:opacity-40"
            >
              <RefreshCw size={12} className={loadingData ? 'animate-spin' : ''} />
              Sync
            </button>
          </div>
        </div>

        {/* ── Desktop Nav Bar ── */}
        <div className="hidden md:flex items-stretch overflow-x-auto">

          {/* Group 1: Core */}
          {([
            { key: 'homepage',  label: 'Homepage',         Icon: LayoutDashboard },
            { key: 'products',  label: 'Product Catalog',  Icon: ShoppingBag,    badge: products.length },
            { key: 'coupons',   label: 'Coupons',          Icon: Tag,            badge: coupons.length },
            { key: 'overview',  label: 'Analytics',        Icon: BarChart2 },
          ] as { key: typeof activeTab; label: string; Icon: any; badge?: number }[]).map(({ key, label, Icon, badge }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`group relative flex items-center gap-2 px-5 py-4 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap transition-all duration-150 flex-shrink-0 border-b-2 ${
                activeTab === key
                  ? 'border-accent text-text-primary bg-bg-subtle'
                  : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-subtle/60'
              }`}
            >
              <Icon size={14} strokeWidth={activeTab === key ? 2.5 : 2} className="flex-shrink-0" />
              {label}
              {badge !== undefined && (
                <span className={`inline-flex items-center justify-center h-4 min-w-[18px] px-1.5 text-[9px] font-black rounded-sm ${
                  activeTab === key ? 'bg-accent text-white' : 'bg-border text-text-secondary'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          ))}

          {/* Divider */}
          <div className="w-px my-3 bg-border/70 flex-shrink-0" />

          {/* Group 2: Operations */}
          {([
            { key: 'categories', label: 'Categories',  Icon: Layers },
            { key: 'inventory',  label: 'Inventory',   Icon: ClipboardList },
            { key: 'occasions',  label: 'Occasions',   Icon: Sparkles },
            { key: 'filters',    label: 'Filters',     Icon: SlidersHorizontal, badge: productFilters.length },
            { key: 'couriers',   label: 'Couriers',    Icon: Truck, badge: courierPartners.length },
          ] as { key: typeof activeTab; label: string; Icon: any; badge?: number }[]).map(({ key, label, Icon, badge }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`group relative flex items-center gap-2 px-4 py-4 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap transition-all duration-150 flex-shrink-0 border-b-2 ${
                activeTab === key
                  ? 'border-accent text-text-primary bg-bg-subtle'
                  : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-subtle/60'
              }`}
            >
              <Icon size={14} strokeWidth={activeTab === key ? 2.5 : 2} className="flex-shrink-0" />
              {label}
              {badge !== undefined && (
                <span className={`inline-flex items-center justify-center h-4 min-w-[18px] px-1.5 text-[9px] font-black rounded-sm ${
                  activeTab === key ? 'bg-accent text-white' : 'bg-border text-text-secondary'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          ))}

        </div>

        {/* ── Mobile Dropdown ── */}
        <div className="md:hidden px-4 py-3">
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as any)}
            className="w-full px-3 py-2.5 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-wider focus:outline-none focus:border-accent appearance-none cursor-pointer"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', paddingRight: '36px' }}
          >
            <option value="homepage">Homepage Settings</option>
            <option value="products">Product Catalog ({products.length})</option>
            <option value="coupons">Coupons ({coupons.length})</option>
            <option value="overview">Analytics</option>
            <option value="orders">Customer Orders ({recentOrders.length})</option>
            <option value="categories">Categories</option>
            <option value="inventory">Inventory</option>
            <option value="occasions">Occasions</option>
            <option value="filters">Filters ({productFilters.length})</option>
            <option value="couriers">Couriers ({courierPartners.length})</option>
          </select>
        </div>

      </div>

      {/* TABS CONTAINER */}
      <div>

        {/* TAB 1: OVERVIEW STATISTICS */}
        {activeTab === 'overview' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Stat Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

              {/* Stat 1 */}
              <motion.div
                whileHover={{ y: -4 }}
                className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex items-center justify-between transition-all"
              >
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black">
                    Aggregated Revenue
                  </span>
                  <p className="text-2xl font-black text-text-primary mt-2">
                    ₹{revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="w-12 h-12 bg-bg-subtle flex items-center justify-center border border-border">
                  <DollarSign size={20} className="text-text-secondary stroke-[1.5]" />
                </div>
              </motion.div>

              {/* Stat 2 */}
              <motion.div
                whileHover={{ y: -4 }}
                className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex items-center justify-between transition-all"
              >
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black">
                    Transactions
                  </span>
                  <p className="text-2xl font-black text-text-primary mt-2">
                    {ordersCount} Orders
                  </p>
                  {ordersCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmInput('');
                        setIsDeleteAllOrdersModalOpen(true);
                      }}
                      className="text-[10px] text-rose-600 hover:text-rose-700 font-bold uppercase tracking-wider mt-2 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 size={11} /> Clear Test Orders
                    </button>
                  )}
                </div>
                <div className="w-12 h-12 bg-bg-subtle flex items-center justify-center border border-border">
                  <Activity size={20} className="text-text-secondary stroke-[1.5]" />
                </div>
              </motion.div>

              {/* Stat 3 */}
              <motion.div
                whileHover={{ y: -4 }}
                className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex items-center justify-between transition-all"
              >
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black">
                    Low Stock Alerts
                  </span>
                  <p className={`text-2xl font-black mt-2 ${lowStockCount > 0 ? 'text-sale' : 'text-text-primary'}`}>
                    {lowStockCount} Variants
                  </p>
                </div>
                <div className="w-12 h-12 bg-bg-subtle flex items-center justify-center border border-border">
                  <AlertTriangle size={20} className={lowStockCount > 0 ? 'text-sale' : 'text-text-secondary'} />
                </div>
              </motion.div>

              {/* Stat 4 */}
              <motion.div
                whileHover={{ y: -4 }}
                className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex items-center justify-between transition-all"
              >
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black">
                    Catalog Items
                  </span>
                  <p className="text-2xl font-black text-text-primary mt-2">
                    {productsCount} SKUs
                  </p>
                </div>
                <div className="w-12 h-12 bg-bg-subtle flex items-center justify-center border border-border">
                  <Package size={20} className="text-text-secondary stroke-[1.5]" />
                </div>
              </motion.div>
            </div>

            {/* Recents grids */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

              {/* Left Column: Recent orders */}
              <div className="lg:col-span-7 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary mb-4 pb-2 border-b border-border">
                  Recent Activity Logs
                </h3>
                {recentOrders.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No orders logs recorded in the system.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border text-[9px] uppercase tracking-wider text-text-secondary">
                          <th className="py-2.5">Order ID</th>
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5 text-right">Value</th>
                          <th className="py-2.5 pl-6">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {recentOrders.slice(0, 5).map((o) => (
                          <tr key={o.id} className="hover:bg-bg-subtle">
                            <td className="py-3 font-mono font-bold text-text-primary">{o.id.slice(0, 8)}...</td>
                            <td className="py-3 text-text-secondary">{new Date(o.created_at).toLocaleDateString()}</td>
                            <td className="py-3 text-right font-semibold text-text-primary">₹{Number(o.total).toLocaleString()}</td>
                            <td className="py-3 pl-6">
                              <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 border ${o.status === 'delivered'
                                ? 'bg-green-50 text-green-700 border-green-200'
                                : o.status === 'cancelled'
                                  ? 'bg-red-50 text-sale border-red-200'
                                  : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                                }`}>
                                {o.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Column: Low Stock warnings */}
              <div className="lg:col-span-5 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary mb-4 pb-2 border-b border-border flex items-center gap-1.5">
                  <AlertTriangle size={13} className="text-sale" /> Critical Stock Warning
                </h3>
                {products.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No inventory variants loaded.</p>
                ) : (
                  <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                    {products.flatMap(p =>
                      p.product_variants
                        .filter(v => v.stock_qty < 10)
                        .map(v => (
                          <div key={v.sku} className="flex justify-between items-center bg-bg-subtle p-3.5 border-l-2 border-sale shadow-xs">
                            <div>
                              <p className="text-xs text-text-primary font-bold uppercase tracking-wide">{p.name}</p>
                              <p className="text-[10px] text-text-secondary mt-0.5 font-mono">
                                SKU: {v.sku} │ Size: {v.size} │ Color: {v.color}
                              </p>
                            </div>
                            <span className="text-[10px] uppercase tracking-wider bg-sale/10 border border-sale text-sale font-black px-2 py-0.5">
                              {v.stock_qty} left
                            </span>
                          </div>
                        ))
                    ).slice(0, 5)}
                    {products.flatMap(p => p.product_variants.filter(v => v.stock_qty < 10)).length === 0 && (
                      <p className="text-xs text-green-700 font-semibold text-center py-6">All variant stock levels healthy.</p>
                    )}
                  </div>
                )}
              </div>

            </div>
          </motion.div>
        )}

        {/* TAB 2: PRODUCT CATALOG */}
        {activeTab === 'products' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Action panel */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
              <div className="relative flex-grow max-w-md">
                <Search size={14} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  placeholder="Search catalog by name, slug, or SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-border/80 bg-white text-xs focus:outline-none focus:border-accent shadow-xs"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleOpenAddProduct}
                  className="bg-accent text-white px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Plus size={14} /> Add SKU Product
                </button>
              </div>
            </div>

            {/* Products Table */}
            <div className="bg-white border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center text-xs text-text-secondary">
                  No products matched your search requirements.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-bg-subtle text-[9px] uppercase tracking-wider text-text-secondary">
                        <th className="py-3.5 pl-6">Details</th>
                        <th className="py-3.5">Category</th>
                        <th className="py-3.5">Price</th>
                        <th className="py-3.5">Images</th>
                        <th className="py-3.5">Stock</th>
                        <th className="py-3.5">Status</th>
                        <th className="py-3.5 pr-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredProducts.map((p: Product) => {
                        const totalStock = p.product_variants.reduce((sum: number, v: ProductVariant) => sum + v.stock_qty, 0);
                        const categoryName = categories.find(c => c.id === p.category_id)?.name || 'Unassigned';

                        return (
                          <tr key={p.id} className="hover:bg-bg-subtle">
                            <td className="py-4 pl-6">
                              <div className="font-bold text-text-primary text-xs uppercase tracking-wide">{p.name}</div>
                              <div className="text-[10px] text-text-secondary mt-0.5 font-mono">{p.slug}</div>
                            </td>
                            <td className="py-4 text-text-secondary uppercase tracking-wider font-semibold text-[10px]">
                              <div>{categoryName}</div>
                              {(() => {
                                const assignedOcc = occasionProducts.find(op => op.product_id === p.id);
                                if (!assignedOcc) return null;
                                return (
                                  <span className="inline-block text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5 mt-1 bg-accent/10 text-accent border border-accent/20">
                                    {assignedOcc.occasion}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="py-4 text-text-primary font-bold">
                              ₹{Number(p.base_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-4 text-text-secondary">
                              {p.product_images.length} images
                            </td>
                            <td className="py-4">
                              <span className={`font-semibold text-xs ${totalStock < 20 ? 'text-sale font-bold' : 'text-text-primary'}`}>
                                {totalStock} units
                              </span>
                            </td>
                            <td className="py-4">
                              <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 border ${p.is_active
                                ? 'bg-green-50 text-green-700 border-green-200'
                                : 'bg-red-50 text-sale border-red-200'
                                }`}>
                                {p.is_active ? 'Active' : 'Draft'}
                              </span>
                            </td>
                            <td className="py-4 pr-6 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => handleOpenEditProduct(p)}
                                  className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-accent transition-colors"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p.id)}
                                  className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-sale transition-colors"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 3: CATEGORIES & SIZING */}
        {activeTab === 'categories' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Categories table */}
            <div className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-border">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Sizing Categories Listing
                </h3>
                <button
                  onClick={handleOpenAddCategory}
                  className="bg-accent text-white px-3.5 py-1.5 text-[9px] font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm"
                >
                  New Category
                </button>
              </div>

              {categories.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-8">No categories defined in catalog.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[9px] uppercase tracking-wider text-text-secondary">
                        <th className="py-2.5 w-14">Cover</th>
                        <th className="py-2.5">Category Name</th>
                        <th className="py-2.5">Slug</th>
                        <th className="py-2.5">Placement</th>
                        <th className="py-2.5">Size Guide</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {categories.map((c) => {
                        const isTop = !c.parent_category_id;
                        const parentCat = categories.find(p => p.id === c.parent_category_id);
                        return (
                          <tr key={c.id} className="hover:bg-bg-subtle">
                            <td className="py-3">
                              {c.image_url ? (
                                <img src={c.image_url} alt={c.name} className="w-8 h-10 object-cover border border-border bg-bg-subtle" />
                              ) : (
                                <span className="text-[10px] text-text-secondary/70 italic">None</span>
                              )}
                            </td>
                            <td className="py-3 font-bold text-text-primary uppercase tracking-wide text-[11px]">{c.name}</td>
                            <td className="py-3 font-mono text-[10px] text-text-secondary">{c.slug}</td>
                            <td className="py-3 text-[10px]">
                              {isTop ? (
                                <span className="text-accent font-bold uppercase tracking-wider text-[8px] bg-accent/10 px-2 py-0.5 border border-accent/20 rounded">
                                  Top-Level (Home &amp; Filters)
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-text-secondary font-medium">Sub of {parentCat?.name || 'Category'}</span>
                                  {!['male', 'female', 'unisex'].includes(c.name.toLowerCase()) && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await supabase.from('categories').update({ parent_category_id: null }).eq('id', c.id);
                                        dataCache.delete('categories');
                                        dataCache.invalidate('categories');
                                        triggerNotification(`Promoted "${c.name}" to Top-Level Collection!`);
                                        fetchData();
                                      }}
                                      className="text-[9px] text-accent font-bold hover:underline cursor-pointer"
                                      title="Make this a top-level collection so it shows on Homepage and Filters"
                                    >
                                      Make Top-Level
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-3 text-[10px]">
                              {c.size_guide_html ? (
                                <span className="text-green-700 font-semibold flex items-center gap-1">
                                  <Check size={10} /> Configured
                                </span>
                              ) : (
                                <span className="text-text-secondary">None</span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => handleOpenEditCategory(c)}
                                  className="p-1 hover:bg-bg-subtle text-text-secondary hover:text-accent transition-colors"
                                  title="Edit Category & Cover Mockup"
                                >
                                  <Edit2 size={12} />
                                </button>
                                <button
                                  onClick={() => handleDeleteCategory(c.id)}
                                  className="p-1 hover:bg-bg-subtle text-text-secondary hover:text-sale transition-colors"
                                  title="Delete Category"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 4: INVENTORY STOCK LEDGER */}
        {activeTab === 'inventory' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Header controls: Search — bulk overwrite removed (too destructive) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="relative max-w-md flex-1">
                <Search size={14} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  placeholder="Search by SKU or product name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-border/80 bg-white text-xs focus:outline-none focus:border-accent shadow-xs"
                />
              </div>
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-sm text-[10px] text-emerald-800 font-semibold">
                <Package size={13} />
                Use <strong className="mx-1">+ Quick Add</strong> per row to add stock. Set exact value via inline edit.
              </div>
            </div>

            {/* Inventory table */}
            <div className="bg-white border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-bg-subtle text-[9px] uppercase tracking-wider text-text-secondary">
                      <th className="py-3.5 pl-6">Product / Variant</th>
                      <th className="py-3.5 font-mono">SKU</th>
                      <th className="py-3.5 w-36 text-center">Current Stock</th>
                      <th className="py-3.5 w-52">Set Exact</th>
                      <th className="py-3.5 w-52">+ Quick Add</th>
                      <th className="py-3.5 pr-6 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {products.flatMap(p =>
                      p.product_variants
                        .filter(v => {
                          const q = searchQuery.toLowerCase();
                          return p.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q);
                        })
                        .map(v => {
                          const varId = v.id || '';
                          const currentSetVal = inlineEditStock[varId] !== undefined
                            ? inlineEditStock[varId]
                            : v.stock_qty;
                          const isSaving = savingStockIds[varId];
                          const hasChanged = inlineEditStock[varId] !== undefined && inlineEditStock[varId] !== v.stock_qty;
                          const quickVal = quickAddStock[varId] || '';
                          const isQuickSaving = quickAddSaving[varId];

                          return (
                            <tr key={varId} className="hover:bg-bg-subtle/50 transition-colors">

                              {/* Product + Variant */}
                              <td className="py-4 pl-6">
                                <span className="font-bold text-text-primary text-xs block">{p.name}</span>
                                <span className="text-[10px] text-text-secondary uppercase tracking-wider">
                                  Size: {v.size} &bull; {v.color}
                                </span>
                              </td>

                              {/* SKU */}
                              <td className="py-4 font-mono text-[10px] text-text-primary">{v.sku}</td>

                              {/* Current Stock — large, clear */}
                              <td className="py-4 text-center">
                                <span className={`text-lg font-black tabular-nums ${
                                  v.stock_qty === 0
                                    ? 'text-sale'
                                    : v.stock_qty < 10
                                    ? 'text-yellow-600'
                                    : 'text-emerald-700'
                                }`}>
                                  {v.stock_qty}
                                </span>
                                <span className="text-[9px] text-text-secondary block">units</span>
                              </td>

                              {/* Set Exact (inline edit — absolute value) */}
                              <td className="py-4">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min="0"
                                    value={currentSetVal}
                                    title="Set exact stock count"
                                    onChange={(e) => {
                                      const n = parseInt(e.target.value);
                                      setInlineEditStock(prev => ({
                                        ...prev,
                                        [varId]: isNaN(n) ? 0 : n
                                      }));
                                    }}
                                    className="w-20 px-2 py-1.5 border border-border text-center text-xs focus:outline-none focus:border-accent rounded-sm"
                                  />
                                  {hasChanged && (
                                    <button
                                      disabled={isSaving}
                                      title={`Set stock to ${currentSetVal}`}
                                      onClick={() => handleInlineStockSave(varId, v.stock_qty)}
                                      className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-bold uppercase text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-sm transition-colors"
                                    >
                                      {isSaving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                                      Set
                                    </button>
                                  )}
                                </div>
                                {hasChanged && (
                                  <p className="text-[9px] text-text-secondary mt-1">
                                    {v.stock_qty} → {currentSetVal}
                                  </p>
                                )}
                              </td>

                              {/* Quick Add (additive — adds on top of existing) */}
                              <td className="py-4">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-text-secondary">+</span>
                                  <input
                                    type="number"
                                    min="1"
                                    value={quickVal}
                                    placeholder="e.g. 20"
                                    title="Units to add on top of current stock"
                                    onChange={(e) => {
                                      setQuickAddStock(prev => ({
                                        ...prev,
                                        [varId]: e.target.value
                                      }));
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleQuickAddStock(varId, p.name, v.stock_qty);
                                    }}
                                    className="w-20 px-2 py-1.5 border border-border text-center text-xs focus:outline-none focus:border-accent rounded-sm"
                                  />
                                  <button
                                    disabled={isQuickSaving || !quickVal || parseInt(quickVal) <= 0}
                                    onClick={() => handleQuickAddStock(varId, p.name, v.stock_qty)}
                                    title={`Add ${quickVal || '?'} units to current stock of ${v.stock_qty}`}
                                    className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-bold uppercase bg-accent text-white hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-sm transition-colors"
                                  >
                                    {isQuickSaving ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />}
                                    Add
                                  </button>
                                </div>
                                {quickVal && parseInt(quickVal) > 0 && (
                                  <p className="text-[9px] text-emerald-700 mt-1 font-medium">
                                    {v.stock_qty} + {quickVal} = {v.stock_qty + parseInt(quickVal)}
                                  </p>
                                )}
                              </td>

                              {/* Status badge */}
                              <td className="py-4 pr-6 text-right">
                                {v.stock_qty === 0 ? (
                                  <span className="text-[8px] font-black uppercase bg-sale/10 border border-sale text-sale px-2 py-0.5">
                                    Out Of Stock
                                  </span>
                                ) : v.stock_qty < 10 ? (
                                  <span className="text-[8px] font-black uppercase bg-yellow-50 border border-yellow-200 text-yellow-700 px-2 py-0.5">
                                    Low Inventory
                                  </span>
                                ) : (
                                  <span className="text-[8px] font-bold uppercase bg-green-50 border border-green-200 text-green-700 px-2 py-0.5">
                                    Healthy Stock
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                    )}
                    {products.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs text-text-secondary">
                          No product variants registered.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 5: CUSTOMER ORDERS */}
        {activeTab === 'orders' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Search & Action controls */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
              <div className="relative flex-grow max-w-md">
                <Search size={14} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  placeholder="Search orders by Order ID or customer name..."
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-border/80 bg-white text-xs focus:outline-none focus:border-accent shadow-xs"
                />
              </div>

              {recentOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmInput('');
                    setIsDeleteAllOrdersModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold uppercase tracking-wider transition-colors shadow-xs"
                >
                  <Trash2 size={13} className="stroke-[2.2]" />
                  <span>Delete Test Orders & Transactions ({recentOrders.length})</span>
                </button>
              )}
            </div>

            {/* Orders Table */}
            <div className="bg-white border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-bg-subtle text-[9px] uppercase tracking-wider text-text-secondary">
                      <th className="py-3.5 pl-6">Order ID</th>
                      <th className="py-3.5">Customer</th>
                      <th className="py-3.5">Date</th>
                      <th className="py-3.5 text-right">Total Amount</th>
                      <th className="py-3.5 pl-8">Status</th>
                      <th className="py-3.5">Tracking ID</th>
                      <th className="py-3.5 pr-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentOrders
                      .filter(o => {
                        const query = orderSearchQuery.toLowerCase().trim();
                        if (!query) return true;
                        const matchId = o.id.toLowerCase().includes(query);
                        const matchName = o.profiles?.name?.toLowerCase().includes(query);
                        const matchOrderNum = (o as any).order_number?.toLowerCase()?.includes(query);
                        const matchTracking = o.tracking_id?.toLowerCase()?.includes(query);
                        return matchId || matchName || matchOrderNum || matchTracking;
                      })
                      .map((o, idx) => {
                        const orderRef = (o as any).order_number?.trim() ||
                          (o.tracking_id && (o.tracking_id.toUpperCase().startsWith('ZPN-') || o.tracking_id.toUpperCase().startsWith('ZP-'))
                            ? o.tracking_id
                            : `ZPN-${String(recentOrders.length - idx).padStart(3, '0')}`);

                        const isRealTracking = Boolean(
                          o.tracking_id &&
                          !o.tracking_id.toUpperCase().startsWith('ZPN-') &&
                          !o.tracking_id.toUpperCase().startsWith('ZP-')
                        );

                        return (
                          <tr key={o.id} className="hover:bg-bg-subtle">
                            <td className="py-4 pl-6">
                              <div className="font-mono font-bold text-text-primary text-xs tracking-wider">
                                #{orderRef}
                              </div>
                              <div className="text-[10px] text-text-secondary font-mono mt-0.5">
                                {o.id.slice(0, 8)}...
                              </div>
                            </td>
                            <td className="py-4 text-text-primary font-medium">
                              <div className="font-bold">{o.profiles?.name || 'Guest / Anonymous'}</div>
                              <div className="text-[10px] text-text-secondary font-mono mt-0.5">{o.profiles?.phone || 'No phone'}</div>
                            </td>
                            <td className="py-4 text-text-secondary text-xs">
                              {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              <div className="text-[10px] text-text-secondary/70">
                                {new Date(o.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </td>
                            <td className="py-4 text-right">
                              <div className="font-black text-text-primary text-xs">
                                ₹{Number(o.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </div>
                              <div className="mt-1">
                                <span className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                                  (o as any).payment_status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : (o as any).payment_status === 'failed'
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}>
                                  {(o as any).payment_status === 'paid'
                                    ? 'Paid'
                                    : (o as any).payment_status === 'failed'
                                      ? 'Failed'
                                      : 'Unpaid'}
                                </span>
                              </div>
                            </td>
                            <td className="py-4 pl-8">
                              <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-1 border ${
                                o.status === 'delivered'
                                  ? 'bg-green-50 text-green-700 border-green-200'
                                  : o.status === 'cancelled' || (o as any).payment_status === 'failed'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : o.status === 'shipped'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : (o as any).payment_status === 'unpaid'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : o.status === 'processing'
                                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                                          : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                              }`}>
                                {(o as any).payment_status === 'failed' || o.status === 'cancelled'
                                  ? 'Cancelled'
                                  : (o as any).payment_status === 'unpaid'
                                    ? 'Awaiting Payment'
                                    : o.status}
                              </span>
                            </td>
                            <td className="py-4 text-[11px]">
                              {isRealTracking ? (
                                <div>
                                  <div className="font-mono font-bold text-text-primary text-xs">
                                    {o.tracking_id}
                                  </div>
                                  {(o as any).courier_name && (
                                    <span className="text-[9px] text-text-secondary uppercase tracking-wider block mt-0.5">
                                      via {(o as any).courier_name}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[10px] text-text-secondary/50 italic">Awaiting Dispatch</span>
                              )}
                            </td>
                            <td className="py-4 pr-6 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => fetchOrderDetails(o)}
                                  className="border border-border bg-white text-text-primary px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-all shadow-xs"
                                >
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setOrderToDelete(o)}
                                  title="Delete this order & transaction"
                                  className="p-1.5 border border-border bg-white text-text-secondary hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition-colors shadow-xs"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {recentOrders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-xs text-text-secondary">
                          No order records registered in database.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 6: MANAGE COUPONS */}
        {activeTab === 'coupons' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left Column: Coupon list */}
            <div className="lg:col-span-8 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-border">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Coupon Discounts List
                </h3>
                <button
                  onClick={() => {
                    setEditingCoupon(null);
                    setCouponCodeForm('');
                    setCouponDiscountType('percentage');
                    setCouponValue('');
                    setCouponExpiry('');
                    setCouponMinOrder('');
                    setIsCouponModalOpen(true);
                  }}
                  className="bg-accent text-white px-3.5 py-1.5 text-[9px] font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm"
                >
                  Create Coupon
                </button>
              </div>

              {coupons.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-8">No coupons defined in database.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[9px] uppercase tracking-wider text-text-secondary">
                        <th className="py-2.5">Code</th>
                        <th className="py-2.5">Type</th>
                        <th className="py-2.5">Value</th>
                        <th className="py-2.5">Min Order</th>
                        <th className="py-2.5">Expiry Date</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {coupons.map((c) => {
                        const isExpired = new Date(c.expiry) < new Date();
                        return (
                          <tr key={c.id} className="hover:bg-bg-subtle">
                            <td className="py-3 font-bold text-text-primary uppercase tracking-wide text-[11px]">{c.code}</td>
                            <td className="py-3 text-[10px] text-text-secondary uppercase">{c.discount_type}</td>
                            <td className="py-3 font-bold text-text-primary">
                              {c.discount_type === 'percentage' ? `${c.value}%` : `₹${Number(c.value).toFixed(2)}`}
                            </td>
                            <td className="py-3 text-[10px] text-text-secondary">₹{Number(c.min_order_value || 0).toFixed(2)}</td>
                            <td className="py-3 text-[10px] text-text-secondary font-mono">{new Date(c.expiry).toLocaleDateString()}</td>
                            <td className="py-3 text-[10px]">
                              <span className={`px-2 py-0.5 border text-[8px] font-black uppercase tracking-widest ${isExpired
                                ? 'bg-red-50 text-sale border-red-200'
                                : 'bg-green-50 text-green-700 border-green-200'
                                }`}>
                                {isExpired ? 'Expired' : 'Active'}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => {
                                    setEditingCoupon(c);
                                    setCouponCodeForm(c.code);
                                    setCouponDiscountType(c.discount_type);
                                    setCouponValue(c.value.toString());
                                    setCouponExpiry(new Date(c.expiry).toISOString().split('T')[0]);
                                    setCouponMinOrder(c.min_order_value.toString());
                                    setIsCouponModalOpen(true);
                                  }}
                                  className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-accent transition-colors"
                                >
                                  <Edit2 size={12} />
                                </button>
                                <button
                                  onClick={async () => {
                                    if (!confirm('Are you sure you want to delete this coupon?')) return;
                                    try {
                                      const { error } = await supabase.from('coupons').delete().eq('id', c.id);
                                      if (error) throw error;
                                      triggerNotification('Coupon deleted successfully.');
                                      fetchData();
                                    } catch (err: any) {
                                      triggerNotification(err.message || 'Could not delete coupon.', true);
                                    }
                                  }}
                                  className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-sale transition-colors"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right Column: Conditions explanation info */}
            <div className="lg:col-span-4 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
              <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary pb-2 border-b border-border">
                Coupon Rules & Validation
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Configure promotional campaigns for customers. Rules validated at checkout:
              </p>
              <div className="space-y-3 text-xs leading-relaxed text-text-secondary">
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Calendar Expiration</strong>
                  Coupon codes expire automatically based on the UTC datetime saved in the database.
                </div>
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Minimum Order Value</strong>
                  Enforce a threshold. Customers cannot apply coupons unless their shopping subtotal meets this value.
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 7: COURIER PARTNERS */}
        {activeTab === 'couriers' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left Column: Courier list */}
            <div className="lg:col-span-8 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-border">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Courier Shipping Partners
                </h3>
                <button
                  onClick={() => {
                    setEditingCourier(null);
                    setCourierNameForm('');
                    setCourierTrackingTemplate('');
                    setIsCourierModalOpen(true);
                  }}
                  className="bg-accent text-white px-3.5 py-1.5 text-[9px] font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm"
                >
                  Add Partner
                </button>
              </div>

              {courierPartners.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-8">No courier partners defined in database.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[9px] uppercase tracking-wider text-text-secondary">
                        <th className="py-2.5">Name</th>
                        <th className="py-2.5">Tracking Link Template</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {courierPartners.map((p) => (
                        <tr key={p.id} className="hover:bg-bg-subtle">
                          <td className="py-3 font-bold text-text-primary uppercase tracking-wide text-[11px]">{p.name}</td>
                          <td className="py-3 font-mono text-[10px] text-text-secondary truncate max-w-md">{p.tracking_url_template}</td>
                          <td className="py-3 text-right">
                            <div className="flex gap-2 justify-end">
                              <button
                                onClick={() => {
                                  setEditingCourier(p);
                                  setCourierNameForm(p.name);
                                  setCourierTrackingTemplate(p.tracking_url_template);
                                  setIsCourierModalOpen(true);
                                }}
                                className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-accent transition-colors"
                              >
                                <Edit2 size={12} />
                              </button>
                              <button
                                onClick={async () => {
                                  if (!confirm('Are you sure you want to delete this courier partner?')) return;
                                  try {
                                    const { error } = await supabase.from('courier_partners' as any).delete().eq('id', p.id);
                                    if (error) throw error;
                                    triggerNotification('Courier partner deleted successfully.');
                                    fetchData();
                                  } catch (err: any) {
                                    triggerNotification(err.message || 'Could not delete courier partner.', true);
                                  }
                                }}
                                className="p-1.5 hover:bg-bg-subtle text-text-secondary hover:text-sale transition-colors"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right Column: Help details */}
            <div className="lg:col-span-4 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4">
              <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary pb-2 border-b border-border">
                Tracking Link Configuration
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Courier Partners define links used to track customer orders.
              </p>
              <div className="bg-bg-subtle p-3.5 border-l-2 border-accent text-xs text-text-secondary">
                <span className="font-bold text-text-primary block mb-1">Link Template Example</span>
                Use tracking parameters that accept the ID at the end:
                <br />
                <code className="bg-white px-1 border border-border mt-1 block py-1 font-mono text-[9px]">https://www.delhivery.com/track?id=</code>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 8: HOMEPAGE SETTINGS */}
        {activeTab === 'homepage' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left Side: Configuration Fields */}
            <div className="lg:col-span-8 space-y-8 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <div className="flex justify-between items-center pb-2 border-b border-border">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Banners & Creative Assets Settings
                </h3>
                <button
                  type="button"
                  disabled={isSavingHomepage}
                  onClick={handleSaveHomepage}
                  className="bg-accent text-white px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSavingHomepage ? <Loader2 size={10} className="animate-spin" /> : null}
                  Save Homepage Settings
                </button>
              </div>

              {/* Banners block */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Unlimited Hero Slides Manager */}
                <div className="space-y-4 md:col-span-2 bg-bg-subtle/50 p-4 border border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                        Hero Carousel Banners (Multi-Slide)
                      </h4>
                      <span className="text-[10px] font-bold bg-accent/15 text-accent px-2 py-0.5 rounded-full font-mono">
                        {heroSlidesList.length} {heroSlidesList.length === 1 ? 'Slide' : 'Slides'}
                      </span>
                    </div>
                    <p className="text-[10px] text-text-secondary mt-0.5">
                      Crossfade slideshow rotates through these banners automatically. Drag any preview to set its focal crop.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSlide}
                    className="self-start sm:self-auto px-3 py-1.5 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus size={12} />
                    Add Slide
                  </button>
                </div>

                {/* Slides Grid / List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  {heroSlidesList.map((slide, index) => {
                    return (
                      <div
                        key={slide.id || index}
                        className="bg-white border border-border p-4 space-y-3 relative group/slide shadow-xs"
                      >
                        {/* Slide Card Header */}
                        <div className="flex items-center justify-between border-b border-border/60 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-text-primary font-mono">
                              Slide #{index + 1}
                            </span>
                            {index === 0 && (
                              <span className="text-[9px] bg-accent-gold/20 text-[#8c6b2d] font-bold px-1.5 py-0.5 rounded uppercase">
                                Primary Banner
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="Move Up"
                              disabled={index === 0}
                              onClick={() => handleMoveSlide(index, 'up')}
                              className="p-1 hover:bg-bg-subtle text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              title="Move Down"
                              disabled={index === heroSlidesList.length - 1}
                              onClick={() => handleMoveSlide(index, 'down')}
                              className="p-1 hover:bg-bg-subtle text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              title="Delete Slide"
                              onClick={() => handleDeleteSlide(index)}
                              className="p-1 hover:bg-sale/10 text-sale/70 hover:text-sale transition-colors ml-1 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        {/* URL and Upload input */}
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={slide.url || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setHeroSlidesList(prev => {
                                  const copy = [...prev];
                                  copy[index] = { ...copy[index], url: val };
                                  return copy;
                                });
                                if (index === 0) setHeroImageUrl(val);
                                if (index === 1) setHeroImageUrl2(val);
                              }}
                              placeholder="Paste banner image URL (https://...)"
                              className="flex-1 px-3 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                            />
                            {slide.url && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (slide.url) deleteOldStorageAsset(slide.url);
                                  setHeroSlidesList(prev => {
                                    const copy = [...prev];
                                    copy[index] = { ...copy[index], url: '' };
                                    return copy;
                                  });
                                  if (index === 0) setHeroImageUrl('');
                                  if (index === 1) setHeroImageUrl2('');
                                }}
                                className="px-2.5 py-1 bg-bg-subtle text-sale border border-border text-[10px] font-bold hover:bg-sale/10 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-text-secondary uppercase font-semibold">Or upload:</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingSlideIdx === index}
                              onChange={(e) => handleSlideImageUpload(e, index)}
                              className="text-xs text-text-primary file:mr-2 file:py-1 file:px-2.5 file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                            />
                          </div>
                          {uploadingSlideIdx === index && (
                            <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                              Optimizing & uploading slide image...
                            </span>
                          )}
                        </div>

                        {/* Interactive Focal Point Crop Preview */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">
                              Crop Adjustment
                            </span>
                            <span className="text-[9px] font-mono text-text-secondary">
                              Pivot: {slide.position === 'center' ? '50% 50%' : slide.position}
                            </span>
                          </div>
                          <div
                            ref={(el) => { slideContainerRefs.current[index] = el; }}
                            onMouseDown={() => setActiveDragSlideIdx(index)}
                            onMouseMove={(e) => handleSlideDrag(e, index)}
                            onMouseUp={() => setActiveDragSlideIdx(null)}
                            onMouseLeave={() => {
                              if (activeDragSlideIdx === index) setActiveDragSlideIdx(null);
                            }}
                            onTouchMove={(e) => handleSlideTouchDrag(e, index)}
                            className="border border-border bg-bg-subtle aspect-[16/9] relative overflow-hidden group/crop select-none cursor-move rounded-xs"
                          >
                            {slide.url ? (
                              <>
                                <img
                                  src={slide.url}
                                  alt={`Slide Preview ${index + 1}`}
                                  className="w-full h-full object-cover pointer-events-none"
                                  style={{ objectPosition: slide.position || 'center' }}
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/crop:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                  <span className="text-[10px] text-white font-bold uppercase tracking-widest bg-black/60 px-3 py-1.5 border border-white/20">
                                    Click &amp; Drag to adjust focus
                                  </span>
                                </div>
                              </>
                            ) : (
                              <div className="absolute inset-0 flex items-center justify-center text-[10px] text-text-secondary/70 italic font-semibold pointer-events-none">
                                No image loaded for slide #{index + 1}.
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Optional Slide Headline & CTA Settings */}
                        <details className="text-xs group/details border-t border-border/50 pt-2">
                          <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary flex items-center gap-1 select-none">
                            <span>Customize Text &amp; CTA Button</span>
                            <ChevronDown size={10} className="group-open/details:rotate-180 transition-transform" />
                          </summary>
                          <div className="pt-2 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="Title (e.g. Modern)"
                                value={slide.titlePart1 || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHeroSlidesList(prev => {
                                    const copy = [...prev];
                                    copy[index] = { ...copy[index], titlePart1: val };
                                    return copy;
                                  });
                                }}
                                className="px-2.5 py-1 text-xs border border-border"
                              />
                              <input
                                type="text"
                                placeholder="Highlight (e.g. Form)"
                                value={slide.titleHighlight1 || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHeroSlidesList(prev => {
                                    const copy = [...prev];
                                    copy[index] = { ...copy[index], titleHighlight1: val };
                                    return copy;
                                  });
                                }}
                                className="px-2.5 py-1 text-xs border border-border"
                              />
                            </div>
                            <input
                              type="text"
                              placeholder="Subtitle / Description text"
                              value={slide.description || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setHeroSlidesList(prev => {
                                  const copy = [...prev];
                                  copy[index] = { ...copy[index], description: val };
                                  return copy;
                                });
                              }}
                              className="w-full px-2.5 py-1 text-xs border border-border"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="Button Text (e.g. Shop Now)"
                                value={slide.buttonText || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHeroSlidesList(prev => {
                                    const copy = [...prev];
                                    copy[index] = { ...copy[index], buttonText: val };
                                    return copy;
                                  });
                                }}
                                className="px-2.5 py-1 text-xs border border-border"
                              />
                              <input
                                type="text"
                                placeholder="Button Link (e.g. /shop)"
                                value={slide.buttonLink || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHeroSlidesList(prev => {
                                    const copy = [...prev];
                                    copy[index] = { ...copy[index], buttonLink: val };
                                    return copy;
                                  });
                                }}
                                className="px-2.5 py-1 text-xs border border-border"
                              />
                            </div>
                          </div>
                        </details>
                      </div>
                    );
                  })}
                </div>
              </div>

                {/* The Edit Banner Setting */}
                <div className="space-y-4 md:col-span-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      "The Edit" Banner Image
                    </label>
                    <div className="space-y-2 max-w-md">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={theEditImageUrl}
                          onChange={(e) => setTheEditImageUrl(e.target.value)}
                          placeholder="Paste image URL (https://...)"
                          className="flex-1 px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                        />
                        {theEditImageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              if (theEditImageUrl) deleteOldStorageAsset(theEditImageUrl);
                              setTheEditImageUrl('');
                            }}
                            className="px-2.5 py-1 bg-bg-subtle text-sale border border-border text-[10px] font-bold hover:bg-sale/10 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-text-secondary uppercase font-semibold">Or upload:</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploadingTheEdit}
                          onChange={(e) => handleImageUpload(e, 'edit')}
                          className="text-xs text-text-primary file:mr-2 file:py-1 file:px-2.5 file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                        />
                      </div>
                      {isUploadingTheEdit && (
                        <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                          Optimizing & uploading image...
                        </span>
                      )}
                    </div>
                  </div>

                  {/* The Edit preview - Drag to adjust */}
                  <div className="space-y-1 max-w-md">
                    <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">
                      Crop Adjustment (Click & Drag Image to adjust positioning)
                    </span>
                    <div
                      ref={editContainerRef}
                      onMouseDown={() => setTheEditDragActive(true)}
                      onMouseMove={handleEditDrag}
                      onMouseUp={() => setTheEditDragActive(false)}
                      onMouseLeave={() => setTheEditDragActive(false)}
                      onTouchMove={handleEditTouchDrag}
                      className="border border-border bg-bg-subtle aspect-[16/9] relative overflow-hidden group select-none cursor-move"
                    >
                      {theEditImageUrl ? (
                        <>
                          <img
                            src={theEditImageUrl}
                            alt="The Edit Preview"
                            className="w-full h-full object-cover pointer-events-none"
                            style={{ objectPosition: theEditImagePosition }}
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                            <span className="text-[10px] text-white font-bold uppercase tracking-widest bg-black/60 px-3 py-1.5 border border-white/20">
                              Click &amp; Drag to adjust focus
                            </span>
                          </div>
                          <div className="absolute bottom-2 left-2 bg-black/80 px-2 py-0.5 border border-white/10 text-[9px] font-mono text-white/95 pointer-events-none rounded">
                            Pivot: {theEditImagePosition === 'center' ? '50% 50%' : theEditImagePosition}
                          </div>
                        </>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-[10px] text-text-secondary/70 italic font-semibold pointer-events-none">
                          No custom "The Edit" image loaded.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Gender Mockups block */}
              <div className="border-t border-border pt-6 space-y-6">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Gender Collection Mockup Banners
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Men Collection image */}
                  <div className="space-y-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Men Collection Image
                    </label>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={menImageUrl}
                        onChange={(e) => setMenImageUrl(e.target.value)}
                        placeholder="Paste image URL..."
                        className="w-full px-3 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingMen}
                        onChange={(e) => handleImageUpload(e, 'men')}
                        className="w-full text-xs text-text-primary file:mr-2 file:py-1 file:px-2 file:border-0 file:text-[9px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                      />
                    </div>
                    {isUploadingMen && (
                      <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                        Uploading...
                      </span>
                    )}
                    {menImageUrl ? (
                      <div className="space-y-2">
                        <div className="aspect-[4/5] bg-bg-subtle relative overflow-hidden border border-border">
                          <img src={menImageUrl} alt="Men Preview" className="w-full h-full object-cover" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (menImageUrl) deleteOldStorageAsset(menImageUrl);
                            setMenImageUrl('');
                          }}
                          className="text-[10px] text-sale font-bold hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <X size={10} className="stroke-[2]" /> Clear Image
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-[4/5] border border-border bg-bg-subtle flex items-center justify-center text-[10px] text-text-secondary/70 italic font-semibold rounded-none">
                        No Men mockup loaded
                      </div>
                    )}
                  </div>

                  {/* Women Collection image */}
                  <div className="space-y-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Women Collection Image
                    </label>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={womenImageUrl}
                        onChange={(e) => setWomenImageUrl(e.target.value)}
                        placeholder="Paste image URL..."
                        className="w-full px-3 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingWomen}
                        onChange={(e) => handleImageUpload(e, 'women')}
                        className="w-full text-xs text-text-primary file:mr-2 file:py-1 file:px-2 file:border-0 file:text-[9px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                      />
                    </div>
                    {isUploadingWomen && (
                      <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                        Uploading...
                      </span>
                    )}
                    {womenImageUrl ? (
                      <div className="space-y-2">
                        <div className="aspect-[4/5] bg-bg-subtle relative overflow-hidden border border-border">
                          <img src={womenImageUrl} alt="Women Preview" className="w-full h-full object-cover" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (womenImageUrl) deleteOldStorageAsset(womenImageUrl);
                            setWomenImageUrl('');
                          }}
                          className="text-[10px] text-sale font-bold hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <X size={10} className="stroke-[2]" /> Clear Image
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-[4/5] border border-border bg-bg-subtle flex items-center justify-center text-[10px] text-text-secondary/70 italic font-semibold rounded-none">
                        No Women mockup loaded
                      </div>
                    )}
                  </div>

                  {/* Unisex Collection image */}
                  <div className="space-y-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Unisex Collection Image
                    </label>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={unisexImageUrl}
                        onChange={(e) => setUnisexImageUrl(e.target.value)}
                        placeholder="Paste image URL..."
                        className="w-full px-3 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingUnisex}
                        onChange={(e) => handleImageUpload(e, 'unisex')}
                        className="w-full text-xs text-text-primary file:mr-2 file:py-1 file:px-2 file:border-0 file:text-[9px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                      />
                    </div>
                    {isUploadingUnisex && (
                      <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                        Uploading...
                      </span>
                    )}
                    {unisexImageUrl ? (
                      <div className="space-y-2">
                        <div className="aspect-[4/5] bg-bg-subtle relative overflow-hidden border border-border">
                          <img src={unisexImageUrl} alt="Unisex Preview" className="w-full h-full object-cover" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (unisexImageUrl) deleteOldStorageAsset(unisexImageUrl);
                            setUnisexImageUrl('');
                          }}
                          className="text-[10px] text-sale font-bold hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <X size={10} className="stroke-[2]" /> Clear Image
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-[4/5] border border-border bg-bg-subtle flex items-center justify-center text-[10px] text-text-secondary/70 italic font-semibold rounded-none">
                        No Unisex mockup loaded
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Category Showcase Images (Dynamic for All Main Categories) */}
              <div className="border-t border-border pt-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-sans font-bold uppercase tracking-wider text-text-primary">
                      Shop By Category Banner Images &amp; Mockups
                    </h3>
                    <p className="text-[10px] text-text-secondary mt-0.5">
                      Cover mockups for collections displayed in the Homepage "Shop By Category" carousel. Any new category added will automatically appear here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddCategory}
                    className="self-start sm:self-auto px-3 py-1 bg-accent text-white text-[9px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Plus size={10} />
                    New Category
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  {categories
                    .filter(c => !c.parent_category_id || (!['male', 'female', 'unisex'].includes(c.name.toLowerCase()) && !['male', 'female', 'unisex'].includes(c.slug.split('-').pop()?.toLowerCase() || '')))
                    .map((cat) => {
                      const isUploadingThis = uploadingCatId === cat.id;
                      const catNameLower = cat.name.toLowerCase();
                      const fallbackConfigUrl =
                        (catNameLower.includes('shirt') && !catNameLower.includes('t-shirt') && !catNameLower.includes('tshirt') ? shirtImageUrl : '') ||
                        (catNameLower.includes('t-shirt') || catNameLower.includes('tshirt') ? tshirtImageUrl : '') ||
                        (catNameLower.includes('coord') || catNameLower.includes('co-ord') ? coordsImageUrl : '') ||
                        (catNameLower.includes('pant') || catNameLower.includes('trouser') ? pantsImageUrl : '');

                      const currentCatImg = cat.image_url || fallbackConfigUrl || '';

                      return (
                        <div key={cat.id} className="space-y-3 bg-bg-subtle/30 p-3 border border-border">
                          <div className="flex items-center justify-between">
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary">
                              {cat.name}
                            </label>
                            <span className="text-[8px] font-mono uppercase bg-accent/10 text-accent px-1.5 py-0.5 rounded">
                              {cat.slug}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <input
                              type="text"
                              value={currentCatImg}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, image_url: val } : c));
                                if (catNameLower.includes('shirt') && !catNameLower.includes('t-shirt')) setShirtImageUrl(val);
                                else if (catNameLower.includes('t-shirt') || catNameLower.includes('tshirt')) setTshirtImageUrl(val);
                                else if (catNameLower.includes('coord') || catNameLower.includes('co-ord')) setCoordsImageUrl(val);
                                else if (catNameLower.includes('pant') || catNameLower.includes('trouser')) setPantsImageUrl(val);
                              }}
                              placeholder="Paste image URL (https://...)"
                              className="w-full px-2.5 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                            />
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] text-text-secondary uppercase font-semibold">Upload:</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isUploadingThis}
                                onChange={(e) => handleImageUpload(e, `cat-${cat.id}`)}
                                className="w-full text-[10px] text-text-primary file:mr-1 file:py-0.5 file:px-2 file:border-0 file:text-[9px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                              />
                            </div>
                          </div>

                          {isUploadingThis && (
                            <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                              Uploading mockup...
                            </span>
                          )}

                          {currentCatImg ? (
                            <div className="space-y-2">
                              <div className="aspect-[3/4] bg-bg-subtle relative overflow-hidden border border-border">
                                <img src={currentCatImg} alt={`${cat.name} Mockup`} className="w-full h-full object-cover" />
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteOldStorageAsset(currentCatImg);
                                  setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, image_url: '' } : c));
                                  supabase.from('categories').update({ image_url: null }).eq('id', cat.id).then(() => {
                                    dataCache.delete('categories');
                                    dataCache.invalidate('categories');
                                  });
                                  if (catNameLower.includes('shirt') && !catNameLower.includes('t-shirt')) setShirtImageUrl('');
                                  else if (catNameLower.includes('t-shirt') || catNameLower.includes('tshirt')) setTshirtImageUrl('');
                                  else if (catNameLower.includes('coord') || catNameLower.includes('co-ord')) setCoordsImageUrl('');
                                  else if (catNameLower.includes('pant') || catNameLower.includes('trouser')) setPantsImageUrl('');
                                }}
                                className="text-[10px] text-sale font-bold hover:underline cursor-pointer flex items-center gap-1"
                              >
                                <X size={10} className="stroke-[2]" /> Clear Image
                              </button>
                            </div>
                          ) : (
                            <div className="aspect-[3/4] border border-border bg-bg-subtle flex flex-col items-center justify-center p-3 text-center text-[10px] text-text-secondary/70 italic font-semibold">
                              <span>No {cat.name} mockup</span>
                              <span className="text-[9px] text-text-secondary/50 font-normal mt-1">Upload banner above</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>


              {/* Dynamic Highlights Collections */}
              <div className="border-t border-border pt-6 space-y-6">
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                  Homepage Featured Collections
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Best Sellers Search-and-Select */}
                  <div className="space-y-4">
                    <div className="relative">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        Best Sellers (Max 4 products)
                      </label>
                      <div className="relative">
                        <Search size={12} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
                        <input
                          type="text"
                          value={bestSellersSearch}
                          onChange={(e) => setBestSellersSearch(e.target.value)}
                          placeholder="Search dress name to add..."
                          className="w-full pl-9 pr-4 py-2 border border-border bg-white text-xs focus:outline-none focus:border-accent"
                        />
                      </div>
                      {/* Search Matches dropdown list */}
                      {bestSellersMatches.length > 0 && (
                        <div className="absolute z-20 w-full max-h-48 overflow-y-auto border border-border bg-white mt-1 shadow-lg divide-y divide-border/60">
                          {bestSellersMatches.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                if (bestSellersIds.length >= 4) {
                                  alert("Best Sellers is capped at 4 items.");
                                  return;
                                }
                                setBestSellersIds([...bestSellersIds, p.id]);
                                setBestSellersSearch('');
                              }}
                              className="w-full text-left p-3 hover:bg-bg-subtle text-xs flex justify-between items-center transition-colors font-semibold"
                            >
                              <span>{p.name}</span>
                              <span className="text-[10px] text-text-secondary font-bold font-mono">₹{p.base_price}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Selected Best Sellers List */}
                    <div className="border border-border bg-bg-subtle p-3 space-y-2 min-h-36 flex flex-col justify-start">
                      {bestSellersIds.length === 0 ? (
                        <p className="text-[10px] text-text-secondary/70 italic text-center my-auto font-semibold">
                          No custom Best Sellers. Falls back to default.
                        </p>
                      ) : (
                        bestSellersIds.map((id, index) => {
                          const p = products.find(prod => prod.id === id);
                          if (!p) return null;
                          return (
                            <div key={id} className="bg-white border border-border/80 p-2.5 flex justify-between items-center text-xs font-semibold">
                              <span className="truncate">{p.name}</span>
                              <div className="flex gap-2 items-center flex-shrink-0">
                                {/* Sort buttons */}
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => {
                                    const next = [...bestSellersIds];
                                    const temp = next[index];
                                    next[index] = next[index - 1];
                                    next[index - 1] = temp;
                                    setBestSellersIds(next);
                                  }}
                                  className="text-text-secondary hover:text-accent disabled:opacity-30 text-[9px] px-1 hover:bg-bg-subtle border border-transparent rounded cursor-pointer"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  disabled={index === bestSellersIds.length - 1}
                                  onClick={() => {
                                    const next = [...bestSellersIds];
                                    const temp = next[index];
                                    next[index] = next[index + 1];
                                    next[index + 1] = temp;
                                    setBestSellersIds(next);
                                  }}
                                  className="text-text-secondary hover:text-accent disabled:opacity-30 text-[9px] px-1 hover:bg-bg-subtle border border-transparent rounded cursor-pointer"
                                >
                                  ▼
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBestSellersIds(bestSellersIds.filter(item => item !== id))}
                                  className="text-text-secondary hover:text-sale p-1 cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* New Arrivals Search-and-Select */}
                  <div className="space-y-4">
                    <div className="relative">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        New Arrivals (Max 4 products)
                      </label>
                      <div className="relative">
                        <Search size={12} className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
                        <input
                          type="text"
                          value={newArrivalsSearch}
                          onChange={(e) => setNewArrivalsSearch(e.target.value)}
                          placeholder="Search dress name to add..."
                          className="w-full pl-9 pr-4 py-2 border border-border bg-white text-xs focus:outline-none focus:border-accent"
                        />
                      </div>
                      {/* Search Matches dropdown list */}
                      {newArrivalsMatches.length > 0 && (
                        <div className="absolute z-20 w-full max-h-48 overflow-y-auto border border-border bg-white mt-1 shadow-lg divide-y divide-border/60">
                          {newArrivalsMatches.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                if (newArrivalsIds.length >= 4) {
                                  alert("New Arrivals is capped at 4 items.");
                                  return;
                                }
                                setNewArrivalsIds([...newArrivalsIds, p.id]);
                                setNewArrivalsSearch('');
                              }}
                              className="w-full text-left p-3 hover:bg-bg-subtle text-xs flex justify-between items-center transition-colors font-semibold"
                            >
                              <span>{p.name}</span>
                              <span className="text-[10px] text-text-secondary font-bold font-mono">₹{p.base_price}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Selected New Arrivals List */}
                    <div className="border border-border bg-bg-subtle p-3 space-y-2 min-h-36 flex flex-col justify-start">
                      {newArrivalsIds.length === 0 ? (
                        <p className="text-[10px] text-text-secondary/70 italic text-center my-auto font-semibold">
                          No custom New Arrivals. Falls back to default.
                        </p>
                      ) : (
                        newArrivalsIds.map((id, index) => {
                          const p = products.find(prod => prod.id === id);
                          if (!p) return null;
                          return (
                            <div key={id} className="bg-white border border-border/80 p-2.5 flex justify-between items-center text-xs font-semibold">
                              <span className="truncate">{p.name}</span>
                              <div className="flex gap-2 items-center flex-shrink-0">
                                {/* Sort buttons */}
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => {
                                    const next = [...newArrivalsIds];
                                    const temp = next[index];
                                    next[index] = next[index - 1];
                                    next[index - 1] = temp;
                                    setNewArrivalsIds(next);
                                  }}
                                  className="text-text-secondary hover:text-accent disabled:opacity-30 text-[9px] px-1 hover:bg-bg-subtle border border-transparent rounded cursor-pointer"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  disabled={index === newArrivalsIds.length - 1}
                                  onClick={() => {
                                    const next = [...newArrivalsIds];
                                    const temp = next[index];
                                    next[index] = next[index + 1];
                                    next[index + 1] = temp;
                                    setNewArrivalsIds(next);
                                  }}
                                  className="text-text-secondary hover:text-accent disabled:opacity-30 text-[9px] px-1 hover:bg-bg-subtle border border-transparent rounded cursor-pointer"
                                >
                                  ▼
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setNewArrivalsIds(newArrivalsIds.filter(item => item !== id))}
                                  className="text-text-secondary hover:text-sale p-1 cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Controls save */}
              <div className="border-t border-border pt-6 flex justify-end">
                <button
                  type="button"
                  disabled={isSavingHomepage}
                  onClick={handleSaveHomepage}
                  className="bg-accent text-white px-8 py-3 text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSavingHomepage ? <Loader2 size={12} className="animate-spin" /> : null}
                  Save Homepage Settings
                </button>
              </div>
            </div>

            {/* Right Side: Quick Instructions/Help */}
            <div className="lg:col-span-4 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4 h-fit">
              <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary pb-2 border-b border-border">
                Content Manager Help
              </h3>
              <div className="space-y-3.5 text-xs text-text-secondary leading-relaxed">
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Image URLs</strong>
                  Paste external HTTPS image URLs (e.g. from your cloud storage or Unsplash). The system loads them directly.
                </div>
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">View Focus Adjuster</strong>
                  Since banners are cropped based on viewport width (especially the split screen hero), you can select where the image should pivot (`center`, `top`, `bottom`) to keep focal features visible.
                </div>
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Highlight Fallbacks</strong>
                  If no custom Best Sellers or New Arrivals are selected here, the main page falls back to general catalog query defaults (e.g., first few products or latest releases).
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'occasions' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left Column: Manage Products inside the selected Occasion */}
            <div className="lg:col-span-8 space-y-8 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              {/* Header with Title and Add Occasion Type Button */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
                <div>
                  <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary">
                    Occasion Collection Manager
                  </h3>
                  <p className="text-[10px] text-text-secondary mt-0.5">
                    Define occasions and assign curated products to each collection.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOccasion(null);
                    setOccFormName('');
                    setOccFormSlug('');
                    setIsOccasionModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors shadow-sm self-start sm:self-auto"
                >
                  <Plus size={12} />
                  Add Occasion Type
                </button>
              </div>

              {/* Selector tabs for Occasion Category */}
              <div className="flex flex-wrap items-center gap-2">
                {occasionsList.map((occ) => {
                  const isSelected = selectedOccasion === occ.slug;
                  return (
                    <div
                      key={occ.id || occ.slug}
                      className={`group relative flex items-center border transition-all ${
                        isSelected
                          ? 'bg-accent border-accent text-white shadow-sm'
                          : 'bg-white border-border text-text-secondary hover:border-accent hover:text-text-primary'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOccasion(occ.slug);
                          setOccasionSearch('');
                        }}
                        className="px-4 py-2 text-xs font-bold uppercase tracking-wider"
                      >
                        {occ.name}
                      </button>

                      {/* Quick Edit / Delete buttons */}
                      <div className="flex items-center pr-1.5 gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          title="Edit Occasion"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingOccasion(occ);
                            setOccFormName(occ.name);
                            setOccFormSlug(occ.slug);
                            setIsOccasionModalOpen(true);
                          }}
                          className={`p-1 hover:scale-110 transition-transform ${isSelected ? 'text-white/80 hover:text-white' : 'text-text-secondary hover:text-accent'}`}
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          title="Delete Occasion"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (confirm(`Are you sure you want to delete occasion "${occ.name}"? Products mapped to this occasion will also be unlinked.`)) {
                              try {
                                await supabase
                                  .from('occasion_products' as any)
                                  .delete()
                                  .eq('occasion', occ.slug);
                                const { error } = await supabase
                                  .from('occasions' as any)
                                  .delete()
                                  .eq('id', occ.id);
                                if (error) throw error;
                                triggerNotification(`Occasion "${occ.name}" deleted.`);
                                fetchData();
                              } catch (delErr: any) {
                                console.error('Error deleting occasion:', delErr);
                                alert(delErr.message || 'Failed to delete occasion.');
                              }
                            }
                          }}
                          className={`p-1 hover:scale-110 transition-transform ${isSelected ? 'text-white/80 hover:text-sale' : 'text-text-secondary hover:text-sale'}`}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add product by name search */}
              <div className="bg-bg-subtle border border-border p-4 space-y-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary">
                  Add Product to{' '}
                  <span className="text-accent">
                    {occasionsList.find(o => o.slug === selectedOccasion)?.name || selectedOccasion.replace(/-/g, ' ')}
                  </span>
                </label>

                {/* Search input */}
                <div className="relative max-w-md">
                  <div className="flex items-center gap-2 px-3 py-2 bg-white border border-border focus-within:border-accent transition-colors">
                    <Search size={13} className="text-text-secondary flex-shrink-0" />
                    <input
                      type="text"
                      value={occasionSearch}
                      onChange={(e) => setOccasionSearch(e.target.value)}
                      placeholder="Search product by name..."
                      className="flex-1 bg-transparent text-xs font-medium text-text-primary focus:outline-none placeholder-text-secondary/50"
                    />
                    {occasionSearch && (
                      <button
                        type="button"
                        onClick={() => setOccasionSearch('')}
                        className="text-text-secondary hover:text-text-primary flex-shrink-0"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {/* Dropdown results */}
                  {occasionSearch.trim() && (
                    <div className="absolute top-full left-0 right-0 z-20 bg-white border border-border border-t-0 shadow-lg max-h-64 overflow-y-auto">
                      {occasionMatches.length === 0 ? (
                        <div className="px-4 py-6 text-center text-[11px] text-text-secondary italic">
                          No products found for &ldquo;{occasionSearch}&rdquo;
                        </div>
                      ) : (
                        occasionMatches.map((p) => {
                          const mainImage = p.product_images?.[0]?.url;
                          const catName = categories.find(c => c.id === p.category_id)?.name || '';
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={isAddingOccasion}
                              onClick={async () => {
                                setIsAddingOccasion(true);
                                try {
                                  const { error: insErr } = await supabase
                                    .from('occasion_products' as any)
                                    .insert({
                                      occasion: selectedOccasion,
                                      product_id: p.id
                                    });
                                  if (insErr) {
                                    if (insErr.code === '23505') {
                                      triggerNotification('This product is already in this occasion.', true);
                                    } else {
                                      throw insErr;
                                    }
                                  } else {
                                    triggerNotification(`"${p.name}" added to ${selectedOccasion}!`);
                                    setOccasionSearch('');
                                    fetchData();
                                  }
                                } catch (err: any) {
                                  console.error('Error adding occasion product:', err);
                                  triggerNotification(err.message || 'Error adding product.', true);
                                } finally {
                                  setIsAddingOccasion(false);
                                }
                              }}
                              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-bg-subtle transition-colors text-left border-b border-border/50 last:border-0 disabled:opacity-50"
                            >
                              {/* Thumbnail */}
                              {mainImage ? (
                                <img
                                  src={mainImage}
                                  alt={p.name}
                                  className="w-8 h-10 object-cover border border-border flex-shrink-0 bg-bg-subtle"
                                />
                              ) : (
                                <div className="w-8 h-10 border border-border flex-shrink-0 bg-bg-subtle flex items-center justify-center">
                                  <Package size={10} className="text-text-secondary" />
                                </div>
                              )}
                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <p className="text-[11px] font-bold text-text-primary truncate uppercase tracking-wide">{p.name}</p>
                                <p className="text-[9px] text-text-secondary mt-0.5">
                                  {catName && <span className="mr-1.5">{catName}</span>}
                                  <span className="font-mono">₹{Number(p.base_price).toLocaleString('en-IN')}</span>
                                </p>
                              </div>
                              {/* Add indicator */}
                              <div className="flex-shrink-0">
                                {isAddingOccasion ? (
                                  <Loader2 size={12} className="animate-spin text-accent" />
                                ) : (
                                  <Plus size={14} className="text-accent" />
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <p className="text-[9px] text-text-secondary">
                  Type a product name above — matching products appear instantly. Click any result to add it to this occasion.
                </p>
              </div>

              {/* List of products currently assigned */}
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-border/60">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-primary">
                    Products in this collection ({
                      occasionProducts.filter(op => op.occasion === selectedOccasion).length
                    })
                  </h4>
                </div>

                <div className="border border-border bg-bg-subtle divide-y divide-border/65">
                  {occasionProducts.filter(op => op.occasion === selectedOccasion).length === 0 ? (
                    <div className="p-8 text-center text-xs text-text-secondary/70 italic font-semibold">
                      No products added to this occasion yet. Enter a SKU above to populate.
                    </div>
                  ) : (
                    occasionProducts
                      .filter(op => op.occasion === selectedOccasion)
                      .map((op) => {
                        const p = products.find(prod => prod.id === op.product_id);
                        if (!p) return null;
                        const mainImage = p.product_images?.[0]?.url;
                        const categoryName = categories.find(c => c.id === p.category_id)?.name || 'Unassigned';

                        return (
                          <div key={op.id} className="bg-white p-3 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                              {mainImage ? (
                                <img
                                  src={mainImage}
                                  alt={p.name}
                                  className="w-11 h-14 object-cover border border-border flex-shrink-0 bg-bg-subtle"
                                />
                              ) : (
                                <div className="w-11 h-14 border border-border flex-shrink-0 bg-bg-subtle flex items-center justify-center text-text-secondary">
                                  <Package size={14} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <h5 className="font-bold text-text-primary text-xs uppercase tracking-wide truncate">
                                  {p.name}
                                </h5>
                                <div className="flex items-center gap-2 mt-0.5 text-[9px] font-semibold text-text-secondary uppercase">
                                  <span>{categoryName}</span>
                                  <span>•</span>
                                  <span className="font-mono">₹{p.base_price}</span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {p.product_variants?.map(v => (
                                    <span key={v.id} className="text-[8px] font-mono bg-bg-subtle border border-border px-1 py-0.5" title={`Stock: ${v.stock_qty}`}>
                                      {v.sku} ({v.size}/{v.color})
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={async () => {
                                if (confirm(`Remove "${p.name}" from ${selectedOccasion}?`)) {
                                  try {
                                    const { error } = await supabase
                                      .from('occasion_products' as any)
                                      .delete()
                                      .eq('id', op.id);
                                    if (error) throw error;
                                    triggerNotification('Product removed successfully.');
                                    fetchData();
                                  } catch (err: any) {
                                    console.error('Error removing occasion product:', err);
                                    alert(err.message || 'Error deleting product assignment.');
                                  }
                                }
                              }}
                              className="btn p-2 text-text-secondary hover:text-sale border border-transparent hover:border-border hover:bg-bg-subtle cursor-pointer flex-shrink-0"
                              title="Remove Product Assignment"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Help & Info */}
            <div className="lg:col-span-4 bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4 h-fit">
              <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary pb-2 border-b border-border">
                Occasion Mapping Guide
              </h3>
              <div className="space-y-3.5 text-xs text-text-secondary leading-relaxed">
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Name Search</strong>
                  Type any part of the product name in the search box. Matching products appear instantly in a dropdown — click to add.
                </div>
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Already Added</strong>
                  Products already in the selected occasion are automatically hidden from search results to prevent duplicates.
                </div>
                <div className="bg-bg-subtle p-3.5 border-l-2 border-accent">
                  <strong className="text-text-primary block mb-1">Storefront Sync</strong>
                  Products added here are immediately displayed under the corresponding subcategory under "Occasions" in the shop.
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

        {/* ==========================================
            FILTERS TAB
            ========================================== */}
        {activeTab === 'filters' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Header */}
            <div className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-xs font-heading font-black uppercase tracking-wider text-text-primary pb-1">
                  Dynamic Filter Configurator
                </h3>
                <p className="text-[10px] text-text-secondary">
                  Create filters (Material, Fit, Sleeve…) scoped to specific categories. Filters appear in the Shop sidebar and product form automatically.
                </p>
              </div>
              <button
                onClick={openNewFilterModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-accent text-white text-[11px] font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm flex-shrink-0"
              >
                <Plus size={13} />
                New Filter
              </button>
            </div>

            {/* Filter List */}
            <div className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-text-primary pb-3 border-b border-border mb-4">
                All Filters ({productFilters.length})
              </h4>
              {productFilters.length === 0 ? (
                <div className="text-center py-12">
                  <Filter size={32} className="mx-auto text-text-secondary/30 mb-3" />
                  <p className="text-sm text-text-secondary font-medium">No filters created yet.</p>
                  <p className="text-[10px] text-text-secondary/60 mt-1">Click "New Filter" to create your first dynamic filter.</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {productFilters.map((f) => {
                    const scopeNames = (f.filter_category_scope || [])
                      .map(s => categories.find(c => c.id === s.category_id)?.name || '?')
                      .filter(Boolean);
                    const options = (f.filter_options || []).sort((a, b) => a.sort_order - b.sort_order);
                    return (
                      <div key={f.id} className="py-4 flex flex-col sm:flex-row sm:items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-text-primary">{f.name}</span>
                            <span className="text-[9px] font-mono bg-bg-subtle border border-border px-1.5 py-0.5 text-text-secondary">{f.slug}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-wider ${f.is_active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-zinc-50 text-zinc-400 border border-zinc-200'}`}>
                              {f.is_active ? 'Active' : 'Inactive'}
                            </span>
                            <span className="text-[9px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 uppercase font-bold">{f.filter_type}</span>
                            {f.gender_scope && f.gender_scope.length > 0 ? (
                              <span className="text-[9px] bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 uppercase font-bold">
                                {f.gender_scope.map(g => g === 'male' ? 'Men' : g === 'female' ? 'Women' : 'Unisex').join(', ')}
                              </span>
                            ) : (
                              <span className="text-[9px] bg-zinc-50 text-zinc-600 border border-zinc-200 px-1.5 py-0.5 uppercase font-bold">
                                All Genders
                              </span>
                            )}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {options.map(o => (
                              <span key={o.id} className="text-[10px] bg-bg-subtle border border-border px-2 py-0.5 text-text-primary font-medium">
                                {o.value}
                              </span>
                            ))}
                            {options.length === 0 && (
                              <span className="text-[10px] text-text-secondary/50 italic">No options yet</span>
                            )}
                          </div>
                          {scopeNames.length > 0 && (
                            <p className="text-[10px] text-text-secondary mt-1.5">
                              Scoped to: <span className="font-semibold text-text-primary">{scopeNames.join(', ')}</span>
                            </p>
                          )}
                          {scopeNames.length === 0 && (
                            <p className="text-[10px] text-amber-600 mt-1.5 font-semibold">⚠ No categories assigned — won't appear in Shop</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            onClick={() => handleToggleFilterActive(f.id, f.is_active)}
                            className={`px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider border transition-colors ${f.is_active ? 'border-zinc-200 text-zinc-500 hover:bg-zinc-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                          >
                            {f.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => openEditFilterModal(f)}
                            className="p-2 text-text-secondary hover:text-accent border border-border hover:border-accent transition-colors"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteFilter(f.id, f.name)}
                            className="p-2 text-text-secondary hover:text-sale border border-border hover:border-sale transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bulk Assign Section */}
            <div className="bg-white border border-border/80 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-text-primary pb-3 border-b border-border mb-4">
                Bulk Assign Filter Values
              </h4>
              <p className="text-[10px] text-text-secondary mb-4">
                Assign a filter value to multiple existing products at once — useful for backfilling products created before filters existed.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">Filter</label>
                  <select
                    value={bulkAssignFilter}
                    onChange={(e) => { setBulkAssignFilter(e.target.value); setBulkAssignOption(''); }}
                    className="w-full px-2 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                  >
                    <option value="">-- Select Filter --</option>
                    {productFilters.filter(f => f.is_active).map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">Value</label>
                  <select
                    value={bulkAssignOption}
                    onChange={(e) => setBulkAssignOption(e.target.value)}
                    disabled={!bulkAssignFilter}
                    className="w-full px-2 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent disabled:opacity-50"
                  >
                    <option value="">-- Select Value --</option>
                    {(productFilters.find(f => f.id === bulkAssignFilter)?.filter_options || [])
                      .sort((a, b) => a.sort_order - b.sort_order)
                      .map(o => (
                        <option key={o.id} value={o.id}>{o.value}</option>
                      ))
                    }
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">
                    Selected Products ({bulkAssignProductIds.length})
                  </label>
                  <button
                    onClick={handleBulkAssign}
                    disabled={isBulkAssigning || !bulkAssignFilter || !bulkAssignOption || bulkAssignProductIds.length === 0}
                    className="w-full px-4 py-1.5 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isBulkAssigning ? <><Loader2 size={12} className="animate-spin" /> Assigning...</> : `Assign to ${bulkAssignProductIds.length} Product(s)`}
                  </button>
                </div>
              </div>
              {/* Product multi-select list */}
              <div className="border border-border max-h-56 overflow-y-auto divide-y divide-border/50">
                {products.map(p => (
                  <label key={p.id} className="flex items-center gap-3 px-3 py-2 hover:bg-bg-subtle cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkAssignProductIds.includes(p.id)}
                      onChange={(e) => {
                        setBulkAssignProductIds(prev =>
                          e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id)
                        );
                      }}
                      className="w-3.5 h-3.5 accent-accent"
                    />
                    <span className="text-xs text-text-primary font-medium truncate">{p.name}</span>
                    <span className="text-[9px] text-text-secondary ml-auto font-mono">{p.slug}</span>
                  </label>
                ))}
              </div>
              <button
                onClick={() => setBulkAssignProductIds(products.map(p => p.id))}
                className="mt-2 text-[10px] text-accent hover:underline font-bold uppercase tracking-wider"
              >
                Select All Products
              </button>
            </div>
          </motion.div>
        )}

      {/* ==========================================
          FILTER BUILDER MODAL
          ========================================== */}
      <AnimatePresence>
        {isFilterModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative z-10 bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingFilter ? 'Edit Filter' : 'New Filter'}
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    Filter Configurator
                  </h3>
                </div>
                <button onClick={() => setIsFilterModalOpen(false)} className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full">
                  <X size={18} />
                </button>
              </div>

              {/* Step Indicators */}
              <div className="px-6 pt-5 pb-3 flex gap-4 items-center border-b border-border">
                {([
                  { step: 1, label: 'Filter Details' },
                  { step: 2, label: 'Category Scope' },
                  { step: 3, label: 'Options' },
                ] as { step: 1 | 2 | 3; label: string }[]).map(({ step, label }, idx) => (
                  <div key={step} className="flex items-center gap-2">
                    {idx > 0 && <span className="text-border text-sm">/</span>}
                    <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${filterBuilderStep === step ? 'text-accent' : 'text-text-secondary'}`}>
                      <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-black ${filterBuilderStep === step ? 'bg-accent text-white' : filterBuilderStep > step ? 'bg-emerald-500 text-white' : 'bg-bg-subtle border border-border'}`}>
                        {filterBuilderStep > step ? '✓' : step}
                      </span>
                      {label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-6 space-y-6">
                {/* STEP 1: Filter Details */}
                {filterBuilderStep === 1 && (
                  <div className="space-y-5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        Filter Name <span className="text-sale">*</span>
                      </label>
                      <input
                        type="text"
                        value={filterName}
                        onChange={(e) => {
                          setFilterName(e.target.value);
                          if (!editingFilter) setFilterSlug(generateSlug(e.target.value));
                        }}
                        className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                        placeholder="e.g. Material, Fit, Sleeve Length"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">Slug (URL key)</label>
                      <input
                        type="text"
                        value={filterSlug}
                        onChange={(e) => setFilterSlug(e.target.value)}
                        className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                        placeholder="material"
                      />
                      <p className="text-[9px] text-text-secondary mt-1">Auto-generated from name. Used in URLs and filter logic.</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-2">Filter Type</label>
                      <div className="grid grid-cols-3 gap-3">
                        {([
                          { type: 'multi-select', label: 'Multi-Select', desc: 'User can pick multiple values' },
                          { type: 'single-select', label: 'Single-Select', desc: 'User picks one value only' },
                          { type: 'boolean', label: 'Boolean', desc: 'Simple Yes / No toggle' },
                        ] as { type: 'multi-select' | 'single-select' | 'boolean'; label: string; desc: string }[]).map(({ type, label, desc }) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setFilterType(type)}
                            className={`p-4 border text-left text-[10px] font-bold uppercase tracking-wider transition-all ${filterType === type ? 'bg-accent border-accent text-white' : 'bg-white border-border text-text-primary hover:border-accent'}`}
                          >
                            <div className="font-black mb-1">{label}</div>
                            <div className={`text-[9px] normal-case font-normal ${filterType === type ? 'text-white/80' : 'text-text-secondary'}`}>{desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        id="filter-active"
                        type="checkbox"
                        checked={filterIsActive}
                        onChange={(e) => setFilterIsActive(e.target.checked)}
                        className="w-4 h-4 accent-accent"
                      />
                      <label htmlFor="filter-active" className="text-[10px] font-bold uppercase tracking-wider text-text-primary select-none cursor-pointer">
                        Active — Show in Shop & Product Form
                      </label>
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={!filterName.trim()}
                        onClick={() => setFilterBuilderStep(2)}
                        className="px-6 py-2.5 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors disabled:opacity-50"
                      >
                        Continue →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: Category & Gender Scope */}
                {filterBuilderStep === 2 && (
                  <div className="space-y-6">
                    {/* Target Audience / Gender Scope */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-1">
                        1. Target Audience / Gender Scope
                      </h4>
                      <p className="text-[10px] text-text-secondary mb-3">
                        Choose which genders this filter applies to. Leave as "All Genders" if it applies to everyone.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setFilterGenderScope([])}
                          className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border transition-colors ${
                            filterGenderScope.length === 0
                              ? 'bg-accent text-white border-accent shadow-xs'
                              : 'bg-white text-text-primary border-border hover:border-accent'
                          }`}
                        >
                          All Genders
                        </button>
                        {[
                          { id: 'male', label: 'Men / Male' },
                          { id: 'female', label: 'Women / Female' },
                          { id: 'unisex', label: 'Unisex' }
                        ].map((g) => {
                          const isSel = filterGenderScope.includes(g.id);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setFilterGenderScope(prev =>
                                  prev.includes(g.id)
                                    ? prev.filter(x => x !== g.id)
                                    : [...prev, g.id]
                                );
                              }}
                              className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border transition-colors ${
                                isSel
                                  ? 'bg-accent text-white border-accent shadow-xs'
                                  : 'bg-white text-text-primary border-border hover:border-accent'
                              }`}
                            >
                              {g.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Category Scope */}
                    <div className="border-t border-border pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-1">
                        2. Category / Product Type Scope
                      </h4>
                      <p className="text-[10px] text-text-secondary mb-3">
                        The filter will appear in the Shop sidebar and product form only for products in these categories. Leave empty for all collections.
                      </p>
                      <div className="border border-border divide-y divide-border max-h-56 overflow-y-auto">
                        {categories
                          .filter(c => !c.parent_category_id ||
                            !['male', 'female', 'unisex'].includes(c.name?.toLowerCase() || ''))
                          .map(c => (
                            <label key={c.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-subtle cursor-pointer">
                              <input
                                type="checkbox"
                                checked={filterScopeIds.includes(c.id)}
                                onChange={(e) => {
                                  setFilterScopeIds(prev =>
                                    e.target.checked ? [...prev, c.id] : prev.filter(id => id !== c.id)
                                  );
                                }}
                                className="w-3.5 h-3.5 accent-accent"
                              />
                              <span className="text-xs text-text-primary font-medium">{c.name}</span>
                              {c.parent_category_id && (
                                <span className="text-[9px] text-text-secondary ml-auto">sub-category</span>
                              )}
                            </label>
                          ))}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => setFilterScopeIds(
                            categories
                              .filter(c => !c.parent_category_id || !['male', 'female', 'unisex'].includes(c.name?.toLowerCase() || ''))
                              .map(c => c.id)
                          )}
                          className="text-[10px] text-accent hover:underline font-bold uppercase tracking-wider"
                        >
                          Select All
                        </button>
                        <span className="text-text-secondary text-[10px]">·</span>
                        <button
                          type="button"
                          onClick={() => setFilterScopeIds([])}
                          className="text-[10px] text-text-secondary hover:underline font-bold uppercase tracking-wider"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setFilterBuilderStep(1)}
                        className="px-6 py-2.5 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterBuilderStep(3)}
                        className="px-6 py-2.5 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors"
                      >
                        Continue →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: Filter Options */}
                {filterBuilderStep === 3 && (
                  <div className="space-y-5">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-1">
                        Filter Options (values users can pick)
                      </h4>
                      <p className="text-[10px] text-text-secondary">
                        Add each selectable value. Drag ↑↓ to reorder.
                      </p>
                    </div>

                    {/* Add new option input */}
                    {filterType !== 'boolean' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={filterOptionInput}
                          onChange={(e) => setFilterOptionInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddFilterOption(); } }}
                          className="flex-1 px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                          placeholder="e.g. Cotton, Regular Fit, Half Sleeve…"
                        />
                        <button
                          type="button"
                          onClick={handleAddFilterOption}
                          className="px-4 py-2 bg-accent text-white text-xs font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    )}
                    {filterType === 'boolean' && (
                      <div className="bg-bg-subtle border border-border p-3 text-[10px] text-text-secondary">
                        Boolean filters automatically use <strong>Yes / No</strong> as options — no manual values needed.
                      </div>
                    )}

                    {/* Options list */}
                    <div className="border border-border divide-y divide-border/50 max-h-56 overflow-y-auto">
                      {filterOptions.length === 0 ? (
                        <p className="text-[10px] text-text-secondary/50 text-center py-6 italic">No options added yet.</p>
                      ) : (
                        filterOptions.map((o, idx) => (
                          <div key={o.tempId} className="flex items-center gap-3 px-3 py-2.5">
                            <GripVertical size={12} className="text-text-secondary/40 flex-shrink-0" />
                            <span className="text-xs text-text-primary font-medium flex-1">{o.value}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveFilterOption(idx, 'up')}
                                className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-20 transition-colors"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === filterOptions.length - 1}
                                onClick={() => handleMoveFilterOption(idx, 'down')}
                                className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-20 transition-colors"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveFilterOption(o.tempId)}
                                className="p-1 text-text-secondary hover:text-sale transition-colors"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setFilterBuilderStep(2)}
                        className="px-6 py-2.5 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveFilter}
                        disabled={isSavingFilter}
                        className="px-6 py-2.5 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors disabled:opacity-60 flex items-center gap-2"
                      >
                        {isSavingFilter ? <><Loader2 size={12} className="animate-spin" /> Saving...</> : (editingFilter ? 'Update Filter' : 'Save Filter')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          PRODUCT EDIT/ADD DIALOG MODAL
          ========================================== */}
      <AnimatePresence>
        {isProductModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProductModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            {/* Modal box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-4xl bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col max-h-[90vh] overflow-y-auto"
            >

              <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingProduct ? 'Update Item' : 'New Entry'}
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    {editingProduct ? 'Edit Catalog Product' : 'Register New Product'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsProductModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleProductSubmit} className="space-y-6">
                {/* Stepper indicators */}
                <div className="flex gap-4 items-center border-b border-border pb-4 mb-4">
                  <button
                    type="button"
                    onClick={() => setWizardStep(1)}
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors hover:text-accent ${wizardStep === 1 ? 'text-accent font-black' : 'text-text-secondary'}`}
                  >
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] ${wizardStep === 1 ? 'bg-accent text-white font-black' : 'bg-bg-subtle border border-border'}`}>1</span>
                    Product Type
                  </button>
                  <span className="text-border">/</span>
                  <button
                    type="button"
                    disabled={!selectedParentCatId && !newParentCatName.trim()}
                    onClick={() => setWizardStep(2)}
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${!selectedParentCatId && !newParentCatName.trim() ? 'opacity-40 cursor-not-allowed text-text-secondary' : 'cursor-pointer hover:text-accent'} ${wizardStep === 2 ? 'text-accent font-black' : 'text-text-secondary'}`}
                  >
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] ${wizardStep === 2 ? 'bg-accent text-white font-black' : 'bg-bg-subtle border border-border'}`}>2</span>
                    Audience
                  </button>
                  <span className="text-border">/</span>
                  <button
                    type="button"
                    disabled={(!selectedParentCatId && !newParentCatName.trim()) || !selectedGender}
                    onClick={() => setWizardStep(3)}
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${(!selectedParentCatId && !newParentCatName.trim()) || !selectedGender ? 'opacity-40 cursor-not-allowed text-text-secondary' : 'cursor-pointer hover:text-accent'} ${wizardStep === 3 ? 'text-accent font-black' : 'text-text-secondary'}`}
                  >
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] ${wizardStep === 3 ? 'bg-accent text-white font-black' : 'bg-bg-subtle border border-border'}`}>3</span>
                    Details
                  </button>
                </div>

                {/* Step 1: Product Type / Main Category */}
                {wizardStep === 1 && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-2">
                        Step 1: Choose Product Type (Main Category)
                      </h4>
                      <p className="text-[10px] text-text-secondary">
                        Select an existing product type or add a new one.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {categories.filter(c => !c.parent_category_id || (!['male', 'female', 'unisex'].includes(c.name.toLowerCase()) && !['male', 'female', 'unisex'].includes(c.slug.split('-').pop()?.toLowerCase() || ''))).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedParentCatId(c.id);
                            fetchScopedFilters(c.id);
                            setNewParentCatName('');
                            setWizardStep(2);
                          }}
                          className={`p-6 border text-center font-bold uppercase tracking-wider text-[11px] transition-all flex flex-col justify-center items-center h-28 rounded-none ${selectedParentCatId === c.id
                            ? 'bg-accent border-accent text-white shadow-md'
                            : 'bg-white border-border text-text-primary hover:border-accent'
                            }`}
                        >
                          <Package size={18} className="mb-2" />
                          {c.name}
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-border pt-6 mt-6">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-2">
                        Or Create A New Product Type
                      </label>
                      <div className="flex gap-2 max-w-md">
                        <input
                          type="text"
                          value={newParentCatName}
                          onChange={(e) => {
                            setNewParentCatName(e.target.value);
                            setSelectedParentCatId('');
                          }}
                          placeholder="e.g. T-SHIRT, CO-ORDS, HOODIES..."
                          className="flex-1 px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent uppercase tracking-wider font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newParentCatName.trim()) {
                              alert('Please enter a type name.');
                              return;
                            }
                            setWizardStep(2);
                          }}
                          className="bg-accent text-white px-5 py-2 text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors"
                        >
                          Continue
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Target Audience / Gender */}
                {wizardStep === 2 && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary mb-2">
                        Step 2: Who is this product for? (Target Audience)
                      </h4>
                      <p className="text-[10px] text-text-secondary">
                        Specify if this is for Men, Women, or Unisex.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {['Male', 'Female', 'Unisex'].map((gender) => (
                        <button
                          key={gender}
                          type="button"
                          onClick={() => {
                            setSelectedGender(gender as any);
                            fetchScopedFilters(selectedParentCatId, gender);
                            setWizardStep(3);
                          }}
                          className={`p-6 border text-center font-bold uppercase tracking-wider text-[11px] transition-all flex flex-col justify-center items-center h-28 rounded-none ${selectedGender === gender
                            ? 'bg-accent border-accent text-white shadow-md'
                            : 'bg-white border-border text-text-primary hover:border-accent'
                            }`}
                        >
                          <span className="text-lg font-black mb-1">
                            {gender === 'Male' ? '♂' : gender === 'Female' ? '♀' : '⚧'}
                          </span>
                          {gender === 'Male' ? 'Male / Men' : gender === 'Female' ? 'Female / Women' : 'Unisex'}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-3 pt-6 border-t border-border mt-6">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-6 py-2 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 3: Product Details */}
                {wizardStep === 3 && (
                  <div className="space-y-6">
                    {/* Category Selection Summary Badge */}
                    <div className="bg-bg-subtle border border-border p-4 mb-4 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-text-secondary font-bold">Category Setting</span>
                        <div className="text-xs font-bold uppercase tracking-wider mt-1 text-text-primary flex items-center gap-1.5">
                          <span>{newParentCatName.trim() || categories.find(c => c.id === selectedParentCatId)?.name || 'Unassigned Type'}</span>
                          <span className="text-text-secondary">/</span>
                          <span>{selectedGender || 'Unassigned Gender'}</span>
                        </div>
                      </div>
                      {!editingProduct && (
                        <button
                          type="button"
                          onClick={() => setWizardStep(1)}
                          className="text-[10px] uppercase font-bold text-accent hover:underline"
                        >
                          Change Category
                        </button>
                      )}
                    </div>

                    {/* 1. Basic specifications row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                          Product Name
                        </label>
                        <input
                          type="text"
                          required
                          value={prodName}
                          onChange={(e) => {
                            setProdName(e.target.value);
                            if (!editingProduct) setProdSlug(generateSlug(e.target.value));
                          }}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                          placeholder="e.g. Premium Linen Shirt"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                          Slug Identifier
                        </label>
                        <input
                          type="text"
                          required
                          value={prodSlug}
                          onChange={(e) => setProdSlug(e.target.value)}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                          placeholder="premium-linen-shirt"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                          Price (INR)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={prodPrice}
                          onChange={(e) => setProdPrice(e.target.value)}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-semibold"
                          placeholder="₹ 1,499.00"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                          Select Occasion
                        </label>
                        <select
                          value={prodOccasion}
                          onChange={(e) => setProdOccasion(e.target.value)}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent uppercase tracking-wider font-semibold"
                        >
                          <option value="">-- None (General) --</option>
                          {occasionsList.map((occ) => (
                            <option key={occ.id || occ.slug} value={occ.slug}>
                              {occ.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* 2. Description & active status row */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                          Product Description
                        </label>
                        <textarea
                          value={prodDesc}
                          onChange={(e) => setProdDesc(e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent resize-none"
                          placeholder="Details about craftsmanship, weave, materials..."
                        />
                      </div>
                      <div className="flex items-center gap-2 md:mt-6 py-1">
                        <input
                          id="prod-active"
                          type="checkbox"
                          checked={prodActive}
                          onChange={(e) => setProdActive(e.target.checked)}
                          className="w-4 h-4 accent-accent cursor-pointer"
                        />
                        <label htmlFor="prod-active" className="text-[10px] font-bold uppercase tracking-wider text-text-primary select-none cursor-pointer">
                          Active & Publish in Catalog
                        </label>
                      </div>
                    </div>

                    {/* 3. Image Manager section */}
                    <div className="border border-border p-4 bg-bg-subtle space-y-4">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                          Product Image Manager
                        </h4>
                        <p className="text-[10px] text-text-secondary mt-0.5">
                          Add, view, and delete images associated with this product.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          disabled={isUploadingProductImage}
                          onChange={handleProductImageUpload}
                          className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent file:mr-4 file:py-1 file:px-2 file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                        />
                        {isUploadingProductImage && (
                          <span className="text-[9px] text-text-secondary mt-1 block font-bold animate-pulse">
                            Uploading image files...
                          </span>
                        )}
                        <span className="text-[9px] text-text-secondary mt-1 block font-semibold">
                          Upload high-resolution photography. Choose multiple files to upload at once. File is uploaded full size without crop.
                        </span>
                      </div>

                      {prodImages.length === 0 ? (
                        <p className="text-[10px] text-text-secondary text-center py-2">No product images added yet.</p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                          {prodImages.map((img, idx) => (
                            <div key={idx} className="relative aspect-[2/3] bg-white border border-border overflow-hidden group">
                              <img src={img.url} alt="product swatch" className="w-full h-full object-contain bg-bg-subtle" />
                              <button
                                type="button"
                                onClick={() => handleDeleteImage(idx)}
                                className="absolute top-2 right-2 p-1.5 bg-black/60 text-white hover:bg-sale transition-colors shadow-sm z-10"
                                title="Delete Image"
                              >
                                <Trash2 size={12} />
                              </button>

                              {/* Reorder controls overlay on hover */}
                              <div className="absolute inset-x-0 bottom-0 bg-black/70 p-1 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveImage(idx, 'left')}
                                  className="text-white hover:text-accent disabled:opacity-30 text-[10px] font-bold p-1 cursor-pointer"
                                  title="Move Left"
                                >
                                  ◀
                                </button>
                                <span className="text-[9px] font-mono text-white/90">
                                  Pos: {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={idx === prodImages.length - 1}
                                  onClick={() => handleMoveImage(idx, 'right')}
                                  className="text-white hover:text-accent disabled:opacity-30 text-[10px] font-bold p-1 cursor-pointer"
                                  title="Move Right"
                                >
                                  ▶
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 4. Sizing guide configuration */}
                    <div className="border border-border p-4 bg-bg-subtle space-y-4">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                          Size Guide Configuration
                        </h4>
                        <p className="text-[10px] text-text-secondary mt-0.5">
                          Select a pre-existing size chart template or upload a new size guide image.
                        </p>
                      </div>

                      {/* Mode Tabs */}
                      <div className="flex border-b border-border text-[11px] font-bold uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => setSizeGuideMode('template')}
                          className={`px-3 py-2 border-b-2 transition-all cursor-pointer ${sizeGuideMode === 'template' ? 'border-accent text-accent bg-white' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
                        >
                          Use Saved Size Guide
                        </button>
                        <button
                          type="button"
                          onClick={() => setSizeGuideMode('new')}
                          className={`px-3 py-2 border-b-2 transition-all cursor-pointer ${sizeGuideMode === 'new' ? 'border-accent text-accent bg-white' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
                        >
                          Upload New Size Guide Image
                        </button>
                        <button
                          type="button"
                          onClick={() => setSizeGuideMode('legacy')}
                          className={`px-3 py-2 border-b-2 transition-all cursor-pointer ${sizeGuideMode === 'legacy' ? 'border-accent text-accent bg-white' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
                        >
                          HTML Code (Advanced)
                        </button>
                      </div>

                      {/* Option A: Saved Template */}
                      {sizeGuideMode === 'template' && (
                        <div className="space-y-3 pt-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                            Select Pre-existing Size Guide
                          </label>
                          <select
                            value={selectedTemplateId}
                            onChange={(e) => setSelectedTemplateId(e.target.value)}
                            className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-semibold uppercase tracking-wider"
                          >
                            <option value="">-- Select Size Guide Template --</option>
                            {sizeGuideTemplates.map((sg) => (
                              <option key={sg.id} value={sg.id}>
                                {sg.name}
                              </option>
                            ))}
                          </select>

                          {selectedTemplateId && (() => {
                            const selectedSg = sizeGuideTemplates.find(sg => sg.id === selectedTemplateId);
                            if (!selectedSg) return null;
                            return (
                              <div className="p-3 border border-border bg-white flex items-center gap-4 rounded">
                                <img src={selectedSg.image_url} alt={selectedSg.name} className="w-16 h-16 object-contain bg-bg-subtle border border-border flex-shrink-0" />
                                <div>
                                  <p className="text-xs font-bold uppercase tracking-wide text-text-primary">{selectedSg.name}</p>
                                  <p className="text-[10px] text-text-secondary mt-0.5">Template selected. This chart image will be displayed in the size guide modal on the product page.</p>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Option B: Upload New Image */}
                      {sizeGuideMode === 'new' && (
                        <div className="space-y-3 pt-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                              Size Guide Name (e.g. Size Guide for Hoodie)
                            </label>
                            <input
                              type="text"
                              value={newSizeGuideName}
                              onChange={(e) => setNewSizeGuideName(e.target.value)}
                              placeholder="e.g. Size Guide for Hoodie"
                              className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-semibold"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                              Upload Size Chart Image File
                            </label>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isUploadingSizeGuide}
                              onChange={handleSizeGuideImageUpload}
                              className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent file:mr-4 file:py-1 file:px-2 file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                            />
                            {isUploadingSizeGuide && (
                              <span className="text-[9px] text-text-secondary mt-1 block font-bold animate-pulse">
                                Uploading size guide image...
                              </span>
                            )}
                          </div>

                          <div>
                            <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">
                              Or Provide Image URL Directly
                            </label>
                            <input
                              type="text"
                              value={newSizeGuideImageUrl}
                              onChange={(e) => setNewSizeGuideImageUrl(e.target.value)}
                              placeholder="https://..."
                              className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                            />
                          </div>

                          {newSizeGuideImageUrl && (
                            <div className="p-3 border border-border bg-white flex items-center gap-4 rounded">
                              <img src={newSizeGuideImageUrl} alt="preview" className="w-20 h-20 object-contain bg-bg-subtle border border-border flex-shrink-0" />
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wide text-text-primary">{newSizeGuideName || 'New Size Guide'}</p>
                                <p className="text-[10px] text-text-secondary mt-0.5">Preview of size chart image. Will be automatically saved to template library for future products.</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Option C: Legacy HTML */}
                      {sizeGuideMode === 'legacy' && (
                        <div className="pt-1">
                          <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">
                            Custom Size Guide (HTML Table)
                          </label>
                          <textarea
                            value={prodCustomSizeGuide}
                            onChange={(e) => setProdCustomSizeGuide(e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                            placeholder='<table class="w-full text-left text-xs">...</table>'
                          />
                        </div>
                      )}
                    </div>

                    {/* 5. Dynamic Filter Attributes */}
                    {scopedFilters.length > 0 && (
                      <div className="border border-border p-4 bg-bg-subtle space-y-4">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                            Product Filter Attributes
                          </h4>
                          <p className="text-[10px] text-text-secondary mt-0.5">
                            Assign filter values for this product. These drive the Shop sidebar filters.
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {scopedFilters.map((f) => {
                            const options = (f.filter_options || []).sort((a, b) => a.sort_order - b.sort_order);
                            const selected = prodFilterValues[f.slug] || [];
                            if (f.filter_type === 'boolean') {
                              return (
                                <div key={f.id}>
                                  <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">{f.name}</label>
                                  <div className="flex gap-2">
                                    {['yes', 'no'].map(val => {
                                      const isOn = selected.includes(val);
                                      return (
                                        <button
                                          key={val}
                                          type="button"
                                          onClick={() => setProdFilterValues(prev => ({ ...prev, [f.slug]: isOn ? [] : [val] }))}
                                          className={`px-4 py-1.5 text-xs font-bold uppercase tracking-wider border transition-colors ${isOn ? 'bg-accent text-white border-accent' : 'bg-white text-text-primary border-border hover:border-accent'}`}
                                        >
                                          {val}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            }
                            if (f.filter_type === 'single-select') {
                              return (
                                <div key={f.id}>
                                  <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">{f.name}</label>
                                  <select
                                    value={selected[0] || ''}
                                    onChange={(e) => setProdFilterValues(prev => ({
                                      ...prev,
                                      [f.slug]: e.target.value ? [e.target.value] : []
                                    }))}
                                    className="w-full px-2 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                                  >
                                    <option value="">-- None --</option>
                                    {options.map(o => <option key={o.id} value={o.id}>{o.value}</option>)}
                                  </select>
                                </div>
                              );
                            }
                            // multi-select
                            return (
                              <div key={f.id}>
                                <label className="block text-[9px] font-bold uppercase tracking-wider text-text-secondary mb-1">{f.name} <span className="font-normal normal-case">(multi)</span></label>
                                <div className="flex flex-wrap gap-1.5">
                                  {options.map(o => {
                                    const isSel = selected.includes(o.id);
                                    return (
                                      <button
                                        key={o.id}
                                        type="button"
                                        onClick={() => setProdFilterValues(prev => ({
                                          ...prev,
                                          [f.slug]: isSel
                                            ? (prev[f.slug] || []).filter(id => id !== o.id)
                                            : [...(prev[f.slug] || []), o.id]
                                        }))}
                                        className={`px-2.5 py-1 text-[10px] font-bold border transition-colors ${isSel ? 'bg-accent text-white border-accent' : 'bg-white text-text-primary border-border hover:border-accent'}`}
                                      >
                                        {o.value}
                                      </button>
                                    );
                                  })}
                                  {options.length === 0 && <span className="text-[10px] text-text-secondary/50 italic">No options configured</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 6. Variant details (SKU inventory list) */}
                    <div className="border border-border p-4 bg-bg-subtle space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                            Product Variant Ledger
                          </h4>
                          <p className="text-[10px] text-text-secondary mt-0.5">
                            Configure stock levels per size, color, and SKU.
                          </p>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer select-none bg-white border border-border px-2.5 py-1.5 rounded-sm">
                          <input
                            type="checkbox"
                            checked={isPantsProduct}
                            onChange={(e) => setBottomWearOverride(e.target.checked)}
                            className="sr-only peer"
                          />
                          <span className="w-8 h-4 bg-neutral-200 peer-checked:bg-accent rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-3 after:h-3 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-primary">
                            Pant / Jeans / Bottom Wear (26–42)
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-[9px] font-bold uppercase tracking-wide text-text-secondary mb-1">
                            Size
                          </label>
                          <select
                            value={varSize}
                            onChange={(e) => setVarSize(e.target.value)}
                            className="w-full px-2 py-1.5 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                          >
                            {isPantsProduct ? (
                              <>
                                <option value="26">26</option>
                                <option value="28">28</option>
                                <option value="30">30</option>
                                <option value="32">32</option>
                                <option value="34">34</option>
                                <option value="36">36</option>
                                <option value="38">38</option>
                                <option value="40">40</option>
                                <option value="42">42</option>
                                <option value="Free Size">Free Size</option>
                              </>
                            ) : (
                              <>
                                <option value="XS">XS</option>
                                <option value="S">S</option>
                                <option value="M">M</option>
                                <option value="L">L</option>
                                <option value="XL">XL</option>
                                <option value="2XL">2XL</option>
                                <option value="Free Size">Free Size</option>
                              </>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold uppercase tracking-wide text-text-secondary mb-1">
                            Color
                          </label>
                          <input
                            type="text"
                            value={varColor}
                            onChange={(e) => setVarColor(e.target.value)}
                            className="w-full px-2 py-1 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                            placeholder="e.g. Black"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold uppercase tracking-wide text-text-secondary mb-1">
                            Initial Stock Level
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={varStock}
                            onChange={(e) => setVarStock(e.target.value)}
                            className="w-full px-2 py-1 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                            placeholder="20"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold uppercase tracking-wide text-text-secondary mb-1 text-accent font-bold">
                            Automated SKU (Auto)
                          </label>
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={computedSku}
                            className="w-full px-2 py-1 border border-border bg-bg-subtle text-text-secondary text-xs font-mono font-bold select-all"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleAddVariant}
                        className="w-full border border-accent bg-white text-text-primary py-2 text-[10px] font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors shadow-xs"
                      >
                        + Append Variant to Product
                      </button>

                      {prodVariants.length === 0 ? (
                        <p className="text-[10px] text-text-secondary text-center py-2">No variants created for this product.</p>
                      ) : (
                        <div className="max-h-40 overflow-y-auto divide-y divide-border border border-border bg-white">
                          {prodVariants.map((v, idx) => (
                            <div key={idx} className="flex justify-between items-center p-3 text-xs">
                              <span className="font-mono font-medium text-text-primary">{v.sku}</span>
                              <span className="text-text-secondary">
                                Size: {v.size} │ Color: {v.color} │ Stock: {v.stock_qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteVariant(idx)}
                                className="text-text-secondary hover:text-sale p-1 transition-colors"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Form Controls */}
                    <div className="flex justify-end gap-3 pt-6 border-t border-border">
                      {!editingProduct && (
                        <button
                          type="button"
                          onClick={() => setWizardStep(2)}
                          className="px-6 py-3 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors mr-auto"
                        >
                          Back
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsProductModalOpen(false)}
                        className="px-6 py-3 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors"
                      >
                        Discard Changes
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingProduct}
                        className="px-6 py-3 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {isSavingProduct ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            Saving...
                          </>
                        ) : (
                          editingProduct ? 'Update Product' : 'Save Catalog Product'
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          CATEGORY EDIT/ADD DIALOG MODAL
          ========================================== */}
      <AnimatePresence>
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCategoryModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            {/* Modal box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col max-h-[90vh] overflow-y-auto"
            >

              <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingCategory ? 'Update Group' : 'New Group'}
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    {editingCategory ? 'Edit Category' : 'Create Category Group'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCategorySubmit} className="space-y-4">

                {/* Category Name */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => {
                      setCatName(e.target.value);
                      if (!editingCategory) setCatSlug(generateSlug(e.target.value));
                    }}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                    placeholder="e.g. Shirts"
                  />
                </div>

                {/* Slug */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Slug
                  </label>
                  <input
                    type="text"
                    required
                    value={catSlug}
                    onChange={(e) => setCatSlug(e.target.value)}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                    placeholder="shirts"
                  />
                  {catSlug.trim() && categories.some(c => c.slug.toLowerCase() === catSlug.trim().toLowerCase() && c.id !== editingCategory?.id) && (
                    <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded mt-1 font-medium">
                      Note: Slug &quot;{catSlug.trim()}&quot; is already in use. It will automatically be suffixed (e.g. &quot;{catSlug.trim()}-1&quot;) on save to keep it unique.
                    </p>
                  )}
                </div>

                {/* Parent category */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Parent Category Group
                  </label>
                  <select
                    value={catParent}
                    onChange={(e) => {
                      const newParentId = e.target.value;
                      setCatParent(newParentId);
                      if (!editingCategory && catName.trim()) {
                        const parentObj = categories.find(c => c.id === newParentId);
                        const base = generateSlug(catName);
                        if (parentObj?.slug && !base.startsWith(parentObj.slug)) {
                          setCatSlug(`${parentObj.slug}-${base}`);
                        } else {
                          setCatSlug(base);
                        }
                      }
                    }}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent uppercase font-semibold"
                  >
                    <option value="">None (Top Level — Visible on Homepage &amp; Shop Filters)</option>
                    {categories
                      .filter(c => !c.parent_category_id && c.id !== editingCategory?.id && !['male', 'female', 'unisex'].includes(c.name.toLowerCase()))
                      .map((c) => (
                        <option key={c.id} value={c.id}>Subcategory of {c.name}</option>
                      ))}
                  </select>
                  <p className="text-[9px] text-text-secondary mt-1">
                    Leave as "None (Top Level)" to display this category on the Homepage Collections Carousel and in Shop filter bars.
                  </p>
                </div>

                {/* Category Cover Image */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Category Cover / Mockup Image
                  </label>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={catImageUrl}
                      onChange={(e) => setCatImageUrl(e.target.value)}
                      placeholder="Paste mockup image URL (https://...)"
                      className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-secondary uppercase font-semibold">Or upload:</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingCategory}
                        onChange={(e) => handleImageUpload(e, 'category')}
                        className="text-xs text-text-primary file:mr-2 file:py-1 file:px-2.5 file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-accent file:text-white hover:file:bg-accent-hover cursor-pointer"
                      />
                    </div>
                  </div>
                  {isUploadingCategory && (
                    <span className="text-[9px] text-accent mt-1 block font-bold animate-pulse">
                      Uploading image file...
                    </span>
                  )}
                  {catImageUrl ? (
                    <div className="mt-2 space-y-2">
                      <div className="w-24 aspect-[3/4] bg-bg-subtle relative overflow-hidden border border-border">
                        <img src={catImageUrl} alt="Category Preview" className="w-full h-full object-cover" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setCatImageUrl('')}
                        className="text-[10px] text-sale font-bold hover:underline cursor-pointer flex items-center gap-1"
                      >
                        <X size={10} className="stroke-[2]" /> Clear Cover Image
                      </button>
                    </div>
                  ) : (
                    <span className="text-[9px] text-text-secondary mt-1 block font-semibold">
                      Upload or paste a cover image representing this category (used for the Homepage carousel and catalog grids).
                    </span>
                  )}
                </div>

                {/* Category size guide html */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Category Default Size Guide (HTML Table)
                  </label>
                  <textarea
                    value={catSizeGuide}
                    onChange={(e) => setCatSizeGuide(e.target.value)}
                    rows={6}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                    placeholder='<table class="w-full text-left text-xs border-collapse">...</table>'
                  />
                </div>

                {/* Controls */}
                <div className="flex justify-end gap-2 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(false)}
                    className="px-4 py-2 border border-border bg-white text-text-primary text-[10px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors shadow-sm"
                  >
                    Save Category
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          CUSTOMER ORDER DETAILS OVERLAY MODAL
          ========================================== */}
      <AnimatePresence>
        {isOrderModalOpen && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOrderModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            {/* Modal Container */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-4xl bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    Transaction Detail Explorer
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    Order Ref: #{selectedOrder.order_number || (selectedOrder.tracking_id && (selectedOrder.tracking_id.toUpperCase().startsWith('ZPN-') || selectedOrder.tracking_id.toUpperCase().startsWith('ZP-')) ? selectedOrder.tracking_id : `ZPN-${selectedOrder.id.slice(0, 4).toUpperCase()}`)}
                  </h3>
                  <p className="text-[10px] text-text-secondary font-mono mt-0.5">
                    UUID: {selectedOrder.id}
                  </p>
                </div>
                <button
                  onClick={() => setIsOrderModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* Left Side: Info blocks */}
                <div className="md:col-span-7 space-y-6">
                  {/* Shipping Address details */}
                  <div className="bg-bg-subtle p-5 border border-border">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-primary mb-3 pb-1 border-b border-border">
                      Customer & Shipping Details
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-text-secondary font-medium">Buyer: </span>
                        <span className="text-text-primary font-bold">{selectedOrder.profiles?.name || 'Guest / Anonymous'}</span>
                      </div>
                      <div>
                        <span className="text-text-secondary font-medium">Phone: </span>
                        <span className="text-text-primary font-mono font-bold">{selectedOrder.profiles?.phone || 'No phone provided'}</span>
                      </div>
                      <div className="pt-2 border-t border-border/60">
                        <span className="text-text-secondary font-medium">Recipient Name: </span>
                        <span className="text-text-primary font-semibold">{selectedOrder.addresses?.recipient_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-text-secondary font-medium">Shipping Phone: </span>
                        <span className="text-text-primary font-mono font-semibold">{selectedOrder.addresses?.phone_primary || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-text-secondary font-medium">Address: </span>
                        <span className="text-text-primary font-semibold">
                          {selectedOrder.addresses?.line1 || 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="text-text-secondary font-medium">City / State: </span>
                        <span className="text-text-primary font-semibold">
                          {selectedOrder.addresses?.city || 'N/A'}, {selectedOrder.addresses?.state || 'N/A'} - {selectedOrder.addresses?.pincode || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Financial Breakdown / Coupon info */}
                  <div className="bg-bg-subtle p-5 border border-border">
                    <div className="flex justify-between items-center mb-3 pb-1 border-b border-border">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-primary">
                        Financial Transaction Receipt
                      </h4>
                      <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                        selectedOrder.payment_status === 'paid'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}>
                        {selectedOrder.payment_status === 'paid' ? 'Paid' : 'Not Paid'}
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Subtotal:</span>
                        <span className="font-semibold text-text-primary font-mono">₹{Number(selectedOrder.subtotal || selectedOrder.total).toFixed(2)}</span>
                      </div>
                      {selectedOrder.coupon_code && (
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Coupon Discount ({selectedOrder.coupon_code}):</span>
                          <span className="font-mono">-₹{Number(selectedOrder.discount_amount || 0).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Shipping Cost:</span>
                        <span className="font-semibold text-text-primary font-mono">₹{Number(selectedOrder.shipping_cost || 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                        <span>Grand Total Paid:</span>
                        <span className="text-accent font-mono">₹{Number(selectedOrder.total).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Order Items list */}
                  <div className="border border-border">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-primary p-4 bg-bg-subtle border-b border-border">
                      Ordered SKU Items ({selectedOrderItems.length})
                    </h4>
                    {loadingOrderItems ? (
                      <div className="p-8 text-center text-xs text-text-secondary flex flex-col items-center gap-2">
                        <Loader2 size={20} className="animate-spin text-text-secondary" />
                        Fetching order items...
                      </div>
                    ) : selectedOrderItems.length === 0 ? (
                      <div className="p-8 text-center text-xs text-text-secondary">
                        No items found for this order.
                      </div>
                    ) : (
                      <div className="divide-y divide-border max-h-64 overflow-y-auto">
                        {selectedOrderItems.map((item: any) => (
                          <div key={item.id} className="p-4 flex items-center justify-between text-xs hover:bg-bg-subtle transition-colors">
                            <div className="space-y-1 pr-4">
                              <span className="font-bold text-text-primary uppercase tracking-wide">
                                {item.product_variants?.products?.name || 'Unknown Product'}
                              </span>
                              <div className="text-[10px] text-text-secondary font-mono">
                                Size: {item.product_variants?.size || 'N/A'} │ Color: {item.product_variants?.color || 'N/A'}
                              </div>
                              <div className="text-[9px] text-text-secondary/80 font-mono">
                                SKU: {item.product_variants?.sku || 'N/A'}
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <div className="font-mono text-text-secondary">
                                {item.quantity} x ₹{Number(item.price_at_purchase).toFixed(2)}
                              </div>
                              <div className="font-bold text-text-primary font-mono mt-0.5">
                                ₹{Number(item.quantity * item.price_at_purchase).toFixed(2)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side: Update status controls */}
                <div className="md:col-span-5 bg-bg-subtle p-5 border border-border flex flex-col justify-between">
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-primary mb-3 pb-1 border-b border-border">
                      Fulfillment Controls
                    </h4>

                    {/* Status selection */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        Order Status
                      </label>
                      <select
                        value={orderUpdateStatus}
                        onChange={(e) => setOrderUpdateStatus(e.target.value)}
                        className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      >
                        <option value="pending">Pending (Unfulfilled)</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped (Dispatched)</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled (Voided)</option>
                      </select>
                    </div>

                    {/* Courier Partner Selection */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        Courier Partner
                      </label>
                      <select
                        value={selectedCourierPartner}
                        onChange={(e) => setSelectedCourierPartner(e.target.value)}
                        className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      >
                        <option value="">Select Carrier...</option>
                        {courierPartners.map((partner) => (
                          <option key={partner.id} value={partner.name}>
                            {partner.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Tracking ID */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                        Courier Tracking Number / AWB
                      </label>
                      <input
                        type="text"
                        value={orderUpdateTracking}
                        onChange={(e) => setOrderUpdateTracking(e.target.value)}
                        className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                        placeholder="e.g. DEL123456789"
                      />
                      <p className="text-[10px] text-text-secondary mt-1">
                        Once saved, this tracking number will immediately appear on the client's order history dashboard.
                      </p>
                    </div>
                  </div>

                  <div className="pt-8 border-t border-border flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => setOrderToDelete(selectedOrder)}
                      className="py-2.5 px-4 border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold uppercase tracking-widest hover:bg-rose-100 transition-colors shadow-xs flex items-center justify-center gap-1.5"
                    >
                      <Trash2 size={13} />
                      Delete Order
                    </button>
                    <div className="flex-1 flex gap-3">
                      <button
                        type="button"
                        onClick={() => setIsOrderModalOpen(false)}
                        className="flex-1 py-2.5 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors shadow-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleUpdateOrder}
                        className="flex-1 py-2.5 bg-accent text-white text-xs font-bold uppercase tracking-widest hover:bg-accent-hover transition-colors shadow-sm"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          COUPON EDIT/ADD DIALOG MODAL
          ========================================== */}
      <AnimatePresence>
        {isCouponModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCouponModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingCoupon ? 'Edit Campaign' : 'New Campaign'}
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    {editingCoupon ? 'Modify Coupon' : 'Create Coupon Code'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsCouponModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCouponSubmit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Coupon Code
                  </label>
                  <input
                    type="text"
                    required
                    value={couponCodeForm}
                    onChange={(e) => setCouponCodeForm(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono uppercase"
                    placeholder="e.g. EXTRA20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Discount Type
                    </label>
                    <select
                      value={couponDiscountType}
                      onChange={(e: any) => setCouponDiscountType(e.target.value)}
                      className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Value
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="any"
                      value={couponValue}
                      onChange={(e) => setCouponValue(e.target.value)}
                      className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent"
                      placeholder={couponDiscountType === 'percentage' ? 'e.g. 10 for 10%' : 'e.g. 100 for ₹100'}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1 flex items-center gap-1">
                      <Calendar size={11} /> Expiry Date
                    </label>
                    <input
                      type="date"
                      required
                      value={couponExpiry}
                      onChange={(e) => setCouponExpiry(e.target.value)}
                      className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent cursor-pointer font-bold uppercase text-[10px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                      Min Order Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={couponMinOrder}
                      onChange={(e) => setCouponMinOrder(e.target.value)}
                      className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-bold"
                      placeholder="e.g. 1000"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsCouponModalOpen(false)}
                    className="px-4 py-2 border border-border bg-white text-text-primary text-[10px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors shadow-sm"
                  >
                    Save Coupon
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          COURIER PARTNER EDIT/ADD DIALOG MODAL
          ========================================== */}
      <AnimatePresence>
        {isCourierModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCourierModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingCourier ? 'Edit Partner' : 'New Carrier'}
                  </span>
                  <h3 className="text-lg font-heading font-black uppercase mt-1 text-text-primary">
                    {editingCourier ? 'Modify Courier Partner' : 'Register Courier Partner'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsCourierModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCourierSubmit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Courier Partner Name
                  </label>
                  <input
                    type="text"
                    required
                    value={courierNameForm}
                    onChange={(e) => setCourierNameForm(e.target.value)}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-bold"
                    placeholder="e.g. Delhivery"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Tracking URL Template Link
                  </label>
                  <input
                    type="url"
                    required
                    value={courierTrackingTemplate}
                    onChange={(e) => setCourierTrackingTemplate(e.target.value)}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                    placeholder="e.g. https://www.delhivery.com/track?id="
                  />
                  <p className="text-[10px] text-text-secondary mt-1">
                    Enter the carrier tracking page URL. The tracking ID will be appended directly to the end of this link.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsCourierModalOpen(false)}
                    className="px-4 py-2 border border-border bg-white text-text-primary text-[10px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors shadow-sm"
                  >
                    Save Partner
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          OCCASION TYPE ADD / EDIT MODAL
          ========================================== */}
      <AnimatePresence>
        {isOccasionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOccasionModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white border border-border p-6 shadow-2xl z-10 flex flex-col"
            >
              <div className="flex justify-between items-center border-b border-border pb-3 mb-4">
                <div>
                  <span className="text-[9px] uppercase tracking-widest text-text-secondary font-black bg-bg-subtle px-2 py-0.5 border border-border">
                    {editingOccasion ? 'Edit Occasion' : 'New Occasion'}
                  </span>
                  <h3 className="text-sm font-heading font-black uppercase mt-1 text-text-primary">
                    {editingOccasion ? 'Modify Occasion Type' : 'Create Occasion Type'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOccasionModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={16} />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!occFormName.trim()) {
                    alert('Occasion name is required.');
                    return;
                  }
                  const slug = (occFormSlug.trim() || occFormName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
                  try {
                    if (editingOccasion) {
                      const { error } = await supabase
                        .from('occasions' as any)
                        .update({
                          name: occFormName.trim(),
                          slug: slug
                        })
                        .eq('id', editingOccasion.id);
                      if (error) throw error;
                      triggerNotification(`Occasion "${occFormName}" updated!`);
                    } else {
                      const nextOrder = occasionsList.length > 0 ? Math.max(...occasionsList.map(o => o.sort_order || 0)) + 1 : 1;
                      const { error } = await supabase
                        .from('occasions' as any)
                        .insert({
                          name: occFormName.trim(),
                          slug: slug,
                          sort_order: nextOrder,
                          is_active: true
                        });
                      if (error) throw error;
                      triggerNotification(`Occasion "${occFormName}" created!`);
                      setSelectedOccasion(slug);
                    }
                    setIsOccasionModalOpen(false);
                    fetchData();
                  } catch (saveErr: any) {
                    console.error('Error saving occasion:', saveErr);
                    alert(saveErr.message || 'Error saving occasion. Make sure table "occasions" exists in Supabase.');
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Occasion Name
                  </label>
                  <input
                    type="text"
                    required
                    value={occFormName}
                    onChange={(e) => {
                      setOccFormName(e.target.value);
                      if (!editingOccasion) {
                        setOccFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
                      }
                    }}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-semibold"
                    placeholder="e.g. Festive, Wedding, Vacation..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-primary mb-1">
                    Slug / URL Key
                  </label>
                  <input
                    type="text"
                    required
                    value={occFormSlug}
                    onChange={(e) => setOccFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ''))}
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs focus:outline-none focus:border-accent font-mono"
                    placeholder="e.g. festive, wedding"
                  />
                  <p className="text-[10px] text-text-secondary mt-1">
                    This is used in the shop link, e.g. <span className="font-mono text-accent">/shop?occasion={occFormSlug || 'slug'}</span>
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsOccasionModalOpen(false)}
                    className="px-4 py-2 border border-border bg-white text-text-primary text-[10px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-accent text-white text-[10px] font-bold uppercase tracking-wider hover:bg-accent-hover transition-colors shadow-sm"
                  >
                    {editingOccasion ? 'Update Occasion' : 'Create Occasion'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          DELETE ALL TEST ORDERS & TRANSACTIONS MODAL
          ========================================== */}
      <AnimatePresence>
        {isDeleteAllOrdersModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!isDeletingOrders) setIsDeleteAllOrdersModalOpen(false);
              }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-border p-6 md:p-8 shadow-2xl z-10 flex flex-col"
            >
              <div className="flex justify-between items-start border-b border-border pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                    <Trash2 size={20} className="stroke-[2.2]" />
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-widest text-rose-600 font-black bg-rose-50 px-2 py-0.5 border border-rose-200">
                      Danger Zone
                    </span>
                    <h3 className="text-base font-heading font-black uppercase mt-1 text-text-primary">
                      Delete Test Orders & Transactions
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeletingOrders}
                  onClick={() => setIsDeleteAllOrdersModalOpen(false)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-rose-50/70 border border-rose-200 text-rose-900 rounded-sm space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                    <span>Permanent Deletion Warning</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-rose-800">
                    This will permanently delete all <strong>{recentOrders.length}</strong> orders, customer line items, and transaction logs recorded during testing.
                  </p>
                </div>

                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 text-emerald-900 rounded-sm">
                  <div className="font-bold text-emerald-800 flex items-center gap-1.5 mb-1">
                    <Check size={14} className="text-emerald-600 shrink-0" />
                    <span>Store Catalog Is 100% Protected</span>
                  </div>
                  <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                    Your final products, product variants, categories, images, coupons, and size guides will <strong>remain completely untouched</strong>.
                  </p>
                </div>

                <div className="pt-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-text-secondary mb-1.5">
                    Type <span className="text-rose-600 font-mono font-black">DELETE</span> to confirm:
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmInput}
                    onChange={(e) => setDeleteConfirmInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && deleteConfirmInput.trim().toUpperCase() === 'DELETE' && !isDeletingOrders) {
                        e.preventDefault();
                        handleDeleteAllOrders();
                      }
                    }}
                    placeholder="Type DELETE"
                    className="w-full px-3 py-2 border border-border bg-white text-text-primary text-xs font-mono uppercase focus:outline-none focus:border-rose-500"
                    disabled={isDeletingOrders}
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-border">
                <button
                  type="button"
                  disabled={isDeletingOrders}
                  onClick={() => {
                    setIsDeleteAllOrdersModalOpen(false);
                    setDeleteConfirmInput('');
                  }}
                  className="px-4 py-2.5 border border-border bg-white text-text-primary text-xs font-bold uppercase tracking-widest hover:bg-bg-subtle transition-colors shadow-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmInput.trim().toUpperCase() !== 'DELETE' || isDeletingOrders}
                  onClick={handleDeleteAllOrders}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isDeletingOrders ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={13} />
                      Confirm Delete All ({recentOrders.length})
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          DELETE SINGLE ORDER CONFIRMATION MODAL
          ========================================== */}
      <AnimatePresence>
        {orderToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!isDeletingOrders) setOrderToDelete(null);
              }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white border border-border p-6 shadow-2xl z-10 flex flex-col"
            >
              <div className="flex justify-between items-start border-b border-border pb-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                    <Trash2 size={16} />
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-widest text-rose-600 font-bold bg-rose-50 px-2 py-0.5 border border-rose-200">
                      Delete Order
                    </span>
                    <h3 className="text-sm font-heading font-black uppercase mt-1 text-text-primary">
                      Confirm Deletion
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeletingOrders}
                  onClick={() => setOrderToDelete(null)}
                  className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-subtle transition-colors rounded-full"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <p className="text-text-secondary">
                  Are you sure you want to permanently delete this order and its transaction record?
                </p>
                <div className="p-3 bg-bg-subtle border border-border space-y-1 font-mono text-[11px]">
                  <div>
                    <span className="text-text-secondary">Ref:</span>{' '}
                    <span className="font-bold text-text-primary">
                      #{orderToDelete.order_number || orderToDelete.id.slice(0, 8)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary">Customer:</span>{' '}
                    <span className="font-semibold text-text-primary">
                      {orderToDelete.profiles?.name || 'Guest'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary">Total:</span>{' '}
                    <span className="font-bold text-text-primary">
                      ₹{Number(orderToDelete.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-border">
                <button
                  type="button"
                  disabled={isDeletingOrders}
                  onClick={() => setOrderToDelete(null)}
                  className="px-3.5 py-2 border border-border bg-white text-text-primary text-[11px] font-bold uppercase tracking-wider hover:bg-bg-subtle transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingOrders}
                  onClick={() => handleDeleteOrder(orderToDelete.id)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isDeletingOrders ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={12} />
                      Delete Order
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
