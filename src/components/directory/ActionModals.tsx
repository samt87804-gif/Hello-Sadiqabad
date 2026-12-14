import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Contact,
  Copy,
  Download,
  Eye,
  EyeOff,
  Facebook,
  MessageCircle,
  MessageSquare,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import type { BusinessPublicView } from '../../types/directory';
import type { SubmissionType } from '../../types/database';
import {
  submitPublicInquiry,
  submitPublicReview,
  submitPublicSuggestion,
  trackBusinessEvent,
} from '../../lib/api';
import { bilingualText, buildBusinessVCard } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { normalizePkPhone } from '../../lib/phone';
import { compressImageFile } from '../../lib/imageCompression';
import { getSupabaseClient } from '../../lib/supabase';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/FormFields';
import { Modal } from '../ui/Modal';
import { StarRating } from '../ui/DataDisplay';
import { useToast } from '../ui/Toast';

async function isRetryableEdgeFunctionFailure(error: unknown): Promise<boolean> {
  if (!error || typeof error !== 'object') return false;
  if ('name' in error && /FunctionsFetchError|FunctionsRelayError|AbortError|TypeError/.test(String((error as { name?: unknown }).name))) {
    return true;
  }
  if (!('context' in error)) return false;
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response) || context.status < 500) return false;
  const body = await context.clone().json().catch(() => null) as { retryable?: unknown } | null;
  return body?.retryable === true;
}

const INQUIRY_CHIPS = [
  { en: 'What are your timings today?', ur: 'آج آپ کے کھلنے اور بند ہونے کے اوقات کیا ہیں؟' },
  { en: 'Is home delivery available?', ur: 'کیا ہوم ڈیلیوری دستیاب ہے؟' },
  { en: 'Please share latest price & stock.', ur: 'براہ کرم تازہ ترین قیمت اور دستیابی بتائیں۔' },
  { en: 'Want to book an appointment.', ur: 'ملاقات / اپائنٹمنٹ کا وقت طے کرنا ہے۔' },
];

const STAR_LABELS: Record<number, { en: string; ur: string }> = {
  1: { en: 'Poor', ur: 'ناقص' },
  2: { en: 'Fair', ur: 'مناسب' },
  3: { en: 'Good', ur: 'اچھا' },
  4: { en: 'Very Good', ur: 'بہت اچھا' },
  5: { en: 'Excellent', ur: 'شاندار' },
};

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

export function SendInquiryModal({
  open,
  onClose,
  business,
}: {
  open: boolean;
  onClose: () => void;
  business: Pick<BusinessPublicView, 'id' | 'name_en' | 'name_ur'>;
}) {
  const { showToast } = useToast();
  const { lang } = useI18n();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const normPhone = normalizePkPhone(phone);
    const cleanMsg = message.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم اپنا درست نام درج کریں (کم از کم 2 حروف)۔'
          : 'Please enter your name (2 to 80 characters).',
        'error'
      );
      return;
    }
    if (!normPhone || normPhone.length < 10) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم درست پاکستانی موبائل یا فون نمبر درج کریں۔'
          : 'Please enter a valid Pakistani phone number.',
        'error'
      );
      return;
    }
    if (cleanMsg.length < 5 || cleanMsg.length > 1000) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم کم از کم 5 حروف پر مشتمل پیغام لکھیں۔'
          : 'Please enter a message (5 to 1,000 characters).',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicInquiry({
        business_id: business.id,
        name: cleanName,
        phone: phone.trim(),
        message: cleanMsg,
        website_hp: hp,
      });
      if (!res.ok) {
        showToast(
          res.error ?? (lang === 'ur' ? 'پیغام بھیجنے میں خرابی آئی۔' : 'Failed to send inquiry.'),
          'error'
        );
        return;
      }
      showToast(
        lang === 'ur'
          ? 'آپ کا پیغام کاروبار کے ان باکس میں محفوظ کر لیا گیا ہے۔'
          : 'Inquiry sent to the business inbox!',
        'success'
      );
      setName('');
      setPhone('');
      setMessage('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const bizTitle = bilingualText(lang, business.name_en, business.name_ur);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lang === 'ur' ? `${bizTitle} کو پیغام بھیجیں` : `Send Inquiry to ${bizTitle}`}
      titleUr={lang === 'en' ? 'کاروبار کو براہ راست پیغام بھیجیں' : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={lang === 'ur' ? 'آپ کا نام' : 'Your Name'}
          labelUr={lang === 'en' ? 'آپ کا نام' : undefined}
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={lang === 'ur' ? 'مثلاً محمد عثمان' : 'e.g. Muhammad Usman'}
        />
        <Input
          label={lang === 'ur' ? 'موبائل نمبر' : 'Mobile Phone'}
          labelUr={lang === 'en' ? 'موبائل نمبر' : undefined}
          required
          dir="ltr"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0300-1234567"
        />
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-on-surface-variant block">
            {lang === 'ur' ? 'تیز پیغام ٹیمپلیٹس (اختیاری):' : 'Quick message templates (optional):'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {INQUIRY_CHIPS.map((chip) => {
              const chipText = lang === 'ur' ? chip.ur : chip.en;
              return (
                <button
                  key={chip.en}
                  type="button"
                  onClick={() =>
                    setMessage((prev) => {
                      if (prev.includes(chipText)) return prev;
                      return prev.trim() ? `${prev.trim()} ${chipText}` : chipText;
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-primary-fixed text-xs font-medium text-on-surface transition-colors cursor-pointer"
                >
                  + {chipText}
                </button>
              );
            })}
          </div>
        </div>
        <Textarea
          label={lang === 'ur' ? 'آپ کا پیغام / ضرورت' : 'Your Message / Requirement'}
          labelUr={lang === 'en' ? 'آپ کا پیغام' : undefined}
          required
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            lang === 'ur'
              ? 'قیمت، سٹاک کی دستیابی، وقت یا ہوم ڈیلیوری کے بارے میں پوچھیں...'
              : 'Ask about price, stock availability, appointment time, or home delivery...'
          }
        />
        {/* Honeypot anti-spam */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose}>
            {lang === 'ur' ? 'منسوخ' : 'Cancel'}
          </Button>
          <Button type="submit" loading={submitting}>
            {lang === 'ur' ? 'پیغام بھیجیں' : 'Send Inquiry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function WriteReviewModal({
  open,
  onClose,
  business,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  business: BusinessPublicView;
  onSubmitted?: () => void;
}) {
  const { showToast } = useToast();
  const { lang } = useI18n();
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanAuthor = author.trim();
    const cleanComment = comment.trim();

    if (cleanAuthor.length < 2 || cleanAuthor.length > 80) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم اپنا نام درج کریں (کم از کم 2 حروف)۔'
          : 'Please enter your name (2 to 80 characters).',
        'error'
      );
      return;
    }
    if (cleanComment.length < 6 || cleanComment.length > 1000) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم کم از کم 6 حروف پر مشتمل تبصرہ لکھیں۔'
          : 'Please enter a review comment (at least 6 characters).',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicReview({
        business_id: business.id,
        author_name: cleanAuthor,
        rating,
        comment: cleanComment,
        website_hp: hp,
      });
      if (!res.ok) {
        showToast(
          res.error ?? (lang === 'ur' ? 'رائے جمع نہیں ہو سکی۔' : 'Could not submit review.'),
          'error'
        );
        return;
      }
      showToast(
        lang === 'ur'
          ? 'شکریہ! آپ کا تبصرہ ماڈریشن کے لیے جمع ہو گیا ہے۔'
          : 'Thank you! Your review has been submitted for moderation.',
        'success'
      );
      setAuthor('');
      setComment('');
      setRating(5);
      onSubmitted?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const starInfo = STAR_LABELS[rating] ?? STAR_LABELS[3];
  const bizTitle = bilingualText(lang, business.name_en, business.name_ur);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lang === 'ur' ? `${bizTitle} پر رائے دیں` : `Review ${bizTitle}`}
      titleUr={lang === 'en' ? 'اپنا تجربہ اور رائے درج کریں' : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface">
              {lang === 'ur' ? 'آپ کی درجہ بندی *' : 'Your Rating *'}
            </span>
            <span className="text-xs font-bold text-primary">
              {lang === 'ur' ? starInfo.ur : starInfo.en}
            </span>
          </div>
          <StarRating rating={rating} interactive onChange={setRating} size="md" />
        </div>
        <Input
          label={lang === 'ur' ? 'آپ کا نام' : 'Your Name'}
          labelUr={lang === 'en' ? 'آپ کا نام' : undefined}
          required
          maxLength={80}
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder={lang === 'ur' ? 'مثلاً طارق عباس' : 'e.g. Tariq Abbas'}
        />
        <Textarea
          label={lang === 'ur' ? 'تبصرہ' : 'Review Comment'}
          labelUr={lang === 'en' ? 'تبصرہ' : undefined}
          required
          rows={4}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={
            lang === 'ur'
              ? 'سروس کے معیار، قیمتوں یا عملے کے رویے کے بارے میں لکھیں...'
              : 'Share service quality, prices, or staff behavior...'
          }
        />
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose}>
            {lang === 'ur' ? 'منسوخ' : 'Cancel'}
          </Button>
          <Button type="submit" loading={submitting}>
            {lang === 'ur' ? 'تبصرہ جمع کروائیں' : 'Submit Review'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SuggestCorrectionModal({
  open,
  onClose,
  business,
  initialReason = 'Phone number changed',
}: {
  open: boolean;
  onClose: () => void;
  business: BusinessPublicView;
  initialReason?: string;
}) {
  const { showToast } = useToast();
  const { lang } = useI18n();
  const [reason, setReason] = useState(initialReason);
  const [newPhone, setNewPhone] = useState('');
  const [details, setDetails] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason(initialReason);
    }
  }, [open, initialReason]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanDetails = details.trim();
    const cleanNewPhone = newPhone.trim();

    if (cleanDetails.length < 6 && !cleanNewPhone) {
      showToast(
        lang === 'ur'
          ? 'براہ کرم کم از کم 6 حروف کی تفصیل یا نیا فون نمبر درج کریں۔'
          : 'Please describe the correction (at least 6 characters) or enter a corrected phone number.',
        'error'
      );
      return;
    }

    if (cleanNewPhone && normalizePkPhone(cleanNewPhone).length < 10) {
      showToast(
        lang === 'ur'
          ? 'نیا درج کردہ پاکستانی فون نمبر درست نہیں ہے۔'
          : 'Please enter a valid Pakistani phone number.',
        'error'
      );
      return;
    }

    if (contactPhone.trim() && normalizePkPhone(contactPhone).length < 10) {
      showToast(
        lang === 'ur'
          ? 'آپ کا رابطہ نمبر درست پاکستانی نمبر نہیں ہے۔'
          : 'Your phone number does not appear to be a valid Pakistani number.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      let subType: SubmissionType = 'correction';
      if (reason === 'Broken image / photo') subType = 'broken_image';
      else if (reason === 'Phone number changed') subType = 'phone_suggestion';
      else if (reason === 'Business permanently closed' || reason === 'Duplicate or spam listing') {
        subType = 'report';
      }

      const res = await submitPublicSuggestion({
        type: subType,
        business_id: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(business.id)
          ? business.id
          : null,
        payload: {
          business_slug: business.slug,
          business_name: business.name_en,
          reason,
          phone_primary: cleanNewPhone || undefined,
          details: cleanDetails,
        },
        contact_name: contactName.trim(),
        contact_phone: contactPhone.trim(),
        website_hp: hp,
      });
      if (!res.ok) {
        showToast(
          res.error ?? (lang === 'ur' ? 'رپورٹ جمع نہیں ہو سکی۔' : 'Submission failed.'),
          'error'
        );
        return;
      }
      showToast(
        lang === 'ur'
          ? 'تصحیح کی درخواست موصول ہو گئی ہے اور ماڈریشن قطار میں شامل کر دی گئی ہے۔'
          : 'Correction submitted! Our moderation team will review it.',
        'success'
      );
      setNewPhone('');
      setDetails('');
      setContactName('');
      setContactPhone('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lang === 'ur' ? 'تصحیح یا غلطی کی اطلاع دیں' : 'Suggest Edit or Report Issue'}
      titleUr={lang === 'en' ? 'تصحیح یا غلطی کی اطلاع دیں' : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          label={lang === 'ur' ? 'مسئلے کی قسم' : 'Issue Type'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="Phone number changed">
            {lang === 'ur' ? 'فون نمبر تبدیل ہو گیا ہے' : 'Phone number changed'}
          </option>
          <option value="Address / location wrong">
            {lang === 'ur' ? 'پتہ یا لوکیشن غلط ہے' : 'Address / location wrong'}
          </option>
          <option value="Opening hours wrong">
            {lang === 'ur' ? 'اوقات کار غلط ہیں' : 'Opening hours wrong'}
          </option>
          <option value="Business permanently closed">
            {lang === 'ur' ? 'کاروبار مستقل بند ہو چکا ہے' : 'Business permanently closed'}
          </option>
          <option value="Duplicate or spam listing">
            {lang === 'ur' ? 'ڈپلیکیٹ یا غلط اندراج' : 'Duplicate or spam listing'}
          </option>
          <option value="Broken image / photo">
            {lang === 'ur' ? 'تصویر خراب ہے یا کھل نہیں رہی' : 'Broken image / photo'}
          </option>
        </Select>
        <Input
          label={lang === 'ur' ? 'درست فون نمبر (اگر دستیاب ہو)' : 'Correct Phone Number (if applicable)'}
          dir="ltr"
          value={newPhone}
          onChange={(e) => setNewPhone(e.target.value)}
          placeholder="0300-XXXXXXX"
        />
        <Textarea
          label={lang === 'ur' ? 'تفصیلات' : 'Details'}
          required
          rows={3}
          maxLength={600}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={
            lang === 'ur'
              ? 'ماڈریٹرز کے لیے درست معلومات درج کریں...'
              : 'Provide accurate details for our moderators...'
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label={lang === 'ur' ? 'آپ کا نام (اختیاری)' : 'Your Name (optional)'}
            maxLength={80}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
          <Input
            label={lang === 'ur' ? 'آپ کا فون نمبر (اختیاری)' : 'Your Phone (optional)'}
            dir="ltr"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </div>
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose}>
            {lang === 'ur' ? 'منسوخ' : 'Cancel'}
          </Button>
          <Button type="submit" loading={submitting}>
            {lang === 'ur' ? 'تصحیح بھیجیں' : 'Submit Correction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ClaimBusinessModal({
  open,
  onClose,
  business,
}: {
  open: boolean;
  onClose: () => void;
  business: Pick<BusinessPublicView, 'id' | 'name_en' | 'name_ur'>;
}) {
  const { showToast } = useToast();
  const { lang } = useI18n();
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [claimSubmissionKey, setClaimSubmissionKey] = useState(() => crypto.randomUUID());
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const previewRef = useRef<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submissionConfirmed, setSubmissionConfirmed] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const resetForm = () => {
    setOwnerName('');
    setOwnerPhone('');
    setOwnerEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSubmissionConfirmed(false);
    setAlreadySubmitted(false);
    setClaimSubmissionKey(crypto.randomUUID());
    setProfilePhoto(null);
    setHp('');
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPhotoPreview('');
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const closeModal = () => {
    resetForm();
    onClose();
  };

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 900, quality: 0.86, maxInputBytes: 15 * 1024 * 1024, maxOutputBytes: 8 * 1024 * 1024,
      });
      if (compressed.file.type !== 'image/webp' || compressed.compressedBytes >= compressed.originalBytes) {
        throw new Error('Photo compress nahi ho saki. Doosri image select karein.');
      }
      const nextPreview = URL.createObjectURL(compressed.file);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = nextPreview;
      setPhotoPreview(nextPreview);
      setProfilePhoto(compressed.file);
    } catch (error) {
      setProfilePhoto(null);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
      setPhotoPreview('');
      if (photoInputRef.current) photoInputRef.current.value = '';
      showToast(error instanceof Error ? error.message : 'Profile photo process nahi ho saki.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const client = getSupabaseClient();
    if (!client) {
      showToast(lang === 'ur' ? 'درخواست بھیجنے کے لیے انٹرنیٹ دستیاب ہونا ضروری ہے۔' : 'Connect to the internet before submitting your claim.', 'error');
      return;
    }

    const cleanOwner = ownerName.trim();
    const cleanEmail = ownerEmail.trim().toLowerCase();
    const normalizedPhone = normalizePkPhone(ownerPhone);
    if (cleanOwner.length < 2 || cleanOwner.length > 120) {
      showToast(lang === 'ur' ? 'براہ کرم اپنا درست پورا نام درج کریں۔' : 'Please enter your full name (2 to 120 characters).', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      showToast(lang === 'ur' ? 'درست ای میل ایڈریس درج کریں۔' : 'Please enter a valid email address.', 'error');
      return;
    }
    if (!normalizedPhone || normalizedPhone.replace(/\D/g, '').length < 10) {
      showToast(lang === 'ur' ? 'درست پاکستانی فون نمبر درج کریں۔' : 'Please enter a valid Pakistani phone number.', 'error');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      showToast(lang === 'ur' ? 'پاس ورڈ کم از کم 8 اور زیادہ سے زیادہ 72 حروف کا ہونا چاہیے۔' : 'Password must be between 8 and 72 characters.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast(lang === 'ur' ? 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔' : 'Password and confirm password do not match.', 'error');
      return;
    }
    if (!profilePhoto) {
      showToast(lang === 'ur' ? 'اپنی پروفائل تصویر منتخب کریں۔' : 'Please select your profile photo.', 'error');
      return;
    }

    setSubmitting(true);
    let cleanupCapability: string | null = null;
    let submissionStarted = false;
    try {
      const authorizePhotoUpload = () => client.functions.invoke('create-owner-registration-photo-upload', {
        body: { business_id: business.id, mime_type: profilePhoto.type, file_size_bytes: profilePhoto.size },
      });
      let { data: authorization, error: authorizationError } = await authorizePhotoUpload();
      if (authorizationError && await isRetryableEdgeFunctionFailure(authorizationError)) {
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        ({ data: authorization, error: authorizationError } = await authorizePhotoUpload());
      }
      const r2 = authorization?.data?.r2;
      if (authorizationError || authorization?.ok !== true || typeof r2?.path !== 'string' ||
          typeof r2?.capability !== 'string' || typeof r2?.cleanup_capability !== 'string' ||
          r2.upload_url !== '/api/media/upload') {
        throw new Error(authorization?.error || (authorizationError
          ? await edgeFunctionErrorMessage(authorizationError, 'Secure profile photo upload could not be prepared.')
          : 'Secure profile photo upload could not be prepared.'));
      }
      cleanupCapability = r2.cleanup_capability;
      const uploadResponse = await fetch(r2.upload_url, {
        method: 'POST',
        headers: { 'Content-Type': profilePhoto.type, 'X-Media-Capability': r2.capability },
        body: profilePhoto,
      });
      const uploadResult = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== r2.path) {
        throw new Error(uploadResult?.error || 'Profile photo could not be uploaded to private storage.');
      }

      submissionStarted = true;
      cleanupCapability = null; // Once submission starts, only the server may decide whether the uploaded photo is orphaned.
      const claimBody = {
        claim_submission_key: claimSubmissionKey,
        business_id: business.id,
        full_name: cleanOwner,
        phone: normalizedPhone,
        email: cleanEmail,
        password,
        profile_photo_path: r2.path,
        website_hp: hp,
      };
      const submitClaim = () => client.functions.invoke('submit-owner-business-claim', { body: claimBody });
      let claimResult = await submitClaim();
      const isTransientFunctionError = (value: unknown) => Boolean(value && typeof value === 'object' &&
        'name' in value && /FunctionsFetchError|FunctionsRelayError|AbortError|TypeError/.test(String((value as { name?: unknown }).name)));
      if (claimResult.error && isTransientFunctionError(claimResult.error)) {
        // Reuse the same uploaded object and idempotency key when the server response is uncertain.
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        claimResult = await submitClaim();
      } else if (claimResult.error && await isRetryableEdgeFunctionFailure(claimResult.error)) {
        // A confirmed retryable server failure rolls back the Auth user and private photo.
        // Re-authorize/re-upload a fresh private photo, but keep the same claim idempotency key.
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        const { data: retryAuthorization, error: retryAuthorizationError } = await authorizePhotoUpload();
        const retryR2 = retryAuthorization?.data?.r2;
        cleanupCapability = typeof retryR2?.cleanup_capability === 'string' ? retryR2.cleanup_capability : null;
        submissionStarted = false;
        if (retryAuthorizationError || retryAuthorization?.ok !== true || typeof retryR2?.path !== 'string' ||
            typeof retryR2?.capability !== 'string' || typeof retryR2?.cleanup_capability !== 'string' ||
            retryR2.upload_url !== '/api/media/upload') {
          throw new Error(retryAuthorization?.error || (retryAuthorizationError
            ? await edgeFunctionErrorMessage(retryAuthorizationError, 'Secure profile photo retry could not be prepared.')
            : 'Secure profile photo retry could not be prepared.'));
        }
        const retryUploadResponse = await fetch(retryR2.upload_url, {
          method: 'POST',
          headers: { 'Content-Type': profilePhoto.type, 'X-Media-Capability': retryR2.capability },
          body: profilePhoto,
        });
        const retryUploadResult = await retryUploadResponse.json().catch(() => null);
        if (!retryUploadResponse.ok || retryUploadResult?.ok !== true || retryUploadResult?.data?.object_key !== retryR2.path) {
          throw new Error(retryUploadResult?.error || 'Profile photo could not be re-uploaded for a safe retry.');
        }
        claimBody.profile_photo_path = retryR2.path;
        submissionStarted = true;
        cleanupCapability = null;
        claimResult = await submitClaim();
      }
      const { data, error } = claimResult;
      if (error || data?.ok !== true) {
        throw new Error(data?.error || (error
          ? await edgeFunctionErrorMessage(error, 'Ownership request could not be submitted. Retry safely using this same form.')
          : 'Ownership request could not be submitted.'));
      }
      cleanupCapability = null;
      setAlreadySubmitted(Boolean(data?.already_submitted));
      setSubmissionConfirmed(true);
      setPassword('');
      setConfirmPassword('');
      setProfilePhoto(null);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
      setPhotoPreview('');
    } catch (error) {
      let cleanupFailed = false;
      if (cleanupCapability && !submissionStarted) {
        try {
          const cleanup = await fetch('/api/media/ops', {
            method: 'POST', headers: { 'X-Media-Capability': cleanupCapability },
          });
          cleanupFailed = !cleanup.ok;
        } catch { cleanupFailed = true; }
      }
      const rawMessage = error instanceof Error ? error.message : 'Could not submit ownership request.';
      const uncertain = submissionStarted && /FunctionsFetchError|FunctionsRelayError|Failed to send a request|fetch failed/i.test(
        error && typeof error === 'object' && 'name' in error ? String((error as { name?: unknown }).name) + ' ' + rawMessage : rawMessage
      );
      const message = uncertain
        ? 'Server se response confirm nahi ho saka. Request Admin tak pohanch chuki ho sakti hai. Isi form se dobara submit karna safe hai; duplicate request create nahi hogi.'
        : rawMessage;
      showToast(cleanupFailed
        ? message + ' Temporary photo cleanup could not be confirmed; Admin support se rabta karein.'
        : message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const bizTitle = bilingualText(lang, business.name_en, business.name_ur);

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title={lang === 'ur' ? `${bizTitle} کی ملکیت حاصل کرنے کی درخواست` : `Claim Ownership: ${bizTitle}`}
      titleUr={lang === 'en' ? 'اس کاروبار کی ملکیت حاصل کرنے کی درخواست' : undefined}
      maxWidthClass="max-w-2xl"
      mobileSheet
    >
      {submissionConfirmed ? (
        <div role="status" className="space-y-4 py-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Check className="h-9 w-9" aria-hidden="true" />
          </span>
          <h3 className="text-xl font-extrabold text-on-surface">
            {lang === 'ur' ? 'درخواست کامیابی سے جمع ہو گئی' : 'Request submitted successfully'}
          </h3>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {alreadySubmitted
              ? (lang === 'ur'
                ? 'اس ای میل سے درخواست پہلے ہی ایڈمن کے پاس موجود تھی۔ کوئی ڈپلیکیٹ درخواست نہیں بنائی گئی۔ اگر پرانی درخواست کی تصویر غائب ہو تو ایڈمن سے اسے Reject کروا کر دوبارہ جمع کروائیں۔'
                : 'A matching request was already in the Admin queue. No duplicate request was created. If its photo is missing, ask Admin to reject the old request before submitting again.')
              : (lang === 'ur'
                ? 'آپ کی درخواست اور پروفائل تصویر ایڈمن کو موصول ہو گئی ہے۔ منظوری کے بعد اسی ای میل اور پاس ورڈ سے لاگ اِن کریں۔'
                : 'Your request and profile photo have been received by Admin. After approval, sign in with the same email and password.')}
          </p>
          <div className="rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
            {lang === 'ur' ? 'آپ اس صفحے کو بند کر سکتے ہیں۔' : 'You can safely close this confirmation page.'}
          </div>
          <Button className="w-full sm:w-auto" onClick={closeModal}>
            {lang === 'ur' ? 'مکمل' : 'Done'}
          </Button>
        </div>
      ) : (
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-primary-fixed/40 text-on-primary-fixed text-xs flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <span>
            {lang === 'ur'
              ? 'ایڈمن آپ کا نام، فون، ای میل، تصویر اور کاروبار سے تعلق چیک کرے گا۔ منظوری تک اکاؤنٹ بند رہے گا۔ ای میل کی الگ تصدیق نہیں بھیجی جائے گی؛ ایڈمن شناخت کی تصدیق کرے گا۔'
              : 'Admin will review your details, photo and authority over this business. Your account stays inactive until approval. No email verification is sent; Admin must verify your identity.'}
          </span>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label={lang === 'ur' ? 'پورا نام' : 'Full Name'}
            required minLength={2} maxLength={120} autoComplete="name"
            value={ownerName} onChange={(e) => setOwnerName(e.target.value)}
          />
          <Input
            label={lang === 'ur' ? 'فون نمبر' : 'Phone Number'}
            required type="tel" minLength={5} maxLength={30} dir="ltr" autoComplete="tel"
            value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)}
            placeholder="0300-1234567"
          />
          <div className="sm:col-span-2">
            <Input
              label={lang === 'ur' ? 'ای میل ایڈریس' : 'Email Address'}
              required type="email" maxLength={254} dir="ltr" autoComplete="email"
              value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label className="block text-sm font-semibold text-on-surface">
              {lang === 'ur' ? 'پروفائل تصویر' : 'Profile Photo'} <span className="text-error">*</span>
            </label>
            <input
              type="file" required accept="image/jpeg,image/png,image/webp,image/avif"
              ref={photoInputRef}
              onChange={(e) => { void handlePhotoChange(e.target.files?.[0]); }}
              className="block w-full text-sm text-on-surface-variant file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-primary"
            />
            {photoPreview && (
              <img src={photoPreview} alt={lang === 'ur' ? 'پروفائل تصویر کا پیش منظر' : 'Profile photo preview'} className="h-24 w-24 rounded-full object-cover border border-outline-variant/40" />
            )}
            <p className="text-[11px] text-on-surface-variant">
              {lang === 'ur' ? 'تصویر خودکار طور پر WebP میں compress ہوگی اور صرف ایڈمن دیکھ سکے گا۔' : 'Photo is resized and compressed to WebP before upload. It remains private for Admin review.'}
            </p>
          </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="claim-owner-password" className="block text-xs font-semibold text-on-surface">
              {lang === 'ur' ? 'پاس ورڈ' : 'Password'} <span className="text-error">*</span>
            </label>
            <div className="relative">
              <input
                id="claim-owner-password" required type={showPassword ? 'text' : 'password'}
                minLength={8} maxLength={72} autoComplete="new-password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-surface-container-lowest border border-outline-variant/70 focus:border-primary pe-12 ps-3.5 py-2.5 text-sm text-on-surface"
              />
              <button
                type="button" onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? (lang === 'ur' ? 'پاس ورڈ چھپائیں' : 'Hide password') : (lang === 'ur' ? 'پاس ورڈ دکھائیں' : 'Show password')}
                aria-pressed={showPassword}
                className="absolute inset-y-0 end-2 inline-flex items-center justify-center w-9 text-on-surface-variant hover:text-primary"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="claim-owner-confirm-password" className="block text-xs font-semibold text-on-surface">
              {lang === 'ur' ? 'پاس ورڈ دوبارہ درج کریں' : 'Confirm Password'} <span className="text-error">*</span>
            </label>
            <div className="relative">
              <input
                id="claim-owner-confirm-password" required type={showConfirmPassword ? 'text' : 'password'}
                minLength={8} maxLength={72} autoComplete="new-password"
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-surface-container-lowest border border-outline-variant/70 focus:border-primary pe-12 ps-3.5 py-2.5 text-sm text-on-surface"
              />
              <button
                type="button" onClick={() => setShowConfirmPassword((value) => !value)}
                aria-label={showConfirmPassword ? (lang === 'ur' ? 'تصدیقی پاس ورڈ چھپائیں' : 'Hide confirm password') : (lang === 'ur' ? 'تصدیقی پاس ورڈ دکھائیں' : 'Show confirm password')}
                aria-pressed={showConfirmPassword}
                className="absolute inset-y-0 end-2 inline-flex items-center justify-center w-9 text-on-surface-variant hover:text-primary"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          </div>
          <input
            type="text" tabIndex={-1} autoComplete="off" value={hp}
            onChange={(e) => setHp(e.target.value)} className="hidden" aria-hidden="true"
          />
          <div className="grid grid-cols-1 sm:flex sm:justify-end gap-2 pt-2">
            <Button className="w-full sm:w-auto" variant="outline" type="button" onClick={closeModal}>
              {lang === 'ur' ? 'منسوخ' : 'Cancel'}
            </Button>
            <Button className="w-full sm:w-auto" type="submit" loading={submitting}>
              {lang === 'ur' ? 'درخواست ایڈمن کو بھیجیں' : 'Send Ownership Request'}
            </Button>
          </div>
        </form>
      </div>
      )}
    </Modal>
  );
}

export function QrCodeModal({
  open,
  onClose,
  business,
}: {
  open: boolean;
  onClose: () => void;
  business: BusinessPublicView;
}) {
  const { lang } = useI18n();
  const [dataUrl, setDataUrl] = useState<string>('');
  const url = `${window.location.origin}/business/${business.slug}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(url, {
      width: 280,
      margin: 2,
      color: { dark: '#006948', light: '#ffffff' },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [open, url]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 820;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const fallback = document.createElement('a');
        fallback.href = dataUrl;
        fallback.download = `${business.slug}-qr.png`;
        fallback.click();
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#006948';
      ctx.fillRect(0, 0, canvas.width, 130);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HELLO SADIQABAD', canvas.width / 2, 56);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#d1fae5';
      ctx.fillText('Sadiqabad Local Business Directory', canvas.width / 2, 92);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(business.name_en.slice(0, 34), canvas.width / 2, 190);
      ctx.fillStyle = '#475569';
      ctx.font = '20px sans-serif';
      ctx.fillText(business.area?.name_en || 'Sadiqabad', canvas.width / 2, 226);

      ctx.drawImage(img, 140, 260, 360, 360);

      ctx.fillStyle = '#006948';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`Call: ${business.phone_primary}`, canvas.width / 2, 675);
      ctx.fillStyle = '#64748b';
      ctx.font = '16px sans-serif';
      ctx.fillText('Scan QR to open profile, timings & WhatsApp', canvas.width / 2, 725);
      ctx.fillText(url.slice(0, 56), canvas.width / 2, 760);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${business.slug}-poster-qr.png`;
      a.click();
    };
    img.src = dataUrl;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lang === 'ur' ? 'دکان کا کیو آر پوسٹر' : 'Business QR Poster'}
      titleUr={lang === 'en' ? 'دکان کا کیو آر پوسٹر' : undefined}
    >
      <div className="flex flex-col items-center text-center gap-4">
        <div className="w-full max-w-xs rounded-2xl overflow-hidden border border-outline-variant/40 bg-white shadow-sm">
          <div className="bg-primary text-white py-2.5 px-3">
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-90">
              {lang === 'ur' ? 'ہیلو صادق آباد ڈائریکٹری' : 'Hello Sadiqabad Directory'}
            </p>
            <h4 className="font-bold text-sm truncate mt-0.5">
              {bilingualText(lang, business.name_en, business.name_ur)}
            </h4>
          </div>
          <div className="p-4 flex flex-col items-center">
            {dataUrl ? (
              <img src={dataUrl} alt={`QR code for ${business.name_en}`} className="w-48 h-48" />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-xs text-muted">
                {lang === 'ur' ? 'کیو آر کوڈ تیار ہو رہا ہے…' : 'Generating QR…'}
              </div>
            )}
            <p className="text-xs font-bold text-primary mt-2" dir="ltr">
              {business.phone_primary}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5 break-all" dir="ltr">
              {url}
            </p>
          </div>
        </div>
        <Button onClick={handleDownload} leftIcon={<Download className="w-4 h-4" />} fullWidth>
          {lang === 'ur' ? 'کیو آر پوسٹر ڈاؤن لوڈ کریں (PNG)' : 'Download QR Poster PNG'}
        </Button>
      </div>
    </Modal>
  );
}

export function ShareSheet({
  open, onClose, business,
}: { open: boolean; onClose: () => void; business: BusinessPublicView }) {
  const { showToast } = useToast();
  const { lang } = useI18n();
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + '/business/' + business.slug;
  const shareText = business.name_en + ' (' + business.phone_primary + ') — Hello Sadiqabad Directory: ' + url;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url); setCopied(true); trackBusinessEvent(business.id, 'share');
      showToast(lang === 'ur' ? 'لنک کاپی ہو گیا!' : 'Link copied to clipboard!', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(lang === 'ur' ? 'کاپی نہیں ہو سکا۔ لنک دستی طور پر منتخب کریں۔' : 'Copy failed. Select the URL manually.', 'error');
    }
  };
  const downloadVCard = () => {
    const vcf = buildBusinessVCard(business, window.location.origin);
    const blobUrl = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard;charset=utf-8' }));
    const a = document.createElement('a'); a.href = blobUrl; a.download = business.slug + '.vcf'; a.click(); URL.revokeObjectURL(blobUrl);
    trackBusinessEvent(business.id, 'share');
    showToast(lang === 'ur' ? 'کانٹیکٹ کارڈ (.vcf) ڈاؤن لوڈ ہو گیا!' : 'Contact card (.vcf) saved!', 'success');
  };
  const nativeShare = async () => {
    if (!navigator.share) return;
    try { await navigator.share({ title: business.name_en, text: shareText, url }); trackBusinessEvent(business.id, 'share'); onClose(); }
    catch { /* user cancelled */ }
  };
  return (
    <Modal open={open} onClose={onClose} mobileSheet maxWidthClass="max-w-md"
      title={lang === 'ur' ? 'کاروبار شیئر کریں' : 'Share Business'}
      titleUr={lang === 'en' ? 'کاروبار شیئر کریں' : undefined}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-surface-container-low p-3">
          <div className="w-11 h-11 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Share2 className="w-5 h-5" /></div>
          <div className="min-w-0 flex-1"><p className="text-sm font-bold text-on-surface truncate">{business.name_en}</p><p className="text-xs text-on-surface-variant" dir="ltr">{business.phone_primary}</p><p className="text-[11px] text-on-surface-variant">Hello Sadiqabad Business Profile</p></div>
        </div>
        <section className="rounded-2xl border border-outline-variant/50 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-on-surface">{lang === 'ur' ? 'پروفائل لنک' : 'Business profile link'}</p>
            <button type="button" onClick={copyLink} className="min-h-10 shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-on-primary">{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? (lang === 'ur' ? 'کاپی ہو گیا' : 'Copied') : (lang === 'ur' ? 'کاپی کریں' : 'Copy link')}</button>
          </div>
          <p className="rounded-xl bg-surface-container-low px-3 py-2.5 text-xs leading-relaxed text-on-surface-variant break-all" dir="ltr">{url}</p>
        </section>
        <div className="grid grid-cols-2 gap-2.5">
          <a href={'https://wa.me/?text=' + encodeURIComponent(shareText)} target="_blank" rel="noopener noreferrer" onClick={() => trackBusinessEvent(business.id, 'share')} className="min-h-[60px] rounded-2xl bg-whatsapp px-3 py-3 text-white flex items-center gap-2.5 hover:brightness-95 active:scale-[0.98]"><span className="w-10 h-10 shrink-0 rounded-xl bg-white/15 flex items-center justify-center"><MessageCircle className="w-5 h-5" /></span><span className="min-w-0"><span className="block text-sm font-bold">{lang === 'ur' ? 'واٹس ایپ' : 'WhatsApp'}</span><span className="block text-[10px] text-white/80">{lang === 'ur' ? 'دوستوں کو بھیجیں' : 'Send to contacts'}</span></span></a>
          <a href={'sms:?body=' + encodeURIComponent(shareText)} onClick={() => trackBusinessEvent(business.id, 'share')} className="min-h-[60px] rounded-2xl bg-primary-fixed px-3 py-3 text-on-primary-fixed flex items-center gap-2.5 hover:brightness-95 active:scale-[0.98]"><span className="w-10 h-10 shrink-0 rounded-xl bg-black/5 flex items-center justify-center"><MessageSquare className="w-5 h-5" /></span><span className="min-w-0"><span className="block text-sm font-bold">{lang === 'ur' ? 'ایس ایم ایس' : 'Text message'}</span><span className="block text-[10px] opacity-70">{lang === 'ur' ? 'پیغام کے ذریعے' : 'Send by SMS'}</span></span></a>
          <a href={'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)} target="_blank" rel="noopener noreferrer" onClick={() => trackBusinessEvent(business.id, 'share')} className="min-h-[60px] rounded-2xl bg-[#1877F2] px-3 py-3 text-white flex items-center gap-2.5 hover:brightness-95 active:scale-[0.98]"><span className="w-10 h-10 shrink-0 rounded-xl bg-white/15 flex items-center justify-center"><Facebook className="w-5 h-5" /></span><span className="min-w-0"><span className="block text-sm font-bold">{lang === 'ur' ? 'فیس بک' : 'Facebook'}</span><span className="block text-[10px] text-white/80">{lang === 'ur' ? 'پروفائل شیئر کریں' : 'Share profile'}</span></span></a>
          <button type="button" onClick={downloadVCard} className="min-h-[60px] rounded-2xl bg-secondary-fixed px-3 py-3 text-on-secondary-fixed flex items-center gap-2.5 hover:brightness-95 active:scale-[0.98]"><span className="w-10 h-10 shrink-0 rounded-xl bg-black/5 flex items-center justify-center"><Contact className="w-5 h-5" /></span><span className="min-w-0 text-start"><span className="block text-sm font-bold">{lang === 'ur' ? 'کانٹیکٹ محفوظ' : 'Save contact'}</span><span className="block text-[10px] opacity-70">.vcf</span></span></button>
        </div>
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && <Button variant="primary" fullWidth onClick={nativeShare} leftIcon={<Share2 className="w-4 h-4" />}>{lang === 'ur' ? 'موبائل شیئر مینو کھولیں' : 'More sharing options'}</Button>}
      </div>
    </Modal>
  );
}
