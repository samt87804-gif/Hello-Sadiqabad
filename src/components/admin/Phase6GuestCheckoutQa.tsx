import { useState } from 'react';
import { Card } from '../ui/Surface';
import { compressImageFile } from '../../lib/imageCompression';
import {
  confirmGuestStorePaymentProofUpload,
  createGuestStorePaymentProofUpload,
  createPhase6QaGuestStoreOrder,
  type GuestStoreOrderResult,
} from '../../lib/api';

type CompressionSummary = {
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
};

function formatBytes(value: number): string {
  return value >= 1024 * 1024
    ? `${(value / (1024 * 1024)).toFixed(1)} MB`
    : `${(value / 1024).toFixed(1)} KB`;
}

export function Phase6GuestCheckoutQa() {
  const [orderResult, setOrderResult] = useState<GuestStoreOrderResult | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [transactionReference, setTransactionReference] = useState('QA-PH6-SYNTHETIC-20261206');
  const [compression, setCompression] = useState<CompressionSummary | null>(null);
  const [evidenceId, setEvidenceId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [replayProtected, setReplayProtected] = useState(false);
  const [busy, setBusy] = useState<'order' | 'proof' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const createOrder = async () => {
    setBusy('order');
    setError('');
    setMessage('');
    try {
      const result = await createPhase6QaGuestStoreOrder();
      setOrderResult(result);
      setMessage('Synthetic guest order created. Guest access token is held in this page memory only.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'QA guest order could not be created.');
    } finally {
      setBusy(null);
    }
  };

  const submitProof = async () => {
    if (!orderResult || !proofFile) return;
    if (!/^QA-PH6-[A-Za-z0-9 ._/#-]{3,90}$/.test(transactionReference.trim())) {
      setError('QA transaction reference valid nahi hai.');
      return;
    }
    setBusy('proof');
    setError('');
    setMessage('');
    try {
      const processed = await compressImageFile(proofFile, {
        maxInputBytes: 15 * 1024 * 1024,
        maxOutputBytes: 8 * 1024 * 1024,
      });
      if (processed.compressedBytes >= processed.originalBytes) {
        throw new Error('Compressed image original se chhoti nahi hui; upload block kar diya gaya.');
      }
      setCompression({
        originalBytes: processed.originalBytes,
        compressedBytes: processed.compressedBytes,
        width: processed.width,
        height: processed.height,
      });

      const upload = await createGuestStorePaymentProofUpload(
        orderResult.order.order_id,
        orderResult.guest_access_token,
        transactionReference.trim(),
        processed.compressedBytes,
      );
      const response = await fetch(upload.upload_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'image/webp',
          'X-Media-Capability': upload.upload_capability,
        },
        body: processed.file,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(typeof result?.error === 'string' ? result.error : 'Private WebP upload failed.');
      }

      setEvidenceId(upload.evidence_id);
      const firstConfirmation = await confirmGuestStorePaymentProofUpload(
        orderResult.order.order_id,
        upload.evidence_id,
        orderResult.guest_access_token,
      );
      if (firstConfirmation.replayed) throw new Error('First confirmation unexpectedly reported a replay.');
      setConfirmed(firstConfirmation.payment_status === 'pending_verification');

      const replayConfirmation = await confirmGuestStorePaymentProofUpload(
        orderResult.order.order_id,
        upload.evidence_id,
        orderResult.guest_access_token,
      );
      setReplayProtected(replayConfirmation.replayed === true);
      if (!replayConfirmation.replayed) throw new Error('Replay protection did not return the expected replay result.');
      setMessage('PASS: WebP upload, proof confirmation aur duplicate-confirmation replay protection verify ho gayi.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Payment proof test failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Temporary · Super Admin only</p>
          <h2 className="text-xl font-bold text-on-surface">Phase 6 — Guest Checkout QA</h2>
          <p className="text-sm text-on-surface-variant">
            Sirf Test Business Awais ke liye Rs. 1 synthetic bank-transfer order banega.
            Public checkout lock band rahega. Koi real payment ya delivery nahi hogi.
          </p>
        </div>

        <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low p-3 text-sm text-on-surface-variant">
          Test image browser mein WebP re-encode hogi. Original se chhoti na hone par upload block hoga.
          Guest access token sirf page memory mein rahega; database ya browser storage mein save nahi hoga.
        </div>

        {!orderResult ? (
          <button
            type="button"
            onClick={() => void createOrder()}
            disabled={busy !== null}
            className="min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
          >
            {busy === 'order' ? 'Creating synthetic order…' : '1. Create synthetic guest order'}
          </button>
        ) : (
          <div className="space-y-2 rounded-xl border border-outline-variant/60 p-4">
            <p className="text-sm font-bold text-on-surface">Synthetic order created</p>
            <p className="text-sm text-on-surface-variant">Order: <strong className="text-on-surface">{orderResult.order.order_number}</strong></p>
            <p className="text-sm text-on-surface-variant">Total: <strong className="text-on-surface">PKR {orderResult.order.total_pkr}</strong></p>
            <p className="text-xs text-on-surface-variant break-all">Order ID: {orderResult.order.order_id}</p>
            <p className="text-xs text-on-surface-variant">Payment status: {orderResult.order.payment_status}</p>
          </div>
        )}

        {orderResult && (
          <div className="space-y-3 border-t border-outline-variant/50 pt-4">
            <h3 className="font-bold text-on-surface">2. Upload synthetic payment proof</h3>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">QA transaction reference</span>
              <input
                value={transactionReference}
                onChange={(event) => setTransactionReference(event.target.value)}
                maxLength={100}
                className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">Synthetic test screenshot</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
                className="block w-full text-sm text-on-surface-variant file:me-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-surface-container-high file:px-3 file:font-semibold"
              />
            </label>
            <button
              type="button"
              onClick={() => void submitProof()}
              disabled={busy !== null || !proofFile || confirmed}
              className="min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
            >
              {busy === 'proof' ? 'Compressing and uploading…' : 'Compress, upload and confirm proof'}
            </button>
          </div>
        )}

        {compression && (
          <div className="rounded-xl bg-surface-container-low p-3 text-sm">
            <p className="font-bold text-on-surface">Image compression</p>
            <p className="text-on-surface-variant">
              {formatBytes(compression.originalBytes)} → {formatBytes(compression.compressedBytes)}
              {' · '}{compression.width} × {compression.height} WebP
            </p>
          </div>
        )}

        {evidenceId && (
          <p className="break-all text-xs text-on-surface-variant">Evidence ID: {evidenceId}</p>
        )}
        {confirmed && (
          <p className="text-sm font-semibold text-on-surface">Proof status: pending Owner verification</p>
        )}
        {replayProtected && (
          <p className="text-sm font-semibold text-on-surface">Replay protection: PASS</p>
        )}
        {message && <p role="status" className="text-sm font-semibold text-primary">{message}</p>}
        {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
      </Card>
    </div>
  );
}
