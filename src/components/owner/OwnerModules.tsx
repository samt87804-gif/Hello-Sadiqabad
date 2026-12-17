import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../lib/i18n';
import { getSafeOwnerNotificationPath } from '../../lib/notifications';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Edit2,
  Eye,
  Lock,
  MessageCircle,
  MessageSquareReply,
  Phone,
  Plus,
  Package,
  Pencil,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  InquiryRow,
  InquiryStatus,
  NotificationRow,
  OfferRow,
  PlanRow,
  ProductRow,
  ProductVariantInput,
  ReviewRow,
  SubmissionRow,
} from '../../types/database';
import type { BusinessPublicView, OwnerDashboardStats } from '../../types/directory';
import { formatDateShort } from '../../lib/format';
import { buildTelUrl, buildWhatsAppUrl, formatPkPhoneDisplay, isValidHttpsUrl } from '../../lib/phone';
import { effectivePlanCode } from '../../lib/searchFilter';
import { filterOwnerNotifications, type OwnerNotificationReadFilter, type OwnerNotificationTypeFilter } from '../../lib/ownerNotificationFilters';
import { DemoModeNotice } from '../ui/DemoModeNotice';
import {
  countEffectiveActiveOffers,
  getEffectiveOfferStatus,
  getDefaultOfferExpiryDate,
  getPakistanDateString,
  getPlanOfferLimit,
  getOfferDiscountLabel,
} from '../../lib/offers';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/FormFields';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { OwnerEngagementChart } from './OwnerEngagementChart';
import { buildOwnerEngagementCsv } from '../../lib/ownerDashboardExport';
import { uploadOwnerOfferPoster } from '../../lib/ownerOfferPosterUpload';
import { useToast } from '../ui/Toast';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { fetchOwnerPaymentHistory, fetchPublicSiteSettings, retryOwnerBusinessMediaCleanup, submitPlanUpgradeRequest, submitPremiumTrialRequest, type OwnerPlanSchedule } from '../../lib/api';
import { DEFAULT_PLAN_PAYMENT_SETTINGS, type PlanPaymentMethodKey, type PlanPaymentSettings } from '../../lib/siteSettings';
import { getActiveProductLimit } from '../../lib/productEntitlements';
import { OwnerProductPhotoManager } from './OwnerProductPhotoManager';
import { OwnerOfferPosterManager } from './OwnerOfferPosterManager';

export function ProductCatalogueManager({
  business,
  products,
  requests,
  plan,
  initialSearch = '',
  onSave,
  onDelete,
}: {
  business: BusinessPublicView;
  products: ProductRow[];
  requests: SubmissionRow[];
  plan: PlanRow | null;
  initialSearch?: string;
  onSave: (product: Partial<ProductRow> & { business_id: string; name_en: string }, requestKey?: string, primaryImageFile?: File | null) => Promise<void>;
  onDelete: (id: string) => Promise<boolean | void>;
}) {
  const { showToast } = useToast();
  const productRequests = requests.filter((request) => request.type === 'owner_product' && request.business_id === business.id).slice(0, 6);
  const maxProducts = getActiveProductLimit(plan);
  const activeProductCount = products.filter((product) => product.is_active).length;
  const pendingNewProductCount = requests.filter((request) =>
    request.type === 'owner_product' &&
    request.business_id === business.id &&
    (request.status === 'new' || request.status === 'in_review') &&
    (request.payload.action ?? 'upsert') === 'upsert' &&
    request.payload.is_active !== false &&
    !request.payload.id
  ).length;
  const canAddProduct = activeProductCount + pendingNewProductCount < maxProducts;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionUr, setDescriptionUr] = useState('');
  const [metaTitleEn, setMetaTitleEn] = useState('');
  const [metaDescriptionEn, setMetaDescriptionEn] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [variants, setVariants] = useState<ProductVariantInput[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [primaryImageFile, setPrimaryImageFile] = useState<File | null>(null);
  const [primaryImagePreviewUrl, setPrimaryImagePreviewUrl] = useState<string | null>(null);
  const [catalogueSearch, setCatalogueSearch] = useState(initialSearch);
  useEffect(() => setCatalogueSearch(initialSearch), [initialSearch]);
  useEffect(() => {
    if (!primaryImageFile) { setPrimaryImagePreviewUrl(null); return; }
    const previewUrl = URL.createObjectURL(primaryImageFile);
    setPrimaryImagePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [primaryImageFile]);
  const visibleProducts = products.filter((product) => {
    const query = catalogueSearch.trim().toLocaleLowerCase();
    return !query || product.name_en.toLocaleLowerCase().includes(query) ||
      (product.name_ur ?? '').toLocaleLowerCase().includes(query);
  });

  const openNew = () => {
    if (!canAddProduct) {
      showToast(
        maxProducts === 0
          ? 'The product catalogue is available on Premium only.'
          : `Your plan allows up to ${maxProducts} active products. Hide a product or upgrade your plan to add another.`,
        'error'
      );
      return;
    }
    setEditing(null);
    setRequestKey(crypto.randomUUID());
    setPrimaryImageFile(null);
    setNameEn('');
    setNameUr('');
    setDescriptionEn('');
    setDescriptionUr('');
    setMetaTitleEn('');
    setMetaDescriptionEn('');
    setPrice('');
    setImageUrl('');
    setVariants([]);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (product: ProductRow) => {
    setEditing(product);
    setRequestKey(null);
    setPrimaryImageFile(null);
    setNameEn(product.name_en);
    setNameUr(product.name_ur ?? '');
    setDescriptionEn(product.description_en ?? '');
    setDescriptionUr(product.description_ur ?? '');
    setMetaTitleEn(product.meta_title_en ?? '');
    setMetaDescriptionEn(product.meta_description_en ?? '');
    setPrice(product.price === null ? '' : String(product.price));
    setImageUrl(product.image_url ?? '');
    setVariants((product.variants ?? []).map((variant) => ({ ...variant })));
    setIsActive(product.is_active);
    setModalOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = nameEn.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      showToast('Product name must be between 2 and 120 characters.', 'error');
      return;
    }
    if (metaTitleEn.trim().length > 120 || metaDescriptionEn.trim().length > 160) {
      showToast('SEO title must be 120 characters or fewer and SEO description 160 characters or fewer.', 'error');
      return;
    }
    const parsedPrice = price.trim() ? Number(price) : null;
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      showToast('Enter a valid non-negative price in PKR.', 'error');
      return;
    }
    if (variants.length > 30) {
      showToast('A product can have at most 30 variants.', 'error');
      return;
    }
    const normalizedVariants = variants.map((variant, index) => ({
      ...(variant.id ? { id: variant.id } : {}),
      name_en: variant.name_en.trim(),
      name_ur: variant.name_ur?.trim() || null,
      price_override: variant.price_override ?? null,
      is_active: variant.is_active ?? true,
      sort_order: index,
    }));
    const variantNames = normalizedVariants.map((variant) => variant.name_en.toLocaleLowerCase());
    if (normalizedVariants.some((variant) => !variant.name_en || variant.name_en.length > 80) ||
        new Set(variantNames).size !== variantNames.length ||
        normalizedVariants.some((variant) => variant.name_ur && variant.name_ur.length > 80) ||
        normalizedVariants.some((variant) => variant.price_override !== null &&
          (!Number.isFinite(variant.price_override) || variant.price_override < 0))) {
      showToast('Check variant names and optional prices. Names must be unique and no longer than 80 characters.', 'error');
      return;
    }
    setSaving(true);
    const activeRequestKey = editing ? undefined : requestKey ?? crypto.randomUUID();
    if (!editing && !requestKey) setRequestKey(activeRequestKey ?? null);
    try {
      await onSave({
        ...(editing ? { id: editing.id } : {}),
        business_id: business.id,
        name_en: trimmedName,
        name_ur: nameUr.trim() || null,
        description_en: descriptionEn.trim() || null,
        description_ur: descriptionUr.trim() || null,
        meta_title_en: metaTitleEn.trim() || null,
        meta_description_en: metaDescriptionEn.trim() || null,
        price: parsedPrice,
        image_url: imageUrl.trim() || null,
        variants: normalizedVariants,
        is_active: isActive,
        sort_order: editing?.sort_order ?? products.length,
      }, activeRequestKey, editing ? null : primaryImageFile);
      showToast('Product request sent to Admin for approval. It will appear publicly after approval.', 'success');
      setRequestKey(null);
      setPrimaryImageFile(null);
      setModalOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Product could not be saved.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Products Catalogue</h2>
          <p className="text-xs text-on-surface-variant">
            {maxProducts > 0
              ? `Your plan allows up to ${maxProducts} active products for ${business.name_en}. New products and edits need Admin approval; deletion is immediate.`
              : `Product catalogue is available on Premium only for ${business.name_en}.`}
          </p>
          <p className="font-urdu text-xs text-primary mt-1" dir="rtl">فعال مصنوعات کی حد آپ کے پلان کے مطابق ہے</p>
          {pendingNewProductCount > 0 && <p className="text-xs text-warning">New product requests awaiting approval: {pendingNewProductCount}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={async () => {
            const complete = await retryOwnerBusinessMediaCleanup(business.id);
            showToast(complete ? 'Media cleanup complete hai.' : 'Kuch media cleanup abhi pending hai.', complete ? 'success' : 'info');
          }}>
            Retry media cleanup
          </Button>
          <Button onClick={openNew} disabled={!canAddProduct} leftIcon={<Plus className="w-4 h-4" />}>
            Add Product ({activeProductCount}/{maxProducts})
          </Button>
        </div>
      </div>

      {productRequests.length > 0 && <Card className="p-4 space-y-2 border border-secondary/30"><h3 className="text-sm font-bold text-on-surface">Product approval requests</h3>{productRequests.map((request)=><div key={request.id} className="flex items-center justify-between gap-3 text-xs border-t border-outline-variant/20 pt-2"><span className="min-w-0 truncate text-on-surface">{String(request.payload.name_en??request.payload.action??'Product change')}</span><Badge variant={request.status==='done'?'success':request.status==='rejected'?'danger':'warning'}>{request.status==='done'?'Approved':request.status==='rejected'?'Rejected':'Awaiting Admin'}</Badge></div>)}</Card>}
      {products.length > 0 && <label className="block text-xs font-semibold text-on-surface-variant">Search products<input value={catalogueSearch} onChange={(event) => setCatalogueSearch(event.target.value)} maxLength={80} placeholder="Product name / product name in Urdu" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm font-normal text-on-surface" /></label>}
      {products.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <Package className="w-9 h-9 mx-auto text-primary" />
          <p className="text-sm font-bold text-on-surface">No products added yet</p>
          <p className="text-xs text-on-surface-variant">
            {maxProducts > 0
              ? `Add up to ${maxProducts} active products to display on your public business profile.`
              : 'Product catalogue is available on Premium only.'}
          </p>
          <div><Button size="sm" onClick={openNew} disabled={!canAddProduct}>Add your first product</Button></div>
        </Card>
      ) : (
        visibleProducts.length === 0 ? <Card className="p-6 text-center text-sm text-on-surface-variant">No products match this search.</Card> : <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleProducts.map((product) => (
            <Card key={product.id} className="p-4 flex flex-col gap-3">
              {product.image_url && (
                <ImageWithFallback src={product.image_url} alt={product.name_en} className="w-full h-36 object-cover rounded-xl bg-surface-container-low" fallbackLabel="Image unavailable"/>
              )}
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-on-surface">{product.name_en}</h3>
                <Badge variant={product.is_active ? 'success' : 'neutral'}>{product.is_active ? 'Visible' : 'Hidden'}</Badge>
              </div>
              {product.name_ur && <p className="font-urdu text-sm text-primary" dir="rtl">{product.name_ur}</p>}
              {product.description_en && <p className="text-xs text-on-surface-variant">{product.description_en}</p>}
              {product.slug && product.is_active && (
                <a href={`https://hellosadiqabad.com/product/${product.slug}`} target="_blank" rel="noopener noreferrer"
                  className="text-xs font-semibold text-primary hover:underline">Open public product page</a>
              )}
              {product.price !== null && <p className="text-sm font-bold text-on-surface">{new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 2 }).format(product.price)}</p>}
              {product.variants?.some((variant) => variant.is_active) && (
                <p className="text-xs text-on-surface-variant">
                  Options: {product.variants.filter((variant) => variant.is_active).map((variant) =>
                    variant.price_override !== null && variant.price_override !== undefined
                      ? `${variant.name_en} — Rs. ${variant.price_override.toLocaleString('en-PK')}`
                      : variant.name_en
                  ).join(' · ')}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t border-outline-variant/30 pt-3">
                <Button size="sm" variant="outline" onClick={() => openEdit(product)} leftIcon={<Pencil className="w-3.5 h-3.5" />}>Edit</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    try {
                      await onSave({ ...product, is_active: !product.is_active });
                      showToast('Product visibility change submitted for Admin approval.', 'success');
                    } catch (error) {
                      showToast(error instanceof Error ? error.message : 'Product status could not be changed.', 'error');
                    }
                  }}
                >
                  {product.is_active ? 'Hide' : 'Show'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setConfirmDeleteId(product.id)}>Delete</Button>
              </div>
              <OwnerProductPhotoManager business={business} product={product} plans={plan ? [plan] : []} />
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        destructive
        title="Delete Product"
        message="This product will be hidden from the public website immediately. Its database record, variants and related history will be preserved."
        confirmLabel="Delete Product"
        onConfirm={async () => {
          if (!confirmDeleteId) return;
          try {
            const cleanupComplete = await onDelete(confirmDeleteId);
            showToast(
              cleanupComplete === false
                ? 'Product public listing se remove ho gaya hai. Linked media storage cleanup retry queue mein hai.'
                : 'Product removed from the public listing. Its record and history are preserved.',
              cleanupComplete === false ? 'info' : 'success'
            );
          } catch (error) {
            showToast(error instanceof Error ? error.message : 'Product could not be deleted.', 'error');
          } finally {
            setConfirmDeleteId(null);
          }
        }}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Product' : 'Add Product'}>
        <form onSubmit={save} className="space-y-3">
          <Input label="Product Name (English)" required maxLength={120} value={nameEn} onChange={(event) => setNameEn(event.target.value)} />
          <Input label="Product Name (Urdu)" dir="rtl" className="font-urdu" maxLength={120} value={nameUr} onChange={(event) => setNameUr(event.target.value)} />
          <Textarea label="Description (English)" rows={3} value={descriptionEn} onChange={(event) => setDescriptionEn(event.target.value)} />
          <Textarea label="Description (Urdu)" rows={3} value={descriptionUr} onChange={(event) => setDescriptionUr(event.target.value)} />
          <div className="rounded-xl border border-outline-variant/40 p-3 space-y-2">
            <p className="text-xs font-bold text-on-surface">Search engine preview (optional)</p>
            <Input label="SEO Title" maxLength={120} value={metaTitleEn}
              onChange={(event) => setMetaTitleEn(event.target.value)}
              placeholder={nameEn || 'Product name'} />
            <p className="text-[11px] text-on-surface-variant text-right">{metaTitleEn.length}/120</p>
            <Textarea label="SEO Description" rows={3} maxLength={160} value={metaDescriptionEn}
              onChange={(event) => setMetaDescriptionEn(event.target.value)}
              placeholder={descriptionEn || 'Short product summary for search and social previews'} />
            <p className="text-[11px] text-on-surface-variant text-right">{metaDescriptionEn.length}/160</p>
            <p className="text-[11px] text-on-surface-variant">Product URL is generated automatically after Admin approval and cannot be changed.</p>
          </div>
          <Input label="Price in PKR (optional)" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
          <div className="rounded-xl border border-outline-variant/40 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-on-surface">Product variants / options</p>
                <p className="text-xs text-on-surface-variant">Up to 30 options. Leave price override blank to use the base product price.</p>
              </div>
              <Button type="button" size="sm" variant="outline" disabled={variants.length >= 30}
                onClick={() => setVariants((current) => [...current, { name_en: '', name_ur: '', price_override: null, is_active: true, sort_order: current.length }])}>
                Add Variant
              </Button>
            </div>
            {variants.length === 0 && <p className="text-xs text-on-surface-variant">No variants added. Example: Small, Medium, Large.</p>}
            {variants.map((variant, index) => (
              <div key={variant.id ?? `new-variant-${index}`} className="rounded-lg bg-surface-container-low p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-on-surface">Variant {index + 1}</p>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setVariants((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</Button>
                </div>
                <Input label="Variant Name (English)" required maxLength={80} value={variant.name_en}
                  onChange={(event) => setVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name_en: event.target.value } : item))} />
                <Input label="Variant Name (Urdu)" dir="rtl" className="font-urdu" maxLength={80} value={variant.name_ur ?? ''}
                  onChange={(event) => setVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name_ur: event.target.value } : item))} />
                <Input label="Price Override in PKR (optional)" type="number" min="0" step="0.01"
                  value={variant.price_override === null || variant.price_override === undefined ? '' : String(variant.price_override)}
                  onChange={(event) => setVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, price_override: event.target.value.trim() ? Number(event.target.value) : null } : item))} />
                <label className="flex items-center gap-2 text-xs text-on-surface">
                  <input type="checkbox" checked={variant.is_active ?? true}
                    onChange={(event) => setVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, is_active: event.target.checked } : item))}
                    className="accent-primary" />
                  Available to customers
                </label>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-surface-container-low p-3 space-y-2">
            <p className="text-xs font-semibold text-on-surface">Product image</p>
            {imageUrl ? <ImageWithFallback src={imageUrl} alt={nameEn || 'Product image'} className="w-full max-h-36 rounded-lg object-cover" fallbackLabel="Image unavailable"/> : <p className="text-xs text-on-surface-variant">Existing primary images remain unchanged when you edit product details.</p>}
            {!editing && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-on-surface">
                  Choose primary image (JPG, PNG, WebP or AVIF · max 15 MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={saving}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.currentTarget.value = '';
                      if (file && (!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type) || file.size <= 0 || file.size > 15 * 1024 * 1024)) {
                        showToast('Choose a JPG, PNG, WebP or AVIF image no larger than 15 MB.', 'error');
                        return;
                      }
                      setPrimaryImageFile(file);
                    }}
                    className="mt-1 block w-full text-xs text-on-surface file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary"/>
                </label>
                {primaryImagePreviewUrl && <ImageWithFallback src={primaryImagePreviewUrl} alt={nameEn || 'Selected primary product image'} className="w-full max-h-40 rounded-lg object-cover" fallbackLabel="Image preview unavailable"/>}
                <p className="text-[11px] text-on-surface-variant">Image private rahegi. System WebP mein compress karega; product aur image Admin ke ek hi approval se publish honge. Image optional hai.</p>
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-on-surface">
            <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} className="accent-primary" />
            Show this product on my public business profile
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? 'Save Changes' : 'Add Product'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function OffersManager({
  business,
  offers,
  requests,
  products,
  plan,
  onSaveOffer,
  onDeleteOffer,
}: {
  business: BusinessPublicView;
  offers: OfferRow[];
  requests: SubmissionRow[];
  products: ProductRow[];
  plan: PlanRow | null;
  onSaveOffer: (
    offer: Partial<OfferRow> & { business_id: string; title: string; valid_from: string; valid_to: string }
  ) => Promise<OfferRow | void>;
  onDeleteOffer: (id: string) => Promise<boolean | void>;
}) {
  const { showToast } = useToast();
  const offerRequests = requests.filter((request) => request.type === 'owner_offer' && request.business_id === business.id).slice(0, 6);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<'active' | 'paused'>('active');
  const [editingWasEffectiveActive, setEditingWasEffectiveActive] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [discountType, setDiscountType] = useState<'none' | 'percentage' | 'fixed_amount'>('none');
  const [discountValue, setDiscountValue] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [metaTitleEn, setMetaTitleEn] = useState('');
  const [metaDescriptionEn, setMetaDescriptionEn] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const todayStr = getPakistanDateString();
  const [validFrom, setValidFrom] = useState(todayStr);
  const [validTo, setValidTo] = useState(getDefaultOfferExpiryDate(todayStr));
  const [saving, setSaving] = useState(false);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const effPlan = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const maxOffers = effPlan === 'premium' ? (plan?.limits.offers ?? getPlanOfferLimit('premium')) : 0;
  const activeCount = countEffectiveActiveOffers(offers, todayStr);
  const isAtLimit = maxOffers === 0 || activeCount >= maxOffers;

  const openNewModal = () => {
    if (isAtLimit) {
      if (maxOffers === 0) {
        showToast('Offers are locked on the Free plan. Upgrade to unlock promotional offers.', 'error');
      } else {
        showToast(`Plan limit of ${maxOffers} active offers reached. Pause an offer or upgrade your plan.`, 'error');
      }
      return;
    }
    setEditingId(null);
    setEditingStatus('active');
    setEditingWasEffectiveActive(false);
    setTitle('');
    setDesc('');
    setImageUrl('');
    setPosterFile(null);
    setDiscountType('none');
    setDiscountValue('');
    setTermsAndConditions('');
    setMetaTitleEn('');
    setMetaDescriptionEn('');
    setSelectedProductIds([]);
    setValidFrom(todayStr);
    setValidTo(getDefaultOfferExpiryDate(todayStr));
    setModalOpen(true);
  };

  const openEditModal = (offer: OfferRow) => {
    setEditingId(offer.id);
    setEditingStatus(offer.status === 'paused' ? 'paused' : 'active');
    setEditingWasEffectiveActive(getEffectiveOfferStatus(offer, todayStr) === 'active');
    setTitle(offer.title);
    setDesc(offer.description ?? '');
    setImageUrl(offer.image_url ?? '');
    setPosterFile(null);
    setDiscountType(offer.discount_type ?? 'none');
    setDiscountValue(offer.discount_value == null ? '' : String(offer.discount_value));
    setTermsAndConditions(offer.terms_and_conditions ?? '');
    setMetaTitleEn(offer.meta_title_en ?? '');
    setMetaDescriptionEn(offer.meta_description_en ?? '');
    setSelectedProductIds(offer.product_ids ?? []);
    setValidFrom(offer.valid_from.slice(0, 10));
    setValidTo(offer.valid_to.slice(0, 10));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Offer title is required.', 'error');
      return;
    }
    if (validTo < validFrom) {
      showToast('End date must be on or after start date.', 'error');
      return;
    }
    if (termsAndConditions.length > 2000 || metaTitleEn.trim().length > 120 || metaDescriptionEn.trim().length > 160) {
      showToast('Offer terms must be 2000 characters or fewer; SEO title 120 and description 160 characters or fewer.', 'error');
      return;
    }
    if (selectedProductIds.length > 20) {
      showToast('An offer can link to at most 20 products.', 'error');
      return;
    }
    let parsedDiscountValue: number | null = null;
    if (discountType !== 'none') {
      parsedDiscountValue = Number(discountValue);
      if (!discountValue.trim() || !Number.isFinite(parsedDiscountValue) || parsedDiscountValue <= 0 ||
          (discountType === 'percentage' && parsedDiscountValue > 100)) {
        showToast(discountType === 'percentage'
          ? 'Enter a percentage greater than 0 and no more than 100.'
          : 'Enter a fixed discount amount greater than zero.', 'error');
        return;
      }
    }

    const statusToSave: 'active' | 'paused' = editingId ? editingStatus : 'active';
    const willBeEffectiveActive =
      getEffectiveOfferStatus(
        { status: statusToSave, valid_from: validFrom, valid_to: validTo },
        todayStr
      ) === 'active';

    // Enforce plan limit for new offers AND when extending an expired/upcoming offer into active dates
    if (willBeEffectiveActive && (!editingId || !editingWasEffectiveActive) && isAtLimit) {
      showToast(
        maxOffers === 0
          ? 'Offers are locked on the Free plan. Upgrade to publish offers.'
          : `Cannot activate offer. Plan limit of ${maxOffers} active offers reached.`,
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      // RULE: Creating a new offer defaults to 'active'.
      // RULE: Editing an existing offer must preserve its current status ('active' or 'paused').
      // RULE: Editing a paused or expired offer must not automatically activate it.

      if (!editingId && posterFile && (!['image/jpeg','image/png','image/webp','image/avif'].includes(posterFile.type) || posterFile.size <= 0 || posterFile.size > 15 * 1024 * 1024)) {
        showToast('Choose a JPG, PNG, WebP or AVIF poster no larger than 15 MB.', 'error');
        return;
      }
      const savedOffer = await onSaveOffer({
        id: editingId ?? undefined,
        business_id: business.id,
        title: title.trim(),
        description: desc.trim() || null,
        image_url: imageUrl.trim() || null,
        valid_from: validFrom,
        valid_to: validTo,
        status: statusToSave,
        discount_type: discountType,
        discount_value: parsedDiscountValue,
        terms_and_conditions: termsAndConditions.trim() || null,
        meta_title_en: metaTitleEn.trim() || null,
        meta_description_en: metaDescriptionEn.trim() || null,
        product_ids: selectedProductIds,
      });

      setModalOpen(false);
      if (!editingId && posterFile) {
        if (savedOffer && typeof savedOffer.id === 'string' && savedOffer.id !== 'pending') {
          try {
            await uploadOwnerOfferPoster(business.id, savedOffer.id, posterFile);
            showToast('Offer request aur compressed poster ek saath Admin review ke liye bhej diye gaye hain. Admin ek hi decision se dono approve ya reject karega.', 'success');
          } catch (posterError) {
            showToast('Offer request submit ho gayi, lekin poster upload nahi ho saka: ' + (posterError instanceof Error ? posterError.message : 'Upload error'), 'error');
          }
        } else showToast('Offer request submit ho gayi. Poster ko baad mein upload karein.', 'info');
      } else showToast('Offer request sent to Admin for approval. It will be visible publicly after approval.', 'success');
      setPosterFile(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save offer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReplacementPoster = async () => {
    if (!editingId || !posterFile) return;
    if (!['image/jpeg','image/png','image/webp','image/avif'].includes(posterFile.type) || posterFile.size <= 0 || posterFile.size > 15 * 1024 * 1024) {
      showToast('Choose a JPG, PNG, WebP or AVIF poster no larger than 15 MB.', 'error');
      return;
    }
    setSaving(true);
    try {
      await uploadOwnerOfferPoster(business.id, editingId, posterFile);
      setPosterFile(null);
      setModalOpen(false);
      showToast('Replacement poster compressed WebP mein Admin review ke liye submit ho gaya hai.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Replacement poster upload failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePauseOffer = async (offer: OfferRow) => {
    setActionInProgressId(offer.id);
    try {
      await onSaveOffer({
        ...offer,
        status: 'paused',
      });
      showToast(`Pause request for "${offer.title}" sent to Admin.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to pause offer.', 'error');
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleActivateOffer = async (offer: OfferRow) => {
    const toDate = offer.valid_to.slice(0, 10);
    if (toDate < todayStr) {
      showToast('Cannot activate an expired offer. Please edit valid dates first.', 'error');
      return;
    }

    if (activeCount >= maxOffers) {
      showToast(
        `Active offer limit (${maxOffers}) reached. Upgrade your plan or pause an active offer first.`,
        'error'
      );
      return;
    }

    setActionInProgressId(offer.id);
    try {
      await onSaveOffer({
        ...offer,
        status: 'active',
      });
      showToast(`Activation request for "${offer.title}" sent to Admin.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to activate offer.', 'error');
    } finally {
      setActionInProgressId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Plan Summary */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Promotional Offers</h2><p className="text-xs text-on-surface-variant">New offers and edits are reviewed by Admin. Deletion hides an offer immediately.</p>
          <p className="text-xs text-on-surface-variant">
            <span className="font-bold text-primary tabular-nums">{activeCount}</span> /{' '}
            <span className="tabular-nums">{maxOffers}</span> active offers used on your current plan
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={async () => {
            const complete = await retryOwnerBusinessMediaCleanup(business.id);
            showToast(complete ? 'Media cleanup complete hai.' : 'Kuch media cleanup abhi pending hai.', complete ? 'success' : 'info');
          }}>
            Retry media cleanup
          </Button>
          <Button
            disabled={isAtLimit}
            onClick={openNewModal}
            leftIcon={maxOffers === 0 ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          >
            {maxOffers === 0 ? 'Upgrade to Unlock Offers' : 'New Offer'}
          </Button>
        </div>
      </div>

      {offerRequests.length > 0 && <Card className="p-4 space-y-2 border border-secondary/30"><h3 className="text-sm font-bold text-on-surface">Offer approval requests</h3>{offerRequests.map((request)=><div key={request.id} className="flex items-center justify-between gap-3 text-xs border-t border-outline-variant/20 pt-2"><span className="min-w-0 truncate text-on-surface">{String(request.payload.title??request.payload.action??'Offer change')}</span><Badge variant={request.status==='done'?'success':request.status==='rejected'?'danger':'warning'}>{request.status==='done'?'Approved':request.status==='rejected'?'Rejected':'Awaiting Admin'}</Badge></div>)}</Card>}
      {/* Plan Limit Notifications */}
      {maxOffers === 0 ? (
        <Card className="p-4 bg-tertiary-container/25 border border-tertiary/30 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-on-surface flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-tertiary" /> Promotional Offers Locked on Free Plan
            </p>
            <p className="text-xs text-on-surface-variant">
              Upgrade to Premium (up to 10 active offers) to promote deals in Sadiqabad.
            </p>
          </div>
          <Link to="/owner/plan">
            <Button size="sm" variant="secondary" leftIcon={<Crown className="w-3.5 h-3.5" />}>
              Upgrade Plan
            </Button>
          </Link>
        </Card>
      ) : activeCount >= maxOffers ? (
        <Card className="p-4 bg-secondary-container/25 border border-secondary/30 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-on-surface flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-secondary" /> Plan Limit Reached ({activeCount} / {maxOffers} active offers)
            </p>
            <p className="text-xs text-on-surface-variant">
              You are using all active offers allowed on your plan. Expired and paused offers do not count against this limit.
            </p>
          </div>
          <Link to="/owner/plan">
            <Button size="sm" variant="secondary" leftIcon={<Crown className="w-3.5 h-3.5" />}>
              Upgrade for More Offers
            </Button>
          </Link>
        </Card>
      ) : null}

      {offers.length === 0 ? (
        <Card className="p-8 text-center text-sm text-on-surface-variant space-y-2">
          <p>No promotional offers created yet.</p>
          <p className="text-xs text-outline">
            Create special deals, Eid sales, or discount coupons to attract shoppers in Sadiqabad.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((offer) => {
            const effState = getEffectiveOfferStatus(offer, todayStr);
            const isPaused = offer.status === 'paused';
            const isExpired = effState === 'expired';
            const isUpcoming = effState === 'upcoming';
            const isActive = effState === 'active';

            return (
              <Card key={offer.id} className="p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    {/* Clear Status Badges */}
                    {isPaused ? (
                      <Badge variant="neutral">Paused</Badge>
                    ) : isExpired ? (
                      <Badge variant="danger">Expired</Badge>
                    ) : isUpcoming ? (
                      <Badge variant="warning">Upcoming (from {formatDateShort(offer.valid_from)})</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}

                    <span className="text-xs text-on-surface-variant tabular-nums flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-outline" /> Till {formatDateShort(offer.valid_to)}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-on-surface mt-2">{offer.title}</h3>
                  {offer.description && (
                    <p className="text-xs text-on-surface-variant mt-1">{offer.description}</p>
                  )}
                  <OwnerOfferPosterManager business={business} offer={offer} />
                  {getOfferDiscountLabel(offer) && <Badge variant="gold">{getOfferDiscountLabel(offer)}</Badge>}
                  {(offer.product_ids?.length ?? 0) > 0 && (
                    <p className="text-xs text-on-surface-variant mt-1">Linked products: {offer.product_ids?.length ?? 0}</p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/25 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditModal(offer)}
                    leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                  >
                    Edit
                  </Button>

                  {/* Intentional Separate Actions for Pause & Activate */}
                  {isPaused ? (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={actionInProgressId === offer.id}
                      onClick={() => handleActivateOffer(offer)}
                    >
                      Activate
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={actionInProgressId === offer.id}
                      onClick={() => handlePauseOffer(offer)}
                    >
                      Pause
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirmDeleteId(offer.id)}
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        destructive
        title="Delete Promotional Offer"
        message="This offer will be hidden from the public website immediately. Its database record, linked products and related history will be preserved."
        confirmLabel="Delete Offer"
        onConfirm={async () => {
          if (confirmDeleteId) {
            try {
              const cleanupComplete = await onDeleteOffer(confirmDeleteId);
              showToast(
                cleanupComplete === false
                  ? 'Offer public listing se remove ho gaya hai. Poster storage cleanup retry queue mein hai.'
                  : 'Offer removed from the public listing. Its record and history are preserved.',
                cleanupComplete === false ? 'info' : 'success'
              );
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Failed to delete offer.', 'error');
            }
            setConfirmDeleteId(null);
          }
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Promotional Offer' : 'Create Offer / Deal'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Offer Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Flat 10% OFF on Winter Checkup"
          />
          <Textarea
            label="Offer Description"
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-semibold text-on-surface">
              Discount Type
              <select
                value={discountType}
                onChange={(event) => {
                  const next = event.target.value as 'none' | 'percentage' | 'fixed_amount';
                  setDiscountType(next);
                  if (next === 'none') setDiscountValue('');
                }}
                className="w-full h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm"
              >
                <option value="none">No discount</option>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed_amount">Fixed amount (PKR)</option>
              </select>
            </label>
            {discountType !== 'none' && (
              <Input
                label={discountType === 'percentage' ? 'Discount Percentage' : 'Discount Amount (PKR)'}
                type="number"
                min="0.01"
                max={discountType === 'percentage' ? '100' : undefined}
                step="0.01"
                required
                value={discountValue}
                onChange={(event) => setDiscountValue(event.target.value)}
                placeholder={discountType === 'percentage' ? 'e.g. 10' : 'e.g. 500'}
              />
            )}
          </div>
          <Textarea
            label="Terms & Conditions (optional)"
            rows={3}
            value={termsAndConditions}
            onChange={(event) => setTermsAndConditions(event.target.value)}
          />
          <div className="space-y-2 rounded-xl border border-outline-variant/40 p-3">
            <p className="text-xs font-semibold text-on-surface">Link active products (optional, up to 20)</p>
            {products.filter((product) => product.is_active || selectedProductIds.includes(product.id)).length === 0 ? (
              <p className="text-xs text-on-surface-variant">No active products are available to link yet. Add and get a product approved first.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2">
                {products.filter((product) => product.is_active || selectedProductIds.includes(product.id)).map((product) => {
                  const checked = selectedProductIds.includes(product.id);
                  const disabled = (!checked && !product.is_active) || (!checked && selectedProductIds.length >= 20);
                  return (
                    <label key={product.id} className="flex items-center gap-2 text-xs text-on-surface">
                      <input type="checkbox" checked={checked} disabled={disabled}
                        onChange={(event) => setSelectedProductIds((current) =>
                          event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id)
                        )}
                        className="accent-primary"
                      />
                      <span className="min-w-0 flex-1">{product.name_en}{!product.is_active ? ' (Inactive — remove before saving)' : ''}</span>
                      {product.price !== null && <span className="tabular-nums text-on-surface-variant">Rs. {product.price.toLocaleString('en-PK')}</span>}
                    </label>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-on-surface-variant">{selectedProductIds.length} / 20 products selected. Product links are reviewed by Admin with the offer.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="SEO Title (optional)" value={metaTitleEn} onChange={(event) => setMetaTitleEn(event.target.value)} placeholder="Offer page title" />
            <Input label="SEO Description (optional)" value={metaDescriptionEn} onChange={(event) => setMetaDescriptionEn(event.target.value)} placeholder="Short search description" />
          </div>
          {!editingId && <div className="rounded-xl bg-surface-container-low p-3 space-y-2"><p className="text-xs font-semibold text-on-surface">Offer banner image (optional)</p><Input label="Choose poster · JPG, PNG, WebP or AVIF · max 15 MB" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={saving} onChange={(event) => setPosterFile(event.target.files?.[0] ?? null)} />{posterFile && <p className="text-[11px] text-on-surface-variant truncate">{posterFile.name}</p>}<p className="text-[11px] text-on-surface-variant">Image automatically WebP mein compress hogi, private storage mein upload hogi aur Admin poster review queue mein jayegi. Offer aur poster dono approvals ke baad hi public honge.</p></div>}{editingId && <div className="rounded-xl bg-surface-container-low p-3 space-y-2"><p className="text-xs font-semibold text-on-surface">Offer banner image</p>{imageUrl ? <ImageWithFallback src={imageUrl} alt={title || 'Offer banner'} className="w-full max-h-36 rounded-lg object-cover" fallbackLabel="Image unavailable"/> : <><p className="text-xs text-on-surface-variant">Is Offer ka abhi public poster nahi hai. Replacement poster JPG, PNG, WebP ya AVIF se upload karein; system usay compressed WebP mein convert karke Admin review ke liye bhejega.</p><Input label="Replacement poster · max 15 MB" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={saving} onChange={(event) => setPosterFile(event.target.files?.[0] ?? null)} />{posterFile && <p className="text-[11px] text-on-surface-variant truncate">{posterFile.name}</p>}<Button type="button" size="sm" disabled={!posterFile || saving} loading={saving} onClick={() => void handleSubmitReplacementPoster()}>Submit replacement poster for Admin review</Button></>}</div>}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Valid From"
              type="date"
              required
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
            />
            <Input
              label="Valid To"
              type="date"
              required
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
            />
          </div>

          {editingId && (() => {
            const modalEffStatus = getEffectiveOfferStatus(
              { status: editingStatus, valid_from: validFrom, valid_to: validTo },
              todayStr
            );
            return (
              <div className="p-3 rounded-xl bg-surface-container-low text-xs text-on-surface-variant flex items-center justify-between">
                <span>Current Status (preserved on save):</span>
                <Badge
                  variant={
                    modalEffStatus === 'active'
                      ? 'success'
                      : modalEffStatus === 'expired'
                      ? 'danger'
                      : modalEffStatus === 'upcoming'
                      ? 'warning'
                      : 'neutral'
                  }
                >
                  {modalEffStatus.toUpperCase()}
                </Badge>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingId ? 'Save Changes' : 'Publish Offer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ReviewsReply({
  reviews, replyFilter = 'all', onReplyFilterChange, hasMore = false, loadingMore = false, onLoadMore, onReply,
}: {
  reviews: ReviewRow[];
  replyFilter?: 'all' | 'replied' | 'not_replied';
  onReplyFilterChange?: (filter: 'all' | 'replied' | 'not_replied') => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  onReply: (reviewId: string, reply: string) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const send = async (id: string) => {
    const text = (drafts[id] ?? '').trim();
    if (!text) {
      showToast('Reply text cannot be empty.', 'error');
      return;
    }
    if (text.length > 500) {
      showToast('Reply must be 500 characters or fewer.', 'error');
      return;
    }
    setSendingId(id);
    try {
      await onReply(id, text);
      showToast('Reply published successfully!', 'success');
      setEditingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish reply.', 'error');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Customer Reviews ({reviews.length})</h2>
          <p className="text-xs text-on-surface-variant">
            Only approved public reviews for your selected business appear here.
          </p>
        </div>
        {onReplyFilterChange && (
          <label className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
            Reply status
            <select
              value={replyFilter}
              onChange={(event) => onReplyFilterChange(event.target.value as 'all' | 'replied' | 'not_replied')}
              aria-label="Filter reviews by reply status"
              className="h-9 px-3 rounded-xl border border-outline-variant bg-surface text-xs font-semibold text-on-surface"
            >
              <option value="all">All reviews</option>
              <option value="replied">Replied</option>
              <option value="not_replied">Not replied</option>
            </select>
          </label>
        )}
      </div>

      {reviews.length === 0 ? (
        <Card className="p-6 text-center text-sm text-on-surface-variant">
          No approved reviews yet for this listing.
        </Card>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => {
            const isEditing = !rev.owner_reply || editingId === rev.id;
            const draftVal = drafts[rev.id] ?? (editingId === rev.id ? rev.owner_reply ?? '' : '');
            return (
              <Card key={rev.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-on-surface">{rev.author_name}</span>
                    <span className="text-xs text-on-surface-variant ms-2">
                      {formatDateShort(rev.created_at)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}
                  </span>
                </div>
                <p className="text-sm text-on-surface-variant">{rev.comment}</p>

                {rev.owner_reply && !isEditing ? (
                  <div className="p-3 rounded-xl bg-primary-fixed/30 text-xs flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-primary">Owner Reply:</span>{' '}
                      <span>{rev.owner_reply}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setDrafts((p) => ({ ...p, [rev.id]: rev.owner_reply ?? '' }));
                        setEditingId(rev.id);
                      }}
                      leftIcon={<Edit2 className="w-3 h-3" />}
                    >
                      Edit Reply
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Write a polite, professional reply to this customer (max 500 chars)..."
                        value={draftVal}
                        onChange={(e) => setDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-outline-variant/60 bg-surface text-sm focus:border-primary focus:outline-none"
                      />
                      {editingId === rev.id && rev.owner_reply && (
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      )}
                      <Button
                        size="sm"
                        loading={sendingId === rev.id}
                        onClick={() => send(rev.id)}
                        leftIcon={<MessageSquareReply className="w-3.5 h-3.5" />}
                      >
                        {rev.owner_reply ? 'Update' : 'Reply'}
                      </Button>
                    </div>
                    <div className="text-[10px] text-on-surface-variant text-end tabular-nums">
                      {draftVal.length} / 500 characters
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
          {hasMore && onLoadMore && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" loading={loadingMore} disabled={loadingMore} onClick={() => void onLoadMore()}>
                Load more reviews
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function InquiriesInbox({
  inquiries, statusFilter = 'all', onStatusFilterChange, hasMore = false, loadingMore = false, onLoadMore, onStatusChange,
}: {
  inquiries: InquiryRow[];
  statusFilter?: 'all' | InquiryStatus;
  onStatusFilterChange?: (filter: 'all' | InquiryStatus) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  onStatusChange: (id: string, status: InquiryStatus) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryRow | null>(null);

  const handleMarkRead = async (inq: InquiryRow) => {
    try {
      await onStatusChange(inq.id, 'read');
      showToast('Inquiry marked as read.', 'info');
      if (selectedInquiry?.id === inq.id) {
        setSelectedInquiry({ ...selectedInquiry, status: 'read' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update inquiry status.', 'error');
    }
  };

  const handleMarkHandled = async (inq: InquiryRow) => {
    try {
      await onStatusChange(inq.id, 'handled');
      showToast('Inquiry marked as handled.', 'success');
      if (selectedInquiry?.id === inq.id) {
        setSelectedInquiry({ ...selectedInquiry, status: 'handled' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update inquiry status.', 'error');
    }
  };

  const handleCallBack = (inq: InquiryRow) => {
    if (inq.status === 'new') {
      onStatusChange(inq.id, 'read').catch(() => {});
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Customer Inquiries ({inquiries.length})</h2>
          <p className="text-xs text-on-surface-variant">
            Direct phone inquiries and WhatsApp leads submitted by visitors.
          </p>
        </div>
        {onStatusFilterChange && (
          <label className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
            Inquiry status
            <select
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value as 'all' | InquiryStatus)}
              aria-label="Filter inquiries by status"
              className="h-9 px-3 rounded-xl border border-outline-variant bg-surface text-xs font-semibold text-on-surface"
            >
              <option value="all">All inquiries</option>
              <option value="new">New</option>
              <option value="read">Read</option>
              <option value="handled">Handled</option>
            </select>
          </label>
        )}
      </div>

      {inquiries.length === 0 ? (
        <Card className="p-8 text-center text-sm text-on-surface-variant space-y-1">
          <p>No customer inquiries received yet for this listing.</p>
          <p className="text-xs text-outline">
            Inquiries sent through your listing&apos;s contact forms will appear here.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {inquiries.map((inq) => (
            <Card
              key={inq.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                inq.status === 'new'
                  ? 'border-s-4 border-s-secondary-container bg-surface-container-low/40'
                  : ''
              }`}
            >
              <div
                className="space-y-1 flex-1 min-w-0 cursor-pointer"
                onClick={() => {
                  setSelectedInquiry(inq);
                  if (inq.status === 'new') {
                    handleMarkRead(inq);
                  }
                }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-on-surface">{inq.name}</span>
                  <span dir="ltr" className="text-xs font-bold text-primary tabular-nums">
                    {formatPkPhoneDisplay(inq.phone)}
                  </span>
                  <Badge
                    variant={
                      inq.status === 'new'
                        ? 'warning'
                        : inq.status === 'handled'
                        ? 'success'
                        : 'neutral'
                    }
                  >
                    {inq.status.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-sm text-on-surface-variant line-clamp-2">{inq.message}</p>
                <p className="text-[11px] text-outline flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatDateShort(inq.created_at)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  size="sm"
                  variant="ghost"
                  className="sm:hidden"
                  onClick={() => {
                    setSelectedInquiry(inq);
                    if (inq.status === 'new') handleMarkRead(inq);
                  }}
                  rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                >
                  Details
                </Button>

                <a
                  href={buildTelUrl(inq.phone)}
                  onClick={() => handleCallBack(inq)}
                  className="min-h-[36px] px-3 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1 hover:bg-primary/90 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" /> Call Back
                </a>

                <a
                  href={buildWhatsAppUrl(
                    inq.phone,
                    `Assalam-o-Alaikum ${inq.name}, replying to your inquiry on Hello Sadiqabad.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleCallBack(inq)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#25D366] text-white text-xs font-bold inline-flex items-center gap-1 hover:bg-[#20ba59] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>

                {inq.status === 'new' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleMarkRead(inq)}
                  >
                    Mark Read
                  </Button>
                )}

                {inq.status !== 'handled' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleMarkHandled(inq)}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Handled
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" loading={loadingMore} disabled={loadingMore} onClick={() => void onLoadMore()}>
            Load more inquiries
          </Button>
        </div>
      )}

      {/* Mobile List-to-Detail Dialog */}
      <Modal
        open={Boolean(selectedInquiry)}
        onClose={() => setSelectedInquiry(null)}
        title="Customer Inquiry Details"
      >
        {selectedInquiry && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant/30 pb-3">
              <div>
                <h3 className="text-base font-bold text-on-surface">{selectedInquiry.name}</h3>
                <p dir="ltr" className="text-xs text-primary font-bold">
                  {formatPkPhoneDisplay(selectedInquiry.phone)}
                </p>
              </div>
              <Badge
                variant={
                  selectedInquiry.status === 'new'
                    ? 'warning'
                    : selectedInquiry.status === 'handled'
                    ? 'success'
                    : 'neutral'
                }
              >
                {selectedInquiry.status.toUpperCase()}
              </Badge>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-on-surface-variant">Customer Message:</label>
              <div className="p-3.5 rounded-xl bg-surface-container-low text-sm text-on-surface whitespace-pre-wrap leading-relaxed">
                {selectedInquiry.message}
              </div>
              <p className="text-[11px] text-outline text-end pt-1">
                Received on {formatDateShort(selectedInquiry.created_at)}
              </p>
            </div>

            <div className="pt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <a
                  href={buildTelUrl(selectedInquiry.phone)}
                  onClick={() => handleCallBack(selectedInquiry)}
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Phone className="w-4 h-4" /> Call Back
                </a>
                <a
                  href={buildWhatsAppUrl(
                    selectedInquiry.phone,
                    `Assalam-o-Alaikum ${selectedInquiry.name}, replying to your inquiry on Hello Sadiqabad.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleCallBack(selectedInquiry)}
                  className="px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              </div>

              <div className="flex items-center gap-2">
                {selectedInquiry.status === 'new' && (
                  <Button size="sm" variant="outline" onClick={() => handleMarkRead(selectedInquiry)}>
                    Mark Read
                  </Button>
                )}
                {selectedInquiry.status !== 'handled' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleMarkHandled(selectedInquiry)}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Handled
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function OwnerAnalytics({
  stats, isFullAnalytics, businessName, days = 30, onDaysChange, onRefresh,
}: {
  stats: OwnerDashboardStats; isFullAnalytics: boolean; businessName: string;
  days?: 7 | 30 | 90; onDaysChange?: (next: 7 | 30 | 90) => void; onRefresh?: () => void;
}) {
  const interactions = stats.totals.calls + stats.totals.whatsapp + stats.totals.directions + stats.totals.shares;
  const dailyPeak = stats.series.reduce((peak, row) => {
    const total = row.calls + row.whatsapp + row.directions + row.shares;
    return total > peak.total ? { date: row.stat_date, total } : peak;
  }, { date: '', total: 0 });
  const exportReport = () => {
    const blob = new Blob([buildOwnerEngagementCsv(stats, businessName, days)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-engagement-' + days + 'd.csv';
    anchor.click(); URL.revokeObjectURL(url);
  };
  const metrics = [
    { label: 'Profile views', value: stats.totals.views, hint: 'Public listing visits' },
    { label: 'Phone calls', value: stats.totals.calls, hint: 'Tap-to-call actions' },
    { label: 'WhatsApp clicks', value: stats.totals.whatsapp, hint: 'WhatsApp contact actions' },
    { label: 'Directions', value: stats.totals.directions, hint: 'Map navigation actions' },
    { label: 'Shares', value: stats.totals.shares, hint: 'Listing share actions' },
  ];
  return <div className="space-y-5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div><h2 className="text-xl font-extrabold text-on-surface">Business Analytics</h2><p className="text-xs text-on-surface-variant mt-1">{businessName} · Verified listing engagement for the selected reporting period</p></div>
      <div className="flex items-center gap-2 flex-wrap">
        {onDaysChange && <div className="inline-flex rounded-xl bg-surface-container-low p-1 gap-1" role="group" aria-label="Analytics date range">
          {([7,30,90] as const).map((d) => <button key={d} type="button" onClick={() => onDaysChange(d)} className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${days===d?'bg-primary text-on-primary shadow-xs':'text-on-surface-variant hover:text-on-surface'}`}>{d} days</button>)}
        </div>}
        {onRefresh && <Button size="sm" variant="outline" onClick={onRefresh}>Refresh</Button>}
        {isFullAnalytics && <Button size="sm" onClick={exportReport}><Download className="w-4 h-4 me-1.5"/>Export CSV</Button>}
      </div>
    </div>
    <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">{metrics.map((m) => <Card key={m.label} className="p-4 space-y-2"><p className="text-[11px] font-semibold text-on-surface-variant">{m.label}</p><p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-on-surface">{m.value.toLocaleString('en-PK')}</p><p className="text-[10px] text-on-surface-variant">{m.hint}</p></Card>)}</div>
    <Card className="p-4 sm:p-5 space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-bold text-on-surface">Engagement performance</h3><p className="text-xs text-on-surface-variant mt-1">Daily profile views, calls and WhatsApp activity. No estimated figures are added.</p></div><Badge variant="success">{days}-day report</Badge></div><OwnerEngagementChart stats={stats}/></Card>
    {isFullAnalytics ? <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-3"><h3 className="text-base font-bold text-on-surface">Top search terms finding your business</h3><p className="text-xs text-on-surface-variant">Actual recorded search terms for this business; empty results are not replaced with sample data.</p>
          {stats.top_search_terms.length ? <div className="space-y-2">{stats.top_search_terms.map((item,index)=><div key={item.query} className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3"><div className="flex items-center gap-3 min-w-0"><span className="w-7 h-7 rounded-lg bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">{index+1}</span><span className="text-sm font-medium text-on-surface truncate">{item.query}</span></div><span className="text-sm font-bold tabular-nums text-primary shrink-0">{item.count.toLocaleString('en-PK')} searches</span></div>)}</div> : <div className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">Search-term insights will appear when reliable search data is recorded for this listing.</div>}
        </Card>
        <Card className="p-5 space-y-3"><h3 className="text-base font-bold text-on-surface">Interaction summary</h3><div className="rounded-xl bg-primary/5 p-4"><p className="text-xs text-on-surface-variant">Total interactions</p><p className="text-3xl font-extrabold tabular-nums text-primary">{interactions.toLocaleString('en-PK')}</p><p className="text-[10px] text-on-surface-variant mt-1">Calls + WhatsApp + directions + shares</p></div><div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Highest interaction day</span><strong className="text-on-surface">{dailyPeak.date?formatDateShort(dailyPeak.date):'—'}</strong></div><div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Daily records</span><strong className="text-on-surface tabular-nums">{stats.series.length}</strong></div><p className="text-[10px] text-on-surface-variant">Profile views are separate and are not included in total interactions.</p></Card>
      </div>
      <Card className="p-4 sm:p-5 space-y-3"><div><h3 className="text-base font-bold text-on-surface">Daily activity breakdown</h3><p className="text-xs text-on-surface-variant mt-1">Per-day figures for the selected period · Pakistan local reporting dates</p></div>
        {stats.series.length ? <div className="max-h-[520px] overflow-auto rounded-xl border border-outline-variant/40"><table className="w-full min-w-[620px] text-xs text-start"><thead className="sticky top-0 bg-surface-container-low text-on-surface-variant"><tr>{['Date','Views','Calls','WhatsApp','Directions','Shares'].map(label=><th key={label} className="px-3 py-2.5 text-start font-bold">{label}</th>)}</tr></thead><tbody className="divide-y divide-outline-variant/25">{[...stats.series].reverse().map(row=><tr key={row.stat_date} className="hover:bg-surface-container-low/60"><td className="px-3 py-2.5 font-semibold text-on-surface">{formatDateShort(row.stat_date)}</td><td className="px-3 py-2.5 tabular-nums">{row.views.toLocaleString('en-PK')}</td><td className="px-3 py-2.5 tabular-nums">{row.calls.toLocaleString('en-PK')}</td><td className="px-3 py-2.5 tabular-nums">{row.whatsapp.toLocaleString('en-PK')}</td><td className="px-3 py-2.5 tabular-nums">{row.directions.toLocaleString('en-PK')}</td><td className="px-3 py-2.5 tabular-nums">{row.shares.toLocaleString('en-PK')}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">No daily activity has been recorded for this period yet.</p>}
      </Card>
    </> : <Card className="p-5 space-y-2"><Badge variant="warning"><Crown className="w-3 h-3 me-1"/>Premium feature</Badge><h3 className="text-sm font-bold text-on-surface">Unlock full business analytics</h3><p className="text-xs text-on-surface-variant">Premium includes search-term insights, full daily breakdown and downloadable engagement reports.</p><Link to="/owner/plan" className="text-xs font-bold text-primary">View Premium benefits</Link></Card>}
  </div>;
}

export function PlanCard({ business, plans, requests, onReload }: { business: BusinessPublicView; plans: PlanRow[]; requests: SubmissionRow[]; onReload: () => Promise<void> }) {
  const { showToast } = useToast();
  const [paymentSettings, setPaymentSettings] = useState<PlanPaymentSettings>(DEFAULT_PLAN_PAYMENT_SETTINGS);
  const [selectedPlan, setSelectedPlan] = useState<'premium' | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedCycle, setSelectedCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PlanPaymentMethodKey>('jazzcash');
  const [transactionReference, setTransactionReference] = useState('');
  const [ownerConfirmedPaid, setOwnerConfirmedPaid] = useState(false);
  const [requestNote, setRequestNote] = useState('');
  const [sending, setSending] = useState(false);
  const [trialSending, setTrialSending] = useState(false);
  const [planSchedule, setPlanSchedule] = useState<OwnerPlanSchedule | null>(null);
  const effCode = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const planRequests = requests.filter((request) => request.type === 'plan_upgrade' && request.business_id === business.id).sort((a,b) => Date.parse(b.created_at)-Date.parse(a.created_at));
  const trialRequests = requests.filter((request) => request.type === 'premium_trial_request').sort((a,b) => Date.parse(b.created_at)-Date.parse(a.created_at));
  const approvedTrialRequest = trialRequests.find((request) => request.status === 'done');
  const pendingTrialRequest = trialRequests.find((request) => request.status === 'new' || request.status === 'in_review');
  const approvedTrialPayload = (approvedTrialRequest?.payload ?? {}) as Record<string, unknown>;
  const trialStartAt = typeof approvedTrialPayload.trial_started_at === 'string' ? approvedTrialPayload.trial_started_at : null;
  const trialExpiresAt = typeof approvedTrialPayload.trial_expires_at === 'string' ? approvedTrialPayload.trial_expires_at : null;
  const trialIsActive = Boolean(trialExpiresAt && Date.parse(trialExpiresAt) > Date.now() && approvedTrialRequest?.business_id === business.id);
  const formatTrialDate = (value: string) => new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(value));
  const pendingRequest = planRequests.find((request) => request.status === 'new' || request.status === 'in_review');
  const money = (value: number) => 'Rs. ' + Number(value || 0).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const prices = { premium: { monthly: 749, yearly: 7190 } };
  const getPlanPrice = (code: string, cycle: 'monthly' | 'yearly') => {
    if (code === 'free') return 0;
    const plan = plans.find((item) => item.code === code);
    const fallback = code === 'premium' ? prices.premium[cycle] : 0;
    const configured = cycle === 'monthly' ? plan?.monthly_price_pkr : plan?.yearly_price_pkr;
    return Number(configured ?? fallback);
  };
  const featureRows: Array<{ label: string; value: (plan: PlanRow) => string }> = [
    { label: 'Business photos', value: (p) => String(p.limits.max_photos) },
    { label: 'Videos', value: (p) => String(p.limits.max_videos) },
    { label: 'Active offers', value: (p) => String(p.limits.offers) },
    { label: 'Social links', value: (p) => p.limits.social_links >= 999 ? 'Unlimited' : String(p.limits.social_links) },
    { label: 'WhatsApp button', value: (p) => p.features.whatsapp ? 'Included' : '—' },
    { label: 'Website URL', value: (p) => (p.features.website_url ?? p.code !== 'free') ? 'Included' : '—' },
    { label: 'Cover image', value: (p) => p.features.cover ? 'Included' : '—' },
    { label: 'Photo gallery', value: (p) => p.features.gallery ? 'Included' : '—' },
    { label: 'Verified badge', value: (p) => p.features.verified_badge ? 'Included' : '—' },
    { label: 'Business QR code', value: (p) => p.features.qr ? 'Included' : '—' },
    { label: 'Customer inquiry button', value: (p) => p.features.inquiry ? 'Included' : '—' },
    { label: 'Full analytics', value: (p) => p.features.analytics_full ? 'Included' : '—' },
    { label: 'Search priority', value: (p) => 'Tier ' + p.limits.search_priority },
  ];
  const refreshSchedule = async () => {
    const history = await fetchOwnerPaymentHistory();
    const latest = history.plan_schedules
      .filter((item) => item.business_id === business.id)
      .sort((a,b) => Date.parse(b.period_start ?? '') - Date.parse(a.period_start ?? ''))[0] ?? null;
    setPlanSchedule(latest);
  };

  useEffect(() => {
    let active = true;
    void fetchPublicSiteSettings().then((settings) => {
      if (active) setPaymentSettings(settings.plan_payment_methods);
    }).catch(() => {
      if (active) showToast('Payment account details could not be loaded. Please refresh the page.','error');
    });
    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    let active = true;
    void fetchOwnerPaymentHistory().then((history) => {
      if (!active) return;
      const latest = history.plan_schedules
        .filter((item) => item.business_id === business.id)
        .sort((a,b) => Date.parse(b.period_start ?? '') - Date.parse(a.period_start ?? ''))[0] ?? null;
      setPlanSchedule(latest);
    }).catch(() => {
      if (active) setPlanSchedule(null);
    });
    return () => { active = false; };
  }, [business.id, business.plan_code, business.plan_expires_at]);

  const selectedTotal = selectedPlan ? getPlanPrice(selectedPlan, selectedCycle) : 0;
  const initialPayment = selectedCycle === 'yearly' ? Math.round(selectedTotal * 0.4 * 100) / 100 : selectedTotal;
  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedPlan || !ownerConfirmedPaid || transactionReference.trim().length < 4) return;
    setSending(true);
    try {
      await submitPlanUpgradeRequest({
        businessId: business.id,
        requestedPlan: selectedPlan,
        billingCycle: selectedCycle,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        ownerConfirmedPaid,
        note: requestNote,
      });
      showToast('Payment request Admin ko bhej di gayi hai. Verification ke baad plan activate hoga.','success');
      setSelectedPlan(null);
      setTransactionReference('');
      setOwnerConfirmedPaid(false);
      setRequestNote('');
      await onReload();
      await refreshSchedule().catch(() => undefined);
    } catch(error) {
      showToast(error instanceof Error ? error.message : 'Plan payment request send nahi ho saki.','error');
    } finally {
      setSending(false);
    }
  };
  const submitTrialRequest = async () => {
    if (trialSending || effCode !== 'free' || approvedTrialRequest || pendingTrialRequest) return;
    setTrialSending(true);
    try {
      await submitPremiumTrialRequest({ businessId: business.id });
      showToast('Free Trial ki request Admin ko bhej di gayi hai. Approval se pehle Premium access start nahi hoga.', 'success');
      await onReload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Free Trial request submit nahi ho saki.', 'error');
    } finally { setTrialSending(false); }
  };
  const selectedMethod = paymentSettings.methods[paymentMethod];
  const methodKeys: PlanPaymentMethodKey[] = ['jazzcash','easypaisa','ubl'];
  const statusLabel = (status: OwnerPlanSchedule['installments'][number]['status']) =>
    status === 'paid' ? 'Paid' : status === 'overdue' ? 'Overdue' : status === 'defaulted' ? 'Defaulted' : 'Upcoming';

  return <div className="space-y-5">
    <Card className="p-5 bg-primary text-on-primary">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <span className="text-xs uppercase tracking-wider opacity-85 font-bold">Current Plan</span>
          <h2 className="text-2xl font-extrabold flex items-center gap-2 mt-0.5"><Crown className="w-6 h-6 text-secondary-container"/><span className="uppercase">{effCode}</span></h2>
          {business.plan_expires_at && effCode !== 'free' && <div className="text-xs opacity-90 mt-1 space-y-0.5"><p>Valid until {formatDateShort(business.plan_expires_at)}</p><p>{Math.max(0,Math.ceil((Date.parse(business.plan_expires_at)-Date.now())/86400000))} days remaining</p></div>}
          {effCode === 'free' && <p className="text-xs opacity-90 mt-1">Free validity: 6 months from publication.</p>}
        </div>
        <Badge variant="gold">{business.is_verified ? 'Verified Badge Active' : 'Unverified'}</Badge>
      </div>
    </Card>

    <Card className="p-4 space-y-3 border border-secondary/30">
      <div className="flex items-center gap-2"><Crown className="w-5 h-5 text-secondary"/><div><h3 className="text-base font-bold">One-Time Premium Free Trial</h3><p className="text-xs text-on-surface-variant">One calendar month · One business · Once per Owner account</p></div></div>
      {approvedTrialRequest ? (
        <div className="rounded-xl bg-surface-container-low p-3 space-y-1 text-xs">
          <Badge variant={trialIsActive ? 'success' : 'neutral'}>{trialIsActive ? 'Trial active' : 'Lifetime trial used'}</Badge>
          <p className="font-semibold">{approvedTrialRequest.business_id === business.id ? 'This business' : 'Another business under your Owner account'} used your one-time Premium trial.</p>
          {trialStartAt && <p className="text-on-surface-variant">Started: {formatTrialDate(trialStartAt)} PKT</p>}
          {trialExpiresAt && <p className="text-on-surface-variant">Trial ends: {formatTrialDate(trialExpiresAt)} PKT</p>}
          {trialIsActive && <p className="text-on-surface-variant">All Premium features are enabled for this business during the trial. You may request a paid Premium upgrade during the trial; after payment verification, the paid period is scheduled after the trial end.</p>}
          {!trialIsActive && approvedTrialRequest.business_id === business.id && <p className="text-on-surface-variant">Trial benefits have ended. This business uses its current effective plan; saved business and store data remain retained.</p>}
        </div>
      ) : pendingTrialRequest ? (
        <div className="rounded-xl bg-surface-container-low p-3 text-xs space-y-1">
          <Badge variant="warning">Waiting for Admin</Badge>
          <p>Your one-time trial request for {pendingTrialRequest.business_id === business.id ? 'this business' : 'another business'} is under review. Premium access starts only after Admin approval.</p>
          <p className="text-on-surface-variant">Submitted: {formatDateShort(pendingTrialRequest.created_at)}</p>
        </div>
      ) : effCode === 'free' ? (
        <>
          <p className="text-xs text-on-surface-variant">Request a free one-month Premium trial for this published business. Admin approval is required. You can choose not to request a trial and upgrade through the normal paid process at any time.</p>
          <Button onClick={() => void submitTrialRequest()} loading={trialSending} disabled={trialSending}>Request Free Trial</Button>
        </>
      ) : <p className="text-xs text-on-surface-variant">Free trial request is available only when this business is on the Free plan. Your Owner account may use one approved trial in its lifetime.</p>}
      {trialRequests.filter((request) => request.status === 'rejected').slice(0,2).map((request) => (
        <p key={request.id} className="text-[11px] text-error">Previous request rejected · {formatDateShort(request.created_at)}{request.admin_note ? ' · '+request.admin_note : ''}</p>
      ))}
    </Card>

    {planSchedule && (
      <Card className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div><h3 className="text-sm font-bold">Yearly payment schedule</h3><p className="text-xs text-on-surface-variant mt-1">{planSchedule.plan_code.toUpperCase()} · Total {money(planSchedule.total_price_pkr)} · Remaining {money(planSchedule.outstanding_pkr)}</p></div>
          <Badge variant={planSchedule.outstanding_pkr <= 0 ? 'success' : 'warning'}>{planSchedule.outstanding_pkr <= 0 ? 'Fully paid' : 'Installments pending'}</Badge>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {planSchedule.installments.map((item) => (
            <div key={item.installment_no} className="rounded-xl border border-outline-variant/50 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2"><strong className="text-xs">Installment {item.installment_no}</strong><Badge variant={item.status === 'paid' ? 'success' : item.status === 'overdue' || item.status === 'defaulted' ? 'danger' : 'warning'}>{statusLabel(item.status)}</Badge></div>
              <p className="text-lg font-extrabold">{money(item.amount_pkr)}</p>
              <p className="text-xs text-on-surface-variant">{item.percentage}% · Due {formatDateShort(item.due_date)}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-on-surface-variant">Unpaid installments receive reminders 7 days before the due date, on the due date and on the final day of the 10-day grace period. Paid entitlements move to Free after the grace period if payment remains unverified; your listing and saved data are retained.</p>
      </Card>
    )}

    {pendingRequest && (
      <Card className="p-4 border border-secondary/40 bg-secondary/5 space-y-1">
        <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-secondary"/><strong className="text-sm">Plan payment request under Admin review</strong></div>
        <p className="text-xs text-on-surface-variant">Aap ki {String((pendingRequest.payload as Record<string,unknown>).requested_plan ?? '').toUpperCase()} request pending hai. Admin verification se pehle dobara request na bhejein.</p>
        <p className="text-[11px] text-on-surface-variant">Request ID: {pendingRequest.id} · Sent: {formatDateShort(pendingRequest.created_at)}</p>
      </Card>
    )}

    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div><h3 className="text-base font-bold">Choose a billing cycle</h3><p className="text-xs text-on-surface-variant">Monthly payment or a discounted yearly plan.</p></div>
        <div className="inline-flex rounded-xl bg-surface-container p-1" role="group" aria-label="Billing cycle">
          <button type="button" onClick={() => setBillingCycle('monthly')} aria-pressed={billingCycle === 'monthly'} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (billingCycle === 'monthly' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant')}>Monthly</button>
          <button type="button" onClick={() => setBillingCycle('yearly')} aria-pressed={billingCycle === 'yearly'} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (billingCycle === 'yearly' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant')}>Yearly · Save more</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.filter((p) => p.code === 'free' || p.code === 'premium').map((p) => {
          const isCurrent = p.code === effCode;
          const isDowngrade = false;
          const monthly = getPlanPrice(p.code,'monthly');
          const yearly = getPlanPrice(p.code,'yearly');
          const price = getPlanPrice(p.code,billingCycle);
          const saving = monthly * 12 - yearly;
          return (
            <Card key={p.id} className={'p-4 flex flex-col justify-between gap-3 ' + (isCurrent ? 'ring-2 ring-primary' : '')}>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2"><h4 className="text-base font-bold">{p.name_en}</h4>{isCurrent && <Badge variant="primary">Current plan</Badge>}</div>
                <p className="font-urdu text-xs text-primary" dir="rtl">{p.name_ur}</p>
                {p.code === 'free' ? <p className="text-sm font-bold text-on-surface">Free for 6 months from publication</p> : (
                  <div>
                    <p className="text-xl font-extrabold text-primary">{money(price)} <span className="text-xs font-medium text-on-surface-variant">/ {billingCycle === 'yearly' ? 'year' : 'month'}</span></p>
                    {billingCycle === 'yearly' && <p className="text-[11px] text-on-surface-variant">Equivalent to {money(yearly / 12)} / month · Save {money(saving)} vs 12 monthly payments</p>}
                  </div>
                )}
                <p className="text-xs text-on-surface-variant">{p.code === 'free' ? 'Core business listing features.' : billingCycle === 'yearly' ? '12 months of paid-plan benefits, subject to installment payments.' : 'One month of paid-plan benefits after payment verification.'}</p>
                <div className="border-t border-outline-variant/30 pt-2 text-xs text-on-surface-variant space-y-1">
                  <p>Photos: <strong>{p.limits.max_photos}</strong> · Videos: <strong>{p.limits.max_videos}</strong></p>
                  <p>Active offers: <strong>{p.limits.offers}</strong> · Social links: <strong>{p.limits.social_links >= 999 ? 'Unlimited' : p.limits.social_links}</strong></p>
                  <p>Full analytics: <strong>{p.features.analytics_full ? 'Included' : 'Not included'}</strong></p>
                  <p>Website URL: <strong>{(p.features.website_url ?? p.code !== 'free') ? 'Included' : 'Not included'}</strong></p>
                </div>
              </div>
              {p.code !== 'free' && !isDowngrade && (
                <Button variant="secondary" disabled={Boolean(pendingRequest)} onClick={() => { setSelectedPlan('premium'); setSelectedCycle(billingCycle); setPaymentMethod('jazzcash'); }} leftIcon={<Send className="w-3.5 h-3.5"/>}>
                  {isCurrent ? 'Renew ' + p.name_en : 'Choose ' + p.name_en}
                </Button>
              )}
            </Card>
          );
        })}
      </div>
    </Card>

    <Card className="p-4 space-y-3">
      <div><h3 className="text-base font-bold">Compare plan benefits</h3><p className="text-xs text-on-surface-variant">Yeh comparison live plan entitlements aur limits ke mutabiq hai.</p></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-xs text-left">
          <thead><tr className="border-b border-outline-variant/50"><th className="py-2 pr-3">Feature</th>{plans.map((p) => <th key={p.id} className="py-2 px-3">{p.name_en}</th>)}</tr></thead>
          <tbody>{featureRows.map((row) => <tr key={row.label} className="border-b border-outline-variant/20"><th className="py-2 pr-3 font-semibold">{row.label}</th>{plans.map((p) => <td key={p.id} className="py-2 px-3">{row.value(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </Card>

    {planRequests.length > 0 && (
      <Card className="p-4 space-y-3">
        <h3 className="text-sm font-bold">Plan Request History</h3>
        {planRequests.slice(0,5).map((request) => {
          const payload = request.payload as Record<string,unknown>;
          const statusLabel = request.status === 'done' ? 'Approved & Active' : request.status === 'rejected' ? 'Rejected' : 'Waiting for Admin';
          const cycle = payload.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
          const total = Number(payload.total_price_pkr ?? payload.monthly_amount_pkr ?? 0);
          const paid = Number(payload.payment_amount_pkr ?? total);
          return <div key={request.id} className="rounded-xl bg-surface-container-low p-3 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap"><strong>{String(payload.requested_plan ?? '').toUpperCase()} · {money(total)} / {cycle}</strong><Badge variant={request.status === 'done' ? 'success' : request.status === 'rejected' ? 'danger' : 'warning'}>{statusLabel}</Badge></div>
            <p className="text-on-surface-variant">Paid amount submitted: {money(paid)} · Reference: {String(payload.transaction_reference ?? '—')}</p>
            <p className="text-on-surface-variant">Submitted {formatDateShort(request.created_at)}</p>
            {typeof payload.plan_expires_at === 'string' && <p className="font-semibold text-primary">Valid until {formatDateShort(payload.plan_expires_at)}</p>}
            {request.admin_note && <p className="text-error">Admin note: {request.admin_note}</p>}
          </div>;
        })}
      </Card>
    )}

    <Modal open={Boolean(selectedPlan)} onClose={() => { if (!sending) setSelectedPlan(null); }} title="Plan Payment & Confirmation" maxWidthClass="max-w-2xl">
      {selectedPlan && <form onSubmit={submitRequest} className="space-y-4">
        <div className="rounded-xl bg-primary/5 border border-primary/20 p-3 space-y-1">
          <p className="text-sm font-bold">{selectedPlan.toUpperCase()} · {selectedCycle.toUpperCase()} PLAN</p>
          <p className="text-xl font-extrabold text-primary">{money(selectedTotal)} total</p>
          <p className="text-sm font-bold">Pay now: {money(initialPayment)} {selectedCycle === 'yearly' ? '(40% initial installment)' : '(full monthly payment)'}</p>
          {selectedCycle === 'yearly' ? <div className="text-xs text-on-surface-variant space-y-1"><p>Second installment: {money(Math.round(selectedTotal * 0.3 * 100) / 100)} · Due one month after activation.</p><p>Final installment: {money(selectedTotal - initialPayment - Math.round(selectedTotal * 0.3 * 100) / 100)} · Due two months after activation.</p><p>Each unpaid installment gets a 10-day grace period.</p></div> : <p className="text-xs text-on-surface-variant">Your one-month plan starts only after Admin verifies the payment.</p>}
        </div>
        <p className="text-xs text-on-surface-variant">{paymentSettings.instructions_en}</p>
        <p className="font-urdu text-xs text-on-surface-variant" dir="rtl">{paymentSettings.instructions_ur}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {methodKeys.map((key) => { const method = paymentSettings.methods[key]; const active = paymentMethod === key; return <button key={key} type="button" onClick={() => setPaymentMethod(key)} className={'rounded-xl border p-3 text-left space-y-2 ' + (active ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-outline-variant hover:border-primary/50')}><div className="flex items-center gap-2">{method.icon_url ? <ImageWithFallback src={method.icon_url} alt="Payment method icon" className="w-8 h-8 rounded-lg object-contain"/> : <span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-xs font-bold">{key === 'ubl' ? 'UBL' : key === 'jazzcash' ? 'JC' : 'EP'}</span>}<strong className="text-xs">{method.label}</strong></div><span className="text-[10px] text-on-surface-variant">{active ? 'Selected payment method' : 'Select this method'}</span></button>; })}
        </div>
        <div className="rounded-xl border border-outline-variant/50 p-3 space-y-1"><div className="flex items-center gap-2">{selectedMethod.icon_url && <ImageWithFallback src={selectedMethod.icon_url} alt="Payment method icon" className="w-7 h-7 rounded object-contain"/>}<strong className="text-sm">{selectedMethod.label}</strong></div><p className="text-xs">Account Title: <strong>{selectedMethod.account_title}</strong></p><p className="text-xs">Account Number: <strong dir="ltr">{selectedMethod.account_number}</strong></p>{selectedMethod.iban && <p className="text-xs">IBAN: <strong dir="ltr">{selectedMethod.iban}</strong></p>}</div>
        <Input label="Transaction / Payment Reference Number" required minLength={4} maxLength={120} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Enter the receipt / transaction reference"/>
        <Textarea label="Optional payment note" rows={2} value={requestNote} onChange={(event) => setRequestNote(event.target.value)} placeholder="Any extra detail for Admin"/>
        <label className="flex items-start gap-2 rounded-xl border border-outline-variant/50 p-3 text-xs"><input type="checkbox" checked={ownerConfirmedPaid} onChange={(event) => setOwnerConfirmedPaid(event.target.checked)} className="mt-0.5 accent-primary"/><span><strong>I confirm that I have paid {selectedCycle === 'yearly' ? 'the required 40% initial installment' : 'the full monthly amount'}.</strong><br/>Admin will independently verify the payment before activating this plan.</span></label>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={sending} onClick={() => setSelectedPlan(null)}>Cancel</Button><Button type="submit" loading={sending} disabled={!ownerConfirmedPaid || transactionReference.trim().length < 4}>Send Payment Request</Button></div>
      </form>}
    </Modal>
  </div>;
}

export function NotificationsList({
  items, onMarkAllRead, onSetRead,
}: {
  items: NotificationRow[];
  onMarkAllRead: () => Promise<void>;
  onSetRead: (notificationId: string, isRead: boolean) => Promise<void>;
}) {
  const { isUrdu } = useI18n();
  const { showToast } = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [query, setQuery] = useState('');
  const [readFilter, setReadFilter] = useState<OwnerNotificationReadFilter>('all');
  const [typeFilter, setTypeFilter] = useState<OwnerNotificationTypeFilter>('all');
  const filteredItems = filterOwnerNotifications(items, query, readFilter, typeFilter);
  const unreadCount = items.filter((item) => !item.is_read).length;

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await onMarkAllRead();
      showToast(isUrdu ? 'تمام اطلاعات پڑھ لی گئی ہیں۔' : 'All notifications marked as read.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : (isUrdu ? 'اطلاعات اپ ڈیٹ نہیں ہو سکیں۔' : 'Notifications could not be updated.'), 'error');
    } finally { setMarkingAll(false); }
  };

  const handleSetRead = async (notification: NotificationRow) => {
    if (updatingId || markingAll) return;
    setUpdatingId(notification.id);
    try {
      await onSetRead(notification.id, !notification.is_read);
      showToast(notification.is_read
        ? (isUrdu ? 'اطلاع دوبارہ نئی کر دی گئی۔' : 'Notification marked unread.')
        : (isUrdu ? 'اطلاع پڑھ لی گئی۔' : 'Notification marked as read.'), 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : (isUrdu ? 'اطلاع اپ ڈیٹ نہیں ہو سکی۔' : 'Notification could not be updated.'), 'error');
    } finally { setUpdatingId(null); }
  };

  const typeLabels: Record<OwnerNotificationTypeFilter, string> = {
    all: isUrdu ? 'تمام اقسام' : 'All types',
    inquiry: isUrdu ? 'انکوائری' : 'Inquiries',
    review: isUrdu ? 'تبصرے' : 'Reviews',
    listing_status: isUrdu ? 'لسٹنگ کی حالت' : 'Listing status',
    plan_expiring: isUrdu ? 'پلان کی یاددہانی' : 'Plan reminders',
    claim: isUrdu ? 'ملکیت کے دعوے' : 'Claims',
    general: isUrdu ? 'عام' : 'General',
    store_order: isUrdu ? 'اسٹور آرڈر' : 'Store orders',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-on-surface">{isUrdu ? 'الرٹس اور اطلاعات' : 'Alerts & Notifications'}</h2>
          <p className="text-xs text-on-surface-variant mt-1">{isUrdu ? `${items.length} کل، ${unreadCount} نئی` : `${items.length} total · ${unreadCount} unread`}</p>
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" disabled={markingAll || Boolean(updatingId)} onClick={() => void handleMarkAllRead()}>
            {isUrdu ? 'تمام اطلاعات پڑھ لیں' : 'Mark All Read'}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(130px,0.55fr)_minmax(150px,0.65fr)] gap-2">
        <label className="block">
          <span className="sr-only">{isUrdu ? 'اطلاعات تلاش کریں' : 'Search notifications'}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isUrdu ? 'اطلاعات تلاش کریں…' : 'Search title or message…'} className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40" />
        </label>
        <label className="block">
          <span className="sr-only">{isUrdu ? 'پڑھنے کی حالت' : 'Read status'}</span>
          <select value={readFilter} onChange={(event) => setReadFilter(event.target.value as OwnerNotificationReadFilter)} className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface">
            <option value="all">{isUrdu ? 'تمام حالتیں' : 'All status'}</option>
            <option value="unread">{isUrdu ? 'صرف نئی' : 'Unread only'}</option>
            <option value="read">{isUrdu ? 'پڑھی ہوئی' : 'Read only'}</option>
          </select>
        </label>
        <label className="block">
          <span className="sr-only">{isUrdu ? 'اطلاع کی قسم' : 'Notification type'}</span>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as OwnerNotificationTypeFilter)} className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface">
            {(Object.keys(typeLabels) as OwnerNotificationTypeFilter[]).map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
        <span>{isUrdu ? `${filteredItems.length} اطلاعات دکھائی جا رہی ہیں` : `Showing ${filteredItems.length} of ${items.length}`}</span>
        {(query || readFilter !== 'all' || typeFilter !== 'all') && (
          <button type="button" onClick={() => { setQuery(''); setReadFilter('all'); setTypeFilter('all'); }} className="font-bold text-primary underline underline-offset-2">
            {isUrdu ? 'فلٹر ختم کریں' : 'Clear filters'}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <Card className="p-6 text-center text-sm text-on-surface-variant">{isUrdu ? 'ابھی کوئی اطلاع موجود نہیں۔' : 'No notifications yet.'}</Card>
      ) : filteredItems.length === 0 ? (
        <Card className="p-6 text-center text-sm text-on-surface-variant">{isUrdu ? 'ان فلٹرز کے مطابق کوئی اطلاع نہیں ملی۔' : 'No notifications match these filters.'}</Card>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((notification) => {
            const title = isUrdu && notification.title_ur.trim() ? notification.title_ur : notification.title_en;
            const body = isUrdu && notification.body_ur.trim() ? notification.body_ur : notification.body_en;
            const safePath = getSafeOwnerNotificationPath(notification.link_path);
            return (
              <Card key={notification.id} className={`p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 ${!notification.is_read ? 'border-s-4 border-s-primary bg-surface-container-low/50' : ''}`}>
                <div className="min-w-0 flex-1" dir={isUrdu ? 'rtl' : 'ltr'}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-on-surface">{title}</span>
                    {!notification.is_read && <Badge variant="primary">{isUrdu ? 'نئی' : 'New'}</Badge>}
                    <Badge variant="neutral">{typeLabels[notification.type]}</Badge>
                    {notification.business_name_en && <span className="text-[11px] text-on-surface-variant">{isUrdu && notification.business_name_ur ? notification.business_name_ur : notification.business_name_en}</span>}
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1 whitespace-pre-wrap">{body}</p>
                  <span className="text-[11px] text-outline mt-1 block">{formatDateShort(notification.created_at)}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {safePath && <Link to={safePath} className="min-h-[34px] px-3 rounded-xl bg-surface-container-low text-xs font-bold text-primary inline-flex items-center">{isUrdu ? 'کھولیں' : 'Open'}</Link>}
                  <Button size="sm" variant="outline" disabled={Boolean(updatingId) || markingAll} onClick={() => void handleSetRead(notification)}>
                    {notification.is_read ? (isUrdu ? 'نئی نشان زد کریں' : 'Mark Unread') : (isUrdu ? 'پڑھ لیا' : 'Mark Read')}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
