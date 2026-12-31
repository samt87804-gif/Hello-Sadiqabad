import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Eye, EyeOff, ImagePlus, MapPin, PlusCircle, Search, Sparkles, Tag, UploadCloud } from 'lucide-react';
import { fetchAllAreas, fetchAllCategories, submitPublicSuggestion } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { bilingualText, isSafeGoogleMapsUrl } from '../lib/format';
import { normalizePkPhone } from '../lib/phone';
import { updatePageSeo } from '../lib/seo';
import { useAuth } from '../lib/auth';
import { getSupabaseClient } from '../lib/supabase';
import { compressImageFile } from '../lib/imageCompression';
import {
  applyHoursToAllBusinessDays,
  buildAddBusinessOpeningHours,
  createAddBusinessHoursState,
  validateAddBusinessHours,
  type AddBusinessHoursState,
} from '../lib/hours';
import type { AreaRow, CategoryRow } from '../types/database';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/FormFields';
import { Card, Container, SectionHeading } from '../components/ui/Surface';
import { useToast } from '../components/ui/Toast';

const DAY_KEYS = [
  { key: 'mon', en: 'Monday', ur: 'پیر' }, { key: 'tue', en: 'Tuesday', ur: 'منگل' },
  { key: 'wed', en: 'Wednesday', ur: 'بدھ' }, { key: 'thu', en: 'Thursday', ur: 'جمعرات' },
  { key: 'fri', en: 'Friday', ur: 'جمعہ' }, { key: 'sat', en: 'Saturday', ur: 'ہفتہ' },
  { key: 'sun', en: 'Sunday', ur: 'اتوار' },
] as const;

const QUICK_FACILITIES = [
  { en: 'Home Delivery', ur: 'ہوم ڈیلیوری' },
  { en: '24/7 Service', ur: '24/7 سروس' },
  { en: 'AC Hall', ur: 'اے سی ہال' },
  { en: 'Car Parking', ur: 'کار پارکنگ' },
  { en: 'Card Accepted', ur: 'کارڈ قبول ہے' },
];

function ImageUploadCard({
  id,
  title,
  subtitle,
  file,
  onChange,
  lang,
}: {
  id: string;
  title: string;
  subtitle: string;
  file: File | null;
  onChange: (file: File | null) => void;
  lang: 'en' | 'ur';
}) {
  return (
    <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-dashed border-outline-variant bg-gradient-to-br from-surface-container-low via-surface-container-lowest to-surface-container-low p-4 shadow-sm transition-all duration-200 hover:border-primary/60 hover:shadow-md focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10">
          <ImagePlus className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold leading-5 text-on-surface">{title}</p>
          <p className="text-[11px] leading-relaxed text-on-surface-variant">{subtitle}</p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-on-primary shadow-sm transition-colors group-hover:bg-primary/90">
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              {lang === 'ur' ? 'تصویر منتخب کریں' : 'Choose image'}
            </span>
            <span className="text-[10px] font-medium text-on-surface-variant">JPG · PNG · WebP</span>
          </div>
          {file ? (
            <p className="flex min-w-0 items-center gap-1.5 pt-2 text-[11px] font-semibold text-primary" aria-live="polite">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 text-on-surface-variant">({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
            </p>
          ) : (
            <p className="pt-2 text-[10px] text-on-surface-variant">{lang === 'ur' ? 'اختیاری · زیادہ سے زیادہ 5 MB' : 'Optional · up to 5 MB'}</p>
          )}
        </div>
      </div>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={title}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null);
          event.currentTarget.value = '';
        }}
      />
    </div>
  );
}

async function compressBusinessImage(file: File, mediaField: 'logo' | 'cover'): Promise<File> {
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error('Business images must be no larger than 5 MB.');
  const compressed = await compressImageFile(file, {
    maxDimension: mediaField === 'logo' ? 640 : 1800,
    quality: mediaField === 'logo' ? 0.82 : 0.80,
    maxInputBytes: 5 * 1024 * 1024,
    maxOutputBytes: 4 * 1024 * 1024,
  });
  return compressed.file;
}

export function AddBusiness() {
  const uploadSessionId = useRef(crypto.randomUUID());
  const { showToast } = useToast();
  const { lang } = useI18n();
  const { role } = useAuth();
  const isOwner = role === 'owner';
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [metadataError, setMetadataError] = useState(false);
  const [metadataRetryKey, setMetadataRetryKey] = useState(0);

  const [nameEn, setNameEn] = useState('');
  const [nameUr, setNameUr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(false);
  const [addressEn, setAddressEn] = useState('');
  const [addressUr, setAddressUr] = useState('');
  const [landmarkEn, setLandmarkEn] = useState('');
  const [landmarkUr, setLandmarkUr] = useState('');
  const [mapUrl, setMapUrl] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [confirmOwnerPassword, setConfirmOwnerPassword] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [showConfirmOwnerPassword, setShowConfirmOwnerPassword] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [openingHours, setOpeningHours] = useState<AddBusinessHoursState>(createAddBusinessHoursState);
  const [allOpeningHours, setAllOpeningHours] = useState({ open: '', close: '' });
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [descriptionUr, setDescriptionUr] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [hp, setHp] = useState('');

  useEffect(() => {
    let active = true;
    updatePageSeo({
      title: 'Submit Your Business — Hello Sadiqabad',
      description: 'Submit your shop, clinic, or local service for review in the Sadiqabad local business directory.',
      canonicalPath: '/add-business',
      robots: 'noindex,follow',
    });
    setMetadataError(false);
    Promise.all([fetchAllCategories(), fetchAllAreas()]).then(([cats, ar]) => {
      if (!active) return;
      setCategories(cats);
      setAreas(ar);
      if (cats.length === 0 || ar.length === 0) setMetadataError(true);
    }).catch(() => {
      if (active) setMetadataError(true);
    });
    return () => { active = false; };
  }, [metadataRetryKey]);

  useEffect(() => {
    if (sameAsPhone) {
      setWhatsapp(phone);
    }
  }, [sameAsPhone, phone]);

  const applyOpeningHoursToAll = () => {
    if (!allOpeningHours.open || !allOpeningHours.close || allOpeningHours.open >= allOpeningHours.close) {
      showToast(
        lang === 'ur' ? 'براہ کرم درست کھلنے اور بند ہونے کا وقت درج کریں۔' : 'Enter a valid opening and closing time first.',
        'error'
      );
      return;
    }
    setOpeningHours(applyHoursToAllBusinessDays(allOpeningHours.open, allOpeningHours.close));
    showToast(
      lang === 'ur' ? 'تمام دنوں کے اوقات مقرر کر دیے گئے ہیں۔' : 'Opening hours applied to all seven days.',
      'success'
    );
  };

  const toggleFacility = (fac: string) => {
    if (selectedFacilities.includes(fac)) {
      setSelectedFacilities((prev) => prev.filter((item) => item !== fac));
      return;
    }
    if (selectedFacilities.length >= 2) {
      showToast(lang === 'ur' ? 'زیادہ سے زیادہ 2 سہولیات منتخب کر سکتے ہیں۔' : 'You can select up to 2 facilities.', 'error');
      return;
    }
    setSelectedFacilities((prev) => prev.includes(fac) ? prev : [...prev, fac]);
  };

  const resetForm = () => {
    uploadSessionId.current = crypto.randomUUID();
    setConsentConfirmed(false);
    setNameEn('');
    setNameUr('');
    setPhone('');
    setWhatsapp('');
    setSameAsPhone(false);
    setAddressEn('');
    setAddressUr('');
    setLandmarkEn('');
    setLandmarkUr('');
    setMapUrl('');
    setOwnerName('');
    setOwnerEmail('');
    setOwnerPassword('');
    setConfirmOwnerPassword('');
    setShowOwnerPassword(false);
    setShowConfirmOwnerPassword(false);
    setLogoFile(null);
    setCoverFile(null);
    setOpeningHours(createAddBusinessHoursState());
    setAllOpeningHours({ open: '', close: '' });
    setCategoryId('');
    setAreaId('');
    setCategorySearch('');
    setAreaSearch('');
    setSelectedFacilities([]);
    setDescription('');
    setDescriptionUr('');
    setContactName('');
    setContactPhone('');
    setHp('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!consentConfirmed) {
      showToast(lang === 'ur' ? 'درخواست جمع کروانے سے پہلے تصدیق ضروری ہے۔' : 'Please confirm the submission consent before continuing.', 'error');
      return;
    }

    const cleanName = nameEn.trim();
    if (cleanName.length < 2 || cleanName.length > 120) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم کاروبار کا درست نام درج کریں (کم از کم 2 اور زیادہ سے زیادہ 120 حروف)۔'
          : 'Please enter a valid business name (2 to 120 characters).',
        'error'
      );
      return;
    }

    const normPhone = normalizePkPhone(phone);
    if (!normPhone || normPhone.length < 10) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم درست پاکستانی فون نمبر درج کریں (مثلاً 0300-1234567 یا 068-5701234)۔'
          : 'Please enter a valid Pakistani phone number (e.g. 0300-1234567 or 068-5701234).',
        'error'
      );
      return;
    }

    const rawWhatsapp = (sameAsPhone ? phone : whatsapp).trim();
    if (rawWhatsapp && normalizePkPhone(rawWhatsapp).length < 10) {
      showToast(
        lang === 'ur'
          ? 'واٹس ایپ نمبر درست پاکستانی نمبر ہونا ضروری ہے۔'
          : 'Please enter a valid Pakistani WhatsApp number or leave it blank.',
        'error'
      );
      return;
    }

    const cleanAddress = addressEn.trim();
    if (cleanAddress.length < 4 || cleanAddress.length > 250) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم دکان کا مکمل پتہ درج کریں (کم از کم 4 حروف)۔'
          : 'Please enter a shop address and landmark (4 to 250 characters).',
        'error'
      );
      return;
    }

    if (ownerName.trim().length < 2 || ownerName.trim().length > 100) {
      showToast(lang === 'ur' ? 'مالک کا درست نام درج کریں۔' : 'Please enter the business owner name.', 'error');
      return;
    }
    if (!/^[^\s@]+@gmail\.com$/i.test(ownerEmail.trim())) {
      showToast(lang === 'ur' ? 'براہ کرم Gmail ایڈریس درج کریں۔' : 'Please enter a valid Gmail address.', 'error');
      return;
    }
    if (!isOwner && ownerPassword.length < 8) {
      showToast(lang === 'ur' ? 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔' : 'Choose a password with at least 8 characters.', 'error');
      return;
    }
    if (!isOwner && ownerPassword !== confirmOwnerPassword) {
      showToast(lang === 'ur' ? 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔' : 'The passwords do not match.', 'error');
      return;
    }
    if (mapUrl.trim() && !isSafeGoogleMapsUrl(mapUrl.trim())) {
      showToast(lang === 'ur' ? 'گوگل میپس کا درست HTTPS لنک درج کریں۔' : 'Enter a valid Google Maps URL from Google.', 'error');
      return;
    }
    const hoursError = validateAddBusinessHours(openingHours);
    if (hoursError) {
      const day = DAY_KEYS.find((item) => item.key === hoursError.day);
      const message = hoursError.reason === 'incomplete'
        ? (lang === 'ur' ? (day?.ur ?? '') + ': کھلنے اور بند ہونے دونوں اوقات درج کریں یا دن کو Off کریں۔' : (day?.en ?? 'A day') + ': enter both opening and closing times, or mark the day Off.')
        : (lang === 'ur' ? (day?.ur ?? '') + ': بند ہونے کا وقت کھلنے کے وقت کے بعد ہونا چاہیے۔' : (day?.en ?? 'A day') + ': closing time must be later than opening time.');
      showToast(message, 'error');
      return;
    }
    if (description.trim().length > 500 || descriptionUr.trim().length > 500) {
      showToast(
        lang === 'ur'
          ? 'تعارف 500 حروف سے زیادہ نہیں ہو سکتا۔'
          : 'Description must be 500 characters or fewer.',
        'error'
      );
      return;
    }

    if (contactPhone.trim() && normalizePkPhone(contactPhone).length < 10) {
      showToast(
        lang === 'ur'
          ? 'رابطہ کنندہ کا فون نمبر درست نہیں ہے۔'
          : 'Please enter a valid Pakistani contact phone number.',
        'error'
      );
      return;
    }

    if (!categoryId || !areaId) {
      showToast(lang === 'ur' ? 'شعبہ اور علاقہ لوڈ نہیں ہو سکے۔ دوبارہ کوشش کریں۔' : 'Categories and areas are unavailable. Please retry loading the form.', 'error');
      return;
    }

    setSubmitting(true);
    const uploadedMediaPaths: string[] = [];
    const r2CleanupCapabilities: string[] = [];
    try {
      const client = getSupabaseClient();
      const mediaAssets: Array<{ media_field: string; storage_path: string; mime_type: string; file_size_bytes: number }> = [];
      for (const [mediaField, file] of [['logo', logoFile], ['cover', coverFile]] as const) {
        if (!file) continue;
        if (!client) throw new Error('Connect to the live service before uploading business images.');
        const uploadFile = await compressBusinessImage(file, mediaField);
        if (!uploadFile || uploadFile.size <= 0 || uploadFile.size >= file.size) {
          throw new Error(`${mediaField === 'logo' ? 'Logo' : 'Cover'} compression did not reduce the image size. Please choose another image.`);
        }
        const savedBytes = Math.max(0, file.size - uploadFile.size);
        const savedPercent = file.size > 0 ? Math.round((savedBytes / file.size) * 100) : 0;
        showToast(
          savedBytes > 0
            ? `${mediaField === 'logo' ? 'Logo' : 'Cover'} compressed: ${(file.size / 1024).toFixed(0)} KB to ${(uploadFile.size / 1024).toFixed(0)} KB (${savedPercent}% saved).`
            : `${mediaField === 'logo' ? 'Logo' : 'Cover'} is already compact; optimized WebP will be uploaded.`,
          'success'
        );
        const { data: authorization, error: authorizationError } = await client.functions.invoke('create-business-media-upload', {
          body: {
            media_field: mediaField,
            mime_type: uploadFile.type,
            file_size_bytes: uploadFile.size,
            session_id: uploadSessionId.current,
          },
        });
        if (authorizationError || !authorization?.ok ||
            typeof authorization.data?.r2?.path !== 'string' ||
            typeof authorization.data?.r2?.capability !== 'string' ||
            typeof authorization.data?.r2?.cleanup_capability !== 'string') {
          throw new Error(authorization?.error || authorizationError?.message || 'A secure R2 image upload could not be prepared.');
        }
        const storagePath = authorization.data.r2.path as string;
        uploadedMediaPaths.push(storagePath);
        r2CleanupCapabilities.push(authorization.data.r2.cleanup_capability as string);
        const uploadResponse = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': uploadFile.type,
            'X-Media-Capability': authorization.data.r2.capability as string,
          },
          body: uploadFile,
        });
        const uploadResult = await uploadResponse.json().catch(() => null);
        if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== storagePath) {
          throw new Error(uploadResult?.error || 'Business image could not be uploaded to private media storage.');
        }
        mediaAssets.push({ media_field: mediaField, storage_path: storagePath, mime_type: uploadFile.type, file_size_bytes: uploadFile.size });
      }
      const hoursPayload = buildAddBusinessOpeningHours(openingHours);
      const res = await submitPublicSuggestion({
        type: 'new_business',
        payload: {
          name_en: cleanName,
          name_ur: nameUr.trim() || undefined,
          category_id: categoryId,
          area_id: areaId,
          phone_primary: phone.trim(),
          whatsapp: rawWhatsapp || undefined,
          address_en: cleanAddress,
          address_ur: addressUr.trim() || undefined,
          landmark_en: landmarkEn.trim() || undefined,
          landmark_ur: landmarkUr.trim() || undefined,
          map_url: mapUrl.trim() || undefined,
          opening_hours: hoursPayload,
          owner_name: ownerName.trim(),
          owner_email: ownerEmail.trim().toLowerCase(),
          media_assets: mediaAssets,
          services_en: selectedFacilities.length > 0 ? selectedFacilities : undefined,
          description_en: description.trim() || undefined,
          description_ur: descriptionUr.trim() || undefined,
        },
        owner_password: !isOwner ? ownerPassword : undefined,
        contact_name: contactName.trim() || cleanName,
        contact_phone: contactPhone.trim() || phone.trim(),
        website_hp: hp,
        session_id: uploadSessionId.current,
      });
      if (!res.ok) {
        if (uploadedMediaPaths.length && client) {
          await client.functions.invoke('cleanup-business-media-upload', {
            body: { session_id: uploadSessionId.current, storage_paths: uploadedMediaPaths, r2_cleanup_capabilities: r2CleanupCapabilities },
          });
        }
        showToast(
          res.error ?? (lang === 'ur' ? 'درخواست جمع نہیں ہو سکی۔' : 'Failed to submit business.'),
          'error'
        );
        return;
      }
      resetForm();
      setSubmitted(true);
      showToast(
        lang === 'ur'
          ? 'کاروبار کی درخواست جائزے کے لیے جمع کر دی گئی ہے۔'
          : 'Business submitted for moderation review!',
        'success'
      );
    } catch (error) {
      const cleanupClient = getSupabaseClient();
      if (uploadedMediaPaths.length && cleanupClient) {
        await cleanupClient.functions.invoke('cleanup-business-media-upload', {
          body: { session_id: uploadSessionId.current, storage_paths: uploadedMediaPaths, r2_cleanup_capabilities: r2CleanupCapabilities },
        }).catch(() => undefined);
      }
      showToast(
        error instanceof Error ? error.message : (lang === 'ur' ? 'درخواست جمع نہیں ہو سکی۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔' : 'The request could not be sent. Check your connection and try again.'),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <Container size="md" className="py-6 space-y-6">
        <SectionHeading
          title={lang === 'ur' ? 'اپنا کاروبار ہیلو صادق آباد میں شامل کریں' : 'Add Your Business to Hello Sadiqabad'}
          titleUr={lang === 'en' ? 'اپنا کاروبار شامل کرنے کی درخواست دیں' : undefined}
          subtitle={
            lang === 'ur'
              ? 'تحصیل صادق آباد کی دکانوں، ڈاکٹرز، ورکشاپس اور سروسز کی لسٹنگ کے لیے درخواست جمع کروائیں۔'
              : 'Submit a listing request for shops, doctors, workshops, and services in Tehsil Sadiqabad.'
          }
        />

        <div className="p-4 rounded-2xl bg-primary-fixed/40 border border-primary/20 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="text-xs text-on-surface space-y-1">
            <p className="font-bold">
              {isOwner
                ? (lang === 'ur' ? 'اپنے اکاؤنٹ میں دوسرا کاروبار شامل کریں' : 'Add Another Business to Your Owner Account')
                : (lang === 'ur' ? 'لسٹنگ کی درخواست اور پلان کا جائزہ' : 'Listing Request & Plan Review')}
            </p>
            <p className="text-on-surface-variant">
              {isOwner
                ? (lang === 'ur'
                  ? 'یہ نئی لسٹنگ ایڈمن کی منظوری کے بعد خودکار طور پر آپ کے اسی اونر پورٹل میں شامل ہو جائے گی۔ منظوری سے پہلے یہ عوامی ڈائریکٹری میں نظر نہیں آئے گی۔'
                  : 'Submit a separate listing for each business. Once Admin approves it, the new business is automatically linked to this same Owner Portal. It will not appear publicly before approval.')
                : (lang === 'ur'
                  ? 'ہر دکان کو مستقل پروفائل، ون ٹیپ کال بٹن اور نقشہ پن ملتا ہے۔ واٹس ایپ چیٹ، گیلری اور آفرز کے لیے منظوری کے بعد بیسک یا پریمیم پلان طلب کریں۔'
                  : 'Every shop gets a permanent profile, phone tap-to-call button, and map pin. Need WhatsApp chat, gallery photos & special offer banners? Request a Basic or Premium Plan after listing approval.')}
            </p>
          </div>
        </div>

        {metadataError && (
          <div role="alert" className="p-3 rounded-xl border border-error/30 bg-error/5 text-sm text-on-surface flex flex-wrap items-center justify-between gap-3">
            <span>{lang === 'ur' ? 'شعبہ جات یا علاقوں کی فہرست لوڈ نہیں ہو سکی۔' : 'Categories or areas could not be loaded.'}</span>
            <Button size="sm" variant="outline" onClick={() => setMetadataRetryKey((value) => value + 1)}>
              {lang === 'ur' ? 'دوبارہ کوشش' : 'Retry'}
            </Button>
          </div>
        )}

        {submitted ? (
          <Card className="p-8 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-tertiary mx-auto" />
            <h2 className="text-xl font-bold text-on-surface">
              {lang === 'ur' ? 'درخواست موصول ہو گئی!' : 'Submission Received!'}
            </h2>
            <p className="font-urdu text-base text-primary" dir="rtl">
              آپ کی درخواست ماڈریشن کے لیے موصول ہو گئی ہے۔
            </p>
            <p className="text-sm text-on-surface-variant max-w-md mx-auto">
              {isOwner
                ? (lang === 'ur'
                  ? 'ایڈمن کی منظوری کے بعد یہ کاروبار آپ کے موجودہ اونر اکاؤنٹ کے ساتھ منسلک ہو کر پورٹل میں دکھائی دے گا۔'
                  : 'After Admin approval, this business will be linked to your existing owner account and appear in your Owner Portal.')
                : (lang === 'ur'
                  ? 'ایڈمن جائزے اور منظوری کے بعد آپ کا کاروبار ڈائریکٹری میں شائع کر دیا جائے گا۔'
                  : 'Your listing request has been queued for admin review. Approved listings are published to the directory.')}
            </p>
            <div className="pt-2">
              <Button onClick={() => setSubmitted(false)} variant="outline">
                {lang === 'ur' ? 'مزید کاروبار شامل کریں' : 'Submit Another Business'}
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={lang === 'ur' ? 'کاروبار / کلینک کا نام (انگریزی)' : 'Business / Clinic Name (English)'}
                  required
                  maxLength={120}
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="e.g. Al-Madina Medical Store"
                />
                <Input
                  label={lang === 'ur' ? 'کاروبار کا نام (اردو — اختیاری)' : 'Business Name (Urdu — optional)'}
                  labelUr={lang === 'en' ? 'اردو نام' : undefined}
                  dir="rtl"
                  maxLength={120}
                  className="font-urdu"
                  value={nameUr}
                  onChange={(e) => setNameUr(e.target.value)}
                  placeholder="المدینہ میڈیکل سٹور"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                <section className="min-w-0 space-y-3 rounded-2xl border border-outline-variant/50 bg-gradient-to-br from-primary/5 via-surface-container-lowest to-surface-container-low p-3.5 shadow-sm sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Tag className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-on-surface">{lang === 'ur' ? 'کاروبار کی کیٹیگری' : 'Business category'}</p>
                        <p className="text-[10px] text-on-surface-variant">{lang === 'ur' ? 'درست شعبہ منتخب کریں' : 'Choose the best match'}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold tabular-nums text-primary">{categories.length}</span>
                  </div>
                  <Input
                    id="business-category-search"
                    aria-label={lang === 'ur' ? 'شعبہ تلاش کریں' : 'Find a category'}
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder={lang === 'ur' ? 'اردو یا انگریزی میں تلاش کریں' : 'Search English or Urdu'}
                    autoComplete="off"
                    leftAdornment={<Search className="h-4 w-4" />}
                    className="min-h-[42px] rounded-xl border-outline-variant/60 bg-surface shadow-none focus:ring-4 focus:ring-primary/10"
                  />
                  <div className="relative">
                    <label className="mb-1.5 block text-xs font-semibold text-on-surface" htmlFor="business-category-trigger">
                      {lang === 'ur' ? 'شعبہ / کیٹیگری' : 'Category'} <span className="text-error">*</span>
                    </label>
                    <button
                      id="business-category-trigger"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={categoryOpen}
                      onClick={() => { setCategoryOpen((open) => !open); setAreaOpen(false); }}
                      className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-xl border border-outline-variant/70 bg-surface px-3.5 py-2.5 text-start text-sm font-semibold text-on-surface shadow-sm transition-colors hover:border-primary/50 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10"
                    >
                      <span className={categoryId ? '' : 'text-on-surface-variant'}>{categoryId ? bilingualText(lang, categories.find((item) => item.id === categoryId)?.name_en ?? '', categories.find((item) => item.id === categoryId)?.name_ur ?? '') : (lang === 'ur' ? 'شعبہ منتخب کریں' : 'Select a category')}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-primary transition-transform ${categoryOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {categoryOpen && (
                      <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-outline-variant bg-surface p-1.5 shadow-xl" role="listbox" aria-label={lang === 'ur' ? 'کیٹیگریز' : 'Categories'}>
                        <button type="button" role="option" aria-selected={!categoryId} onClick={() => { setCategoryId(''); setCategorySearch(''); setCategoryOpen(false); }} className="w-full rounded-lg px-3 py-2.5 text-start text-sm text-on-surface-variant hover:bg-surface-container-high">{lang === 'ur' ? 'شعبہ منتخب کریں' : 'Select a category'}</button>
                        {categories.filter((item) => { const query = categorySearch.trim().toLocaleLowerCase(); return !query || [item.name_en, item.name_ur, item.slug].filter(Boolean).join(' ').toLocaleLowerCase().includes(query); }).map((item) => (
                          <button key={item.id} type="button" role="option" aria-selected={categoryId === item.id} onClick={() => { setCategoryId(item.id); setCategorySearch(''); setCategoryOpen(false); }} className={`w-full rounded-lg px-3 py-2.5 text-start text-sm transition-colors hover:bg-primary/10 ${categoryId === item.id ? 'bg-primary/10 font-bold text-primary' : 'text-on-surface'}`}>{bilingualText(lang, item.name_en, item.name_ur)}</button>
                        ))}
                        {categories.filter((item) => { const query = categorySearch.trim().toLocaleLowerCase(); return !query || [item.name_en, item.name_ur, item.slug].filter(Boolean).join(' ').toLocaleLowerCase().includes(query); }).length === 0 && <p className="px-3 py-4 text-center text-xs text-on-surface-variant">{lang === 'ur' ? 'کوئی نتیجہ نہیں ملا' : 'No matching categories'}</p>}
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] leading-relaxed text-on-surface-variant">{lang === 'ur' ? 'فہرست میں سے اپنے کاروبار سے مطابقت رکھنے والا شعبہ منتخب کریں۔' : 'Select the category that best describes your business.'}</p>
                </section>

                <section className="min-w-0 space-y-3 rounded-2xl border border-outline-variant/50 bg-gradient-to-br from-secondary/5 via-surface-container-lowest to-surface-container-low p-3.5 shadow-sm sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-on-surface">{lang === 'ur' ? 'کاروبار کا علاقہ' : 'Business area'}</p>
                        <p className="text-[10px] text-on-surface-variant">{lang === 'ur' ? 'بازار یا محلہ منتخب کریں' : 'Choose market or neighborhood'}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-1 text-[10px] font-bold tabular-nums text-secondary">{areas.length}</span>
                  </div>
                  <Input
                    id="business-area-search"
                    aria-label={lang === 'ur' ? 'علاقہ تلاش کریں' : 'Find an area'}
                    value={areaSearch}
                    onChange={(e) => setAreaSearch(e.target.value)}
                    placeholder={lang === 'ur' ? 'اردو یا انگریزی میں تلاش کریں' : 'Search English or Urdu'}
                    autoComplete="off"
                    leftAdornment={<Search className="h-4 w-4" />}
                    className="min-h-[42px] rounded-xl border-outline-variant/60 bg-surface shadow-none focus:ring-4 focus:ring-primary/10"
                  />
                  <div className="relative">
                    <label className="mb-1.5 block text-xs font-semibold text-on-surface" htmlFor="business-area-trigger">
                      {lang === 'ur' ? 'علاقہ / بازار' : 'Area / Neighborhood'} <span className="text-error">*</span>
                    </label>
                    <button
                      id="business-area-trigger"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={areaOpen}
                      onClick={() => { setAreaOpen((open) => !open); setCategoryOpen(false); }}
                      className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-xl border border-outline-variant/70 bg-surface px-3.5 py-2.5 text-start text-sm font-semibold text-on-surface shadow-sm transition-colors hover:border-secondary/50 focus:border-secondary focus:outline-none focus:ring-4 focus:ring-secondary/10"
                    >
                      <span className={areaId ? '' : 'text-on-surface-variant'}>{areaId ? bilingualText(lang, areas.find((item) => item.id === areaId)?.name_en ?? '', areas.find((item) => item.id === areaId)?.name_ur ?? '') : (lang === 'ur' ? 'علاقہ منتخب کریں' : 'Select an area')}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${areaOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {areaOpen && (
                      <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-outline-variant bg-surface p-1.5 shadow-xl" role="listbox" aria-label={lang === 'ur' ? 'علاقے' : 'Areas'}>
                        <button type="button" role="option" aria-selected={!areaId} onClick={() => { setAreaId(''); setAreaSearch(''); setAreaOpen(false); }} className="w-full rounded-lg px-3 py-2.5 text-start text-sm text-on-surface-variant hover:bg-surface-container-high">{lang === 'ur' ? 'علاقہ منتخب کریں' : 'Select an area'}</button>
                        {areas.filter((item) => { const query = areaSearch.trim().toLocaleLowerCase(); return !query || [item.name_en, item.name_ur, item.slug].filter(Boolean).join(' ').toLocaleLowerCase().includes(query); }).map((item) => (
                          <button key={item.id} type="button" role="option" aria-selected={areaId === item.id} onClick={() => { setAreaId(item.id); setAreaSearch(''); setAreaOpen(false); }} className={`w-full rounded-lg px-3 py-2.5 text-start text-sm transition-colors hover:bg-secondary/10 ${areaId === item.id ? 'bg-secondary/10 font-bold text-secondary' : 'text-on-surface'}`}>{bilingualText(lang, item.name_en, item.name_ur)}</button>
                        ))}
                        {areas.filter((item) => { const query = areaSearch.trim().toLocaleLowerCase(); return !query || [item.name_en, item.name_ur, item.slug].filter(Boolean).join(' ').toLocaleLowerCase().includes(query); }).length === 0 && <p className="px-3 py-4 text-center text-xs text-on-surface-variant">{lang === 'ur' ? 'کوئی نتیجہ نہیں ملا' : 'No matching areas'}</p>}
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] leading-relaxed text-on-surface-variant">{lang === 'ur' ? 'اپنی دکان کا درست بازار یا محلہ منتخب کریں۔' : 'Choose the correct market or neighborhood for this business.'}</p>
                </section>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <Input
                  label={lang === 'ur' ? 'بنیادی فون نمبر' : 'Primary Phone Number'}
                  labelUr={lang === 'en' ? 'فون نمبر' : undefined}
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                />
                <div className="space-y-1.5">
                  <Input
                    label={lang === 'ur' ? 'واٹس ایپ نمبر (اختیاری)' : 'WhatsApp Number (optional)'}
                    dir="ltr"
                    value={sameAsPhone ? phone : whatsapp}
                    disabled={sameAsPhone}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0300-1234567"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsPhone}
                      onChange={(e) => setSameAsPhone(e.target.checked)}
                      className="w-3.5 h-3.5 accent-primary"
                    />
                    <span>{lang === 'ur' ? 'پرائمری فون نمبر جیسا ہی' : 'Same as primary phone number'}</span>
                  </label>
                </div>
              </div>

              <p className="text-xs text-on-surface-variant" role="note">
                {lang === 'ur'
                  ? 'اگر آپ کا مطلوبہ شعبہ یا علاقہ فہرست میں موجود نہیں تو کوئی غلط متبادل منتخب نہ کریں۔ ایڈمن کو واٹس ایپ پر درخواست دیں؛ اندراج شامل ہونے کے بعد واپس آ کر فارم جمع کروائیں۔'
                  : 'If your required category or area is not listed, do not choose an incorrect substitute. WhatsApp Admin to request it; return and submit after it has been added.'}
                {' '}<a className="font-bold underline" href="https://wa.me/923283212342" target="_blank" rel="noreferrer">WhatsApp Admin</a>
              </p>
              <Input
                label={lang === 'ur' ? 'دکان کا پتہ (انگریزی)' : 'Business Address (English)'}
                required
                maxLength={250}
                value={addressEn}
                onChange={(e) => setAddressEn(e.target.value)}
                placeholder={
                  lang === 'ur'
                    ? 'دکان نمبر، بازار / روڈ، نزد مشہور جگہ، صادق آباد'
                    : 'Shop #, Market / Road, Opposite Bank/Mosque, Sadiqabad'
                }
              />
              <Input label={lang === 'ur' ? 'پتہ (اردو — اختیاری)' : 'Address (Urdu — optional)'} dir="rtl" className="font-urdu" maxLength={250} value={addressUr} onChange={(e) => setAddressUr(e.target.value)} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label={lang === 'ur' ? 'قریبی مشہور جگہ (انگریزی)' : 'Nearby Landmark (English)'} maxLength={160} value={landmarkEn} onChange={(e) => setLandmarkEn(e.target.value)} />
                <Input label={lang === 'ur' ? 'قریبی مشہور جگہ (اردو)' : 'Nearby Landmark (Urdu)'} dir="rtl" className="font-urdu" maxLength={160} value={landmarkUr} onChange={(e) => setLandmarkUr(e.target.value)} />
              </div>
              <Input label={lang === 'ur' ? 'گوگل میپس لنک (اختیاری)' : 'Google Maps Location URL (optional)'} dir="ltr" maxLength={500} value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} placeholder="https://maps.google.com/..." />

              <div className="space-y-2">
                <span className="text-xs font-semibold text-on-surface block">
                  {lang === 'ur' ? 'دستیاب سہولیات (زیادہ سے زیادہ 2، اختیاری)' : 'Available Facilities (optional, up to 2)'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {QUICK_FACILITIES.map((fac) => {
                    const active = selectedFacilities.includes(fac.en);
                    return (
                      <button
                        key={fac.en}
                        type="button"
                        onClick={() => toggleFacility(fac.en)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-on-surface border-outline-variant/40'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {lang === 'ur' ? fac.ur : fac.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <section className="space-y-3 rounded-xl border border-outline-variant/40 p-3">
                <div>
                  <p className="text-xs font-bold text-on-surface">{lang === 'ur' ? 'روزانہ اوقاتِ کار (اختیاری)' : 'Daily Opening Hours (optional)'}</p>
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    {lang === 'ur' ? 'ایک بار کھلنے اور بند ہونے کا وقت درج کریں، پھر تمام دنوں پر لاگو کریں۔ ہر دن الگ بھی تبدیل کر سکتے ہیں۔' : 'Enter opening and closing times once, then apply them to every day. You can still customize each day below.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <Input id="all-days-opening-time" type="time" label={lang === 'ur' ? 'کھلنے کا وقت' : 'Opening time'} value={allOpeningHours.open} onChange={(e) => setAllOpeningHours((prev) => ({ ...prev, open: e.target.value }))} />
                  <Input id="all-days-closing-time" type="time" label={lang === 'ur' ? 'بند ہونے کا وقت' : 'Closing time'} value={allOpeningHours.close} onChange={(e) => setAllOpeningHours((prev) => ({ ...prev, close: e.target.value }))} />
                  <button id="apply-opening-hours-to-all" type="button" onClick={applyOpeningHoursToAll} disabled={!allOpeningHours.open || !allOpeningHours.close || allOpeningHours.open >= allOpeningHours.close} className="min-h-[42px] rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15 focus:outline-none focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50">
                    {lang === 'ur' ? 'سب دنوں پر لاگو کریں' : 'Apply to All'}
                  </button>
                </div>
                <div className="space-y-2">
                  {DAY_KEYS.map((day) => (
                    <div key={day.key} className="grid grid-cols-[minmax(64px,0.85fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-surface-container-low/60 p-2">
                      <span className="text-xs font-semibold text-on-surface-variant">{lang === 'ur' ? day.ur : day.en}</span>
                      <Input id={`${day.key}-opening-time`} type="time" aria-label={`${day.en} opening time`} value={openingHours[day.key].open} disabled={openingHours[day.key].off} onChange={(e) => setOpeningHours((prev) => ({ ...prev, [day.key]: { ...prev[day.key], open: e.target.value } }))} />
                      <Input id={`${day.key}-closing-time`} type="time" aria-label={`${day.en} closing time`} value={openingHours[day.key].close} disabled={openingHours[day.key].off} onChange={(e) => setOpeningHours((prev) => ({ ...prev, [day.key]: { ...prev[day.key], close: e.target.value } }))} />
                      <label className="inline-flex min-w-[42px] cursor-pointer items-center justify-center gap-1 text-[11px] font-semibold text-on-surface-variant">
                        <input id={`day-hours-off-${day.key}`} type="checkbox" aria-label={`${day.en} Off`} checked={openingHours[day.key].off} onChange={(e) => setOpeningHours((prev) => ({ ...prev, [day.key]: e.target.checked ? { open: '', close: '', off: true } : { ...prev[day.key], off: false } }))} className="h-3.5 w-3.5 accent-primary" />
                        <span>{lang === 'ur' ? 'بند' : 'Off'}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </section>

              <div className="space-y-1">
                <Textarea
                  label={lang === 'ur' ? 'خدمات اور مختصر تعارف (انگریزی)' : 'Services & Short Description (English)'}
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mention specialties, products, or home delivery..."
                />
                <p className="text-[11px] text-outline text-end tabular-nums">{description.length}/500 characters</p>
              </div>
              <div className="space-y-1">
                <Textarea
                  label={lang === 'ur' ? 'خدمات اور مختصر تعارف (اردو — اختیاری)' : 'Services & Short Description (Urdu — optional)'}
                  dir="rtl"
                  className="font-urdu"
                  rows={3}
                  maxLength={500}
                  value={descriptionUr}
                  onChange={(e) => setDescriptionUr(e.target.value)}
                  placeholder="اپنی دکان کی مصنوعات، خدمات یا ہوم ڈیلیوری کی تفصیل لکھیں..."
                />
                <p className="text-[11px] text-outline text-end tabular-nums" dir="rtl">{descriptionUr.length}/500 حروف</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={lang === 'ur' ? 'آپ کا نام (مالک / جمع کنندہ)' : 'Contact Name (Submitter / Owner)'}
                  maxLength={100}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Haji Muhammad Aslam"
                />
                <Input
                  label={lang === 'ur' ? 'آپ کا رابطہ نمبر (اختیاری)' : 'Contact Phone (optional)'}
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="0300-1234567"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label={lang === 'ur' ? 'کاروبار کے مالک کا نام' : 'Business Owner Name'} required maxLength={100} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
                <Input label={lang === 'ur' ? 'مالک کا Gmail' : 'Owner Gmail Address'} type="email" required maxLength={254} dir="ltr" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="name@gmail.com" />
              </div>
              {!isOwner && (
                <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">{lang === 'ur' ? 'اپنا Owner اکاؤنٹ بنائیں' : 'Create your Owner account'}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                      {lang === 'ur'
                        ? 'یہ پاس ورڈ محفوظ طریقے سے Supabase Auth میں محفوظ ہوگا۔ اکاؤنٹ Admin کی منظوری تک بند رہے گا۔ ای میل کی ملکیت خودکار طور پر تصدیق نہیں ہوگی؛ Admin آپ کی شناخت اور کاروبار سے تعلق کی تصدیق کرے گا۔'
                        : 'Your password is sent securely to account authentication and is never added to your business request. Your account stays inactive until Admin approval. Email ownership is not verified by email; Admin must verify your identity and authority.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label={lang === 'ur' ? 'پاس ورڈ' : 'Password'}
                      type={showOwnerPassword ? 'text' : 'password'} required minLength={8} maxLength={72}
                      autoComplete="new-password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)}
                      className="pe-11"
                      rightAdornment={<button type="button" onClick={() => setShowOwnerPassword((value) => !value)}
                        aria-label={showOwnerPassword ? 'Hide password' : 'Show password'} aria-pressed={showOwnerPassword}
                        className="rounded-md p-1.5 text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        {showOwnerPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>}
                    />
                    <Input label={lang === 'ur' ? 'پاس ورڈ دوبارہ درج کریں' : 'Confirm Password'}
                      type={showConfirmOwnerPassword ? 'text' : 'password'} required minLength={8} maxLength={72}
                      autoComplete="new-password" value={confirmOwnerPassword} onChange={(e) => setConfirmOwnerPassword(e.target.value)}
                      className="pe-11"
                      rightAdornment={<button type="button" onClick={() => setShowConfirmOwnerPassword((value) => !value)}
                        aria-label={showConfirmOwnerPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmOwnerPassword}
                        className="rounded-md p-1.5 text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        {showConfirmOwnerPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>}
                    />
                  </div>
                </div>
              )}
              <section className="space-y-3 rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">{lang === 'ur' ? 'کاروبار کی تصاویر' : 'Business images'}</h3>
                    <p className="mt-0.5 text-[11px] text-on-surface-variant">{lang === 'ur' ? 'لوگو اور کور تصویر شامل کریں تاکہ آپ کی لسٹنگ نمایاں نظر آئے۔' : 'Add a logo and cover image to make your listing stand out.'}</p>
                  </div>
                  <span className="rounded-full border border-outline-variant/60 bg-surface px-2.5 py-1 text-[10px] font-semibold text-on-surface-variant">{lang === 'ur' ? 'اختیاری' : 'Optional'}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ImageUploadCard
                    id="business-logo-upload"
                    title={lang === 'ur' ? 'لوگو / پروفائل تصویر' : 'Logo / Profile image'}
                    subtitle={lang === 'ur' ? 'مربع یا گول لوگو بہترین رہے گا۔' : 'A square logo works best for your profile.'}
                    file={logoFile}
                    onChange={setLogoFile}
                    lang={lang}
                  />
                  <ImageUploadCard
                    id="business-cover-upload"
                    title={lang === 'ur' ? 'کور / بینر تصویر' : 'Cover / Banner image'}
                    subtitle={lang === 'ur' ? 'اپنے کاروبار کی چوڑی تصویر منتخب کریں۔' : 'Choose a wide photo of your business.'}
                    file={coverFile}
                    onChange={setCoverFile}
                    lang={lang}
                  />
                </div>
                <p className="flex items-center gap-1.5 text-[10px] text-on-surface-variant">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {lang === 'ur' ? 'صرف JPG، PNG یا WebP · ہر تصویر زیادہ سے زیادہ 5 MB' : 'JPG, PNG or WebP only · maximum 5 MB per image'}
                </p>
              </section>

              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={hp}
                onChange={(e) => setHp(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <label className="flex items-start gap-3 rounded-xl border border-outline-variant/50 p-3 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary shrink-0"
                />
                <span>
                  {lang === 'ur'
                    ? 'میں تصدیق کرتا/کرتی ہوں کہ مجھے یہ کاروباری معلومات جمع کروانے کا اختیار ہے۔ میں سمجھتا/سمجھتی ہوں کہ صرف منظور شدہ کاروباری معلومات عوامی ڈائریکٹری میں دکھائی جائیں گی، جبکہ مالک کی معلومات نجی رہیں گی۔ میرا Owner اکاؤنٹ Admin کی جانب سے شناخت اور کاروبار سے تعلق کی تصدیق اور منظوری کے بعد فعال ہوگا۔'
                    : 'I confirm I am authorized to submit these business details. Only approved business information will appear publicly. My Owner account stays inactive until Admin independently verifies my identity and authority over this business and approves activation.'}
                </span>
              </label>

              <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-low p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-on-surface">{lang === 'ur' ? 'لسٹنگ کا پیش نظارہ' : 'Listing Preview'}</h3>
                  <span className="text-[10px] font-semibold text-on-surface-variant">{lang === 'ur' ? 'صرف پیش نظارہ — منظوری تک عوامی نہیں' : 'Preview only — not public until approved'}</span>
                </div>
                <p className="text-base font-bold text-on-surface">{nameEn.trim() || (lang === 'ur' ? 'کاروبار کا نام' : 'Business name')}</p>
                {nameUr.trim() && <p className="font-urdu text-sm text-on-surface-variant" dir="rtl">{nameUr.trim()}</p>}
                <p className="text-xs text-on-surface-variant">
                  {[categories.find((item) => item.id === categoryId), areas.find((item) => item.id === areaId)]
                    .filter(Boolean).map((item) => bilingualText(lang, item?.name_en, item?.name_ur)).join(' · ') || (lang === 'ur' ? 'شعبہ اور علاقہ منتخب کریں' : 'Choose a category and area')}
                </p>
                {phone.trim() && <p className="text-sm text-on-surface" dir="ltr">{phone.trim()}{(sameAsPhone ? phone : whatsapp).trim() ? ` · WhatsApp: ${(sameAsPhone ? phone : whatsapp).trim()}` : ''}</p>}
                {(addressEn.trim() || addressUr.trim()) && <p className="text-xs text-on-surface-variant">{bilingualText(lang, addressEn, addressUr)}</p>}
                {(landmarkEn.trim() || landmarkUr.trim()) && <p className="text-xs text-on-surface-variant">{lang === 'ur' ? 'قریبی جگہ: ' : 'Near: '}{bilingualText(lang, landmarkEn, landmarkUr)}</p>}
                {selectedFacilities.length > 0 && <p className="text-xs text-on-surface-variant">{selectedFacilities.map((value) => QUICK_FACILITIES.find((item) => item.en === value)?.[lang === 'ur' ? 'ur' : 'en'] ?? value).join(' · ')}</p>}
                {(description.trim() || descriptionUr.trim()) && <p className="text-xs text-on-surface-variant">{bilingualText(lang, description, descriptionUr)}</p>}
                {logoFile && <p className="text-[11px] text-on-surface-variant">{lang === 'ur' ? 'لوگو منتخب: ' : 'Logo selected: '}{logoFile.name}</p>}
                {coverFile && <p className="text-[11px] text-on-surface-variant">{lang === 'ur' ? 'کور تصویر منتخب: ' : 'Cover selected: '}{coverFile.name}</p>}
              </div>

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={submitting}
                leftIcon={<PlusCircle className="w-5 h-5" />}
              >
                {lang === 'ur' ? 'لسٹنگ کی درخواست جمع کروائیں' : 'Submit Listing Request'}
              </Button>
            </form>
          </Card>
        )}
      </Container>
    </AppShell>
  );
}
