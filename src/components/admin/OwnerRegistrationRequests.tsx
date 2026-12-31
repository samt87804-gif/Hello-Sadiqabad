import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, Image as ImageIcon, Mail, Phone, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getSupabaseClient } from '../../lib/supabase';
import { Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/FormFields';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { compressImageFile } from '../../lib/imageCompression';

async function isRetryableEdgeFunctionFailure(error: unknown): Promise<boolean> {
  if (!error || typeof error !== 'object' || !('context' in error)) return false;
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response) || context.status < 500) return false;
  const body = await context.clone().json().catch(() => null) as { retryable?: unknown } | null;
  return body?.retryable === true;
}

async function edgeFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      const body = await context.clone().json().catch(() => null) as { error?: unknown } | null;
      if (typeof body?.error === 'string') return body.error;
    }
  }
  return error instanceof Error ? error.message : fallback;
}

interface OwnerRegistrationRequest {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  business_name: string | null;
  business_id: string | null;
  business_slug: string | null;
  business_owner_id: string | null;
  business_status: string | null;
  submission_id: string | null;
  direct_auth_user_id: string | null;
  profile_photo_path: string | null;
  account_active: boolean | null;
  status: 'pending' | 'processing' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
}

type ReviewAction = 'approve' | 'reject' | 'activate';
type PublicProfileVisibility = { show_photo: boolean; show_name: boolean; show_phone: boolean; show_email: boolean };
const DEFAULT_PUBLIC_PROFILE_VISIBILITY: PublicProfileVisibility = {
  show_photo: false, show_name: false, show_phone: false, show_email: false,
};

export function OwnerRegistrationRequests() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<OwnerRegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [previewLoadingId, setPreviewLoadingId] = useState('');
  const [replacementPhotoLoadingId, setReplacementPhotoLoadingId] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [identityVerified, setIdentityVerified] = useState<Record<string, boolean>>({});
  const [publicProfileVisibility, setPublicProfileVisibility] = useState<Record<string, PublicProfileVisibility>>({});
  const [photoPreviews, setPhotoPreviews] = useState<Record<string, string>>({});
  const [photoPreviewErrors, setPhotoPreviewErrors] = useState<Record<string, string>>({});
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; name: string } | null>(null);
  const [search, setSearch] = useState('');
  const photoPreviewsRef = useRef<Record<string, string>>({});

  useEffect(() => () => {
    Object.values(photoPreviewsRef.current).forEach((url) => URL.revokeObjectURL(url));
    photoPreviewsRef.current = {};
  }, []);

  const reload = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    setLoading(true);
    try {
      const { data, error } = await client.from('owner_registration_requests')
        .select('id,full_name,email,phone,business_name,business_id,submission_id,direct_auth_user_id,profile_photo_path,status,admin_note,created_at')
        .is('submission_id', null)
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const rows = (data ?? []) as Omit<OwnerRegistrationRequest, 'business_slug' | 'account_active'>[];
      const businessIds = [...new Set(rows.flatMap((item) => item.business_id ? [item.business_id] : []))];
      const ownerIds = [...new Set(rows.flatMap((item) => item.direct_auth_user_id ? [item.direct_auth_user_id] : []))];
      const [businessResult, profileResult] = await Promise.all([
        businessIds.length
          ? client.from('businesses').select('id,slug,owner_id,status').in('id', businessIds)
          : Promise.resolve({ data: [], error: null }),
        ownerIds.length
          ? client.from('profiles').select('id,is_active').in('id', ownerIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (businessResult.error) throw businessResult.error;
      const slugById = new Map((businessResult.data ?? []).map((item) => [item.id, item.slug]));
      const ownerByBusinessId = new Map((businessResult.data ?? []).map((item) => [item.id, item.owner_id]));
      const statusByBusinessId = new Map((businessResult.data ?? []).map((item) => [item.id, item.status]));
      const activeById = new Map((profileResult.data ?? []).map((item) => [item.id, item.is_active]));
      setRequests(rows.map((item) => ({
        ...item,
        business_slug: item.business_id ? slugById.get(item.business_id) ?? null : null,
        business_owner_id: item.business_id ? ownerByBusinessId.get(item.business_id) ?? null : null,
        business_status: item.business_id ? statusByBusinessId.get(item.business_id) ?? null : null,
        account_active: item.direct_auth_user_id
          ? (profileResult.error ? null : activeById.get(item.direct_auth_user_id) ?? false)
          : null,
      })));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load owner requests.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { void reload(); }, [reload]);

  const previewPhoto = useCallback(async (requestId: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setPreviewLoadingId(requestId);
    setPhotoPreviewErrors((current) => {
      const next = { ...current };
      delete next[requestId];
      return next;
    });
    try {
      const { data, error } = await client.functions.invoke('manage-owner-registration', {
        body: { request_id: requestId, action: 'preview_photo' },
      });
      if (error || data?.ok !== true || typeof data?.capability !== 'string' || typeof data?.preview_url !== 'string') {
        throw new Error(data?.error || (error
          ? await edgeFunctionErrorMessage(error, 'Private profile photo preview could not be prepared.')
          : 'Private profile photo preview could not be prepared.'));
      }
      const response = await fetch(data.preview_url, {
        method: 'POST',
        headers: { 'X-Media-Capability': data.capability },
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null;
        throw new Error(typeof payload?.error === 'string' ? payload.error : `Private photo could not be opened (HTTP ${response.status}).`);
      }
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') || blob.size === 0) throw new Error('The stored profile photo is not a readable image.');
      const objectUrl = URL.createObjectURL(blob);
      const previous = photoPreviewsRef.current[requestId];
      if (previous) URL.revokeObjectURL(previous);
      photoPreviewsRef.current[requestId] = objectUrl;
      setPhotoPreviews((current) => ({ ...current, [requestId]: objectUrl }));
      setPhotoPreviewErrors((current) => {
        const next = { ...current };
        delete next[requestId];
        return next;
      });
    } catch (error) {
      setPhotoPreviewErrors((current) => ({
        ...current,
        [requestId]: error instanceof Error ? error.message : 'Private profile photo could not be loaded.',
      }));
    } finally {
      setPreviewLoadingId('');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadPendingPhotos = async () => {
      const photoRequests = requests
        .filter((request) => request.direct_auth_user_id && request.profile_photo_path &&
          (request.status === 'pending' || request.status === 'processing'))
        .slice(0, 12);
      for (const request of photoRequests) {
        if (cancelled) return;
        if (photoPreviewsRef.current[request.id]) continue;
        await previewPhoto(request.id);
      }
    };
    void loadPendingPhotos();
    return () => { cancelled = true; };
  }, [requests, previewPhoto]);

  const replaceMissingPhoto = async (requestId: string, sourceFile: File) => {
    const client = getSupabaseClient();
    if (!client || replacementPhotoLoadingId) return;
    let cleanupCapability: string | null = null;
    let replacementStarted = false;
    setReplacementPhotoLoadingId(requestId);
    try {
      const compressed = await compressImageFile(sourceFile, {
        maxDimension: 900, quality: 0.86, maxInputBytes: 15 * 1024 * 1024, maxOutputBytes: 8 * 1024 * 1024,
      });
      if (compressed.file.type !== 'image/webp' || compressed.compressedBytes >= compressed.originalBytes) {
        throw new Error('Photo compress nahi ho saki. Doosri image select karein.');
      }
      const { data: prepared, error: prepareError } = await client.functions.invoke('manage-owner-registration', {
        body: { request_id: requestId, action: 'prepare_photo_replacement', file_size_bytes: compressed.compressedBytes },
      });
      const r2 = prepared?.data?.r2;
      if (prepareError || prepared?.ok !== true || typeof r2?.path !== 'string' ||
          typeof r2?.capability !== 'string' || typeof r2?.cleanup_capability !== 'string' ||
          typeof r2?.upload_url !== 'string') {
        throw new Error(prepared?.error || (prepareError
          ? await edgeFunctionErrorMessage(prepareError, 'A secure replacement photo upload could not be prepared.')
          : 'A secure replacement photo upload could not be prepared.'));
      }
      cleanupCapability = r2.cleanup_capability;
      const uploadResponse = await fetch(r2.upload_url, {
        method: 'POST',
        headers: { 'Content-Type': compressed.file.type, 'X-Media-Capability': r2.capability },
        body: compressed.file,
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      });
      const uploadResult = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== r2.path ||
          Number(uploadResult?.data?.size_bytes) !== compressed.compressedBytes) {
        throw new Error(uploadResult?.error || 'Replacement photo could not be uploaded safely.');
      }
      replacementStarted = true;
      const { data: replaced, error: replaceError } = await client.functions.invoke('manage-owner-registration', {
        body: { request_id: requestId, action: 'replace_photo', profile_photo_path: r2.path },
      });
      if (replaceError || replaced?.ok !== true || replaced?.profile_photo_path !== r2.path) {
        throw new Error(replaced?.error || (replaceError
          ? await edgeFunctionErrorMessage(replaceError, 'The replacement photo could not be attached to the request.')
          : 'The replacement photo could not be attached to the request.'));
      }
      cleanupCapability = null;
      showToast('Replacement photo securely attached to the same pending Owner request. Admin review is still required.', 'success');
      await reload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Replacement photo could not be saved.', 'error');
    } finally {
      if (cleanupCapability && !replacementStarted) {
        await fetch('/api/media/ops', {
          method: 'POST', headers: { 'X-Media-Capability': cleanupCapability },
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        }).catch(() => undefined);
      }
      setReplacementPhotoLoadingId('');
    }
  };

  const review = async (request: OwnerRegistrationRequest, action: ReviewAction) => {
    const client = getSupabaseClient();
    if (!client) return;
    if (action === 'approve' && request.direct_auth_user_id && !request.profile_photo_path) {
      showToast('This request has no saved profile photo. Reject it and ask the applicant to submit again before approval.', 'error');
      return;
    }
    if (action === 'approve' && request.direct_auth_user_id && !photoPreviews[request.id]) {
      showToast('Load and inspect the submitted profile photo before approving this Owner claim.', 'error');
      return;
    }
    if (action === 'approve' && request.direct_auth_user_id && !identityVerified[request.id]) {
      showToast('Confirm that the applicant identity and business authority have been verified before approval.', 'error');
      return;
    }
    setBusyId(request.id);
    try {
      const invokeReview = () => client.functions.invoke('manage-owner-registration', {
        body: {
          request_id: request.id,
          action,
          identity_verified: action === 'approve' && Boolean(request.direct_auth_user_id && identityVerified[request.id]),
          public_profile_visibility: action === 'approve' && request.direct_auth_user_id
            ? (publicProfileVisibility[request.id] ?? DEFAULT_PUBLIC_PROFILE_VISIBILITY)
            : null,
          admin_note: notes[request.id]?.trim() || null,
        },
      });
      let { data, error } = await invokeReview();
      if (error && await isRetryableEdgeFunctionFailure(error)) {
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        ({ data, error } = await invokeReview());
      }
      if (error || !data?.ok) {
        const isNetworkFailure = error && typeof error === 'object' && 'name' in error &&
          /FunctionsFetchError|FunctionsRelayError/.test(String((error as { name?: unknown }).name));
        throw new Error(isNetworkFailure
          ? 'Admin server se response confirm nahi ho saka. Refresh karke request ka status check karein; dobara approve karne se pehle dekhein ke ownership pehle hi link to nahi ho chuki.'
          : data?.error || (error
            ? await edgeFunctionErrorMessage(error, 'The request could not be processed.')
            : 'The request could not be processed.'));
      }
      showToast(action === 'reject'
        ? (data?.account_removed === false
          ? 'Request rejected, but the applicant account remains banned and inactive. Admin must verify its Auth status before allowing the same email to submit again.'
          : data?.account_removed === true
            ? 'Owner registration request rejected and the direct Auth account was removed.'
            : 'Owner registration request rejected.')
        : action === 'activate'
          ? 'Owner account activation verified.'
          : request.direct_auth_user_id
            ? 'Owner approved, account activated and business linked. Applicant can now log in with the submitted email and password.'
            : 'Owner approved. An account activation invitation has been emailed.', 'success');
      await reload();
    } catch (error) {
      // The server may finish an approval even if the browser loses its response.
      // Confirm the saved state before showing an error or asking Admin to retry.
      let outcomeConfirmed = false;
      for (let attempt = 0; attempt < 4 && !outcomeConfirmed; attempt++) {
        const { data: latest } = await client.from('owner_registration_requests')
          .select('status,direct_auth_user_id,business_id')
          .eq('id', request.id).maybeSingle();
        if (latest) {
          if (action === 'reject' && latest.status === 'rejected') {
            showToast('Owner registration request rejected successfully.', 'success');
            outcomeConfirmed = true;
          } else if ((action === 'approve' || action === 'activate') && latest.status === 'approved') {
            if (!latest.direct_auth_user_id) {
              showToast('Owner approved successfully. The activation invitation has been sent.', 'success');
              outcomeConfirmed = true;
            } else {
              const [{ data: business }, { data: profile }] = await Promise.all([
                latest.business_id
                  ? client.from('businesses').select('owner_id').eq('id', latest.business_id).maybeSingle()
                  : Promise.resolve({ data: null }),
                client.from('profiles').select('is_active').eq('id', latest.direct_auth_user_id).maybeSingle(),
              ]);
              if (business?.owner_id === latest.direct_auth_user_id && profile?.is_active === true) {
                showToast('Owner approved, account activated and business linked successfully.', 'success');
                outcomeConfirmed = true;
              } else if (business?.owner_id === latest.direct_auth_user_id && action === 'approve') {
                showToast('Business ownership was approved, but account activation still needs a retry. Use Retry Account Activation.', 'error');
                outcomeConfirmed = true;
              }
            }
          }
        }
        if (!outcomeConfirmed && attempt < 3) await new Promise((resolve) => window.setTimeout(resolve, 500));
      }
      if (!outcomeConfirmed) {
        showToast(error instanceof Error
          ? error.message
          : 'Server response confirm nahi ho saka. Refresh karke request status check karein.', 'error');
      }
      await reload();
    } finally {
      setBusyId('');
    }
  };

  const pending = requests.filter((request) => request.status === 'pending' || request.status === 'processing');
  const reviewed = requests.filter((request) => request.status === 'approved' || request.status === 'rejected');
  const normalizedSearch = search.trim().toLowerCase();
  const visiblePending = pending.filter((request) => !normalizedSearch ||
    [request.full_name, request.email, request.phone, request.business_name ?? '', request.business_slug ?? '']
      .some((value) => value.toLowerCase().includes(normalizedSearch)));

  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-on-surface">Owner Registration Requests</h2>
            <p className="text-xs text-on-surface-variant mt-1 max-w-3xl">
              Review applicant identity, private profile photo and business authority before approving. Each applicant has a separate request; a business can be linked to only one approved Owner.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="inline-flex items-center rounded-full bg-secondary-container px-3 py-1 text-xs font-bold text-on-secondary-container">
                {pending.length} awaiting review
              </span>
              <span className="inline-flex items-center rounded-full bg-surface-container px-3 py-1 text-xs font-semibold text-on-surface-variant">
                {reviewed.length} reviewed
              </span>
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search applicant, email or business…"
              aria-label="Search owner registration requests"
              className="min-h-[42px] w-full sm:min-w-[260px] rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-3 text-sm text-on-surface outline-none focus:border-primary"
            />
            <Button size="sm" variant="outline" onClick={() => void reload()} leftIcon={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
          </div>
        </div>

        {loading ? (
          <Card className="p-6 text-sm text-on-surface-variant">Loading requests…</Card>
        ) : visiblePending.length === 0 ? (
          <Card className="p-6 text-sm text-on-surface-variant">
            {pending.length === 0 ? 'No pending owner registration requests.' : 'No requests match your search.'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
            {visiblePending.map((request) => {
              const directClaim = Boolean(request.direct_auth_user_id);
              const publicVisibility = publicProfileVisibility[request.id] ?? DEFAULT_PUBLIC_PROFILE_VISIBILITY;
              const photoReady = Boolean(photoPreviews[request.id]);
              const photoMissing = directClaim && (!request.profile_photo_path || Boolean(photoPreviewErrors[request.id]));
              const canApprove = request.status === 'pending' && !request.business_owner_id &&
                !(request.submission_id && !request.business_id) &&
                (!directClaim || (Boolean(identityVerified[request.id]) && photoReady));
              return (
                <Card key={request.id} className="min-w-0 p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-base font-bold text-on-surface">{request.full_name}</h3>
                      <p className="mt-1 flex min-w-0 items-center gap-2 break-all text-xs text-on-surface-variant">
                        <Mail className="h-3.5 w-3.5 shrink-0" />{request.email}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-on-surface-variant">
                        <Phone className="h-3.5 w-3.5 shrink-0" />{request.phone}
                      </p>
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${request.status === 'processing' ? 'bg-amber-100 text-amber-900' : 'bg-secondary-container text-on-secondary-container'}`}>
                      <Clock3 className="h-3 w-3" />{request.status === 'processing' ? 'Processing' : 'Pending'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/40 p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-on-surface-variant">Business under claim</p>
                        <p className="mt-1 break-words text-sm font-semibold text-on-surface">{request.business_name || 'Standalone Owner registration'}</p>
                        {request.business_id && (
                          <p className="mt-1 text-xs">
                            {request.business_slug
                              ? <Link className="inline-flex items-center gap-1 font-semibold text-primary hover:underline" to={`/business/${request.business_slug}`} target="_blank">Open public business profile <ExternalLink className="h-3 w-3" /></Link>
                              : <span className="break-all text-on-surface-variant">Business ID: {request.business_id}</span>}
                          </p>
                        )}
                      </div>
                      {request.business_id && request.business_owner_id && (
                        <span className="rounded-lg bg-error-container px-2.5 py-1 text-[11px] font-bold text-on-error-container">
                          Already assigned
                        </span>
                      )}
                    </div>
                    {request.business_id && request.business_owner_id && (
                      <p className="mt-2 text-xs leading-relaxed text-error">
                        This business has already been linked to an Owner. Keep this applicant visible for review, but do not approve another claimant.
                      </p>
                    )}
                  </div>

                  {directClaim ? (
                    <div className="rounded-xl border border-outline-variant/40 p-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-outline-variant/50 bg-surface-container">
                          {photoReady ? (
                            <button type="button" onClick={() => setSelectedPhoto({ url: photoPreviews[request.id], name: request.full_name })} className="h-full w-full cursor-zoom-in" aria-label={`View full-size profile photo for ${request.full_name}`}>
                              <img src={photoPreviews[request.id]} alt={`Submitted profile photo for ${request.full_name}`} className="h-full w-full object-cover" />
                            </button>
                          ) : (
                            <ImageIcon className="h-8 w-8 text-outline" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-on-surface">Applicant profile photo</p>
                          {photoReady ? (
                            <p className="mt-1 text-xs font-medium text-emerald-700">Private photo loaded · Admin review only</p>
                          ) : photoPreviewErrors[request.id] ? (
                            <p className="mt-1 text-xs leading-relaxed text-error">
                              Photo unavailable: {photoPreviewErrors[request.id]}. This request cannot be approved until a valid photo is available.
                            </p>
                          ) : !request.profile_photo_path ? (
                            <p className="mt-1 text-xs text-error">No profile photo is attached to this request. Approval is blocked.</p>
                          ) : (
                            <p className="mt-1 text-xs text-on-surface-variant">Loading the private photo for Admin review…</p>
                          )}
                          {request.profile_photo_path && !photoReady && (
                            <Button className="mt-2 w-full sm:w-auto" size="sm" variant="outline" loading={previewLoadingId === request.id} disabled={Boolean(previewLoadingId) || Boolean(replacementPhotoLoadingId)} onClick={() => void previewPhoto(request.id)} leftIcon={<ImageIcon className="h-4 w-4" />}>
                              Retry photo preview
                            </Button>
                          )}
                          {directClaim && request.status === 'pending' && !photoReady && photoMissing && (
                            <label className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2.5 text-xs font-bold text-primary hover:bg-primary/10 sm:w-auto">
                              {replacementPhotoLoadingId === request.id ? 'Uploading replacement photo…' : 'Upload replacement photo'}
                              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                                disabled={Boolean(replacementPhotoLoadingId) || Boolean(previewLoadingId)}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  event.currentTarget.value = '';
                                  if (file) void replaceMissingPhoto(request.id, file);
                                }}
                              />
                            </label>
                          )}
                          {directClaim && request.status === 'pending' && !photoReady && photoMissing && (
                            <p className="mt-1 text-[10px] leading-relaxed text-on-surface-variant">
                              Use only a replacement photo supplied or confirmed by the applicant. The same request and inactive account are preserved.
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
                        Password is never visible to Admin. After approval, the applicant signs in with the same email and password submitted in the claim form.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-on-surface-variant">
                      {request.business_id ? 'Business-linked Owner registration request.' : 'Standalone Owner Portal access request.'}
                    </p>
                  )}

                  {directClaim && request.status === 'pending' && (
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-outline-variant/50 p-3 text-xs text-on-surface">
                      <input
                        type="checkbox"
                        checked={Boolean(identityVerified[request.id])}
                        onChange={(event) => setIdentityVerified((current) => ({ ...current, [request.id]: event.target.checked }))}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                      />
                      <span className="font-semibold leading-relaxed">I have independently verified this applicant's identity and legal authority over this business.</span>
                    </label>
                  )}

                  {directClaim && request.status === 'pending' && (
                    <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-3 space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-on-surface">Public Owner Profile — Approval Settings</h4>
                        <p className="mt-1 text-[11px] leading-relaxed text-on-surface-variant">
                          Select only the applicant details that may appear publicly. Unselected information remains private. All options are OFF by default.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {([
                          ['show_photo', 'Profile photo'],
                          ['show_name', 'Full name'],
                          ['show_phone', 'Contact number'],
                          ['show_email', 'Email address'],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="flex items-center gap-2 rounded-lg bg-surface-container-lowest px-3 py-2 text-xs font-semibold text-on-surface">
                            <input
                              type="checkbox"
                              checked={publicVisibility[key]}
                              disabled={key === 'show_photo' && !photoReady}
                              onChange={(event) => setPublicProfileVisibility((current) => ({
                                ...current,
                                [request.id]: { ...(current[request.id] ?? DEFAULT_PUBLIC_PROFILE_VISIBILITY), [key]: event.target.checked },
                              }))}
                              className="h-4 w-4 shrink-0 accent-primary"
                            />
                            <span>{label}{key === 'show_photo' && !photoReady ? ' (photo unavailable)' : ''}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-on-surface-variant">Admin review note (optional)</p>
                    <Textarea rows={2} value={notes[request.id] ?? request.admin_note ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Record verification findings or the reason for rejection…" />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button
                      size="sm"
                      className="w-full"
                      loading={busyId === request.id}
                      disabled={Boolean(busyId) || !canApprove || photoMissing}
                      onClick={() => void review(request, 'approve')}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    >
                      {directClaim ? 'Approve & Activate Owner' : request.submission_id && !request.business_id ? 'Awaiting Business Approval' : 'Approve & Send Invitation'}
                    </Button>
                    <Button
                      size="sm"
                      className="w-full"
                      variant="danger"
                      loading={busyId === request.id}
                      disabled={Boolean(busyId) || request.status !== 'pending'}
                      onClick={() => void review(request, 'reject')}
                      leftIcon={<XCircle className="h-4 w-4" />}
                    >
                      Reject Request
                    </Button>
                  </div>
                  <p className="text-[11px] text-outline">Submitted {new Date(request.created_at).toLocaleString()}</p>
                </Card>
              );
            })}
          </div>
        )}

        {reviewed.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-bold text-sm text-on-surface">Previously Reviewed ({reviewed.length})</h3>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
              {reviewed.slice(0, 20).map((request) => (
                <Card key={request.id} className="min-w-0 p-3 flex flex-wrap justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold">{request.full_name}</p>
                    <p className="break-all text-xs text-on-surface-variant">{request.email}</p>
                    {request.business_name && <p className="text-xs text-on-surface-variant mt-1">{request.business_name}</p>}
                    {request.direct_auth_user_id && request.status === 'approved' && request.account_active !== true && (
                      <Button size="sm" className="mt-2" loading={busyId === request.id} disabled={Boolean(busyId)} onClick={() => void review(request, 'activate')}>Retry Account Activation</Button>
                    )}
                    {request.direct_auth_user_id && request.status === 'approved' && request.account_active === true && (
                      <p className="text-[11px] text-primary mt-1 inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Account active · business linked</p>
                    )}
                  </div>
                  <span className="text-xs font-bold capitalize">{request.status}</span>
                </Card>
              ))}
            </div>
          </section>
        )}
      </div>
      <Modal open={Boolean(selectedPhoto)} onClose={() => setSelectedPhoto(null)} title={selectedPhoto?.name ?? 'Applicant profile photo'} maxWidthClass="max-w-2xl">
        {selectedPhoto && <img src={selectedPhoto.url} alt={`Full-size submitted profile photo for ${selectedPhoto.name}`} className="mx-auto max-h-[75vh] w-full rounded-xl object-contain" />}
      </Modal>
    </>
  );
}
