import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import type {
  AreaRow,
  BusinessAuditMetadataRow,
  BusinessNoteRow,
  BusinessRow,
  BusinessStatus,
  CategoryRow,
  InquiryRow,
  InquiryStatus,
  OpeningHoursJson,
  ProfileRow,
  ReviewRow,
  StaffMemberRow,
  SubmissionRow,
  SiteSettingRow,
} from '../../types/database';
import type { AdminDashboardCounts, BusinessPublicView } from '../../types/directory';
import { formatDateShort, slugify } from '../../lib/format';
import { isValidHttpsUrl, isValidPkMobile } from '../../lib/phone';
import {
  addBusinessNote,
  adminUpsertBusiness,
  bulkUpdateBusinesses,
  deleteBusinessPermanently,
  fetchAdminBusinessById,
  fetchBusinessAuditMetadata,
  fetchPrivateBusinessMediaPreview,
  fetchBusinessNotes,
  findDuplicateBusinesses,
  moderateReview,
  reviewSubmission,
  reviewOwnerProductSubmissionWithImage,
  reviewOwnerOfferSubmissionWithPoster,
  reviewPlanUpgradeRequest,
  reviewPremiumTrialRequest,
  updateInquiryStatus,
  upsertArea,
} from '../../lib/api';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormFields';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { Tabs } from '../ui/DataDisplay';
import { useToast } from '../ui/Toast';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { HoursEditor } from '../owner/HoursEditor';
import { LocationPicker } from '../owner/LocationPicker';
import { UrlListEditor } from '../owner/UrlListEditor';
import { DemoModeNotice } from '../ui/DemoModeNotice';
import { compressBusinessImage, deleteBusinessImages, getBusinessMediaObjectRef, uploadBusinessImage, type BusinessMediaKind, type BusinessMediaObjectRef } from '../../lib/businessMedia';
import { AdminImageUpload } from './AdminImageUpload';
import { PlanAssignmentModal } from './PlanAssignmentModal';
import { DEFAULT_PLAN_PAYMENT_SETTINGS, type PlanPaymentSettings } from '../../lib/siteSettings';
import { OfferPosterReviewQueue } from './OfferPosterReviewQueue';

function formatModerationTimestamp(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(date) + ' PKT';
}

export function AdminDashboard({ counts }: { counts: AdminDashboardCounts }) {
  const cards = [
    {
      label: 'Published Listings',
      value: counts.published_businesses,
      to: '/admin/businesses',
      tone: 'primary',
    },
    {
      label: 'Pending Businesses',
      value: counts.pending_businesses,
      to: '/admin/businesses',
      tone: counts.pending_businesses > 0 ? 'warning' : 'neutral',
    },
    {
      label: 'Pending Reviews',
      value: counts.pending_reviews,
      to: '/admin/moderation',
      tone: counts.pending_reviews > 0 ? 'warning' : 'neutral',
    },
    {
      label: 'Visitor Submissions / Claims',
      value: counts.new_submissions,
      to: '/admin/moderation',
      tone: counts.new_submissions > 0 ? 'warning' : 'neutral',
    },
    {
      label: 'Open Sales Leads',
      value: counts.open_leads,
      to: '/admin/leads',
      tone: 'primary',
    },
    {
      label: 'Expiring Plans (≤14d)',
      value: counts.expiring_plans,
      to: '/admin/plans',
      tone: counts.expiring_plans > 0 ? 'danger' : 'neutral',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-on-surface">
          Operations Command Overview
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant">
          Moderation queue, Sadiqabad listing health, and onboarding pipeline
        </p>
      </div>

      <DemoModeNotice
        variant="sample-data"
        contextLabelEn="Preview / Sample Data: Counts, queue items, leads, and audit records reflect local browser demo data."
        contextLabelUr="پیش نظارہ / نمونہ ڈیٹا: گنتی، قطار کے آئٹمز اور ریکارڈز مقامی براؤزر ڈیمو ڈیٹا پر مبنی ہیں۔"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="block group">
            <Card className="p-5 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                  {c.label}
                </span>
                {c.value > 0 && c.tone === 'warning' && (
                  <AlertCircle className="w-4 h-4 text-secondary" />
                )}
              </div>
              <p className="text-3xl font-extrabold text-on-surface mt-2 tabular-nums group-hover:text-primary transition-colors">
                {c.value}
              </p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

interface AdminBusinessForm {
  name_en: string;
  name_ur: string;
  phone_primary: string;
  whatsapp: string;
  whatsapp_enabled: boolean;
  whatsapp_same_as_phone: boolean;
  category_id: string;
  area_id: string;
  address_en: string;
  address_ur: string;
  landmark_en: string;
  description_en: string;
  lat: number | null;
  lng: number | null;
  opening_hours: OpeningHoursJson;
  is_open_24h: boolean;
  home_delivery: boolean;
  logo_url: string;
  cover_url: string;
  gallery_urls: string[];
  status: BusinessStatus;
  rejection_reason: string;
  owner_id: string;
  is_verified: boolean;
  is_featured: boolean;
}

function formatBusinessAuditTimestamp(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

const STATUS_BADGE_VARIANT: Record<BusinessStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  published: 'success',
  pending_approval: 'warning',
  rejected: 'danger',
  suspended: 'danger',
  draft: 'neutral',
  archived: 'neutral',
};

export function BusinessManager({
  businesses,
  categories,
  areas,
  profiles = [],
  actorId,
  canPublish,
  canAssignPlan,
  initialSearch = '',
  onReload,
}: {
  businesses: BusinessPublicView[];
  categories: CategoryRow[];
  areas: AreaRow[];
  profiles?: Array<ProfileRow & { email?: string; is_active?: boolean; staff?: StaffMemberRow | null }>;
  actorId: string;
  canPublish: boolean;
  canAssignPlan: boolean;
  initialSearch?: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [featuredFilter, setFeaturedFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState(categories[0]?.id ?? '');
  const [bulkAreaId, setBulkAreaId] = useState(areas[0]?.id ?? '');
  const [bulkStaffId, setBulkStaffId] = useState('');
  const [confirmBulkArchive, setConfirmBulkArchive] = useState(false);
  const [confirmSuspendBiz, setConfirmSuspendBiz] = useState<BusinessPublicView | null>(null);
  const [confirmDeleteBiz, setConfirmDeleteBiz] = useState<BusinessPublicView | null>(null);
  const [planAssignmentBiz, setPlanAssignmentBiz] = useState<BusinessPublicView | null>(null);
  const [deletingBiz, setDeletingBiz] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'core' | 'location' | 'hours' | 'media'>('core');
  const [editing, setEditing] = useState<BusinessPublicView | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const editRequestId = useRef(0);
  const [notesModalBiz, setNotesModalBiz] = useState<BusinessPublicView | null>(null);
  const [notes, setNotes] = useState<BusinessNoteRow[]>([]);
  const [newNote, setNewNote] = useState('');
  const [duplicates, setDuplicates] = useState<BusinessRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [businessAuditMetadata, setBusinessAuditMetadata] = useState<Record<string, BusinessAuditMetadataRow>>({});
  const [logoSource, setLogoSource] = useState<'upload' | 'url' | null>(null);
  const [coverSource, setCoverSource] = useState<'upload' | 'url' | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState<BusinessMediaKind | null>(null);
  const [pendingMediaDeletes, setPendingMediaDeletes] = useState<BusinessMediaObjectRef[]>([]);
  const [newlyUploadedMediaPaths, setNewlyUploadedMediaPaths] = useState<BusinessMediaObjectRef[]>([]);
  const [showAddArea, setShowAddArea] = useState(false);
  const [newAreaEn, setNewAreaEn] = useState('');
  const [newAreaUr, setNewAreaUr] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [savingArea, setSavingArea] = useState(false);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryFilter, featuredFilter]);

  const staffAssignees = profiles.filter((p) => p.role === 'staff' || p.role === 'super_admin');
  const ownerAssignees = profiles.filter((p) => p.role === 'owner' && (p.is_active !== false || p.id === editing?.owner_id));
  const canDeleteBusiness = profiles.some((profile) => profile.id === actorId && profile.role === 'super_admin');
  const canReadAuditMetadata = canPublish || canDeleteBusiness;

  const emptyForm = (): AdminBusinessForm => ({
    name_en: '',
    name_ur: '',
    phone_primary: '',
    whatsapp: '',
    whatsapp_enabled: true,
    whatsapp_same_as_phone: false,
    category_id: categories[0]?.id ?? '',
    area_id: areas[0]?.id ?? '',
    address_en: '',
    address_ur: '',
    landmark_en: '',
    description_en: '',
    lat: null,
    lng: null,
    opening_hours: {},
    is_open_24h: false,
    home_delivery: false,
    logo_url: '',
    cover_url: '',
    gallery_urls: [],
    status: canPublish ? 'published' : 'draft',
    rejection_reason: '',
    owner_id: '',
    is_verified: false,
    is_featured: false,
  });

  const [form, setForm] = useState<AdminBusinessForm>(emptyForm);

  const filtered = useMemo(() => businesses.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && b.category_id !== categoryFilter) return false;
    if (featuredFilter === 'featured' && !b.is_featured) return false;
    if (featuredFilter === 'not_featured' && b.is_featured) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        b.name_en.toLowerCase().includes(q) ||
        (b.name_ur ?? '').includes(q) ||
        b.phone_primary.includes(q) ||
        (b.area?.name_en ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  }), [businesses, statusFilter, categoryFilter, featuredFilter, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );
  useEffect(() => {
    if (!canReadAuditMetadata || pageItems.length === 0) {
      setBusinessAuditMetadata({});
      return;
    }
    let active = true;
    fetchBusinessAuditMetadata(pageItems.map((business) => business.id))
      .then((rows) => {
        if (active) {
          setBusinessAuditMetadata(Object.fromEntries(rows.map((row) => [row.business_id, row])));
        }
      })
      .catch(() => {
        if (active) setBusinessAuditMetadata({});
      });
    return () => {
      active = false;
    };
  }, [canReadAuditMetadata, pageItems]);

  const firstVisible = filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastVisible = Math.min(page * PAGE_SIZE, filtered.length);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((b) => selectedIds.includes(b.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((b) => b.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const runBulk = async (
    patch: Partial<Pick<BusinessRow, 'status' | 'category_id' | 'area_id' | 'assigned_to' | 'is_verified'>>,
    label: string
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkUpdateBusinesses(selectedIds, patch, actorId);
      showToast(`Applied "${label}" to ${selectedIds.length} listings.`, 'success');
      setSelectedIds([]);
      await onReload();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeleteBusiness = async () => {
    if (!confirmDeleteBiz || !canDeleteBusiness) return;
    const target = confirmDeleteBiz;
    setDeletingBiz(true);
    try {
      await deleteBusinessPermanently(target.id, actorId);
      setConfirmDeleteBiz(null);
      setSelectedIds((current) => current.filter((id) => id !== target.id));
      showToast(`"${target.name_en}" permanently delete ho gaya.`, 'success');
      await onReload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Business delete nahi ho saka.', 'error');
    } finally {
      setDeletingBiz(false);
    }
  };

  const closeBusinessModal = async () => {
    if (uploadingMedia) {
      showToast('Image upload complete hone dein, phir form band karein.', 'error');
      return;
    }
    if (newlyUploadedMediaPaths.length) {
      try {
        await deleteBusinessImages(newlyUploadedMediaPaths);
      } catch (error) {
        console.error('Temporary business image cleanup failed:', error);
        showToast('Form band ho gaya, lekin temporary uploaded image Storage se remove nahi ho saki.', 'error');
      }
    }
    setNewlyUploadedMediaPaths([]);
    setPendingMediaDeletes([]);
    setLogoSource(null);
    setCoverSource(null);
    setUploadingMedia(null);
    setModalOpen(false);
  };

  const clearBusinessImage = (kind: BusinessMediaKind) => {
    const url = kind === 'logo' ? form.logo_url : form.cover_url;
    const objectRef = getBusinessMediaObjectRef(url);
    if (objectRef) setPendingMediaDeletes((current) => current.some((item) => item.provider === objectRef.provider && item.path === objectRef.path) ? current : [...current, objectRef]);
    if (kind === 'logo') {
      setForm((current) => ({ ...current, logo_url: '' }));
      setLogoSource(null);
    } else {
      setForm((current) => ({ ...current, cover_url: '' }));
      setCoverSource(null);
    }
  };

  const handleBusinessImageUpload = async (kind: BusinessMediaKind, source: File) => {
    setUploadingMedia(kind);
    try {
      const compressed = await compressBusinessImage(source, kind);
      const uploaded = await uploadBusinessImage(compressed.file, kind);
      const currentUrl = kind === 'logo' ? form.logo_url : form.cover_url;
      const oldRef = getBusinessMediaObjectRef(currentUrl);
      if (oldRef) setPendingMediaDeletes((current) => current.some((item) => item.provider === oldRef.provider && item.path === oldRef.path) ? current : [...current, oldRef]);
      setNewlyUploadedMediaPaths((current) => [...current, uploaded.ref]);
      if (kind === 'logo') {
        setForm((current) => ({ ...current, logo_url: uploaded.publicUrl }));
        setLogoSource('upload');
      } else {
        setForm((current) => ({ ...current, cover_url: uploaded.publicUrl }));
        setCoverSource('upload');
      }
      const savedKb = Math.round(compressed.compressedBytes / 1024);
      const originalKb = Math.round(compressed.originalBytes / 1024);
      const reduction = compressed.originalBytes > 0
        ? Math.max(0, Math.round((1 - compressed.compressedBytes / compressed.originalBytes) * 100))
        : 0;
      showToast(`${kind === 'logo' ? 'Logo' : 'Banner'} upload ho gaya: ${originalKb} KB se ${savedKb} KB (${reduction}% kam).`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Image upload nahi ho saki.', 'error');
    } finally {
      setUploadingMedia(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setDuplicates([]);
    setModalTab('core');
    setForm(emptyForm());
    setLogoSource(null);
    setCoverSource(null);
    setPendingMediaDeletes([]);
    setNewlyUploadedMediaPaths([]);
    setModalOpen(true);
  };

  const openEdit = async (summary: BusinessPublicView) => {
    const requestId = ++editRequestId.current;
    setLoadingEditId(summary.id);
    try {
      const b = await fetchAdminBusinessById(summary.id);
      if (requestId !== editRequestId.current) return;
      if (!b) {
        showToast('Business record could not be found. Refresh the list and try again.', 'error');
        return;
      }
      setEditing(b);
      setDuplicates([]);
      setModalTab('core');
      setPendingMediaDeletes([]);
      setNewlyUploadedMediaPaths([]);
      setLogoSource(b.logo_url ? (getBusinessMediaObjectRef(b.logo_url) ? 'upload' : 'url') : null);
      setCoverSource(b.cover_url ? (getBusinessMediaObjectRef(b.cover_url) ? 'upload' : 'url') : null);
      setForm({
        name_en: b.name_en,
        name_ur: b.name_ur ?? '',
        phone_primary: b.phone_primary,
        whatsapp: b.whatsapp ?? '',
        whatsapp_enabled: b.whatsapp_enabled !== false,
        whatsapp_same_as_phone: b.whatsapp_same_as_phone ?? false,
        category_id: b.category_id,
        area_id: b.area_id ?? '',
        address_en: b.address_en ?? '',
        address_ur: b.address_ur ?? '',
        landmark_en: b.landmark_en ?? '',
        description_en: b.description_en ?? '',
        lat: b.lat,
        lng: b.lng,
        opening_hours: b.opening_hours ?? {},
        is_open_24h: b.is_open_24h,
        home_delivery: b.home_delivery,
        logo_url: b.logo_url ?? '',
        cover_url: b.cover_url ?? '',
        gallery_urls: b.gallery_urls ?? [],
        status: b.status,
        rejection_reason: b.rejection_reason ?? '',
        owner_id: b.owner_id ?? '',
        is_verified: b.is_verified,
        is_featured: b.is_featured,
      });
      setModalOpen(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Business details could not be loaded.', 'error');
    } finally {
      if (requestId === editRequestId.current) setLoadingEditId(null);
    }
  };

  const handleAddAreaInline = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nameEn = newAreaEn.trim();
    const nameUr = newAreaUr.trim();
    if (!nameEn || !nameUr) {
      showToast('Area ka English aur Urdu dono naam darj karein.', 'error');
      return;
    }
    const slug = slugify(nameEn);
    if (!slug) {
      showToast('English naam se valid area slug nahi ban saka.', 'error');
      return;
    }
    setSavingArea(true);
    try {
      const createdArea = await upsertArea(
        { name_en: nameEn, name_ur: nameUr, slug, is_active: true },
        actorId
      );
      setForm((current) => ({ ...current, area_id: createdArea.id }));
      setNewAreaEn('');
      setNewAreaUr('');
      setShowAddArea(false);
      showToast('Naya area Supabase mein save ho gaya aur business ke liye select kar diya gaya.', 'success');
      try {
        await onReload();
      } catch (reloadError) {
        console.error('Area saved, but admin data refresh failed:', reloadError);
        showToast('Area save ho gaya hai; list refresh nahi ho saki. Admin data baad mein reload kar lein.', 'error');
      }
    } catch (error) {
      const dbError = error as { code?: string; message?: string };
      if (dbError?.code === '23505') {
        showToast('Ye area pehle se mojood hai. Koi doosra naam darj karein.', 'error');
      } else {
        showToast(dbError?.message || (error instanceof Error ? error.message : 'Area save nahi ho saka.'), 'error');
      }
    } finally {
      setSavingArea(false);
    }
  };

  const runDuplicateCheck = async () => {
    const found = await findDuplicateBusinesses(
      form.phone_primary,
      form.name_en,
      form.area_id,
      form.address_en,
      form.lat,
      form.lng
    );
    const matches = found.filter((candidate) => candidate.id !== editing?.id);
    setDuplicates(matches);
    return matches;
  };

  const checkDuplicates = async () => {
    try {
      const matches = await runDuplicateCheck();
      if (matches.length === 0) showToast('No likely duplicates found in this city.', 'success');
      else showToast('Possible duplicate mil gaya. Save se pehle neeche record check karein.', 'error');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Duplicate check nahi ho saka.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.logo_url.trim() && !isValidHttpsUrl(form.logo_url.trim())) {
      showToast('Logo URL must start with https://', 'error');
      setModalTab('media');
      return;
    }
    if (form.cover_url.trim() && !isValidHttpsUrl(form.cover_url.trim())) {
      showToast('Cover URL must start with https://', 'error');
      setModalTab('media');
      return;
    }
    const whatsappNumber = form.whatsapp_same_as_phone ? form.phone_primary : form.whatsapp;
    const previousWhatsappNumber = editing?.whatsapp ?? '';
    const whatsappControlChanged =
      whatsappNumber.trim() !== previousWhatsappNumber.trim() ||
      form.whatsapp_enabled !== (editing?.whatsapp_enabled !== false) ||
      form.whatsapp_same_as_phone !== (editing?.whatsapp_same_as_phone ?? false);
    if (
      form.whatsapp_enabled &&
      whatsappNumber.trim() &&
      whatsappControlChanged &&
      !isValidPkMobile(whatsappNumber)
    ) {
      showToast('WhatsApp number valid Pakistani mobile hona chahiye (misal: 0328-3212342).', 'error');
      setModalTab('core');
      return;
    }
    setSaving(true);
    try {
      const possibleDuplicates = await runDuplicateCheck();
      if (possibleDuplicates.length > 0) {
        showToast('Business save nahi hua: mumkin duplicate listing mil gayi. Neeche mojood record verify karein.', 'error');
        return;
      }
      await adminUpsertBusiness(
        {
          id: editing?.id,
          ...form,
          owner_id: form.owner_id || null,
          name_ur: form.name_ur || null,
          whatsapp: whatsappNumber || null,
          whatsapp_enabled: form.whatsapp_enabled,
          whatsapp_same_as_phone: form.whatsapp_same_as_phone,
          area_id: form.area_id || null,
          address_en: form.address_en || null,
          address_ur: form.address_ur || null,
          landmark_en: form.landmark_en || null,
          description_en: form.description_en || null,
          rejection_reason:
            form.status === 'rejected' ? form.rejection_reason.trim() || null : null,
          logo_url: form.logo_url.trim() || null,
          cover_url: form.cover_url.trim() || null,
        },
        actorId
      );
      if (pendingMediaDeletes.length) {
        try {
          await deleteBusinessImages(pendingMediaDeletes);
        } catch (cleanupError) {
          console.error('Old business image cleanup failed:', cleanupError);
          showToast('Business save ho gaya, lekin purani image Storage se delete nahi ho saki.', 'error');
        }
      }
      setNewlyUploadedMediaPaths([]);
      setPendingMediaDeletes([]);
      showToast(editing ? 'Business updated!' : 'Business created!', 'success');
      setModalOpen(false);
      await onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (b: BusinessPublicView, nextStatus: BusinessStatus) => {
    await adminUpsertBusiness(
      { id: b.id, name_en: b.name_en, phone_primary: b.phone_primary, category_id: b.category_id, status: nextStatus },
      actorId
    );
    showToast(`Status set to ${nextStatus}`, 'success');
    await onReload();
  };

  const toggleVerified = async (b: BusinessPublicView) => {
    await adminUpsertBusiness(
      {
        id: b.id,
        name_en: b.name_en,
        phone_primary: b.phone_primary,
        category_id: b.category_id,
        is_verified: !b.is_verified,
      },
      actorId
    );
    await onReload();
  };

  const openNotes = async (b: BusinessPublicView) => {
    setNotesModalBiz(b);
    const list = await fetchBusinessNotes(b.id);
    setNotes(list);
  };

  const handleAddNote = async () => {
    if (!notesModalBiz || !newNote.trim()) return;
    await addBusinessNote(notesModalBiz.id, actorId, newNote);
    setNewNote('');
    setNotes(await fetchBusinessNotes(notesModalBiz.id));
    showToast('Internal note saved.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Businesses Directory ({filtered.length})</h2>
          <p className="text-xs text-on-surface-variant mt-1">Direct Admin edits are saved to the business record and recorded in Audit Logs with before-and-after field values.</p>
        </div>
        <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
          Add Business
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 items-center">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, area..."
          leftAdornment={<Search className="w-4 h-4" />}
        />
        <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="all">All Categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name_en}
            </option>
          ))}
        </Select>
        <Select value={featuredFilter} onChange={(e) => setFeaturedFilter(e.target.value)}>
          <option value="all">All Businesses (Featured + Others)</option>
          <option value="featured">Featured Only</option>
          <option value="not_featured">Not Featured</option>
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="draft">Draft</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
          <option value="archived">Archived</option>
        </Select>
        <label className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant cursor-pointer px-3 py-2.5 rounded-xl bg-surface-container-low">
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAll}
            className="w-4 h-4 accent-primary"
          />
          <span>Select All Filtered ({filtered.length})</span>
        </label>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && canPublish && (
        <div className="p-3.5 rounded-2xl bg-primary-fixed/40 border border-primary/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-primary">
              {selectedIds.length} listing(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" loading={bulkBusy} onClick={() => runBulk({ status: 'published' }, 'Publish')}>
                Bulk Publish
              </Button>
              <Button
                size="sm"
                variant="outline"
                loading={bulkBusy}
                onClick={() => runBulk({ status: 'draft' }, 'Move to Draft')}
              >
                Unpublish
              </Button>
              <Button
                size="sm"
                variant="danger"
                loading={bulkBusy}
                onClick={() => setConfirmBulkArchive(true)}
              >
                Bulk Archive
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={bulkBusy}
                onClick={() => runBulk({ is_verified: true }, 'Verify')}
              >
                Bulk Verify
              </Button>
              <Button
                size="sm"
                variant="outline"
                loading={bulkBusy}
                onClick={() => runBulk({ is_verified: false }, 'Unverify')}
              >
                Unverify
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-primary/15">
            <div className="flex items-center gap-1.5">
              <select
                value={bulkCategoryId}
                onChange={(e) => setBulkCategoryId(e.target.value)}
                aria-label="Bulk change category"
                className="flex-1 h-9 px-2.5 rounded-xl border border-outline-variant bg-surface text-xs font-semibold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_en}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={!bulkCategoryId || bulkBusy}
                onClick={() => runBulk({ category_id: bulkCategoryId }, 'Change Category')}
              >
                Set Cat
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={bulkAreaId}
                onChange={(e) => setBulkAreaId(e.target.value)}
                aria-label="Bulk change area"
                className="flex-1 h-9 px-2.5 rounded-xl border border-outline-variant bg-surface text-xs font-semibold"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name_en}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={!bulkAreaId || bulkBusy}
                onClick={() => runBulk({ area_id: bulkAreaId }, 'Change Area')}
              >
                Set Area
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={bulkStaffId}
                onChange={(e) => setBulkStaffId(e.target.value)}
                aria-label="Bulk assign staff"
                className="flex-1 h-9 px-2.5 rounded-xl border border-outline-variant bg-surface text-xs font-semibold"
              >
                <option value="">Assign Staff…</option>
                {staffAssignees.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.full_name || st.email || st.id}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={!bulkStaffId || bulkBusy}
                onClick={() => runBulk({ assigned_to: bulkStaffId }, 'Assign Staff')}
              >
                Assign
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
        <span>Showing {firstVisible}–{lastVisible} of {filtered.length} businesses · {PAGE_SIZE} per page</span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
            Previous
          </Button>
          <span className="tabular-nums font-semibold">Page {page} of {pageCount}</span>
          <Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>
            Next
          </Button>
        </div>
      </div>

      {/* Desktop Data Table */}
      <Card className="hidden xl:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-container-low text-on-surface-variant font-bold border-b border-outline-variant/30">
              <tr>
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all filtered rows"
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                </th>
                <th className="p-3">Business</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Sector &amp; Area</th>
                <th className="p-3">Status &amp; Plan</th>
                <th className="p-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {pageItems.map((b) => {
                const isChecked = selectedIds.includes(b.id);
                const audit = businessAuditMetadata[b.id];
                const auditActorName = (id: string | null) => id
                  ? profiles.find((profile) => profile.id === id)?.full_name?.trim() || 'Former/unknown'
                  : 'Unknown (historical)';
                return (
                  <tr
                    key={b.id}
                    className={`hover:bg-surface-container-low/50 transition-colors ${
                      isChecked ? 'bg-primary-fixed/20' : ''
                    }`}
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectOne(b.id)}
                        aria-label={`Select ${b.name_en}`}
                        className="w-4 h-4 accent-primary cursor-pointer"
                      />
                    </td>
                    <td className="p-3 max-w-[240px]">
                      <div className="flex items-center gap-1.5 font-bold text-sm text-on-surface truncate">
                        <span className="truncate">{b.name_en}</span>
                        {b.is_verified && <BadgeCheck className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                      {!b.lat && (
                        <span className="text-[11px] text-error font-semibold">Missing Map Pin</span>
                      )}
                      {audit && (
                        <div className="mt-1 space-y-0.5 text-[10px] leading-4 text-on-surface-variant">
                          <p>Created {formatBusinessAuditTimestamp(audit.created_at)} · {auditActorName(audit.created_by)}</p>
                          <p>Updated {formatBusinessAuditTimestamp(audit.updated_at)} · {auditActorName(audit.updated_by)}</p>
                        </div>
                      )}
                    </td>
                    <td className="p-3 tabular-nums font-semibold" dir="ltr">
                      {b.phone_primary}
                    </td>
                    <td className="p-3 text-on-surface-variant">
                      <div>{b.category?.name_en ?? 'Uncategorized'}</div>
                      <div className="text-[11px]">{b.area?.name_en ?? 'Sadiqabad'}</div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={STATUS_BADGE_VARIANT[b.status]}>{b.status}</Badge>
                        <Badge variant={b.plan_code === 'premium' ? 'gold' : 'neutral'}>{b.plan_code}</Badge>
                      </div>
                      {b.plan_code !== 'free' && b.plan_expires_at && <p className={`text-[10px] mt-1 ${Date.parse(b.plan_expires_at) <= Date.now() ? 'text-error' : 'text-on-surface-variant'}`}>{Date.parse(b.plan_expires_at) <= Date.now() ? 'Expired' : 'Valid until'} {formatDateShort(b.plan_expires_at)}</p>}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                          Edit
                        </Button>
                        {canAssignPlan && (
                          <Button size="sm" variant="outline" onClick={() => setPlanAssignmentBiz(b)}>
                            Assign / Change Plan
                          </Button>
                        )}
                        {canDeleteBusiness && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setConfirmDeleteBiz(b)}
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                            aria-label={`Delete ${b.name_en}`}
                          >
                            Delete
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openNotes(b)}
                          leftIcon={<FileText className="w-3.5 h-3.5" />}
                        >
                          Notes
                        </Button>
                        {canPublish && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => toggleVerified(b)}>
                              {b.is_verified ? 'Unverify' : 'Verify'}
                            </Button>
                            {b.status !== 'published' ? (
                              <Button size="sm" onClick={() => quickStatus(b, 'published')}>
                                Publish
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setConfirmSuspendBiz(b)}
                              >
                                Suspend
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile / Tablet Stacked Cards */}
      <div className="space-y-2.5 xl:hidden">
        {pageItems.map((b) => {
          const isChecked = selectedIds.includes(b.id);
          return (
            <Card
              key={b.id}
              className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                isChecked ? 'ring-2 ring-primary' : ''
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleSelectOne(b.id)}
                  aria-label={`Select ${b.name_en}`}
                  className="w-4 h-4 mt-1 accent-primary shrink-0 cursor-pointer"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-on-surface">{b.name_en}</span>
                    {b.is_verified && <BadgeCheck className="w-4 h-4 text-primary" />}
                    <Badge variant={STATUS_BADGE_VARIANT[b.status]}>{b.status}</Badge>
                    <Badge variant={b.plan_code === 'premium' ? 'gold' : 'neutral'}>{b.plan_code}</Badge>
                  </div>
                  {b.plan_code !== 'free' && b.plan_expires_at && <p className="text-[10px] text-on-surface-variant">{Date.parse(b.plan_expires_at) <= Date.now() ? 'Expired' : 'Valid until'} {formatDateShort(b.plan_expires_at)}</p>}
                  <div className="text-xs text-on-surface-variant flex items-center gap-2 flex-wrap">
                    <span dir="ltr" className="tabular-nums font-semibold">
                      {b.phone_primary}
                    </span>
                    <span>·</span>
                    <span>{b.category?.name_en ?? 'Uncategorized'}</span>
                    <span>·</span>
                    <span>{b.area?.name_en ?? 'Sadiqabad'}</span>
                    {!b.lat && <span className="text-error font-semibold">· Missing Pin</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                  Edit
                </Button>
                {canAssignPlan && (
                  <Button size="sm" variant="outline" onClick={() => setPlanAssignmentBiz(b)}>
                    Assign / Change Plan
                  </Button>
                )}
                {canDeleteBusiness && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirmDeleteBiz(b)}
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Delete
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openNotes(b)}
                  leftIcon={<FileText className="w-3.5 h-3.5" />}
                >
                  Notes
                </Button>
                {canPublish && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => toggleVerified(b)}>
                      {b.is_verified ? 'Unverify' : 'Verify'}
                    </Button>
                    {b.status !== 'published' ? (
                      <Button size="sm" onClick={() => quickStatus(b, 'published')}>
                        Publish
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setConfirmSuspendBiz(b)}
                      >
                        Suspend
                      </Button>
                    )}
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => void closeBusinessModal()}
        title={editing ? `Edit ${editing.name_en}` : 'Add New Business'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Tabs
            active={modalTab}
            onChange={setModalTab}
            tabs={[
              { id: 'core', label: 'Basic Details' },
              { id: 'location', label: 'Address & Map Pin' },
              { id: 'hours', label: 'Opening Hours' },
              { id: 'media', label: 'Logo & Gallery' },
            ]}
          />

          {modalTab === 'core' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Name (English)"
                  required
                  value={form.name_en}
                  onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                />
                <Input
                  label="Name (Urdu)"
                  dir="rtl"
                  className="font-urdu"
                  value={form.name_ur}
                  onChange={(e) => setForm({ ...form, name_ur: e.target.value })}
                />
                <Input
                  label="Primary Phone"
                  required
                  dir="ltr"
                  value={form.phone_primary}
                  onChange={(e) => setForm((current) => ({
                    ...current,
                    phone_primary: e.target.value,
                    ...(current.whatsapp_same_as_phone ? { whatsapp: e.target.value } : {}),
                  }))}
                />
                <div className="sm:col-span-2 rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.whatsapp_enabled}
                      onChange={(e) => setForm((current) => ({ ...current, whatsapp_enabled: e.target.checked }))}
                      className="w-4 h-4 accent-primary"
                    />
                    Enable public WhatsApp button
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.whatsapp_same_as_phone}
                      onChange={(e) => setForm((current) => ({
                        ...current,
                        whatsapp_same_as_phone: e.target.checked,
                        whatsapp: e.target.checked ? current.phone_primary : current.whatsapp,
                      }))}
                      className="w-4 h-4 accent-primary"
                    />
                    Use primary phone as WhatsApp number
                  </label>
                  <Input
                    label="Dedicated WhatsApp Number"
                    dir="ltr"
                    disabled={form.whatsapp_same_as_phone}
                    value={form.whatsapp}
                    onChange={(e) => setForm((current) => ({ ...current, whatsapp: e.target.value }))}
                    placeholder="0328-3212342"
                  />
                  <p className="text-[11px] text-on-surface-variant">
                    Public button tabhi nazar aayega jab WhatsApp enabled ho aur valid Pakistani mobile number mojood ho.
                  </p>
                </div>
                <Select
                  label="Business Owner"
                  value={form.owner_id}
                  onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
                >
                  <option value="">No owner assigned</option>
                  {ownerAssignees.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.full_name || owner.email || owner.id}{owner.is_active === false ? ' (Inactive — current assignment)' : ''}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Category"
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </Select>
                <div className="space-y-2">
                  <Input
                    label="Search Area (English / Urdu)"
                    value={areaSearch}
                    onChange={(e) => setAreaSearch(e.target.value)}
                    placeholder="Type area name in English or Urdu..."
                  />
                  <Select
                    label="Area"
                    value={form.area_id}
                    onChange={(e) => setForm({ ...form, area_id: e.target.value })}
                  >
                    <option value="">Select Area</option>
                    {areas
                      .filter((area) => {
                        const term = areaSearch.trim().toLocaleLowerCase();
                        return !term ||
                          area.name_en.toLocaleLowerCase().includes(term) ||
                          (area.name_ur ?? '').includes(areaSearch.trim());
                      })
                      .map((area) => (
                        <option key={area.id} value={area.id}>
                          {area.name_en} {area.name_ur ? `— ${area.name_ur}` : ''}
                        </option>
                      ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => setShowAddArea((visible) => !visible)}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    {showAddArea ? '− Cancel' : '+ Add new Area'}
                  </button>
                  {showAddArea && (
                    <div className="rounded-xl border border-outline-variant bg-surface-container-low p-3 space-y-3">
                      <p className="text-sm font-semibold text-on-surface">Add new area</p>
                      <Input
                        label="Area Name (English)"
                        value={newAreaEn}
                        onChange={(e) => setNewAreaEn(e.target.value)}
                        required
                      />
                      <Input
                        label="Area Name (Urdu)"
                        value={newAreaUr}
                        onChange={(e) => setNewAreaUr(e.target.value)}
                        required
                      />
                      <Button type="button" size="sm" loading={savingArea} disabled={savingArea} onClick={() => void handleAddAreaInline()}>
                        Add Area & Select
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              <Textarea
                label="Description (English)"
                rows={3}
                value={form.description_en}
                onChange={(e) => setForm({ ...form, description_en: e.target.value })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Status"
                  disabled={!canPublish}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as BusinessStatus })}
                >
                  <option value="draft">Draft</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="published">Published</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                  <option value="archived">Archived</option>
                </Select>
              </div>

              {form.status === 'rejected' && (
                <Textarea
                  label="Rejection Reason (visible to owner)"
                  rows={2}
                  value={form.rejection_reason}
                  placeholder="Explain what needs correction (e.g., invalid phone or unclear address)..."
                  onChange={(e) => setForm({ ...form, rejection_reason: e.target.value })}
                />
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_verified}
                    onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
                    className="w-4 h-4 accent-primary"
                  />
                  Verified Badge
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="w-4 h-4 accent-primary"
                  />
                  Featured Listing
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.home_delivery}
                    onChange={(e) => setForm({ ...form, home_delivery: e.target.checked })}
                    className="w-4 h-4 accent-primary"
                  />
                  Home Delivery
                </label>
                <Button size="sm" variant="outline" onClick={checkDuplicates}>
                  Check Duplicates
                </Button>
              </div>
            </div>
          )}

          {modalTab === 'location' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Street Address (English)"
                  value={form.address_en}
                  onChange={(e) => setForm({ ...form, address_en: e.target.value })}
                />
                <Input
                  label="Street Address (Urdu)"
                  dir="rtl"
                  className="font-urdu"
                  value={form.address_ur}
                  onChange={(e) => setForm({ ...form, address_ur: e.target.value })}
                />
              </div>
              <Input
                label="Nearby Landmark"
                value={form.landmark_en}
                onChange={(e) => setForm({ ...form, landmark_en: e.target.value })}
              />
              <LocationPicker
                lat={form.lat}
                lng={form.lng}
                onChange={({ lat, lng }) => setForm((p) => ({ ...p, lat, lng }))}
              />
            </div>
          )}

          {modalTab === 'hours' && (
            <HoursEditor
              value={form.opening_hours}
              isOpen24h={form.is_open_24h}
              onChange={(opening_hours) => setForm((p) => ({ ...p, opening_hours }))}
              onChange24h={(is_open_24h) => setForm((p) => ({ ...p, is_open_24h }))}
              showApplyToAll
            />
          )}

          {modalTab === 'media' && (
            <div className="space-y-5">
              <p className="text-xs text-on-surface-variant">
                Logo aur banner ke liye upload ya HTTPS URL mein se aik tareeqa select karein. Upload par image browser mein WebP format mein compress ho kar Cloudflare R2 mein save hoti hai. Pehle se mojood Supabase Storage images bhi supported hain.
              </p>
              {([
                { kind: 'logo' as const, title: 'Business Logo', url: form.logo_url, source: logoSource, busy: uploadingMedia === 'logo' },
                { kind: 'cover' as const, title: 'Banner / Cover Image', url: form.cover_url, source: coverSource, busy: uploadingMedia === 'cover' },
              ]).map((item) => (
                <section key={item.kind} className="rounded-2xl border border-outline-variant/60 bg-surface-container-low/50 p-3 sm:p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-on-surface">{item.title}</h3>
                    {item.url && (
                      <Button type="button" size="sm" variant="danger" onClick={() => clearBusinessImage(item.kind)}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete Photo
                      </Button>
                    )}
                  </div>
                  {item.url && (
                    <div className={item.kind === 'logo' ? 'flex items-center gap-3' : 'space-y-2'}>
                      <ImageWithFallback src={item.url} alt={item.title} className={item.kind === 'logo'
                          ? 'w-20 h-20 object-contain rounded-xl border border-outline-variant bg-white p-1'
                          : 'w-full max-h-44 object-cover rounded-xl border border-outline-variant bg-white'}/> 
                      <span className="text-[11px] text-on-surface-variant break-all">{item.source === 'upload' ? 'Uploaded image (Cloudflare R2 or legacy Supabase Storage)' : 'External HTTPS URL'}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex flex-col gap-1.5 text-xs font-semibold ${item.source === 'url' || item.busy ? 'opacity-45' : 'text-on-surface'}`}>
                      <span className="flex items-center gap-1.5"><UploadCloud className="w-4 h-4" /> Direct Upload (auto-compress)</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={item.source === 'url' || item.busy || Boolean(item.url)}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (file) void handleBusinessImageUpload(item.kind, file);
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-lowest px-2 py-2 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-bold file:text-on-primary disabled:cursor-not-allowed"
                      />
                      <span className="font-normal text-on-surface-variant">Logo: max 640px · Banner: max 1800px · WebP quality optimized</span>
                      {item.busy && <span className="text-primary">Compressing and uploading…</span>}
                    </label>
                    <div className="space-y-1.5">
                      <Input
                        label="Image URL (HTTPS)"
                        dir="ltr"
                        value={item.url}
                        placeholder="https://example.com/image.jpg"
                        disabled={item.source === 'upload' || item.busy}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (item.kind === 'logo') {
                            setForm((current) => ({ ...current, logo_url: value }));
                            setLogoSource(value.trim() ? 'url' : null);
                          } else {
                            setForm((current) => ({ ...current, cover_url: value }));
                            setCoverSource(value.trim() ? 'url' : null);
                          }
                        }}
                      />
                      <p className="text-[11px] text-on-surface-variant">
                        {item.source === 'upload' ? 'Upload selected hai. URL use karne ke liye pehle Delete Photo karein.' : item.source === 'url' ? 'URL active hai. Upload use karne ke liye URL clear karein.' : 'URL enter karne par direct upload temporarily inactive ho jayega.'}
                      </p>
                    </div>
                  </div>
                </section>
              ))}
              <UrlListEditor
                title="Gallery Photo URLs"
                urls={form.gallery_urls}
                maxItems={10}
                kind="image"
                onChange={(gallery_urls) => setForm((p) => ({ ...p, gallery_urls }))}
              />
              <AdminImageUpload purpose="gallery" disabled={form.gallery_urls.length >= 10} onUploaded={(url) => setForm((p) => ({ ...p, gallery_urls: [...p.gallery_urls, url].slice(0, 10) }))} label="Upload gallery photo" />
            </div>
          )}

          {duplicates.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-xs text-amber-950 dark:text-amber-200 space-y-1">
              <p className="font-bold flex items-center gap-1">
                <ShieldAlert className="w-4 h-4" /> Possible duplicate listings found:
              </p>
              {duplicates.map((d) => (
                <div key={d.id}>
                  • {d.name_en} ({d.phone_primary}) — {d.status}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/30">
            <Button variant="outline" disabled={Boolean(uploadingMedia)} onClick={() => void closeBusinessModal()}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={Boolean(uploadingMedia)}>
              Save Business
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(notesModalBiz)}
        onClose={() => setNotesModalBiz(null)}
        title={`Internal Notes — ${notesModalBiz?.name_en ?? ''}`}
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Add verification or onboarding note..."
            />
            <Button onClick={handleAddNote}>Add</Button>
          </div>
          <div className="space-y-2">
            {notes.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No internal notes yet.</p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-surface-container-low text-xs">
                  <p className="text-on-surface">{n.note}</p>
                  <span className="text-[10px] text-outline mt-1 block">
                    {formatDateShort(n.created_at)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmSuspendBiz)}
        onClose={() => setConfirmSuspendBiz(null)}
        destructive
        title="Suspend Business Listing?"
        message={`Suspending "${confirmSuspendBiz?.name_en ?? ''}" removes it from public search and maps until republished.`}
        confirmLabel="Suspend Listing"
        onConfirm={async () => {
          if (!confirmSuspendBiz) return;
          const target = confirmSuspendBiz;
          setConfirmSuspendBiz(null);
          await quickStatus(target, 'suspended');
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteBiz)}
        onClose={() => !deletingBiz && setConfirmDeleteBiz(null)}
        destructive
        loading={deletingBiz}
        title="Permanently Delete Business?"
        message={`Delete "${confirmDeleteBiz?.name_en ?? ''}" permanently? Related offers, reviews, inquiries, notes, products, ads and statistics will also be deleted. This cannot be undone.`}
        confirmLabel="Delete Permanently"
        onConfirm={handleDeleteBusiness}
      />

      <PlanAssignmentModal
        business={planAssignmentBiz}
        onClose={() => setPlanAssignmentBiz(null)}
        onSuccess={onReload}
      />

      <ConfirmDialog
        open={confirmBulkArchive}
        onClose={() => setConfirmBulkArchive(false)}
        destructive
        loading={bulkBusy}
        title="Archive Selected Listings?"
        message={`Archive ${selectedIds.length} selected listing(s)? Archived listings are hidden from public search.`}
        confirmLabel="Archive Listings"
        onConfirm={async () => {
          setConfirmBulkArchive(false);
          await runBulk({ status: 'archived' }, 'Archive');
        }}
      />
    </div>
  );
}

type SubmissionFilterGroup =
  | 'all'
  | 'corrections'
  | 'claim'
  | 'plan_upgrade'
  | 'premium_trial_request'
  | 'reports'
  | 'owner_content';

export function ModerationManager({
  reviews,
  submissions,
  businesses,
  actorId,
  settings = [],
  onJumpToBusiness,
  onReload,
}: {
  reviews: ReviewRow[];
  submissions: SubmissionRow[];
  businesses: BusinessPublicView[];
  actorId: string;
  settings?: SiteSettingRow[];
  onJumpToBusiness?: (query: string) => void;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'submissions' | 'reviews' | 'offer_posters'>('submissions');
  const [typeFilter, setTypeFilter] = useState<SubmissionFilterGroup>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const paymentSetting = settings.find((setting) => setting.key === 'plan_payment_methods');
  const paymentSettings = paymentSetting?.value && typeof paymentSetting.value === 'object' ? paymentSetting.value as PlanPaymentSettings : DEFAULT_PLAN_PAYMENT_SETTINGS;
  const paymentMethods = { ...DEFAULT_PLAN_PAYMENT_SETTINGS.methods, ...(paymentSettings.methods ?? {}) };
  const [primaryImagePreviewUrls, setPrimaryImagePreviewUrls] = useState<Record<string, string>>({});
  const [offerPosterPreviewUrls, setOfferPosterPreviewUrls] = useState<Record<string, string>>({});
  const submissionDecisionInFlight = useRef(new Set<string>());
  const [busySubDecisions, setBusySubDecisions] = useState<Record<string, 'approve' | 'reject'>>({});
  const previewableProductSubmissions = useMemo(() => submissions.filter((submission) =>
    submission.type === 'owner_product' && submission.payload.primary_image_required === true &&
    submission.primary_image_asset?.status === 'pending_review' &&
    submission.primary_image_asset.bucket_id === 'sadiqabad-media-private' &&
    Boolean(submission.primary_image_asset.storage_path)
  ), [submissions]);
  const previewableOfferSubmissions = useMemo(() => submissions.filter((submission) =>
    submission.type === 'owner_offer' &&
    submission.offer_poster_asset?.status === 'pending_review' &&
    submission.offer_poster_asset.bucket_id === 'sadiqabad-media-private' &&
    Boolean(submission.offer_poster_asset.storage_path)
  ), [submissions]);
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    void Promise.all(previewableProductSubmissions.map(async (submission) => {
      try {
        const url = await fetchPrivateBusinessMediaPreview(submission.primary_image_asset!.id);
        createdUrls.push(url);
        return [submission.id, url] as const;
      } catch {
        return [submission.id, null] as const;
      }
    })).then((entries) => {
      if (cancelled) { createdUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
      setPrimaryImagePreviewUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1]))));
    });
    return () => { cancelled = true; createdUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [previewableProductSubmissions]);
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    void Promise.all(previewableOfferSubmissions.map(async (submission) => {
      try {
        const url = await fetchPrivateBusinessMediaPreview(submission.offer_poster_asset!.id);
        createdUrls.push(url);
        return [submission.id, url] as const;
      } catch {
        return [submission.id, null] as const;
      }
    })).then((entries) => {
      if (cancelled) { createdUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
      setOfferPosterPreviewUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1]))));
    });
    return () => { cancelled = true; createdUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [previewableOfferSubmissions]);

  const pendingReviews = reviews.filter((r) => r.status === 'pending');
  const newBusinessSubs = submissions.filter((s) => (s.status === 'new' || s.status === 'in_review') && s.type === 'new_business');
  const openSubs = submissions.filter((s) => (s.status === 'new' || s.status === 'in_review') && s.type !== 'new_business');

  const filteredSubs = openSubs.filter((s) => {
    if (typeFilter === 'all') return true;
    if (typeFilter === 'corrections')
      return s.type === 'correction' || s.type === 'phone_suggestion';
    if (typeFilter === 'claim') return s.type === 'claim';
    if (typeFilter === 'plan_upgrade') return s.type === 'plan_upgrade';
    if (typeFilter === 'premium_trial_request') return s.type === 'premium_trial_request';
    if (typeFilter === 'owner_content') return s.type === 'owner_product' || s.type === 'owner_service' || s.type === 'owner_offer';
    return s.type === 'report' || s.type === 'broken_image';
  });

  const handleReviewDecision = async (id: string, status: 'approved' | 'rejected') => {
    await moderateReview(id, status, actorId);
    showToast(`Review ${status}.`, 'success');
    await onReload();
  };

  const handleSubDecision = async (id: string, action: 'approve' | 'reject') => {
    if (submissionDecisionInFlight.current.has(id)) return;
    submissionDecisionInFlight.current.add(id);
    setBusySubDecisions((current) => ({ ...current, [id]: action }));
    const submission = submissions.find((item) => item.id === id);
    const note = noteDrafts[id] ?? '';
    try {
      if (submission?.type === 'owner_offer' && submission.offer_poster_asset?.status === 'pending_review') {
        const asset = submission.offer_poster_asset;
        if (action === 'approve' && !offerPosterPreviewUrls[id]) {
          throw new Error('Private Offer poster preview is not ready. Refresh the queue before approving.');
        }
        await reviewOwnerOfferSubmissionWithPoster(asset.id, action, note);
      } else if (submission?.type === 'owner_product' && submission.payload.primary_image_required === true) {
        const asset = submission.primary_image_asset;
        if (action === 'approve' && (!asset || asset.status !== 'pending_review' || !primaryImagePreviewUrls[id])) {
          throw new Error('Primary product image is not ready for review. Refresh the queue after the Owner upload completes.');
        }
        if (asset) await reviewOwnerProductSubmissionWithImage(asset.id, action, note);
        else if (action === 'reject') await reviewSubmission(id, action, note, actorId);
      } else {
        await reviewSubmission(id, action, note, actorId);
      }
      showToast('Submission ' + (action === 'approve' ? 'approved & applied' : 'rejected') + '.', 'success');
      await onReload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Submission review failed.', 'error');
    } finally {
      submissionDecisionInFlight.current.delete(id);
      setBusySubDecisions((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  };

  const handlePlanPaymentDecision = async (id: string, action: 'approve' | 'reject') => {
    await reviewPlanUpgradeRequest(id, action, noteDrafts[id] ?? '');
    showToast(action === 'approve' ? 'Payment verified and plan activated.' : 'Plan payment request rejected.', 'success');
    await onReload();
  };

  const handlePremiumTrialDecision = async (id: string, action: 'approve' | 'reject') => {
    await reviewPremiumTrialRequest(id, action, noteDrafts[id] ?? '');
    showToast(action === 'approve' ? 'One-month Premium free trial approved and activated.' : 'Premium free trial request rejected.', 'success');
    await onReload();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold text-on-surface">Moderation Queue</h2>
        </div>
        <p className="text-xs text-on-surface-variant">Review public and Owner-submitted changes, corrections, reports, products, services and offers here. New Business Registration is handled separately in Business Field Approval.</p>
      </div>

      {newBusinessSubs.length > 0 && (
        <Card className="p-4 border border-primary/25 bg-primary/5 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm font-bold text-on-surface">
                {newBusinessSubs.length} new business listing(s) awaiting field review
              </p>
              <p className="text-xs text-on-surface-variant mt-1">
                New listings are reviewed field-by-field in the dedicated queue. They are intentionally excluded from legacy one-click approval.
              </p>
            </div>
            <Link
              to="/admin/business-review"
              className="inline-flex items-center rounded-xl bg-primary px-3 py-2 text-xs font-bold text-on-primary hover:opacity-90"
            >
              Open Business Field Review
            </Link>
          </div>
        </Card>
      )}

      <Tabs
        active={subTab}
        onChange={setSubTab}
        tabs={[
          { id: 'submissions', label: 'Submissions & Claims', count: openSubs.length },
          { id: 'reviews', label: 'Pending Reviews', count: pendingReviews.length },
          { id: 'offer_posters', label: 'Existing Offer Posters' },
        ]}
      />

      {subTab === 'submissions' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'all', label: `All (${openSubs.length})` },
                {
                  id: 'corrections',
                  label: `Corrections / Phones (${
                    openSubs.filter((s) => s.type === 'correction' || s.type === 'phone_suggestion')
                      .length
                  })`,
                },
                {
                  id: 'claim',
                  label: `Claims (${openSubs.filter((s) => s.type === 'claim').length})`,
                },
                {
                  id: 'plan_upgrade',
                  label: `Plan Upgrades (${openSubs.filter((s) => s.type === 'plan_upgrade').length})`,
                },
                {
                  id: 'premium_trial_request',
                  label: `Premium Free Trials (${openSubs.filter((s) => s.type === 'premium_trial_request').length})`,
                },
                {
                  id: 'owner_content',
                  label: `Owner Products / Services / Offers (${openSubs.filter((s) => ['owner_product','owner_service','owner_offer'].includes(s.type)).length})`,
                },
                {
                  id: 'reports',
                  label: `Reports / Photos (${
                    openSubs.filter((s) => s.type === 'report' || s.type === 'broken_image').length
                  })`,
                },
              ] as Array<{ id: SubmissionFilterGroup; label: string }>
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  typeFilter === pill.id
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-lowest text-on-surface border-outline-variant/50 hover:border-primary'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {filteredSubs.length === 0 ? (
            <Card className="p-6 text-center text-sm text-on-surface-variant">
              All submissions &amp; claims processed for this filter.
            </Card>
          ) : (
            filteredSubs.map((sub) => {
              const targetBiz = sub.business_id
                ? businesses.find((b) => b.id === sub.business_id)
                : null;
              const payload = sub.payload as Record<string, unknown>;

              return (
                <Card key={sub.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="warning">{sub.type}</Badge>
                      <span className="font-bold text-sm text-on-surface">
                        {sub.type === 'owner_product' ? String(payload.name_en ?? 'Product request') : targetBiz?.name_en ?? String(payload.name_en ?? payload.title ?? (sub.type === 'owner_service' ? 'Service changes' : 'Owner content request'))}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {targetBiz && onJumpToBusiness && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onJumpToBusiness(targetBiz.name_en)}
                          leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                        >
                          View / Edit Listing
                        </Button>
                      )}
                      <span className="text-xs text-outline">{formatModerationTimestamp(sub.created_at)}</span>
                    </div>
                  </div>

                  {/* Diff Viewer when editing/correcting an existing listing */}
                  {sub.type === 'owner_product' ? (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-3">
                      <div className="flex flex-col sm:flex-row gap-3">
                        {payload.primary_image_required === true && (
                          <div className="w-full sm:w-40 shrink-0 space-y-1">
                            {primaryImagePreviewUrls[sub.id]
                              ? <ImageWithFallback src={primaryImagePreviewUrls[sub.id]} alt={String(payload.name_en ?? 'Product primary image')} className="w-full h-32 rounded-lg object-cover border border-outline-variant/30"/>
                              : <div className="w-full h-32 rounded-lg border border-outline-variant/40 bg-surface-container flex items-center justify-center text-center p-2 text-[11px] text-on-surface-variant">
                                  {sub.primary_image_asset ? 'Private image preview loading or unavailable' : 'Owner image upload is not complete'}
                                </div>}
                            <p className="text-[10px] text-on-surface-variant">
                              {sub.primary_image_asset?.status === 'pending_review' ? 'Private primary image · awaiting this decision' : 'Primary image pending'}
                            </p>
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p><strong>Business:</strong> {targetBiz?.name_en ?? 'Business record unavailable'}</p>
                          <p><strong>Product:</strong> {String(payload.name_en ?? '—')}{typeof payload.name_ur === 'string' && payload.name_ur ? ' · ' + payload.name_ur : ''}</p>
                          <p><strong>Price:</strong> {payload.price === null || payload.price === undefined || payload.price === '' ? 'Not set' : 'Rs. ' + Number(payload.price).toLocaleString('en-PK')}</p>
                          {typeof payload.description_en === 'string' && payload.description_en && <p><strong>Description:</strong> {payload.description_en}</p>}
                          {typeof payload.description_ur === 'string' && payload.description_ur && <p><strong>Urdu description:</strong> {payload.description_ur}</p>}
                          <p><strong>Visibility:</strong> {payload.is_active === false ? 'Hidden' : 'Active after approval'}</p>
                        </div>
                      </div>
                      {Array.isArray(payload.variants) && payload.variants.length > 0 && (
                        <div className="border-t border-outline-variant/30 pt-2 space-y-1">
                          <p className="font-bold">Variants</p>
                          {payload.variants.map((item, index) => {
                            const variant = item && typeof item === 'object' ? item as Record<string, unknown> : {};
                            return <p key={String(variant.id ?? index)}>{String(variant.name_en ?? 'Variant')}{typeof variant.name_ur === 'string' && variant.name_ur ? ' / ' + variant.name_ur : ''} · {variant.price_override === null || variant.price_override === undefined ? 'Base price' : 'Rs. ' + Number(variant.price_override).toLocaleString('en-PK')}</p>;
                          })}
                        </div>
                      )}
                      {payload.primary_image_required === true && !sub.primary_image_asset && (
                        <p className="font-semibold text-warning">Image upload is incomplete. Admin approval is blocked until the Owner finishes uploading the primary image.</p>
                      )}
                      {payload.primary_image_required === true && sub.primary_image_asset && !primaryImagePreviewUrls[sub.id] && (
                        <p className="font-semibold text-warning">Private image preview is unavailable. Refresh the queue before approving.</p>
                      )}
                    </div>
                  ) : sub.type === 'owner_offer' ? (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-3">
                      <div className="flex flex-col sm:flex-row gap-3">
                        {sub.offer_poster_asset && (
                          <div className="w-full sm:w-44 shrink-0 space-y-1">
                            {offerPosterPreviewUrls[sub.id]
                              ? <ImageWithFallback src={offerPosterPreviewUrls[sub.id]} alt={String(payload.title ?? 'Offer poster')} className="w-full h-36 rounded-lg object-contain border border-outline-variant/30 bg-surface-container"/>
                              : <div className="w-full h-36 rounded-lg border border-outline-variant/40 bg-surface-container flex items-center justify-center text-center p-2 text-[11px] text-on-surface-variant">
                                  Private poster preview loading or unavailable
                                </div>}
                            <p className="text-[10px] text-on-surface-variant">Private poster · reviewed with this Offer</p>
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p><strong>Business:</strong> {targetBiz?.name_en ?? 'Business record unavailable'}</p>
                          <p><strong>Offer:</strong> {String(payload.title ?? '—')}</p>
                          {typeof payload.description === 'string' && payload.description && <p><strong>Description:</strong> {payload.description}</p>}
                          <p><strong>Validity:</strong> {String(payload.valid_from ?? '—')} to {String(payload.valid_to ?? '—')}</p>
                          <p><strong>Discount:</strong> {payload.discount_type === 'percentage' ? String(payload.discount_value ?? '—') + '%' : payload.discount_type === 'fixed' ? 'Rs. ' + Number(payload.discount_value ?? 0).toLocaleString('en-PK') : 'No discount specified'}</p>
                          {typeof payload.terms_and_conditions === 'string' && payload.terms_and_conditions && <p><strong>Terms:</strong> {payload.terms_and_conditions}</p>}
                          {Array.isArray(payload.product_ids) && payload.product_ids.length > 0 && <p><strong>Linked products:</strong> {payload.product_ids.length} selected</p>}
                          {sub.offer_poster_asset
                            ? <p><strong>Poster uploaded:</strong> {formatModerationTimestamp(sub.offer_poster_asset.created_at)}</p>
                            : <p><strong>Poster:</strong> No poster attached (optional)</p>}
                        </div>
                      </div>
                      {sub.offer_poster_asset && !offerPosterPreviewUrls[sub.id] && (
                        <p className="font-semibold text-warning">Private poster preview is unavailable. Refresh the queue before approving this Offer.</p>
                      )}
                    </div>
                  ) : sub.type === 'premium_trial_request' ? (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-2">
                      <p className="font-bold text-sm text-primary">One-month Premium free-trial application</p>
                      <p><strong>Selected business:</strong> {targetBiz?.name_en ?? 'Business record unavailable'}</p>
                      <p><strong>Owner account:</strong> {sub.submitted_by ?? 'Unavailable'}</p>
                      <p><strong>Owner note:</strong> {typeof payload.owner_note === 'string' && payload.owner_note ? payload.owner_note : 'No note provided'}</p>
                      <p><strong>Eligibility:</strong> Approval is allowed only if this business is still published and Free, and this Owner has never received a trial.</p>
                      <p className="text-warning font-semibold">Approval grants Premium to this single business for exactly one calendar month. This is not a payment and must not create a Finance receipt.</p>
                    </div>
                  ) : sub.type === 'plan_upgrade' ? (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-2">
                      {(() => {
                        const methodKey = String(payload.payment_method ?? '') as keyof typeof paymentMethods;
                        const method = paymentMethods[methodKey];
                        const iconUrl = typeof payload.payment_icon_url === 'string' ? payload.payment_icon_url : method?.icon_url;
                        return <>
                          {(() => {
                            const cycle = payload.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
                            const total = Number(payload.total_price_pkr ?? payload.monthly_amount_pkr ?? 0);
                            const paidNow = Number(payload.payment_amount_pkr ?? total);
                            return <div className="flex items-center gap-3">{iconUrl && <ImageWithFallback src={iconUrl} alt="Payment method icon" className="w-9 h-9 rounded-lg object-contain border border-outline-variant/30"/>}<div><p className="font-bold text-sm">{String(payload.requested_plan ?? '').toUpperCase()} Plan · Rs. {total.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} / {cycle}</p><p className="text-on-surface-variant">{String(payload.payment_method_label ?? method?.label ?? payload.payment_method ?? 'Unknown method')}</p><p className="font-semibold text-primary">Owner reports paid now: Rs. {paidNow.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}{cycle === 'yearly' ? ' (40% initial installment)' : ' (full monthly amount)'}</p>{cycle === 'yearly' && <p className="text-on-surface-variant">Remaining: 30% due after 1 month and 30% due after 2 months; each has a 10-day grace period.</p>}</div></div>;
                          })()}
                          <p><strong>Account:</strong> {String(payload.payment_account_title ?? method?.account_title ?? '—')} · <span dir="ltr">{String(payload.payment_account_number ?? method?.account_number ?? '—')}</span></p>
                          {(payload.payment_account_iban || method?.iban) && <p><strong>IBAN:</strong> <span dir="ltr">{String(payload.payment_account_iban ?? method?.iban)}</span></p>}
                          <p><strong>Owner reports paid:</strong> {payload.owner_confirmed_paid === true ? 'Yes' : 'No'}</p>
                          <p><strong>Payment verification:</strong> {payload.payment_verified === true ? 'Verified' : 'Not verified yet'}</p>
                          <p><strong>Transaction reference:</strong> <span className="font-mono font-bold">{String(payload.transaction_reference ?? 'Not provided')}</span></p>
                          {typeof payload.note === 'string' && payload.note && <p><strong>Owner note:</strong> {payload.note}</p>}
                          {targetBiz && <p><strong>Current plan:</strong> {targetBiz.plan_code} · <strong>Current validity:</strong> {targetBiz.plan_expires_at ? formatDateShort(targetBiz.plan_expires_at) : 'No expiry date'}</p>}
                          <p className="text-warning font-semibold">Receiving account mein transaction verify karne ke baad hi approve karein.</p>
                        </>;
                      })()}
                    </div>
                  ) : sub.type === 'correction' && targetBiz ? (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-2">
                      <div className="font-bold text-primary">Proposed Corrections (Current → Proposed):</div>
                      {Object.entries(payload).map(([k, v]) => {
                        const currentVal = (targetBiz as unknown as Record<string, unknown>)[k];
                        const hasCurrent = currentVal !== undefined && currentVal !== null && String(currentVal) !== '';
                        return (
                          <div key={k} className="grid grid-cols-1 sm:grid-cols-3 gap-1 border-b border-outline-variant/20 pb-1 last:border-0">
                            <span className="font-semibold text-on-surface">{k}</span>
                            <span className="text-on-surface-variant line-through">
                              {hasCurrent ? String(currentVal) : '—'}
                            </span>
                            <span className="text-primary font-bold">{String(v)}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-surface-container-low text-xs space-y-1">
                      {Object.entries(payload).map(([k, v]) => (
                        <div key={k}>
                          <strong className="text-on-surface">{k}:</strong>{' '}
                          <span className="text-on-surface-variant">{k === 'product_labels' && Array.isArray(v)
                            ? v.map((item) => item && typeof item === 'object' && 'name_en' in item
                              ? String((item as { name_en?: unknown }).name_en ?? '')
                              : String(item)).join(', ')
                            : Array.isArray(v)
                            ? v.map((item) => String(item)).join(', ')
                            : typeof v === 'object' && v !== null
                            ? JSON.stringify(v)
                            : String(v)}</span>
                        </div>
                      ))}
                      {typeof payload.image_url === 'string' && payload.image_url.startsWith('https://') && <ImageWithFallback src={payload.image_url} alt="Submitted content preview" className="w-32 h-20 rounded-lg object-cover border border-outline-variant/30"/>}
                      {sub.contact_name && (
                        <div>
                          <strong>Reporter:</strong> {sub.contact_name} ({sub.contact_phone})
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Optional moderator note..."
                      value={noteDrafts[sub.id] ?? ''}
                      onChange={(e) => setNoteDrafts((p) => ({ ...p, [sub.id]: e.target.value }))}
                      className="flex-1 min-h-[40px] px-3 rounded-xl border border-outline-variant/60 bg-surface text-xs"
                    />
                    <div className="flex gap-2">
                      {sub.type === 'premium_trial_request' ? <>
                        <Button size="sm" onClick={() => handlePremiumTrialDecision(sub.id, 'approve')} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>Approve 1-Month Trial</Button>
                        <Button size="sm" variant="danger" onClick={() => handlePremiumTrialDecision(sub.id, 'reject')} leftIcon={<XCircle className="w-3.5 h-3.5" />}>Reject Trial</Button>
                      </> : sub.type === 'plan_upgrade' ? <>
                        <Button size="sm" disabled={payload.owner_confirmed_paid !== true || !String(payload.transaction_reference ?? '').trim()} onClick={() => handlePlanPaymentDecision(sub.id, 'approve')} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>Verify Payment &amp; Activate {payload.billing_cycle === 'yearly' ? '1 Year' : '1 Month'}</Button>
                        <Button size="sm" variant="danger" onClick={() => handlePlanPaymentDecision(sub.id, 'reject')} leftIcon={<XCircle className="w-3.5 h-3.5" />}>Reject Payment</Button>
                      </> : <>
                        <Button size="sm" disabled={Boolean(busySubDecisions[sub.id]) || (sub.type === 'owner_product' && payload.primary_image_required === true && (!sub.primary_image_asset || sub.primary_image_asset.status !== 'pending_review' || !primaryImagePreviewUrls[sub.id])) || (sub.type === 'owner_offer' && sub.offer_poster_asset?.status === 'pending_review' && !offerPosterPreviewUrls[sub.id])} onClick={() => handleSubDecision(sub.id, 'approve')} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>{busySubDecisions[sub.id] === 'approve' ? 'Approving…' : 'Approve'}</Button>
                        <Button size="sm" variant="danger" disabled={Boolean(busySubDecisions[sub.id])} onClick={() => handleSubDecision(sub.id, 'reject')} leftIcon={<XCircle className="w-3.5 h-3.5" />}>{busySubDecisions[sub.id] === 'reject' ? 'Rejecting…' : 'Reject'}</Button>
                      </>}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {subTab === 'offer_posters' && <OfferPosterReviewQueue />}

      {subTab === 'reviews' && (
        <div className="space-y-3">
          {pendingReviews.length === 0 ? (
            <Card className="p-6 text-center text-sm text-on-surface-variant">
              No pending reviews waiting for approval.
            </Card>
          ) : (
            pendingReviews.map((rev) => {
              const biz = businesses.find((b) => b.id === rev.business_id);
              return (
                <Card key={rev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{rev.author_name}</span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-secondary">
                        <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}
                      </span>
                      {biz && <span className="text-xs text-primary font-semibold">→ {biz.name_en}</span>}
                    </div>
                    <p className="text-sm text-on-surface-variant">{rev.comment}</p>
                    <p className="text-[11px] text-on-surface-variant">Submitted {formatModerationTimestamp(rev.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" onClick={() => handleReviewDecision(rev.id, 'approved')}>
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleReviewDecision(rev.id, 'rejected')}
                    >
                      Reject
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function InquiriesManager({
  inquiries,
  businesses,
  actorId,
  onReload,
}: {
  inquiries: InquiryRow[];
  businesses: BusinessPublicView[];
  actorId: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();

  const changeStatus = async (id: string, status: InquiryStatus) => {
    await updateInquiryStatus(id, status, actorId);
    showToast(`Inquiry marked as ${status}.`, 'success');
    await onReload();
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-on-surface">All Customer Inquiries ({inquiries.length})</h2>
      <div className="space-y-2.5">
        {inquiries.map((inq) => {
          const biz = businesses.find((b) => b.id === inq.business_id);
          return (
            <Card key={inq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm">{inq.name}</span>
                  <span className="text-xs font-bold text-primary tabular-nums" dir="ltr">
                    {inq.phone}
                  </span>
                  {biz && <span className="text-xs text-on-surface-variant">→ {biz.name_en}</span>}
                  <Badge variant={inq.status === 'new' ? 'warning' : 'success'}>
                    {inq.status}
                  </Badge>
                </div>
                <p className="text-sm text-on-surface-variant">{inq.message}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {inq.status !== 'handled' && (
                  <Button size="sm" onClick={() => changeStatus(inq.id, 'handled')}>
                    Mark Handled
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
