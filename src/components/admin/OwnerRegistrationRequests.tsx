import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, Image as ImageIcon, Mail, Phone, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getSupabaseClient } from '../../lib/supabase';
import { Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/FormFields';
import { useToast } from '../ui/Toast';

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

export function OwnerRegistrationRequests() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<OwnerRegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [previewLoadingId, setPreviewLoadingId] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [identityVerified, setIdentityVerified] = useState<Record<string, boolean>>({});
  const [photoPreviews, setPhotoPreviews] = useState<Record<string, string>>({});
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

  const previewPhoto = async (requestId: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setPreviewLoadingId(requestId);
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
      if (!response.ok) throw new Error('Private profile photo could not be opened.');
      const objectUrl = URL.createObjectURL(await response.blob());
      const previous = photoPreviewsRef.current[requestId];
      if (previous) URL.revokeObjectURL(previous);
      photoPreviewsRef.current[requestId] = objectUrl;
      setPhotoPreviews((current) => ({ ...current, [requestId]: objectUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load private profile photo.', 'error');
    } finally {
      setPreviewLoadingId('');
    }
  };

  const review = async (request: OwnerRegistrationRequest, action: ReviewAction) => {
    const client = getSupabaseClient();
    if (!client) return;
    if (action === 'approve' && request.direct_auth_user_id && !identityVerified[request.id]) {
      showToast('Confirm that the applicant identity and business authority have been verified before approval.', 'error');
      return;
    }
    setBusyId(request.id);
    try {
      const { data, error } = await client.functions.invoke('manage-owner-registration', {
        body: {
          request_id: request.id,
          action,
          identity_verified: action === 'approve' && Boolean(request.direct_auth_user_id && identityVerified[request.id]),
          admin_note: notes[request.id]?.trim() || null,
        },
      });
      if (error || !data?.ok) {
        throw new Error(data?.error || (error
          ? await edgeFunctionErrorMessage(error, 'The request could not be processed.')
          : 'The request could not be processed.'));
      }
      showToast(action === 'reject'
        ? 'Owner registration request rejected.'
        : action === 'activate'
          ? 'Owner account activation verified.'
          : request.direct_auth_user_id
            ? 'Owner approved, account activated and business linked. Applicant can now log in with the submitted email and password.'
            : 'Owner approved. An account activation invitation has been emailed.', 'success');
      await reload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not process the request.', 'error');
      await reload();
    } finally {
      setBusyId('');
    }
  };

  const pending = requests.filter((request) => request.status === 'pending' || request.status === 'processing');
  const reviewed = requests.filter((request) => request.status === 'approved' || request.status === 'rejected');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-extrabold text-on-surface">Owner Registration Requests</h2>
          <p className="text-xs text-on-surface-variant mt-1">Review standalone Owner registrations and public business ownership claims. Add Business-linked registrations remain in Business Field Approval.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void reload()} leftIcon={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
      </div>
      {loading ? <Card className="p-6 text-sm text-on-surface-variant">Loading requests…</Card> :
        pending.length === 0 ? <Card className="p-6 text-sm text-on-surface-variant">No pending owner registration requests.</Card> :
        <div className="space-y-3">
          {pending.map((request) => (
            <Card key={request.id} className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <h3 className="font-bold text-on-surface">{request.full_name}</h3>
                  <p className="text-xs text-on-surface-variant mt-1 flex items-center gap-2"><Mail className="w-3.5 h-3.5" />{request.email}</p>
                  <p className="text-xs text-on-surface-variant mt-1 flex items-center gap-2"><Phone className="w-3.5 h-3.5" />{request.phone}</p>
                  {request.business_name && <p className="text-xs text-primary mt-1">Business: {request.business_name}</p>}
                  {request.business_id && request.business_owner_id && (
                    <p className="text-xs text-error mt-1">This business has already been linked to an Owner. This request remains visible for review but cannot be approved.</p>
                  )}
                  {request.business_id && (
                    <p className="text-xs mt-1">
                      {request.business_slug
                        ? <Link className="inline-flex items-center gap-1 font-semibold text-primary hover:underline" to={`/business/${request.business_slug}`} target="_blank">Open public business profile <ExternalLink className="w-3 h-3" /></Link>
                        : <span className="text-on-surface-variant">Business ID: {request.business_id}</span>}
                    </p>
                  )}
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    {request.direct_auth_user_id
                      ? 'Direct claim: account is locked until approval; no email invitation is sent.'
                      : request.business_id ? 'Business-linked Owner registration request' : 'Standalone Owner Portal access request'}
                  </p>
                  {request.direct_auth_user_id && (
                    <p className="text-[11px] text-on-surface-variant mt-1">Password is never visible to Admin. After approval, the applicant uses the same email and password they submitted.</p>
                  )}
                  <p className="text-[11px] text-outline mt-2">Submitted {new Date(request.created_at).toLocaleString()}</p>
                </div>
                <span className="text-[11px] font-bold rounded-full px-2.5 py-1 bg-secondary-container text-on-secondary-container inline-flex items-center gap-1">
                  <Clock3 className="w-3 h-3" /> {request.status}
                </span>
              </div>

              {request.profile_photo_path && (
                <div className="space-y-2">
                  <Button size="sm" variant="outline" loading={previewLoadingId === request.id} onClick={() => void previewPhoto(request.id)} leftIcon={<ImageIcon className="w-4 h-4" />}>View submitted profile photo</Button>
                  {photoPreviews[request.id] && (
                    <img src={photoPreviews[request.id]} alt={`Private profile photo submitted by ${request.full_name}`} className="h-28 w-28 rounded-xl object-cover border border-outline-variant/40" />
                  )}
                </div>
              )}

              {request.direct_auth_user_id && request.status === 'pending' && (
                <label className="flex items-start gap-2 rounded-xl border border-outline-variant/50 p-3 text-xs text-on-surface">
                  <input
                    type="checkbox"
                    checked={Boolean(identityVerified[request.id])}
                    onChange={(e) => setIdentityVerified((current) => ({ ...current, [request.id]: e.target.checked }))}
                    className="mt-0.5"
                  />
                  <span className="font-semibold">I have independently verified this applicant's identity and authority over this business.</span>
                </label>
              )}

              <Textarea rows={2} value={notes[request.id] ?? request.admin_note ?? ''} onChange={(e) => setNotes((current) => ({ ...current, [request.id]: e.target.value }))} placeholder="Optional Admin note" />
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" loading={busyId === request.id} disabled={Boolean(busyId) || request.status !== 'pending' || Boolean(request.business_owner_id) || Boolean(request.submission_id && !request.business_id) || Boolean(request.direct_auth_user_id && !identityVerified[request.id])} onClick={() => void review(request, 'approve')} leftIcon={<CheckCircle2 className="w-4 h-4" />}>
                  {request.direct_auth_user_id ? 'Approve & Activate Owner' : request.submission_id && !request.business_id ? 'Awaiting Business Approval' : 'Approve & Send Invitation'}
                </Button>
                <Button size="sm" variant="danger" loading={busyId === request.id} disabled={Boolean(busyId) || request.status !== 'pending'} onClick={() => void review(request, 'reject')} leftIcon={<XCircle className="w-4 h-4" />}>Reject</Button>
              </div>
            </Card>
          ))}
        </div>
      }
      {reviewed.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-bold text-sm text-on-surface">Previously Reviewed ({reviewed.length})</h3>
          {reviewed.slice(0, 20).map((request) => (
            <Card key={request.id} className="p-3 flex flex-wrap justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{request.full_name}</p>
                <p className="text-xs text-on-surface-variant">{request.email}</p>
                {request.business_name && <p className="text-xs text-on-surface-variant mt-1">{request.business_name}</p>}
                {request.direct_auth_user_id && request.status === 'approved' && request.account_active !== true && (
                  <Button size="sm" className="mt-2" loading={busyId === request.id} disabled={Boolean(busyId)} onClick={() => void review(request, 'activate')}>Retry Account Activation</Button>
                )}
                {request.direct_auth_user_id && request.status === 'approved' && request.account_active === true && (
                  <p className="text-[11px] text-primary mt-1 inline-flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Account active · business linked</p>
                )}
              </div>
              <span className="text-xs font-bold capitalize">{request.status}</span>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}
