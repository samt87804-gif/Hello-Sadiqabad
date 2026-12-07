import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Surface';
import { useToast } from '../components/ui/Toast';
import { useI18n } from '../lib/i18n';
import { useStoreCart, type StoreCartItemRef } from '../lib/storeCart';
import { updatePageSeo } from '../lib/seo';
import { compressImageFile } from '../lib/imageCompression';
import {
  createGuestStoreOrder,
  createGuestStorePaymentProofUpload,
  retryGuestStorePaymentProofUpload,
  confirmGuestStorePaymentProofUpload,
  fetchPublicProductBySlug,
  fetchPublicStoreCheckoutOptions,
  type GuestStoreOrderResult,
  type PublicStoreCheckoutOptions,
  type PublicProductDetail,
} from '../lib/api';

const STORE_CHECKOUT_LAUNCH_ENABLED = false;

interface LoadedLine {
  ref: StoreCartItemRef;
  detail: PublicProductDetail | null;
}
function formatPrice(value: number) {
  return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 2 }).format(value);
}
function makeGuestToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/=/g, '').replace(/[+]/g, '-').replace(/[/]/g, '_');
}
function lineVariant(line: LoadedLine) {
  if (!line.detail || !line.ref.variantId) return null;
  return (line.detail.product.variants ?? []).find((variant) => variant.id === line.ref.variantId && variant.is_active !== false) ?? null;
}
function linePrice(line: LoadedLine): number | null {
  if (!line.detail) return null;
  const variants = (line.detail.product.variants ?? []).filter((variant) => variant.is_active !== false);
  if (variants.length && !line.ref.variantId) return null;
  if (line.ref.variantId && !lineVariant(line)) return null;
  const value = lineVariant(line)?.price_override ?? line.detail.product.price;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function StoreCartPage() {
  const { lang } = useI18n();
  const { showToast } = useToast();
  const { cart, itemCount, updateQuantity, removeItem, clearCart } = useStoreCart();
  const [lines, setLines] = useState<LoadedLine[]>([]);
  const [options, setOptions] = useState<PublicStoreCheckoutOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [areaId, setAreaId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<GuestStoreOrderResult | null>(null);
  const [orderPaymentDetails, setOrderPaymentDetails] = useState<PublicStoreCheckoutOptions['payment_methods'][number] | null>(null);
  const [proofReference, setProofReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofEvidenceId, setProofEvidenceId] = useState('');
  const [proofUploading, setProofUploading] = useState(false);
  const [proofSubmitted, setProofSubmitted] = useState(false);
  const compressedProofRef = useRef<File | null>(null);
  const attemptRef = useRef<{ idempotencyKey: string; token: string } | null>(null);

  useEffect(() => {
    updatePageSeo({ title: 'Your Cart | Hello Sadiqabad', description: 'Review your selected store items.', path: '/cart', robots: 'noindex,nofollow' });
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!cart?.items.length) {
        setLines([]);
        setOptions(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError('');
      try {
        const loaded = await Promise.all(cart.items.map(async (ref) => {
          try {
            const detail = await fetchPublicProductBySlug(ref.productSlug);
            if (!detail || detail.product.id !== ref.productId || detail.business.id !== cart.businessId) {
              return { ref, detail: null };
            }
            return { ref, detail };
          } catch {
            return { ref, detail: null };
          }
        }));
        if (!active) return;
        setLines(loaded);
        const business = loaded.find((line) => line.detail)?.detail?.business;
        if (!business) {
          setOptions(null);
          setLoadError('One or more products are no longer publicly available.');
        } else {
          setOptions(await fetchPublicStoreCheckoutOptions(business.id));
        }
      } catch {
        if (active) setLoadError('Cart details could not be refreshed. Check your internet connection and try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [cart?.businessId, cart?.items]);

  const business = lines.find((line) => line.detail)?.detail?.business ?? null;
  const subtotal = useMemo(() => lines.reduce((sum, line) => {
    const price = linePrice(line);
    return sum + (price === null ? 0 : price * line.ref.quantity);
  }, 0), [lines]);
  const allLinesValid = Boolean(cart && lines.length === cart.items.length && lines.every((line) =>
    line.detail && linePrice(line) !== null
  ));
  const availableMethods = useMemo(() => {
    const methods: string[] = options?.payment_methods.map((method) => method.method) ?? [];
    if (options?.cod_enabled) methods.push('cod');
    return methods;
  }, [options]);
  const codSelected = paymentMethod === 'cod';
  const validAreas = options?.areas.filter((area) => !codSelected || options.cod_area_ids.includes(area.id)) ?? [];
  const selectedPaymentDetails = options?.payment_methods.find((method) => method.method === paymentMethod) ?? null;
  const deliveryFee = codSelected ? options?.cod_delivery_fee_pkr ?? 0 : 0;
  const total = subtotal + deliveryFee;
  const minimumMet = !codSelected || subtotal >= (options?.cod_minimum_order_pkr ?? 0);
  const selectedAreaValid = Boolean(areaId && validAreas.some((area) => area.id === areaId));

  useEffect(() => {
    if (availableMethods.length && !availableMethods.includes(paymentMethod)) {
      setPaymentMethod(availableMethods[0]);
    }
  }, [availableMethods, paymentMethod]);
  useEffect(() => {
    if (areaId && !validAreas.some((area) => area.id === areaId)) setAreaId('');
  }, [areaId, validAreas]);

  const resetAttempt = () => { attemptRef.current = null; };
  const submitOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!STORE_CHECKOUT_LAUNCH_ENABLED) {
      showToast(lang === 'ur' ? 'Secure checkout jald available hoga.' : 'Secure checkout will open after payment proof and Owner order tools are ready.', 'info');
      return;
    }
    if (!cart || !business || !options || !allLinesValid || !selectedAreaValid || !paymentMethod || !minimumMet) {
      showToast(lang === 'ur' ? 'Checkout details dobara check karein.' : 'Please review the checkout details.', 'error');
      return;
    }
    if (customerName.trim().length < 2 || phone.trim().length < 10 || address.trim().length < 8) {
      showToast(lang === 'ur' ? 'Naam, mobile aur mukammal address enter karein.' : 'Enter your name, Pakistani mobile number and full delivery address.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      if (!attemptRef.current) {
        attemptRef.current = { idempotencyKey: crypto.randomUUID(), token: makeGuestToken() };
      }
      const result = await createGuestStoreOrder({
        business_id: cart.businessId,
        area_id: areaId,
        idempotency_key: attemptRef.current.idempotencyKey,
        guest_access_token: attemptRef.current.token,
        customer_name: customerName.trim(),
        phone: phone.trim(),
        delivery_address: address.trim(),
        delivery_instructions: deliveryInstructions.trim() || null,
        payment_method: paymentMethod as 'bank_transfer' | 'jazzcash' | 'easypaisa' | 'cod',
        items: cart.items.map((item) => ({
          product_id: item.productId,
          variant_id: item.variantId,
          quantity: item.quantity,
        })),
      });
      setOrderPaymentDetails(selectedPaymentDetails);
      setOrderResult(result);
      attemptRef.current = null;
      clearCart();
    } catch (error) {
      showToast(error instanceof Error ? error.message : (lang === 'ur' ? 'Order submit nahi ho saka.' : 'Order could not be submitted.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };


  const uploadCompressedProof = async (uploadUrl: string, capability: string, file: File) => {
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'image/webp', 'X-Media-Capability': capability },
      body: file,
    });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(typeof result?.error === 'string' ? result.error : 'Compressed screenshot upload failed. Please retry.');
    }
  };

  const submitPaymentProof = async (event: FormEvent) => {
    event.preventDefault();
    if (!orderResult || orderResult.order.payment_method === 'cod' || proofSubmitted) return;
    if (!proofEvidenceId && (!proofFile || proofReference.trim().length < 3)) {
      showToast(lang === 'ur' ? 'Transaction reference aur screenshot dono zaroori hain.' : 'Both transaction reference and screenshot are required.', 'error');
      return;
    }
    setProofUploading(true);
    try {
      let compressed = compressedProofRef.current;
      if (!proofEvidenceId) {
        if (!proofFile) throw new Error('Select your transfer screenshot first.');
        const result = await compressImageFile(proofFile, { maxInputBytes: 15 * 1024 * 1024, maxOutputBytes: 8 * 1024 * 1024 });
        compressed = result.file;
        compressedProofRef.current = compressed;
        const upload = await createGuestStorePaymentProofUpload(
          orderResult.order.order_id, orderResult.guest_access_token, proofReference.trim(), compressed.size,
        );
        setProofEvidenceId(upload.evidence_id);
        await uploadCompressedProof(upload.upload_url, upload.upload_capability, compressed);
        await confirmGuestStorePaymentProofUpload(orderResult.order.order_id, upload.evidence_id, orderResult.guest_access_token);
      } else {
        const retry = await retryGuestStorePaymentProofUpload(
          orderResult.order.order_id, proofEvidenceId, orderResult.guest_access_token,
        );
        if (!retry.already_uploaded) {
          if (!retry.upload_url || !retry.upload_capability || !compressed) {
            throw new Error('The compressed screenshot is no longer available. Start a new proof upload.');
          }
          await uploadCompressedProof(retry.upload_url, retry.upload_capability, compressed);
        }
        await confirmGuestStorePaymentProofUpload(orderResult.order.order_id, proofEvidenceId, orderResult.guest_access_token);
      }
      setProofSubmitted(true);
      showToast(lang === 'ur' ? 'Payment proof submit ho gaya. Owner verification pending hai.' : 'Payment proof submitted. Owner verification is pending.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Payment proof could not be submitted. Please retry.', 'error');
    } finally {
      setProofUploading(false);
    }
  };

  if (orderResult) {
    const manualPayment = orderResult.order.payment_method !== 'cod';
    return (
      <AppShell>
        <div className="mx-auto max-w-xl space-y-4 px-4 py-10">
          <Card className="space-y-4 p-6">
            <h1 className="text-2xl font-bold text-on-surface">{lang === 'ur' ? 'Order request receive ho gayi' : 'Order request received'}</h1>
            <p className="text-sm text-on-surface-variant">{lang === 'ur' ? 'Aap ka order number:' : 'Your order number:'} <strong>{orderResult.order.order_number}</strong></p>
            <p className="text-sm text-on-surface-variant">{lang === 'ur' ? 'Total:' : 'Total:'} <strong>{formatPrice(orderResult.order.total_pkr)}</strong></p>
            <p className="text-sm text-on-surface-variant">{lang === 'ur' ? 'Guest access code ko private rakhein.' : 'Keep this guest access code private.'}</p>
            <code className="block break-all rounded-lg bg-surface-container-low p-3 text-sm">{orderResult.guest_access_token}</code>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(orderResult.guest_access_token)}
              className="min-h-11 rounded-xl border border-outline-variant px-4 text-sm font-bold">{lang === 'ur' ? 'Access code copy karein' : 'Copy access code'}</button>
          </Card>

          {manualPayment && orderPaymentDetails && (
            <Card className="space-y-3 p-5">
              <h2 className="font-bold text-on-surface">{lang === 'ur' ? 'Transfer account details' : 'Transfer account details'}</h2>
              <p className="font-semibold text-on-surface">{orderPaymentDetails.account_title}</p>
              {orderPaymentDetails.method === 'bank_transfer' ? (
                <>
                  <p>{orderPaymentDetails.bank_name}</p>
                  <p>Account: {orderPaymentDetails.account_number}</p>
                  {orderPaymentDetails.iban && <p>IBAN: {orderPaymentDetails.iban}</p>}
                </>
              ) : <p>{orderPaymentDetails.mobile_number}</p>}
              {proofSubmitted ? (
                <div className="rounded-xl bg-surface-container-low p-3 text-sm">
                  <p className="font-semibold text-on-surface">{lang === 'ur' ? 'Payment proof receive ho gaya' : 'Payment proof received'}</p>
                  <p className="text-on-surface-variant">{lang === 'ur' ? 'Payment status: Owner ki verification pending. Abhi payment verified mark nahi hui.' : 'Payment status: pending Owner verification. It has not been marked as paid.'}</p>
                </div>
              ) : (
                <form onSubmit={(event) => void submitPaymentProof(event)} className="space-y-3">
                  <p className="text-sm text-on-surface-variant">{lang === 'ur' ? 'Transfer ke baad transaction reference aur screenshot dono submit karein.' : 'After transferring, submit both the transaction reference and screenshot.'}</p>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-on-surface">{lang === 'ur' ? 'Transaction reference' : 'Transaction reference'}</span>
                    <input value={proofReference} onChange={(event) => setProofReference(event.target.value)}
                      maxLength={100} required disabled={Boolean(proofEvidenceId)}
                      className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3" />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium text-on-surface">{lang === 'ur' ? 'Transfer screenshot' : 'Transfer screenshot'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif"
                      required={!proofEvidenceId} disabled={Boolean(proofEvidenceId)}
                      onChange={(event) => { setProofFile(event.target.files?.[0] ?? null); compressedProofRef.current = null; }}
                      className="block min-h-11 w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-container-low file:px-3 file:py-2" />
                    <span className="block text-xs text-on-surface-variant">JPG, PNG, WebP or AVIF; max original 15 MB. Screenshot is compressed to WebP (max 8 MB) before private upload.</span>
                  </label>
                  {proofEvidenceId && <p className="text-xs text-on-surface-variant">Upload is in progress or awaiting confirmation. Retry keeps the same evidence record and checks R2 before requesting another upload permission.</p>}
                  <button type="submit" disabled={proofUploading || (!proofEvidenceId && (!proofFile || proofReference.trim().length < 3))}
                    className="min-h-12 w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    {proofUploading ? (lang === 'ur' ? 'Uploading...' : 'Uploading…') : (proofEvidenceId ? (lang === 'ur' ? 'Retry proof submission' : 'Retry proof submission') : (lang === 'ur' ? 'Submit payment proof' : 'Submit payment proof'))}
                  </button>
                </form>
              )}
            </Card>
          )}
          {!manualPayment && (
            <Card className="p-4 text-sm">
              <p className="font-semibold text-on-surface">Cash on Delivery</p>
              <p className="text-on-surface-variant">Payment remains cash_due until collected. It is not marked as paid at order placement.</p>
            </Card>
          )}
          <Link to="/" className="text-sm font-semibold text-primary hover:underline">{lang === 'ur' ? 'Home par wapas' : 'Back to home'}</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-8">
        <Link to={business ? '/business/' + business.slug : '/search'} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" />{lang === 'ur' ? 'Wapas jayein' : 'Continue browsing'}
        </Link>
        <div className="flex items-center gap-3">
          <ShoppingBag className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-on-surface">{lang === 'ur' ? 'Aap ka cart' : 'Your cart'}</h1>
            <p className="text-sm text-on-surface-variant">{itemCount} {lang === 'ur' ? 'items' : 'items'}</p>
          </div>
        </div>

        {orderResult === null && !cart ? (
          <Card className="space-y-3 p-6 text-center">
            <p className="font-semibold text-on-surface">{lang === 'ur' ? 'Cart khali hai.' : 'Your cart is empty.'}</p>
            <Link to="/search" className="text-sm font-semibold text-primary hover:underline">{lang === 'ur' ? 'Businesses browse karein' : 'Browse businesses'}</Link>
          </Card>
        ) : (
          <>
            {business && <p className="text-sm font-semibold text-on-surface">{lang === 'ur' ? 'Business:' : 'Business:'} {business.name_en}</p>}
            {loading && <p className="text-sm text-on-surface-variant">{lang === 'ur' ? 'Cart refresh ho raha hai...' : 'Refreshing cart prices and availability…'}</p>}
            {loadError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{loadError}</p>}
            <div className="grid gap-5 lg:grid-cols-[1fr_0.9fr]">
              <section className="space-y-3">
                {lines.map((line) => {
                  const detail = line.detail;
                  const variant = lineVariant(line);
                  const unitPrice = linePrice(line);
                  const label = detail?.product.name_en ?? line.ref.productSlug;
                  return (
                    <Card key={line.ref.productId + ':' + (line.ref.variantId ?? '')} className="flex flex-wrap items-center gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-on-surface">{label}</p>
                        {variant && <p className="text-xs text-on-surface-variant">{variant.name_en}</p>}
                        {unitPrice !== null
                          ? <p className="mt-1 text-sm font-bold text-primary">{formatPrice(unitPrice)} × {line.ref.quantity}</p>
                          : <p className="mt-1 text-sm text-red-700">{lang === 'ur' ? 'Product/option available nahi.' : 'Product or selected option is unavailable.'}</p>}
                      </div>
                      <div className="inline-flex items-center rounded-xl border border-outline-variant">
                        <button type="button" aria-label="Decrease quantity" disabled={line.ref.quantity <= 1}
                          onClick={() => updateQuantity(line.ref.productId, line.ref.variantId, line.ref.quantity - 1)}
                          className="min-h-10 min-w-10 flex items-center justify-center disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                        <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{line.ref.quantity}</span>
                        <button type="button" aria-label="Increase quantity" disabled={line.ref.quantity >= 99}
                          onClick={() => updateQuantity(line.ref.productId, line.ref.variantId, line.ref.quantity + 1)}
                          className="min-h-10 min-w-10 flex items-center justify-center disabled:opacity-40"><Plus className="h-4 w-4" /></button>
                      </div>
                      <button type="button" aria-label="Remove item" onClick={() => removeItem(line.ref.productId, line.ref.variantId)}
                        className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"><Trash2 className="h-4 w-4" /></button>
                    </Card>
                  );
                })}
                <button type="button" onClick={clearCart} className="text-sm font-semibold text-red-700 hover:underline">{lang === 'ur' ? 'Cart clear karein' : 'Clear cart'}</button>
              </section>

              <section>
                <Card className="space-y-4 p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-on-surface">{lang === 'ur' ? 'Checkout details' : 'Checkout details'}</h2>
                    <span className="text-xs text-on-surface-variant">{lang === 'ur' ? 'Guest checkout' : 'Guest checkout'}</span>
                  </div>
                  <form onSubmit={(event) => void submitOrder(event)} className="space-y-3">
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Aap ka naam' : 'Your name'}</span>
                      <input value={customerName} onChange={(event) => { setCustomerName(event.target.value); resetAttempt(); }}
                        autoComplete="name" maxLength={100} required className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3" />
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Pakistani mobile number' : 'Pakistani mobile number'}</span>
                      <input value={phone} onChange={(event) => { setPhone(event.target.value); resetAttempt(); }}
                        inputMode="tel" autoComplete="tel" maxLength={20} required placeholder="03XXXXXXXXX" className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3" />
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Mukammal delivery address' : 'Full delivery address'}</span>
                      <textarea value={address} onChange={(event) => { setAddress(event.target.value); resetAttempt(); }}
                        autoComplete="street-address" maxLength={500} required rows={3} className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2" />
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Delivery ke liye hidayaat (optional)' : 'Delivery instructions (optional)'}</span>
                      <textarea value={deliveryInstructions} onChange={(event) => { setDeliveryInstructions(event.target.value); resetAttempt(); }}
                        maxLength={500} rows={2} placeholder={lang === 'ur' ? 'Misal: ghar ke gate par call karein…' : 'e.g. Please call when you reach the gate…'}
                        className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2" />
                      <span className="block text-right text-xs text-on-surface-variant">{deliveryInstructions.length}/500 · {lang === 'ur' ? 'Sirf delivery ke liye' : 'For delivery only'}</span>
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Area' : 'Area'}</span>
                      <select value={areaId} onChange={(event) => { setAreaId(event.target.value); resetAttempt(); }}
                        required disabled={!validAreas.length} className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3">
                        <option value="">{lang === 'ur' ? 'Area select karein' : 'Select area'}</option>
                        {validAreas.map((area) => <option key={area.id} value={area.id}>{lang === 'ur' ? area.name_ur || area.name_en : area.name_en}</option>)}
                      </select>
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium text-on-surface">{lang === 'ur' ? 'Payment method' : 'Payment method'}</span>
                      <select value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value); resetAttempt(); }}
                        required disabled={!availableMethods.length} className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3">
                        <option value="">{lang === 'ur' ? 'Payment select karein' : 'Select payment method'}</option>
                        {availableMethods.map((method) => <option key={method} value={method}>
                          {method === 'bank_transfer' ? 'Bank Transfer' : method === 'jazzcash' ? 'JazzCash' : method === 'easypaisa' ? 'Easypaisa' : 'Cash on Delivery'}
                        </option>)}
                      </select>
                    </label>

                    {selectedPaymentDetails && (
                      <div className="rounded-xl bg-surface-container-low p-3 text-sm">
                        <p className="font-semibold text-on-surface">{selectedPaymentDetails.account_title}</p>
                        {selectedPaymentDetails.method === 'bank_transfer' ? (
                          <>
                            <p>{selectedPaymentDetails.bank_name}</p>
                            <p>Account: {selectedPaymentDetails.account_number}</p>
                            {selectedPaymentDetails.iban && <p>IBAN: {selectedPaymentDetails.iban}</p>}
                          </>
                        ) : <p>{selectedPaymentDetails.mobile_number}</p>}
                        <p className="mt-2 text-xs text-on-surface-variant">{lang === 'ur' ? 'Payment verify hone se pehle transfer proof dena zaroori hoga.' : 'Transfer proof will be required before payment can be verified.'}</p>
                      </div>
                    )}
                    {codSelected && options && (
                      <div className="rounded-xl bg-surface-container-low p-3 text-sm">
                        <p>{lang === 'ur' ? 'COD delivery fee:' : 'COD delivery fee:'} <strong>{formatPrice(options.cod_delivery_fee_pkr)}</strong></p>
                        <p>{lang === 'ur' ? 'Minimum order:' : 'Minimum order:'} <strong>{formatPrice(options.cod_minimum_order_pkr)}</strong></p>
                        {!minimumMet && <p role="alert" className="mt-1 text-red-700">{lang === 'ur' ? 'Order minimum se kam hai.' : 'Your subtotal is below the COD minimum.'}</p>}
                      </div>
                    )}
                    <div className="space-y-2 border-t border-outline-variant pt-3 text-sm">
                      <div className="flex justify-between"><span>{lang === 'ur' ? 'Subtotal' : 'Subtotal'}</span><strong>{formatPrice(subtotal)}</strong></div>
                      <div className="flex justify-between"><span>{lang === 'ur' ? 'Delivery fee' : 'Delivery fee'}</span><strong>{formatPrice(deliveryFee)}</strong></div>
                      <div className="flex justify-between text-base"><span className="font-bold">{lang === 'ur' ? 'Total' : 'Total'}</span><strong>{formatPrice(total)}</strong></div>
                    </div>
                    {!STORE_CHECKOUT_LAUNCH_ENABLED && (
                      <p className="rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
                        {lang === 'ur'
                          ? 'Secure order placement payment proof aur Owner order management ke complete hone ke baad open hogi.'
                          : 'Order placement is temporarily closed while secure payment proof and Owner order management are being completed.'}
                      </p>
                    )}
                    <button type="submit" disabled={!STORE_CHECKOUT_LAUNCH_ENABLED || submitting || loading || !allLinesValid || !options || !availableMethods.length || !selectedAreaValid || !minimumMet}
                      className="min-h-12 w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                      {submitting ? (lang === 'ur' ? 'Submitting...' : 'Submitting…') : (lang === 'ur' ? 'Place order' : 'Place order')}
                    </button>
                    <p className="text-xs text-on-surface-variant">{lang === 'ur' ? 'Aap ki checkout details browser mein offline save nahi hotin.' : 'Your checkout details are not saved offline in this browser.'}</p>
                  </form>
                </Card>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
