import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { fetchAllAreas, fetchBusinessProducts } from '../../lib/api';
import { effectivePlanCode } from '../../lib/searchFilter';
import { fetchOwnerBusinessCustomers, type OwnerBusinessCustomer } from '../../lib/ownerBusinessManagement';
import { createOwnerManualStoreOrder, updateOwnerManualStoreOrder } from '../../lib/ownerBusinessManagement';
import type { BusinessPublicView } from '../../types/directory';
import type { AreaRow, ProductRow } from '../../types/database';
import type { StoreOrderDetail } from '../../lib/storeOrders';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

type ManualLine = { product_id: string; variant_id: string; quantity: number };
const fieldClass = 'w-full min-h-11 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const money = (value: number) => 'Rs. ' + Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });

export function OwnerManualOrderDialog({ open, business, order, onClose, onSaved }: {
  open: boolean; business: BusinessPublicView; order?: StoreOrderDetail | null; onClose: () => void; onSaved: () => void;
}) {
  const { showToast } = useToast();
  const isPremium = effectivePlanCode(business.plan_code, business.plan_expires_at) === 'premium';
  const [customers, setCustomers] = useState<OwnerBusinessCustomer[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [areaId, setAreaId] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [items, setItems] = useState<ManualLine[]>([]);
  const requestSequence = useRef(0);
  const activeProducts = useMemo(() => products.filter((product) => product.is_active && !product.deleted_at && product.price !== null), [products]);
  const selectedCustomer = customers.find((customer) => customer.id === customerId) ?? null;
  const subtotal = items.reduce((sum, line) => {
    const product = activeProducts.find((item) => item.id === line.product_id);
    const variant = product?.variants?.find((item) => item.id === line.variant_id && item.is_active !== false);
    return sum + Number(variant?.price_override ?? product?.price ?? 0) * line.quantity;
  }, 0);
  const total = subtotal + Math.max(0, Number(deliveryFee) || 0);

  useEffect(() => {
    if (!open) return;
    const requestId = ++requestSequence.current;
    setCustomers([]); setProducts([]); setAreas([]);
    setLoading(true);
    Promise.all([
      isPremium ? fetchOwnerBusinessCustomers(business.id, '', 100, 0) : Promise.resolve([] as OwnerBusinessCustomer[]),
      fetchBusinessProducts(business.id, true, business.plan_code, business.plan_expires_at),
      fetchAllAreas(),
    ]).then(([customerRows, productRows, areaRows]) => {
      if (requestId !== requestSequence.current) return;
      setCustomers(customerRows);
      setProducts(productRows);
      setAreas(areaRows.filter((area) => area.is_active && area.city_id === business.city_id));
    }).catch((error) => {
      if (requestId === requestSequence.current) showToast(error instanceof Error ? error.message : 'Order options could not be loaded.', 'error');
    }).finally(() => { if (requestId === requestSequence.current) setLoading(false); });
    return () => { requestSequence.current += 1; };
  }, [open, business.id, business.city_id, business.plan_code, business.plan_expires_at, isPremium, showToast]);

  useEffect(() => {
    if (!open) return;
    if (order) {
      const orderRow = order.order as StoreOrderDetail['order'] & { customer_id?: string | null };
      setCustomerId(orderRow.customer_id || '');
      setCustomerName(orderRow.customer_name || '');
      setPhone(orderRow.phone || '');
      setAddress(orderRow.delivery_address || '');
      setAreaId(orderRow.area_id || '');
      setDeliveryFee(String(orderRow.delivery_fee_pkr || 0));
      setItems(order.items.map((item) => ({
        product_id: item.product_id || '', variant_id: item.variant_id || '', quantity: item.quantity,
      })).filter((item) => item.product_id));
    } else {
      setCustomerId(''); setCustomerName(''); setPhone(''); setAddress(''); setAreaId('');
      setDeliveryFee('0'); setItems([]);
    }
  }, [open, order]);

  const selectCustomer = (id: string) => {
    setCustomerId(id);
    const customer = customers.find((item) => item.id === id);
    if (!customer) return;
    setCustomerName(customer.full_name); setPhone(customer.phone_e164);
    setAddress(customer.delivery_address || ''); setAreaId(customer.area_id || '');
  };
  const addLine = () => setItems((current) => [...current, { product_id: '', variant_id: '', quantity: 1 }]);
  const updateLine = (index: number, patch: Partial<ManualLine>) => setItems((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  const removeLine = (index: number) => setItems((current) => current.filter((_, i) => i !== index));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if ((isPremium && !customerId && !order) || (order && !customerId) || !customerName.trim() || !phone.trim() || !areaId || !address.trim() || address.trim().length < 8 || !items.length || items.some((line) => !line.product_id || !line.quantity || line.quantity < 1)) {
      showToast('Customer, delivery address, area and at least one valid product are required.', 'error'); return;
    }
    const fee = Number(deliveryFee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 9999999.99) { showToast('Enter a valid delivery fee.', 'error'); return; }
    const payload = {
      businessId: business.id, customerId: customerId || null, customerName: customerName.trim(), phone,
      items: items.map((line) => ({
        product_id: line.product_id, variant_id: line.variant_id || null, quantity: line.quantity,
      })), deliveryAddress: address.trim(), areaId, deliveryFeePkr: fee,
    };
    setSaving(true);
    try {
      if (order) {
        if (!customerId) throw new Error('The linked customer record for this order is unavailable.');
        await updateOwnerManualStoreOrder(order.order.order_id, { ...payload, customerId, customerName, phone });
        showToast('Manual order updated. Server recalculated the prices.', 'success');
      } else {
        const created = await createOwnerManualStoreOrder(payload);
        showToast('Manual cash order ' + created.order_number + ' created as Cash Due.', 'success');
      }
      onSaved(); onClose();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Manual order could not be saved.', 'error');
    } finally { setSaving(false); }
  };

  return <Modal open={open} onClose={onClose} title={order ? 'Edit manual order' : 'Create manual cash order'}
    description="Only active products and server-verified prices can be used. Cash remains due until recorded received after fulfilment."
    maxWidthClass="max-w-3xl" mobileSheet manageFocus>
    <form onSubmit={submit} className="space-y-4">
      {loading ? <div className="py-8 text-center text-sm text-on-surface-variant">Loading customers, products and delivery areas…</div> : <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {isPremium ? <>
            <label className="text-xs font-semibold text-on-surface-variant sm:col-span-2">Saved customer<select className={fieldClass+' mt-1'} required={!order} value={customerId} onChange={(e) => selectCustomer(e.target.value)}><option value="">Select saved customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.full_name} · {customer.phone_e164}</option>)}</select></label>
            {selectedCustomer && <p className="sm:col-span-2 text-[11px] text-on-surface-variant">Selected customer: {selectedCustomer.full_name}. Customer details can be managed in Owner Portal → Customers.</p>}
          </> : <p className="sm:col-span-2 rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">Basic plan: customer name aur mobile yahan manually enter karein. Order save hone par customer identity private record ke saath automatically link ho jayegi. Full Customer Book Premium plan mein available hai.</p>}
          <label className="text-xs font-semibold text-on-surface-variant">Customer name<input className={fieldClass+' mt-1'} required minLength={2} maxLength={100} value={customerName} onChange={(e) => setCustomerName(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Mobile<input className={fieldClass+' mt-1'} required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant sm:col-span-2">Delivery address<input className={fieldClass+' mt-1'} required minLength={8} maxLength={500} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Delivery area<select className={fieldClass+' mt-1'} required value={areaId} onChange={(e) => setAreaId(e.target.value)}><option value="">Select area</option>{areas.map((area) => <option key={area.id} value={area.id}>{area.name_en}</option>)}</select></label>
          <label className="text-xs font-semibold text-on-surface-variant">Delivery fee (PKR)<input className={fieldClass+' mt-1'} type="number" min="0" max="9999999.99" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} /></label>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-on-surface">Order items</h3><p className="text-xs text-on-surface-variant">Preview only — final prices are calculated on the server</p></div><Button size="sm" variant="outline" type="button" onClick={addLine} leftIcon={<Plus className="w-4 h-4" />}>Add item</Button></div>
          {items.map((line, index) => {
            const product = activeProducts.find((item) => item.id === line.product_id);
            const variants = product?.variants?.filter((variant) => variant.is_active !== false) ?? [];
            const selectedVariant = variants.find((variant) => variant.id === line.variant_id);
            const unit = Number(selectedVariant?.price_override ?? product?.price ?? 0);
            return <div key={index} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_90px_auto] gap-2 rounded-xl border border-outline-variant/40 p-3">
              <label className="text-[11px] font-semibold text-on-surface-variant sm:col-span-1">Product<select className={fieldClass+' mt-1'} required value={line.product_id} onChange={(e) => updateLine(index,{product_id:e.target.value,variant_id:''})}><option value="">Select product</option>{activeProducts.map((item) => <option key={item.id} value={item.id}>{item.name_en} · {money(Number(item.price || 0))}</option>)}</select></label>
              <label className="text-[11px] font-semibold text-on-surface-variant">Option<select className={fieldClass+' mt-1'} value={line.variant_id} disabled={!variants.length} required={variants.length>0} onChange={(e) => updateLine(index,{variant_id:e.target.value})}><option value="">{variants.length ? 'Select option' : 'No option'}</option>{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name_en}{variant.price_override !== null && variant.price_override !== undefined ? ' · '+money(variant.price_override) : ''}</option>)}</select></label>
              <label className="text-[11px] font-semibold text-on-surface-variant">Qty<input className={fieldClass+' mt-1'} type="number" min="1" max="99" step="1" required value={line.quantity} onChange={(e) => updateLine(index,{quantity:Math.max(1,Math.min(99,Number(e.target.value)||1))})} /></label>
              <div className="flex items-end justify-between sm:justify-end gap-2"><span className="text-xs font-bold tabular-nums">{product ? money(unit*line.quantity) : '—'}</span><button type="button" onClick={() => removeLine(index)} aria-label="Remove order item" className="w-10 h-10 rounded-xl text-error hover:bg-error-container/30 inline-flex items-center justify-center"><Trash2 className="w-4 h-4" /></button></div>
            </div>;
          })}
          {items.length === 0 && <div className="rounded-xl bg-surface-container-low p-4 text-center text-xs text-on-surface-variant">No items added yet. Add at least one active product.</div>}
          {activeProducts.length === 0 && <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">This business has no active, priced products available for manual orders.</div>}
        </div>
        <div className="rounded-2xl bg-surface-container-low p-4 space-y-2">
          <div className="flex justify-between text-xs"><span className="text-on-surface-variant">Items subtotal (preview)</span><strong>{money(subtotal)}</strong></div>
          <div className="flex justify-between text-xs"><span className="text-on-surface-variant">Delivery fee</span><strong>{money(Number(deliveryFee)||0)}</strong></div>
          <div className="border-t border-outline-variant/50 pt-2 flex justify-between"><span className="text-sm font-bold">Estimated total</span><strong className="text-lg">{money(total)}</strong></div>
          <p className="text-[11px] text-on-surface-variant">Payment method: Cash · Initial status: Cash Due. Owner can record cash received only after the order is completed.</p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving || loading || !activeProducts.length}>{saving ? 'Saving…' : order ? 'Save order changes' : 'Create cash-due order'}</Button></div>
      </>}
    </form>
  </Modal>;
}
