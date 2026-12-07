import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Database,
  Download,
  Edit2,
  ExternalLink,
  FileCode,
  FileJson,
  Image as ImageIcon,
  Megaphone,
  Plus,
  PhoneCall,
  Search,
  Shield,
  Wrench,
} from 'lucide-react';
import type {
  AnnouncementRow,
  AreaRow,
  AuditLogRow,
  CategoryRow,
  EmergencyCategory,
  EmergencyContactRow,
  LeadRow,
  LocalAuthorityRow,
  AuthorityProfileRow,
  PageRow,
  PermissionKey,
  ProfileRow,
  SiteSettingRow,
  StaffMemberRow,
  StaffType,
  SubmissionRow,
} from '../../types/database';
import type { AdminAnalyticsData, BusinessPublicView } from '../../types/directory';
import { formatDateShort, slugify } from '../../lib/format';
import { isValidHttpsUrl, isValidPkMobile, normalizePkPhone } from '../../lib/phone';
import { STAFF_TYPE_LABELS } from '../../lib/permissions';
import {
  adminCreateUser,
  generateSitemapXml,
  updateSiteSetting,
  upsertAnnouncement,
  upsertArea,
  upsertCategory,
  upsertEmergencyContact,
  upsertStaffMember,
  upsertStaticPage,
} from '../../lib/api';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormFields';
import { BarChartSvg, LineChartSvg } from '../ui/Charts';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { DemoModeNotice } from '../ui/DemoModeNotice';
import { DEFAULT_PLAN_PAYMENT_SETTINGS, type DirectoryImageUrls, type PlanPaymentMethodKey, type PlanPaymentSettings } from '../../lib/siteSettings';
import { AdminImageUpload } from './AdminImageUpload';
import { ImageWithFallback } from '../ui/ImageWithFallback';

export function TaxonomyManager({
  mode,
  categories,
  areas,
  emergencyContacts,
  actorId,
  onReload,
}: {
  mode: 'categories' | 'areas' | 'emergency';
  categories: CategoryRow[];
  areas: AreaRow[];
  emergencyContacts: EmergencyContactRow[];
  actorId: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [nameEn, setNameEn] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [phone, setPhone] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [emCat, setEmCat] = useState<EmergencyCategory>('general');

  const [editCat, setEditCat] = useState<CategoryRow | null>(null);
  const [catSynonyms, setCatSynonyms] = useState('');
  const [editArea, setEditArea] = useState<AreaRow | null>(null);
  const [editEm, setEditEm] = useState<EmergencyContactRow | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const englishName = nameEn.trim();
    const urduName = nameUr.trim();
    if (!englishName || !urduName) {
      showToast('English aur Urdu dono naam darj karein.', 'error');
      return;
    }

    try {
      if (mode === 'categories') {
        await upsertCategory({ name_en: englishName, name_ur: urduName, slug: slugify(englishName) }, actorId);
      } else if (mode === 'areas') {
        const slug = slugify(englishName);
        if (!slug) {
          showToast('Area ke English naam se valid URL slug nahi ban saka.', 'error');
          return;
        }
        await upsertArea({ name_en: englishName, name_ur: urduName, slug, is_active: true }, actorId);
      } else {
        if (emCat === 'government' && !sourceUrl.trim()) {
          showToast('Government helplines require an official source URL.', 'error');
          return;
        }
        if (sourceUrl.trim() && !isValidHttpsUrl(sourceUrl.trim())) {
          showToast('Source URL must be a valid HTTPS link.', 'error');
          return;
        }
        if (!phone.trim()) {
          showToast('Helpline phone number is required.', 'error');
          return;
        }
        await upsertEmergencyContact(
          { name_en: englishName, name_ur: urduName, phone: phone.trim(), category: emCat, source_url: sourceUrl.trim() || null, verified_at: sourceUrl.trim() ? new Date().toISOString() : null },
          actorId
        );
      }

      showToast(mode === 'areas' ? 'Area Supabase mein save ho gaya.' : 'Saved taxonomy entry!', 'success');
      setNameEn('');
      setNameUr('');
      setPhone('');
      setSourceUrl('');
      try {
        await onReload();
      } catch (reloadError) {
        showToast(reloadError instanceof Error ? `Saved, lekin list refresh nahi hui: ${reloadError.message}` : 'Saved, lekin list refresh nahi hui. Dobara reload karein.', 'error');
      }
    } catch (error) {
      const dbError = error as { code?: string; message?: string };
      if (dbError?.code === '23505') {
        showToast('Is naam ka area/slug pehle se mojood hai. Mukhtalif English naam istemal karein.', 'error');
      } else {
        showToast(dbError?.message || (error instanceof Error ? error.message : 'Entry save nahi ho saki.'), 'error');
      }
    }
  };

  const saveEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCat) return;
    const synonyms = catSynonyms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await upsertCategory(
      {
        ...editCat,
        slug: editCat.slug.trim() || slugify(editCat.name_en),
        synonyms,
      },
      actorId
    );
    showToast('Category updated!', 'success');
    setEditCat(null);
    await onReload();
  };

  const saveEditArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editArea) return;
    try {
      await upsertArea(
        {
          ...editArea,
          slug: editArea.slug.trim() || slugify(editArea.name_en),
        },
        actorId
      );
      showToast('Area updated!', 'success');
      setEditArea(null);
      await onReload();
    } catch (error) {
      const dbError = error as { code?: string; message?: string };
      showToast(dbError?.code === '23505'
        ? 'Yeh area URL slug isi city mein pehle se mojood hai.'
        : dbError?.message || (error instanceof Error ? error.message : 'Area update nahi ho saka.'), 'error');
    }
  };

  const saveEditEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEm) return;
    if (editEm.category === 'government' && !editEm.source_url) {
      showToast('Government helplines require an official source URL.', 'error');
      return;
    }
    if (editEm.source_url && !isValidHttpsUrl(editEm.source_url)) {
      showToast('Source URL must be a valid HTTPS link.', 'error');
      return;
    }
    await upsertEmergencyContact(editEm, actorId);
    showToast('Emergency contact updated!', 'success');
    setEditEm(null);
    await onReload();
  };

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <h2 className="text-base font-bold text-on-surface mb-3 capitalize">Add {mode}</h2>
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Input label="Name (English)" required value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
          <Input label="Name (Urdu)" required dir="rtl" className="font-urdu" value={nameUr} onChange={(e) => setNameUr(e.target.value)} />
          {mode === 'emergency' && (
            <>
              <Input label="Helpline Phone" required dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Select label="Type" value={emCat} onChange={(e) => setEmCat(e.target.value as EmergencyCategory)}>
                <option value="rescue">Rescue</option>
                <option value="police">Police</option>
                <option value="fire">Fire</option>
                <option value="hospital">Hospital</option>
                <option value="ambulance">Ambulance</option>
                <option value="utility">Utility</option>
                <option value="general">General</option>
                <option value="government">Government Helpline</option>
              </Select>
              <Input label="Official Source URL (HTTPS)" dir="ltr" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
            </>
          )}
          <Button type="submit" leftIcon={<Plus className="w-4 h-4" />}>Add</Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {mode === 'categories' &&
          categories.map((c) => (
            <Card key={c.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-sm truncate">{c.name_en}</p>
                  <Badge variant={c.is_active ? 'success' : 'neutral'}>
                    {c.is_active ? c.slug : `${c.slug} · inactive`}
                  </Badge>
                </div>
                <p className="font-urdu text-xs text-primary">{c.name_ur}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditCat({ ...c });
                    setCatSynonyms((c.synonyms ?? []).join(', '));
                  }}
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await upsertCategory({ ...c, is_active: !c.is_active }, actorId);
                    showToast(`${c.name_en} ${c.is_active ? 'deactivated' : 'activated'}.`, 'success');
                    await onReload();
                  }}
                >
                  {c.is_active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        {mode === 'areas' &&
          [...areas]
            .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
            .map((a) => (
            <Card key={a.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-sm truncate">{a.name_en}</p>
                  <Badge variant={a.is_active ? 'success' : 'neutral'}>
                    {a.is_active ? a.slug : `${a.slug} · inactive`}
                  </Badge>
                </div>
                <p className="font-urdu text-xs text-primary">{a.name_ur}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditArea({ ...a })}
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await upsertArea({ ...a, is_active: !a.is_active }, actorId);
                    showToast(`${a.name_en} ${a.is_active ? 'deactivated' : 'activated'}.`, 'success');
                    await onReload();
                  }}
                >
                  {a.is_active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        {mode === 'emergency' &&
          emergencyContacts.map((em) => (
            <Card key={em.id} className="p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-sm truncate">{em.name_en}</p>
                  <Badge variant={em.is_active ? 'danger' : 'neutral'}>
                    {em.is_active ? em.category : 'inactive'}
                  </Badge>
                </div>
                <p className="font-urdu text-xs text-primary">{em.name_ur}</p>
                <span className="text-xs font-extrabold text-error tabular-nums" dir="ltr">
                  {em.phone}
                </span>
                {em.source_url && <a href={em.source_url} target="_blank" rel="noopener noreferrer" className="block text-[10px] font-semibold text-primary underline">Official source</a>}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditEm({ ...em })}
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await upsertEmergencyContact({ ...em, is_active: !em.is_active }, actorId);
                    showToast(`${em.name_en} ${em.is_active ? 'deactivated' : 'activated'}.`, 'success');
                    await onReload();
                  }}
                >
                  {em.is_active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
      </div>

      <Modal open={Boolean(editCat)} onClose={() => setEditCat(null)} title={`Edit Category — ${editCat?.name_en ?? ''}`}>
        {editCat && (
          <form onSubmit={saveEditCategory} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Name (English)" required value={editCat.name_en} onChange={(e) => setEditCat({ ...editCat, name_en: e.target.value })} />
              <Input label="Name (Urdu)" required dir="rtl" className="font-urdu" value={editCat.name_ur} onChange={(e) => setEditCat({ ...editCat, name_ur: e.target.value })} />
              <Input label="Slug" dir="ltr" value={editCat.slug} onChange={(e) => setEditCat({ ...editCat, slug: e.target.value })} />
              <Input label="Lucide Icon Name" dir="ltr" value={editCat.icon} onChange={(e) => setEditCat({ ...editCat, icon: e.target.value })} />
              <Input label="Accent Color Hex" dir="ltr" value={editCat.color} onChange={(e) => setEditCat({ ...editCat, color: e.target.value })} />
              <Input label="Sort Order" type="number" dir="ltr" value={editCat.sort_order} onChange={(e) => setEditCat({ ...editCat, sort_order: Number(e.target.value) })} />
            </div>
            <Input
              label="Search Synonyms (comma-separated, EN/Roman Urdu)"
              value={catSynonyms}
              onChange={(e) => setCatSynonyms(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditCat(null)}>Cancel</Button>
              <Button type="submit">Save Category</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editArea)} onClose={() => setEditArea(null)} title={`Edit Area — ${editArea?.name_en ?? ''}`}>
        {editArea && (
          <form onSubmit={saveEditArea} className="space-y-3">
            <Input label="Area Name (English)" required value={editArea.name_en} onChange={(e) => setEditArea({ ...editArea, name_en: e.target.value })} />
            <Input label="Area Name (Urdu)" required dir="rtl" className="font-urdu" value={editArea.name_ur} onChange={(e) => setEditArea({ ...editArea, name_ur: e.target.value })} />
            <Input label="Slug" dir="ltr" value={editArea.slug} onChange={(e) => setEditArea({ ...editArea, slug: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditArea(null)}>Cancel</Button>
              <Button type="submit">Save Area</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editEm)} onClose={() => setEditEm(null)} title={`Edit Helpline — ${editEm?.name_en ?? ''}`}>
        {editEm && (
          <form onSubmit={saveEditEmergency} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Name (English)" required value={editEm.name_en} onChange={(e) => setEditEm({ ...editEm, name_en: e.target.value })} />
              <Input label="Name (Urdu)" required dir="rtl" className="font-urdu" value={editEm.name_ur} onChange={(e) => setEditEm({ ...editEm, name_ur: e.target.value })} />
              <Input label="Helpline Phone" required dir="ltr" value={editEm.phone} onChange={(e) => setEditEm({ ...editEm, phone: e.target.value })} />
              <Input label="WhatsApp (optional)" dir="ltr" value={editEm.whatsapp ?? ''} onChange={(e) => setEditEm({ ...editEm, whatsapp: e.target.value || null })} />
              <Select label="Category" value={editEm.category} onChange={(e) => setEditEm({ ...editEm, category: e.target.value as EmergencyCategory })}>
                <option value="rescue">Rescue</option>
                <option value="police">Police</option>
                <option value="fire">Fire</option>
                <option value="hospital">Hospital</option>
                <option value="ambulance">Ambulance</option>
                <option value="utility">Utility</option>
                <option value="general">General</option>
                <option value="government">Government Helpline</option>
              </Select>
              <Input label="Sort Order" type="number" dir="ltr" value={editEm.sort_order} onChange={(e) => setEditEm({ ...editEm, sort_order: Number(e.target.value) })} />
            </div>
            <Textarea label="Description (English)" rows={2} value={editEm.description_en ?? ''} onChange={(e) => setEditEm({ ...editEm, description_en: e.target.value || null })} />
            <Textarea label="Description (Urdu)" dir="rtl" className="font-urdu" rows={2} value={editEm.description_ur ?? ''} onChange={(e) => setEditEm({ ...editEm, description_ur: e.target.value || null })} />
            <Input label="Official Source URL (HTTPS)" dir="ltr" value={editEm.source_url ?? ''} onChange={(e) => setEditEm({ ...editEm, source_url: e.target.value || null, verified_at: new Date().toISOString() })} />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditEm(null)}>Cancel</Button>
              <Button type="submit">Save Helpline</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function AnnouncementsManager({
  announcements,
  actorId,
  onReload,
}: {
  announcements: AnnouncementRow[];
  actorId: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [titleEn, setTitleEn] = useState('');
  const [titleUr, setTitleUr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyUr, setBodyUr] = useState('');

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await upsertAnnouncement({ title_en: titleEn, title_ur: titleUr, body_en: bodyEn, body_ur: bodyUr }, actorId);
    showToast('City announcement published!', 'success');
    setTitleEn('');
    setTitleUr('');
    setBodyEn('');
    setBodyUr('');
    await onReload();
  };

  return (
    <div className="space-y-5">
      <Card className="p-4 space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-primary" /> New Civic Announcement
        </h2>
        <form onSubmit={create} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input label="Title (English)" required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
            <Input label="Title (Urdu)" required dir="rtl" className="font-urdu" value={titleUr} onChange={(e) => setTitleUr(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Textarea label="Body (English)" required rows={2} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} />
            <Textarea label="Body (Urdu)" required dir="rtl" className="font-urdu" rows={2} value={bodyUr} onChange={(e) => setBodyUr(e.target.value)} />
          </div>
          <Button type="submit">Publish Announcement</Button>
        </form>
      </Card>

      <div className="space-y-2.5">
        {announcements.map((a) => (
          <Card key={a.id} className="p-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm">{a.title_en}</h3>
              <p className="font-urdu text-xs text-primary">{a.title_ur}</p>
              <p className="text-xs text-on-surface-variant mt-1">{a.body_en}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await upsertAnnouncement({ ...a, is_active: !a.is_active }, actorId);
                await onReload();
              }}
            >
              {a.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

const ALL_PERMISSION_KEYS: Array<{ key: PermissionKey; label: string }> = [
  { key: 'business.create', label: 'Create Drafts' },
  { key: 'business.edit_own', label: 'Edit Own Drafts' },
  { key: 'business.publish', label: 'Publish / Suspend / Verify' },
  { key: 'import.run', label: 'Bulk CSV Import' },
  { key: 'leads.manage', label: 'Manage Sales Leads' },
  { key: 'owners.create', label: 'Create Owners' },
  { key: 'tiers.manage', label: 'Manage Plans / Tiers' },
  { key: 'ads.review', label: 'Review & Manage Ads' },
  { key: 'moderation.review', label: 'Moderate Reviews / Claims' },
  { key: 'support.read', label: 'View Inquiries' },
  { key: 'analytics.view', label: 'View Analytics' },
  { key: 'announcements.manage', label: 'Manage Announcements' },
  { key: 'settings.manage', label: 'Manage Settings & Pages' },
  { key: 'government_jobs.manage', label: 'Manage Government Jobs' },
  { key: 'government_schemes.manage', label: 'Manage Government Schemes' },
  { key: 'sdk_jobs.manage', label: 'Manage SDK Jobs' },
];

export function StaffManager({
  profiles,
  actorId,
  onReload,
}: {
  profiles: Array<ProfileRow & { email?: string; is_active?: boolean; staff?: StaffMemberRow | null }>;
  actorId: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<StaffType[]>(['moderator']);

  const [editingMember, setEditingMember] = useState<{
    id: string;
    name: string;
    staffTypes: StaffType[];
    permissions: Record<string, boolean>;
    isActive: boolean;
  } | null>(null);
  const [confirmDisableMember, setConfirmDisableMember] = useState<{
    id: string;
    name: string;
    staff: StaffMemberRow;
  } | null>(null);

  const staffList = profiles.filter((p) => p.role === 'staff' || p.role === 'super_admin');

  const toggleType = (st: StaffType) => {
    setSelectedTypes((prev) =>
      prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
    );
  };

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminCreateUser(
      {
        email,
        password,
        full_name: fullName,
        role: 'staff',
        staff_types: selectedTypes,
      },
      actorId
    );
    if (!res.ok) {
      showToast(res.error ?? 'Failed to invite staff.', 'error');
      return;
    }
    showToast('Staff account created!', 'success');
    setModalOpen(false);
    setFullName('');
    setEmail('');
    setPassword('');
    await onReload();
  };

  const saveEditPermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    await upsertStaffMember(
      editingMember.id,
      editingMember.staffTypes,
      editingMember.permissions,
      editingMember.isActive,
      actorId
    );
    showToast(`Updated permissions for ${editingMember.name}.`, 'success');
    setEditingMember(null);
    await onReload();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" /> Staff &amp; Permissions Matrix
        </h2>
        <Button onClick={() => setModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
          Invite Staff Member
        </Button>
      </div>

      <div className="space-y-3">
        {staffList.map((member) => (
          <Card key={member.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm">{member.full_name}</span>
                <Badge variant={member.role === 'super_admin' ? 'gold' : 'primary'}>
                  {member.role}
                </Badge>
                {member.staff && !member.staff.is_active && (
                  <Badge variant="danger">Disabled</Badge>
                )}
              </div>
              <p className="text-xs text-on-surface-variant">{member.email ?? member.id}</p>
              {member.staff && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {member.staff.staff_types.map((st) => (
                    <Badge key={st} variant="neutral">
                      {STAFF_TYPE_LABELS[st]?.en ?? st}
                    </Badge>
                  ))}
                  {Object.entries(member.staff.permissions ?? {}).map(([pk, pv]) => (
                    <Badge key={pk} variant={pv ? 'success' : 'danger'}>
                      {pv ? '+' : '−'} {pk}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            {member.role === 'staff' && member.staff && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setEditingMember({
                      id: member.id,
                      name: member.full_name || member.email || 'Staff Member',
                      staffTypes: [...member.staff!.staff_types],
                      permissions: { ...(member.staff!.permissions ?? {}) },
                      isActive: member.staff!.is_active,
                    })
                  }
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  Edit Permissions
                </Button>
                <Button
                  size="sm"
                  variant={member.staff.is_active ? 'danger' : 'primary'}
                  onClick={async () => {
                    if (!member.staff!.is_active) {
                      await upsertStaffMember(
                        member.id,
                        member.staff!.staff_types,
                        member.staff!.permissions,
                        true,
                        actorId
                      );
                      showToast('Staff access enabled.', 'success');
                      await onReload();
                    } else {
                      setConfirmDisableMember({
                        id: member.id,
                        name: member.full_name || member.email || 'Staff Member',
                        staff: member.staff!,
                      });
                    }
                  }}
                >
                  {member.staff.is_active ? 'Disable Access' : 'Enable Access'}
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDisableMember)}
        onClose={() => setConfirmDisableMember(null)}
        destructive
        title="Disable Staff Access?"
        message={`Revoke admin portal access for ${confirmDisableMember?.name ?? 'this staff member'}?`}
        confirmLabel="Disable Access"
        onConfirm={async () => {
          if (!confirmDisableMember) return;
          const target = confirmDisableMember;
          setConfirmDisableMember(null);
          await upsertStaffMember(
            target.id,
            target.staff.staff_types,
            target.staff.permissions,
            false,
            actorId
          );
          showToast('Staff access disabled.', 'success');
          await onReload();
        }}
      />

      <Modal
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={`Edit Roles & Permissions — ${editingMember?.name ?? ''}`}
        maxWidthClass="max-w-2xl"
      >
        {editingMember && (
          <form onSubmit={saveEditPermissions} className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-on-surface">Staff Roles:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(STAFF_TYPE_LABELS) as StaffType[]).map((st) => (
                  <label
                    key={st}
                    className="p-2.5 rounded-xl bg-surface-container-low text-xs flex items-start gap-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editingMember.staffTypes.includes(st)}
                      onChange={() =>
                        setEditingMember((prev) =>
                          prev
                            ? {
                                ...prev,
                                staffTypes: prev.staffTypes.includes(st)
                                  ? prev.staffTypes.filter((x) => x !== st)
                                  : [...prev.staffTypes, st],
                              }
                            : null
                        )
                      }
                      className="mt-0.5 accent-primary"
                    />
                    <span>
                      <strong className="block">{STAFF_TYPE_LABELS[st].en}</strong>
                      <span className="text-on-surface-variant">{STAFF_TYPE_LABELS[st].desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-outline-variant/25">
              <span className="text-xs font-bold text-on-surface">
                Individual Permission Overrides:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pe-1">
                {ALL_PERMISSION_KEYS.map(({ key, label }) => {
                  const val = editingMember.permissions[key];
                  const state = val === true ? 'allow' : val === false ? 'deny' : 'inherit';
                  return (
                    <div
                      key={key}
                      className="p-2 rounded-xl bg-surface-container-low flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold truncate" title={key}>
                        {label}
                      </span>
                      <select
                        value={state}
                        aria-label={`Override ${key}`}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setEditingMember((prev) => {
                            if (!prev) return null;
                            const nextPerms = { ...prev.permissions };
                            if (nextVal === 'inherit') delete nextPerms[key];
                            else nextPerms[key] = nextVal === 'allow';
                            return { ...prev, permissions: nextPerms };
                          });
                        }}
                        className="h-7 px-2 rounded-lg border border-outline-variant bg-surface text-[11px] font-semibold"
                      >
                        <option value="inherit">Role Default</option>
                        <option value="allow">Allow</option>
                        <option value="deny">Deny</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingMember(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Permissions</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Staff Account">
        <form onSubmit={createStaff} className="space-y-3">
          <Input label="Staff Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <Input label="Email" type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Temporary Password" type="password" autoComplete="new-password" minLength={12} required dir="ltr" hint="Use a unique password with at least 12 characters. No preset password is provided." value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-on-surface">Assign Staff Roles:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(STAFF_TYPE_LABELS) as StaffType[]).map((st) => (
                <label
                  key={st}
                  className="p-2.5 rounded-xl bg-surface-container-low text-xs flex items-start gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedTypes.includes(st)}
                    onChange={() => toggleType(st)}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    <strong className="block">{STAFF_TYPE_LABELS[st].en}</strong>
                    <span className="text-on-surface-variant">{STAFF_TYPE_LABELS[st].desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Staff</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AnalyticsView({
  analytics,
  businesses,
  days = 30,
  onDaysChange,
}: {
  analytics: AdminAnalyticsData;
  businesses: BusinessPublicView[];
  days?: 7 | 30 | 90;
  onDaysChange?: (d: 7 | 30 | 90) => void;
}) {
  const { showToast } = useToast();
  const incomplete = businesses.filter((b) => !b.logo_url || !b.lat || (!b.opening_hours && !b.is_open_24h));

  const downloadFile = (filename: string, content: string, mime = 'text/plain') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`, 'success');
  };

  const exportCsv = () => {
    const rows = [
      ['id', 'name_en', 'phone_primary', 'status', 'plan_code', 'rating_avg', 'views'].join(','),
      ...businesses.map((b) =>
        [
          b.id,
          `"${b.name_en.replace(/"/g, '""')}"`,
          b.phone_primary,
          b.status,
          b.plan_code,
          b.rating_avg ?? '',
          b.view_count,
        ].join(',')
      ),
    ];
    downloadFile('hello_sadiqabad_businesses.csv', rows.join('\n'), 'text/csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-on-surface">City Directory Analytics &amp; Exports</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {onDaysChange && (
            <div className="inline-flex rounded-xl bg-surface-container-low p-1 gap-1">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDaysChange(d)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    days === d ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          )}
          <Button size="sm" variant="outline" onClick={exportCsv} leftIcon={<Download className="w-4 h-4" />}>
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadFile('sitemap.xml', generateSitemapXml(), 'application/xml')}
            leftIcon={<FileCode className="w-4 h-4" />}
          >
            Download sitemap.xml
          </Button>
        </div>
      </div>

      <DemoModeNotice
        variant="sample-data"
        contextLabelEn="Sample Preview Analytics: Traffic lines, view totals, and search logs include seeded demo activity stored locally."
        contextLabelUr="نمونہ پیش نظارہ شماریات: ٹریفک گراف اور سرچ لاگز میں مقامی ڈیمو سرگرمی شامل ہے۔"
      />

      <Card className="p-5">
        <h3 className="text-sm font-bold text-on-surface mb-3">{days}-Day Directory Traffic</h3>
        <LineChartSvg
          data={analytics.daily_traffic}
          series={[
            { key: 'views', label: 'Views', color: '#006948' },
            { key: 'calls', label: 'Calls', color: '#904d00' },
            { key: 'whatsapp', label: 'WhatsApp', color: '#25D366' },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="text-sm font-bold text-on-surface mb-3">Top Businesses by Views</h3>
          <BarChartSvg
            items={analytics.top_businesses.map((b) => ({ label: b.name_en, value: b.views }))}
          />
        </Card>
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-on-surface">Zero-Result Search Opportunities</h3>
          <div className="space-y-1.5">
            {analytics.zero_result_searches.map((z) => (
              <div
                key={z.query}
                className="flex justify-between text-xs px-3 py-2 rounded-xl bg-error-container/35"
              >
                <span className="font-semibold">“{z.query}”</span>
                <span className="tabular-nums font-bold">{z.count} misses</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
            <Wrench className="w-4 h-4 text-secondary" />
            Data Quality Health Check ({incomplete.length} incomplete records)
          </h3>
          <Link to="/admin/quality" className="text-xs font-bold text-primary hover:underline">
            Open Full Data Quality Audit →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {incomplete.slice(0, 6).map((b) => (
            <div key={b.id} className="p-3 rounded-xl bg-surface-container-low flex justify-between">
              <span className="font-semibold truncate">{b.name_en}</span>
              <span className="text-secondary">
                {!b.logo_url ? 'No Photo ' : ''}
                {!b.lat ? 'No Pin ' : ''}
                {!b.opening_hours && !b.is_open_24h ? 'No Hours' : ''}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function DataQualityManager({
  businesses,
  categories,
  submissions = [],
  onJumpToBusiness,
}: {
  businesses: BusinessPublicView[];
  categories: CategoryRow[];
  submissions?: SubmissionRow[];
  onJumpToBusiness: (query: string) => void;
}) {
  const { showToast } = useToast();
  const [issueFilter, setIssueFilter] = useState<
    'all' | 'pin' | 'photo' | 'hours' | 'urdu' | 'phone' | 'category' | 'area' | 'broken_image'
  >('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const brokenImageBizIds = useMemo(
    () => new Set(
      submissions
        .filter(
          (s) =>
            s.type === 'broken_image' &&
            (s.status === 'new' || s.status === 'in_review') &&
            Boolean(s.business_id)
        )
        .map((s) => s.business_id!)
    ),
    [submissions]
  );

  const audited = useMemo(() => businesses.map((b) => {
    const missingPin = !b.lat || !b.lng;
    const missingPhoto = !b.logo_url;
    const missingHours = !b.is_open_24h && (!b.opening_hours || Object.keys(b.opening_hours).length === 0);
    const missingUrdu = !b.name_ur?.trim();
    const invalidPhone = normalizePkPhone(b.phone_primary).length < 7;
    const missingCategory = !b.category_id;
    const missingArea = !b.area_id;
    const hasBrokenImageReport = brokenImageBizIds.has(b.id);

    const issues: string[] = [];
    if (missingPin) issues.push('Missing Map Pin');
    if (missingPhoto) issues.push('Missing Logo');
    if (missingHours) issues.push('Missing Hours');
    if (missingUrdu) issues.push('Missing Urdu Name');
    if (invalidPhone) issues.push('Invalid Phone Format');
    if (missingCategory) issues.push('Missing Category');
    if (missingArea) issues.push('Missing Area');
    if (hasBrokenImageReport) issues.push('Broken Image Report');
    return {
      b,
      missingPin,
      missingPhoto,
      missingHours,
      missingUrdu,
      invalidPhone,
      missingCategory,
      missingArea,
      hasBrokenImageReport,
      issues,
    };
  }), [businesses, brokenImageBizIds]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    for (const business of businesses) {
      const categoryId = business.category_id ?? business.category?.id;
      if (categoryId) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
      else unassigned += 1;
    }
    return { counts, unassigned };
  }, [businesses]);

  const categoryScoped = useMemo(() => audited.filter(({ b }) => {
    if (categoryFilter === 'all') return true;
    if (categoryFilter === 'unassigned') return !b.category_id && !b.category?.id;
    return (b.category_id ?? b.category?.id) === categoryFilter;
  }), [audited, categoryFilter]);
  const withAnyIssue = useMemo(
    () => categoryScoped.filter((item) => item.issues.length > 0),
    [categoryScoped]
  );
  const shown = useMemo(() => withAnyIssue.filter((item) => {
    if (issueFilter === 'all') return true;
    if (issueFilter === 'pin') return item.missingPin;
    if (issueFilter === 'photo') return item.missingPhoto;
    if (issueFilter === 'hours') return item.missingHours;
    if (issueFilter === 'urdu') return item.missingUrdu;
    if (issueFilter === 'category') return item.missingCategory;
    if (issueFilter === 'area') return item.missingArea;
    if (issueFilter === 'broken_image') return item.hasBrokenImageReport;
    return item.invalidPhone;
  }), [withAnyIssue, issueFilter]);

  const issueCounts = useMemo(() => {
    const counts = { pin: 0, photo: 0, hours: 0, urdu: 0, phone: 0, category: 0, area: 0, broken_image: 0 };
    for (const item of categoryScoped) {
      if (item.missingPin) counts.pin += 1;
      if (item.missingPhoto) counts.photo += 1;
      if (item.missingHours) counts.hours += 1;
      if (item.missingUrdu) counts.urdu += 1;
      if (item.invalidPhone) counts.phone += 1;
      if (item.missingCategory) counts.category += 1;
      if (item.missingArea) counts.area += 1;
      if (item.hasBrokenImageReport) counts.broken_image += 1;
    }
    return counts;
  }, [categoryScoped]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const pageItems = useMemo(
    () => shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [shown, page]
  );

  useEffect(() => {
    setPage(1);
  }, [issueFilter, categoryFilter]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const exportQualityCsv = () => {
    const header = ['id', 'name_en', 'phone_primary', 'status', 'issues'].join(',');
    const lines = shown.map(({ b, issues }) =>
      [
        b.id,
        `"${b.name_en.replace(/"/g, '""')}"`,
        b.phone_primary,
        b.status,
        `"${issues.join('; ')}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hello_sadiqabad_data_quality.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Data Quality CSV.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-on-surface flex items-center gap-2">
            <Wrench className="w-5 h-5 text-primary" /> Data Quality &amp; Missing Info Monitor
          </h2>
          <p className="text-xs text-on-surface-variant">
            {withAnyIssue.length} of {categoryScoped.length} listings need attention for complete bilingual &amp; map accuracy.
          </p>
          <p className="text-[11px] text-on-surface-variant mt-1">
            This page only identifies data-quality issues. It never deletes, rejects or unpublishes a listing automatically; open Businesses to make an explicit Admin correction.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={exportQualityCsv}
          disabled={shown.length === 0}
          leftIcon={<Download className="w-4 h-4" />}
        >
          Export Data Quality CSV
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-[220px] flex-col gap-1 text-xs font-semibold text-on-surface-variant">
          Filter by category
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-sm font-medium text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">All Categories ({businesses.length})</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name_en} ({categoryCounts.counts.get(category.id) ?? 0})
              </option>
            ))}
            <option value="unassigned">Unassigned Category ({categoryCounts.unassigned})</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all' as const, label: `All Issues (${withAnyIssue.length})` },
          { id: 'pin' as const, label: `Missing Pin (${issueCounts.pin})` },
          { id: 'photo' as const, label: `Missing Logo (${issueCounts.photo})` },
          { id: 'hours' as const, label: `Missing Hours (${issueCounts.hours})` },
          { id: 'urdu' as const, label: `Missing Urdu (${issueCounts.urdu})` },
          { id: 'phone' as const, label: `Invalid Phone (${issueCounts.phone})` },
          { id: 'category' as const, label: `Missing Category (${issueCounts.category})` },
          { id: 'area' as const, label: `Missing Area (${issueCounts.area})` },
          { id: 'broken_image' as const, label: `Broken Image Reports (${issueCounts.broken_image})` },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setIssueFilter(chip.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              issueFilter === chip.id
                ? 'bg-primary text-on-primary shadow-xs'
                : 'bg-surface-container-low text-on-surface-variant hover:text-primary'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {shown.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
          <span>Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, shown.length)} of {shown.length} matching businesses</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
            <span className="tabular-nums font-semibold">Page {page} of {pageCount}</span>
            <Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</Button>
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-primary mx-auto" />
          <p className="font-bold text-sm text-on-surface">100% Clean for Selected Filter!</p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {pageItems.map(({ b, issues }) => (
            <Card key={b.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-on-surface">{b.name_en}</span>
                  <span className="text-xs text-on-surface-variant tabular-nums" dir="ltr">
                    {b.phone_primary}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {issues.map((iss) => (
                    <Badge
                      key={iss}
                      variant={iss.includes('Phone') || iss.includes('Broken') ? 'danger' : 'warning'}
                    >
                      {iss}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onJumpToBusiness(b.name_en)}
                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
              >
                Fix in Directory
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function BackupExportManager({
  businesses,
  categories,
  areas,
  emergencyContacts,
  localAuthorities = [],
  authorityProfiles = [],
  leads = [],
}: {
  businesses: BusinessPublicView[];
  categories: CategoryRow[];
  areas: AreaRow[];
  emergencyContacts: EmergencyContactRow[];
  localAuthorities?: LocalAuthorityRow[];
  authorityProfiles?: AuthorityProfileRow[];
  leads?: LeadRow[];
}) {
  const { showToast } = useToast();

  const downloadBlob = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`, 'success');
  };

  const exportFullJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      city: 'sadiqabad',
      counts: {
        businesses: businesses.length,
        categories: categories.length,
        areas: areas.length,
        emergency_contacts: emergencyContacts.length,
        local_authorities: localAuthorities.length,
        authority_profiles: authorityProfiles.length,
        leads: leads.length,
      },
      categories,
      areas,
      emergency_contacts: emergencyContacts,
      local_authorities: localAuthorities,
      authority_profiles: authorityProfiles,
      leads,
      businesses,
    };
    downloadBlob(
      `hello_sadiqabad_backup_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  const exportBusinessesCsv = () => {
    const header = [
      'id',
      'name_en',
      'name_ur',
      'phone_primary',
      'whatsapp',
      'category',
      'area',
      'address_en',
      'status',
      'plan_code',
      'is_verified',
    ].join(',');
    const lines = businesses.map((b) =>
      [
        b.id,
        `"${b.name_en.replace(/"/g, '""')}"`,
        `"${(b.name_ur ?? '').replace(/"/g, '""')}"`,
        b.phone_primary,
        b.whatsapp ?? '',
        `"${(b.category?.name_en ?? '').replace(/"/g, '""')}"`,
        `"${(b.area?.name_en ?? '').replace(/"/g, '""')}"`,
        `"${(b.address_en ?? '').replace(/"/g, '""')}"`,
        b.status,
        b.plan_code,
        b.is_verified,
      ].join(',')
    );
    downloadBlob('hello_sadiqabad_businesses_full.csv', [header, ...lines].join('\n'), 'text/csv');
  };

  const exportEmergencyCsv = () => {
    const header = ['id', 'name_en', 'name_ur', 'phone', 'category'].join(',');
    const lines = emergencyContacts.map((e) =>
      [e.id, `"${e.name_en}"`, `"${e.name_ur}"`, e.phone, e.category].join(',')
    );
    downloadBlob('sadiqabad_emergency_contacts.csv', [header, ...lines].join('\n'), 'text/csv');
  };

  const exportLeadsCsv = () => {
    const header = ['id', 'name', 'phone', 'category', 'area', 'status', 'notes'].join(',');
    const lines = leads.map((l) =>
      [
        l.id,
        `"${l.name.replace(/"/g, '""')}"`,
        l.phone,
        `"${(l.category_text ?? '').replace(/"/g, '""')}"`,
        `"${(l.area_text ?? '').replace(/"/g, '""')}"`,
        l.status,
        `"${(l.notes ?? '').replace(/"/g, '""')}"`,
      ].join(',')
    );
    downloadBlob('hello_sadiqabad_sales_leads.csv', [header, ...lines].join('\n'), 'text/csv');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-on-surface flex items-center gap-2">
          <Database className="w-5 h-5 text-primary" /> Directory Backups, CSV Exports &amp; Sitemap
        </h2>
        <p className="text-xs text-on-surface-variant">
          Download full directory snapshots, CSV spreadsheets, civic helplines, local authorities, leads, and SEO sitemap XML.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface">Full JSON Archive</h3>
            <Badge variant="primary">{businesses.length} shops</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">
            Complete structured backup including businesses, categories, areas, emergency and government helplines, local authorities, authority-holder profiles, and leads.
          </p>
          <Button onClick={exportFullJson} leftIcon={<FileJson className="w-4 h-4" />}>
            Download Full JSON Backup
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface">Businesses CSV Spreadsheet</h3>
            <Badge variant="success">UTF-8</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">
            Ready for Excel or Google Sheets with English/Urdu names, normalized phone numbers, and plans.
          </p>
          <Button variant="outline" onClick={exportBusinessesCsv} leftIcon={<Download className="w-4 h-4" />}>
            Export Businesses CSV
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface">Sales Leads CSV</h3>
            <Badge variant="warning">{leads.length} leads</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">
            Export field-sales and onboarding pipeline records with contact numbers, markets, and conversion status.
          </p>
          <Button variant="outline" onClick={exportLeadsCsv} leftIcon={<Download className="w-4 h-4" />}>
            Export Leads CSV
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface">Emergency Helplines CSV</h3>
            <Badge variant="danger">{emergencyContacts.length} numbers</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">
            Print-ready emergency phone directory for Sadiqabad municipal and rescue distribution.
          </p>
          <Button variant="outline" onClick={exportEmergencyCsv} leftIcon={<Download className="w-4 h-4" />}>
            Export Emergency CSV
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface">SEO Sitemap XML</h3>
            <Badge variant="secondary">Live</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">
            Dynamically generated sitemap.xml covering all published listings, categories, and neighborhood pages.
          </p>
          <Button
            variant="outline"
            onClick={() => downloadBlob('sitemap.xml', generateSitemapXml(), 'application/xml')}
            leftIcon={<FileCode className="w-4 h-4" />}
          >
            Download sitemap.xml
          </Button>
        </Card>
      </div>
    </div>
  );
}

export function SettingsManager({
  settings,
  pages,
  categories,
  areas,
  emergencyContacts,
  actorId,
  onReload,
}: {
  settings: SiteSettingRow[];
  pages: PageRow[];
  categories: CategoryRow[];
  areas: AreaRow[];
  emergencyContacts: EmergencyContactRow[];
  actorId: string;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selectedSlug, setSelectedSlug] = useState(pages[0]?.slug ?? 'about');
  const activePage = pages.find((p) => p.slug === selectedSlug) ?? pages[0];
  const [pageTitleEn, setPageTitleEn] = useState(activePage?.title_en ?? '');
  const [pageTitleUr, setPageTitleUr] = useState(activePage?.title_ur ?? '');
  const [pagePublished, setPagePublished] = useState(activePage?.is_published ?? true);
  const [pageEn, setPageEn] = useState(activePage?.body_md_en ?? '');
  const [pageUr, setPageUr] = useState(activePage?.body_md_ur ?? '');
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [directoryImageDrafts, setDirectoryImageDrafts] = useState<Record<string, string>>({});
  const directoryImageSetting = settings.find((setting) => setting.key === 'directory_image_urls');
  const storedDirectoryImages = directoryImageSetting?.value && typeof directoryImageSetting.value === 'object'
    ? directoryImageSetting.value as Partial<DirectoryImageUrls>
    : {};
  const directoryImages: DirectoryImageUrls = {
    categories: storedDirectoryImages.categories ?? {},
    areas: storedDirectoryImages.areas ?? {},
    helplines: storedDirectoryImages.helplines ?? {},
    businesses: storedDirectoryImages.businesses ?? {},
    offers: storedDirectoryImages.offers ?? {},
    ads: storedDirectoryImages.ads ?? {},
  };
  const heroBannerSetting = settings.find((setting) => setting.key === 'hero_banner_url');
  const heroBannerDraft = draftValues.hero_banner_url ?? String(heroBannerSetting?.value ?? '');
  const footerBannerSetting = settings.find((setting) => setting.key === 'homepage_footer_banner_url');
  const footerBannerDraft = draftValues.homepage_footer_banner_url ?? String(footerBannerSetting?.value ?? '');
  const siteLogoSetting = settings.find((setting) => setting.key === 'site_logo_url');
  const siteLogoDraft = draftValues.site_logo_url ?? String(siteLogoSetting?.value ?? '/site-logo.png');
  const paymentSetting = settings.find((setting) => setting.key === 'plan_payment_methods');
  const storedPaymentSettings = paymentSetting?.value && typeof paymentSetting.value === 'object' ? paymentSetting.value as PlanPaymentSettings : DEFAULT_PLAN_PAYMENT_SETTINGS;
  const paymentMethods = { ...DEFAULT_PLAN_PAYMENT_SETTINGS.methods, ...(storedPaymentSettings.methods ?? {}) };

  const savePaymentMethod = async (methodKey: PlanPaymentMethodKey) => {
    const current = paymentMethods[methodKey] ?? DEFAULT_PLAN_PAYMENT_SETTINGS.methods[methodKey];
    const nextMethod = {
      ...current,
      account_title: (draftValues['payment:' + methodKey + ':account_title'] ?? current.account_title).trim(),
      account_number: (draftValues['payment:' + methodKey + ':account_number'] ?? current.account_number).trim(),
      ...(methodKey === 'ubl' ? { iban: (draftValues['payment:ubl:iban'] ?? current.iban ?? '').trim() } : {}),
    };
    if (!nextMethod.account_title || !nextMethod.account_number || (methodKey === 'ubl' && !nextMethod.iban)) {
      showToast('Account title, account number and UBL IBAN are required.', 'error'); return;
    }
    const nextSettings: PlanPaymentSettings = { ...DEFAULT_PLAN_PAYMENT_SETTINGS, ...storedPaymentSettings, methods: { ...paymentMethods, [methodKey]: nextMethod } };
    await updateSiteSetting('plan_payment_methods', nextSettings, actorId);
    showToast(current.label + ' payment details saved.', 'success');
    await onReload();
  };

  const savePaymentIcon = async (methodKey: PlanPaymentMethodKey, iconUrl: string) => {
    const current = paymentMethods[methodKey] ?? DEFAULT_PLAN_PAYMENT_SETTINGS.methods[methodKey];
    const nextSettings: PlanPaymentSettings = { ...DEFAULT_PLAN_PAYMENT_SETTINGS, ...storedPaymentSettings, methods: { ...paymentMethods, [methodKey]: { ...current, icon_url: iconUrl } } };
    await updateSiteSetting('plan_payment_methods', nextSettings, actorId);
    showToast(current.label + ' icon uploaded and saved.', 'success');
    await onReload();
  };


  const saveDirectoryImage = async (kind: keyof DirectoryImageUrls, itemKey: string, uploadedUrl?: string) => {
    const draftKey = `${kind}:${itemKey}`;
    const url = (uploadedUrl ?? directoryImageDrafts[draftKey] ?? directoryImages[kind][itemKey] ?? '').trim();
    if (url) {
      let parsed: URL;
      try { parsed = new URL(url); } catch {
        showToast('Please enter a valid public image URL.', 'error');
        return;
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        showToast('Image URL must start with https:// or http://.', 'error');
        return;
      }
    }
    const next: DirectoryImageUrls = {
      categories: { ...directoryImages.categories },
      areas: { ...directoryImages.areas },
      helplines: { ...directoryImages.helplines },
      businesses: { ...directoryImages.businesses },
      offers: { ...directoryImages.offers },
      ads: { ...directoryImages.ads },
    };
    if (url) next[kind][itemKey] = url;
    else delete next[kind][itemKey];
    await updateSiteSetting('directory_image_urls', next, actorId);
    showToast(url ? 'Image URL saved and published.' : 'Image URL cleared.', 'success');
    setDirectoryImageDrafts((previous) => { const copy = { ...previous }; delete copy[draftKey]; return copy; });
    await onReload();
  };

  const saveBrandingImage = async (key: 'homepage_footer_banner_url' | 'site_logo_url', url: string) => {
    const isDefaultLogo = key === 'site_logo_url' && url === '/site-logo.png';
    if (url && !isDefaultLogo && (!url.startsWith('https://media.hellosadiqabad.com/') || !isValidHttpsUrl(url))) {
      showToast('Image ko Admin upload button se R2 par upload karein.', 'error');
      return;
    }
    await updateSiteSetting(key, url, actorId);
    showToast(key === 'site_logo_url' ? 'Website header logo saved.' : 'Homepage bottom banner saved.', 'success');
    await onReload();
  };

  const saveHeroBanner = async (uploadedUrl?: string) => {
    const url = (uploadedUrl ?? heroBannerDraft).trim();
    let parsedUrl: URL;
    try { parsedUrl = new URL(url); } catch {
      showToast('Please enter a valid public image URL (https://...).', 'error');
      return;
    }
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      showToast('Please use an http:// or https:// image URL.', 'error');
      return;
    }
    await updateSiteSetting('hero_banner_url', url, actorId);
    showToast('Homepage hero banner URL saved.', 'success');
    await onReload();
  };

  useEffect(() => {
    if (activePage) {
      setPageTitleEn(activePage.title_en ?? '');
      setPageTitleUr(activePage.title_ur ?? '');
      setPagePublished(activePage.is_published);
      setPageEn(activePage.body_md_en ?? '');
      setPageUr(activePage.body_md_ur ?? '');
    }
  }, [
    activePage?.slug,
    activePage?.title_en,
    activePage?.title_ur,
    activePage?.is_published,
    activePage?.body_md_en,
    activePage?.body_md_ur,
  ]);

  const toggleBoolSetting = async (row: SiteSettingRow) => {
    await updateSiteSetting(row.key, !Boolean(row.value), actorId);
    showToast(`Updated ${row.key}.`, 'success');
    await onReload();
  };

  const saveTextSetting = async (row: SiteSettingRow) => {
    const raw = draftValues[row.key] ?? String(row.value ?? '');
    if (row.key === 'contact_whatsapp' && raw.trim() && !isValidPkMobile(raw.trim())) {
      showToast('Official WhatsApp number valid Pakistani mobile hona chahiye (misal: 0328-3212342).', 'error');
      return;
    }
    const parsed = typeof row.value === 'number' ? Number(raw) : raw;
    await updateSiteSetting(row.key, row.key === 'contact_whatsapp' ? raw.trim() : parsed, actorId);
    showToast(`Saved ${row.key}.`, 'success');
    await onReload();
  };

  const savePage = async () => {
    if (!activePage) return;
    await upsertStaticPage(
      {
        ...activePage,
        title_en: pageTitleEn.trim() || activePage.title_en,
        title_ur: pageTitleUr.trim() || activePage.title_ur,
        is_published: pagePublished,
        body_md_en: pageEn,
        body_md_ur: pageUr,
      },
      actorId
    );
    showToast(`Saved /${activePage.slug} page!`, 'success');
    await onReload();
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-on-surface">Homepage Hero Banner</h2>
          <p className="text-xs text-on-surface-variant mt-1">Upload a banner image to Cloudflare R2, or paste an existing public HTTPS image URL. Saving updates the homepage banner without a code deployment.</p>
        </div>
        {heroBannerDraft && (
          <ImageWithFallback src={heroBannerDraft} alt="Homepage hero banner preview" className="w-full max-h-56 rounded-xl border border-outline-variant/40 object-cover object-center"/>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={heroBannerDraft}
            onChange={(e) => setDraftValues((previous) => ({ ...previous, hero_banner_url: e.target.value }))}
            placeholder="https://.../your-banner.png"
            aria-label="Homepage hero banner image URL"
            className="min-w-0 flex-1 h-10 rounded-xl border border-outline-variant bg-surface px-3 text-xs"
          />
          <AdminImageUpload purpose="banner" onUploaded={async (url) => { setDraftValues((previous) => ({ ...previous, hero_banner_url: url })); await saveHeroBanner(url); }} />
          <Button onClick={() => { void saveHeroBanner(); }} disabled={!heroBannerDraft.trim()}>Save Banner</Button>
        </div>
      </Card>
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-on-surface">Homepage Bottom Banner</h2>
          <p className="text-xs text-on-surface-variant mt-1">Homepage ke bilkul aakhir mein dikhne wali banner image. Upload karte hi R2 par WebP compress ho kar save hogi.</p>
        </div>
        {footerBannerDraft && <ImageWithFallback src={footerBannerDraft} alt="Homepage bottom banner preview" className="w-full max-h-56 rounded-xl border border-outline-variant/40 object-cover"/>}
        <div className="flex flex-wrap items-center gap-2">
          <AdminImageUpload purpose="footer-banner" label="Upload bottom banner" onUploaded={async (url) => { setDraftValues((previous) => ({ ...previous, homepage_footer_banner_url: url })); await saveBrandingImage('homepage_footer_banner_url', url); }} />
          {footerBannerDraft && <Button size="sm" variant="outline" onClick={() => { setDraftValues((previous) => ({ ...previous, homepage_footer_banner_url: '' })); void saveBrandingImage('homepage_footer_banner_url', ''); }}>Remove banner</Button>}
        </div>
      </Card>
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-on-surface">Website Header Logo</h2>
          <p className="text-xs text-on-surface-variant mt-1">Website ke header mein brand name ke saath yahi logo nazar aayega. Square ya transparent PNG behtar rahegi; upload WebP mein compress ho kar R2 par save hogi.</p>
        </div>
        <div className="flex items-center gap-3">
          <ImageWithFallback src={siteLogoDraft || '/site-logo.png'} alt="Website header logo preview" className="w-16 h-16 rounded-xl border border-outline-variant/40 bg-surface object-contain" fallbackLabel="HS"/>
          <div className="flex flex-wrap items-center gap-2">
            <AdminImageUpload purpose="site-logo" label="Upload website logo" onUploaded={async (url) => { setDraftValues((previous) => ({ ...previous, site_logo_url: url })); await saveBrandingImage('site_logo_url', url); }} />
            {siteLogoDraft && siteLogoDraft !== '/site-logo.png' && <Button size="sm" variant="outline" onClick={() => { setDraftValues((previous) => ({ ...previous, site_logo_url: '/site-logo.png' })); void saveBrandingImage('site_logo_url', '/site-logo.png'); }}>Restore default</Button>}
          </div>
        </div>
      </Card>
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-on-surface">Directory Image URL Manager</h2>
          <p className="text-xs text-on-surface-variant mt-1">Upload directory images to Cloudflare R2. Save each image to publish it immediately on the website; external HTTPS URLs remain supported.</p>
        </div>
        {([
          { kind: 'categories' as const, title: 'Category Cards', items: categories.map((item) => ({ key: item.slug, label: item.name_en, detail: item.name_ur, phone: '' })) },
          { kind: 'areas' as const, title: 'Area & Bazaar Cards', items: areas.map((item) => ({ key: item.slug, label: item.name_en, detail: item.name_ur, phone: '' })) },
          { kind: 'helplines' as const, title: 'Government & Emergency Helplines', items: emergencyContacts.map((item) => ({ key: item.id, label: item.name_en, detail: item.name_ur, phone: item.phone })) },
        ]).map((section) => (
          <div key={section.kind} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-on-surface">{section.title}</h3>
              <span className="text-[10px] text-on-surface-variant">{section.items.length} records</span>
            </div>
            {section.items.length === 0 ? (
              <p className="text-xs text-on-surface-variant rounded-xl bg-surface-container-low p-3">No records are available for this section.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {section.items.map((item) => {
                  const savedUrl = directoryImages[section.kind][item.key] ?? '';
                  const draftKey = `${section.kind}:${item.key}`;
                  const value = directoryImageDrafts[draftKey] ?? savedUrl;
                  return (
                    <div key={item.key} className="rounded-xl border border-outline-variant/40 p-3 space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-on-surface truncate">{item.label}</p>
                          <p className="text-[10px] text-on-surface-variant truncate">{item.detail}</p>
                        </div>
                        <span className={`text-[10px] font-bold ${savedUrl ? 'text-primary' : 'text-on-surface-variant'}`}>{savedUrl ? 'Image set' : 'Icon fallback'}</span>
                      </div>
                      <div className="w-full aspect-video rounded-lg overflow-hidden border border-outline-variant/40 bg-surface-container-low flex">
                        <div className="w-2/5 shrink-0 bg-surface-container flex items-center justify-center overflow-hidden">
                          {value
                            ? <ImageWithFallback src={value} alt={`${item.label} preview`} className="w-full h-full object-cover"/>
                            : <ImageIcon className="w-8 h-8 text-outline" />}
                        </div>
                        <div className="w-3/5 min-w-0 p-3 flex flex-col justify-between">
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-on-surface line-clamp-2">{item.label}</p>
                            <p className="text-[11px] text-on-surface-variant mt-1 line-clamp-2">{item.detail}</p>
                          </div>
                          {item.phone ? (
                            <div className="space-y-1.5">
                              <p className="text-sm font-extrabold text-error tabular-nums" dir="ltr">{item.phone}</p>
                              <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                                className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg bg-error px-3 text-[11px] font-bold text-white">
                                <PhoneCall className="w-3.5 h-3.5" /> Call
                              </a>
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold text-primary">16:9 preview · 40/60</span>
                          )}
                        </div>
                      </div>
                      <input
                        type="url"
                        value={value}
                        onChange={(event) => setDirectoryImageDrafts((previous) => ({ ...previous, [draftKey]: event.target.value }))}
                        placeholder="https://.../image.png"
                        aria-label={`${item.label} image URL`}
                        className="w-full h-9 px-2.5 rounded-lg border border-outline-variant bg-surface text-[11px] font-mono"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <AdminImageUpload purpose="directory" onUploaded={async (url) => { setDirectoryImageDrafts((previous) => ({ ...previous, [draftKey]: url })); await saveDirectoryImage(section.kind, item.key, url); }} label="Upload image" />
                        <Button size="sm" variant="outline" onClick={() => saveDirectoryImage(section.kind, item.key)}>Save Image URL</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
        <div className="rounded-xl bg-surface-container-low p-3 text-[11px] text-on-surface-variant">
          Business logo/cover images use their existing compressed upload flow. Gallery, News, Authority, Owner Profile and Sponsor Campaign image fields also support direct compressed uploads. External HTTPS URLs remain supported.
        </div>
      </Card>
      <Card className="p-5 space-y-4">
        <div><h2 className="text-base font-bold text-on-surface">Owner Plan Payment Accounts</h2><p className="text-xs text-on-surface-variant mt-1">These public account details appear in the Owner Portal. Upload a small logo for each payment method; the image is automatically compressed to WebP before upload.</p></div>
        {(['jazzcash','easypaisa','ubl'] as PlanPaymentMethodKey[]).map((methodKey) => {
          const method = paymentMethods[methodKey] ?? DEFAULT_PLAN_PAYMENT_SETTINGS.methods[methodKey];
          const titleKey = 'payment:' + methodKey + ':account_title';
          const numberKey = 'payment:' + methodKey + ':account_number';
          return <div key={methodKey} className="rounded-xl border border-outline-variant/50 p-3 space-y-3">
            <div className="flex items-center gap-3">{method.icon_url ? <ImageWithFallback src={method.icon_url} alt={method.label + ' icon'} className="w-10 h-10 rounded-lg object-contain border border-outline-variant/40"/> : <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-xs font-bold">{method.label.slice(0,3)}</div>}<div><p className="text-sm font-bold">{method.label}</p><p className="text-[10px] text-on-surface-variant">Owner Portal payment option</p></div></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Input label="Account Title" value={draftValues[titleKey] ?? method.account_title} onChange={(event)=>setDraftValues((previous)=>({...previous,[titleKey]:event.target.value}))}/><Input label="Account Number" value={draftValues[numberKey] ?? method.account_number} onChange={(event)=>setDraftValues((previous)=>({...previous,[numberKey]:event.target.value}))}/>{methodKey==='ubl'&&<Input label="IBAN" value={draftValues['payment:ubl:iban'] ?? method.iban ?? ''} onChange={(event)=>setDraftValues((previous)=>({...previous,'payment:ubl:iban':event.target.value}))}/>}</div>
            <div className="flex flex-wrap items-center justify-between gap-2"><AdminImageUpload purpose="payment" label="Upload payment icon" onUploaded={(url)=>savePaymentIcon(methodKey,url)}/><Button size="sm" variant="outline" onClick={()=>savePaymentMethod(methodKey)}>Save account details</Button></div>
          </div>;
        })}
      </Card>
      <Card className="p-5 space-y-3">
        <h2 className="text-base font-bold text-on-surface">Site Settings &amp; Feature Flags</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {settings.filter((setting) => !['hero_banner_url','homepage_footer_banner_url','site_logo_url','directory_image_urls','plan_payment_methods'].includes(setting.key)).map((s) => (
            <div
              key={s.key}
              className="p-3 rounded-xl bg-surface-container-low flex flex-col gap-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-on-surface">{s.key === 'contact_whatsapp' ? 'Official WhatsApp Number' : s.key}</p>
                  <p className="text-on-surface-variant">
                    {s.key === 'contact_whatsapp'
                      ? 'Floating WhatsApp contact button on public pages and Owner Portal. Blank hides the button.'
                      : s.description}
                  </p>
                </div>
                {typeof s.value === 'boolean' && (
                  <Button
                    size="sm"
                    variant={s.value ? 'primary' : 'outline'}
                    onClick={() => toggleBoolSetting(s)}
                  >
                    {s.value ? 'ON' : 'OFF'}
                  </Button>
                )}
              </div>
              {typeof s.value !== 'boolean' && (
                <div className="flex items-center gap-2">
                  <input
                    type={s.key === 'contact_whatsapp' ? 'tel' : 'text'}
                    placeholder={s.key === 'contact_whatsapp' ? '0328-3212342' : undefined}
                    value={
                      draftValues[s.key] ??
                      (typeof s.value === 'string' ? s.value : JSON.stringify(s.value))
                    }
                    onChange={(e) => setDraftValues((p) => ({ ...p, [s.key]: e.target.value }))}
                    className="flex-1 h-8 px-2.5 rounded-lg border border-outline-variant bg-surface font-mono text-[11px]"
                  />
                  <Button size="sm" variant="outline" onClick={() => saveTextSetting(s)}>
                    Save
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {activePage && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-on-surface">Static Page Content Editor</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-variant bg-surface text-xs font-semibold"
              >
                {pages.map((p) => (
                  <option key={p.slug} value={p.slug}>/{p.slug} — {p.title_en}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-low text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={pagePublished}
                  onChange={(e) => setPagePublished(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span>Published</span>
              </label>
              <Button size="sm" onClick={savePage}>Save Page</Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Page Title (English)"
              value={pageTitleEn}
              onChange={(e) => setPageTitleEn(e.target.value)}
            />
            <Input
              label="Page Title (Urdu)"
              dir="rtl"
              className="font-urdu"
              value={pageTitleUr}
              onChange={(e) => setPageTitleUr(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea label="Markdown (English)" rows={8} value={pageEn} onChange={(e) => setPageEn(e.target.value)} />
            <Textarea label="Markdown (Urdu)" dir="rtl" className="font-urdu" rows={8} value={pageUr} onChange={(e) => setPageUr(e.target.value)} />
          </div>
        </Card>
      )}
    </div>
  );
}

export function AuditLogsViewer({ logs }: { logs: AuditLogRow[] }) {
  const [query, setQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');

  const entities = Array.from(new Set(logs.map((l) => l.entity)));
  const filtered = logs.filter((l) => {
    if (entityFilter !== 'all' && l.entity !== entityFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        l.action.toLowerCase().includes(q) ||
        l.entity.toLowerCase().includes(q) ||
        (l.entity_id ?? '').toLowerCase().includes(q) ||
        JSON.stringify(l.details ?? {}).toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatAuditValue = (value: unknown) => {
    if (value === null || value === undefined || value === '') return '—';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-on-surface">Audit Log History ({filtered.length})</h2>
          <p className="text-xs text-on-surface-variant mt-1">Business record changes show the previous and new values for each changed field.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter action, ID or changed value..."
            leftAdornment={<Search className="w-3.5 h-3.5" />}
            className="h-9 text-xs"
          />
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-outline-variant bg-surface text-xs font-semibold"
          >
            <option value="all">All Entities</option>
            {entities.map((ent) => (
              <option key={ent} value={ent}>
                {ent}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-2">
        {filtered.map((log) => {
          const details = (log.details ?? {}) as Record<string, unknown>;
          const changes = (details.changes ?? {}) as Record<string, { old?: unknown; new?: unknown }>;
          const changeEntries = Object.entries(changes);
          return (
            <Card key={log.id} className="p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="font-bold text-primary">{log.action}</span>
                  <span className="ms-2 text-on-surface-variant">on {log.entity} ({log.entity_id ?? '—'})</span>
                  <p className="text-[10px] text-on-surface-variant mt-1">Actor: {log.actor_id ?? 'System / Background'} · {formatDateShort(log.created_at)}</p>
                </div>
                {typeof details.source === 'string' && <span className="text-[10px] rounded-full bg-surface-container px-2 py-1 text-on-surface-variant">{details.source}</span>}
              </div>
              {changeEntries.length > 0 && (
                <details className="rounded-lg bg-surface-container-low p-2">
                  <summary className="cursor-pointer font-semibold text-primary">Field changes ({changeEntries.length})</summary>
                  <div className="mt-2 space-y-2">
                    {changeEntries.map(([field, change]) => (
                      <div key={field} className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1 sm:gap-3 border-t border-outline-variant/30 pt-2">
                        <span className="font-bold text-on-surface">{field.replaceAll('_', ' ')}</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                          <p className="min-w-0 break-words"><span className="text-[10px] text-on-surface-variant block">Previous</span>{formatAuditValue(change.old)}</p>
                          <p className="min-w-0 break-words"><span className="text-[10px] text-on-surface-variant block">New</span>{formatAuditValue(change.new)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
