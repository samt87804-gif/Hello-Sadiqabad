import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageCircle,
  Phone,
  Share2,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildTelUrl, buildWhatsAppUrl } from '../../lib/phone';
import { ImageWithFallback } from './ImageWithFallback';

export function StarRating({
  rating,
  count,
  interactive = false,
  onChange,
  size = 'sm',
}: {
  rating: number | null;
  count?: number;
  interactive?: boolean;
  onChange?: (val: number) => void;
  size?: 'sm' | 'md';
}) {
  const val = rating ?? 0;
  const starDim = size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  if (interactive && onChange) {
    return (
      <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${n} stars`}
            className="p-1 cursor-pointer hover:scale-110 transition-transform"
          >
            <Star
              className={`${starDim} ${
                n <= val
                  ? 'fill-secondary-container text-secondary-container'
                  : 'text-outline-variant'
              }`}
            />
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 tabular-nums">
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-extrabold">
        <Star className="w-3.5 h-3.5 fill-current" />
        <span>{val > 0 ? val.toFixed(1) : 'New'}</span>
      </span>
      {typeof count === 'number' && (
        <span className="text-xs text-on-surface-variant">({count})</span>
      )}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-outline-variant/40 pb-2">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isActive
                ? 'bg-primary text-on-primary shadow-xs'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`ms-1.5 px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                  isActive ? 'bg-white/20 text-on-primary' : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 pt-4">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="min-h-[40px] px-3 rounded-xl border border-outline-variant/60 text-xs font-semibold disabled:opacity-40 cursor-pointer flex items-center gap-1"
      >
        <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> Prev
      </button>
      <span className="text-xs font-semibold text-on-surface-variant tabular-nums px-2">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="min-h-[40px] px-3 rounded-xl border border-outline-variant/60 text-xs font-semibold disabled:opacity-40 cursor-pointer flex items-center gap-1"
      >
        Next <ChevronRight className="w-4 h-4 rtl:rotate-180" />
      </button>
    </div>
  );
}

export function Lightbox({
  images, index, onClose, onIndexChange, title, phone, whatsapp, onShare,
}: {
  images: string[]; index: number | null; onClose: () => void; onIndexChange: (next: number) => void;
  title?: string; phone?: string; whatsapp?: string | null; onShare?: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { setZoomed(false); }, [index]);
  useEffect(() => {
    if (index === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [index]);
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndexChange((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndexChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, onClose, onIndexChange]);
  if (index === null || !images[index]) return null;
  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) return;
    touchStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  };
  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current; touchStartRef.current = null;
    if (!start || zoomed || images.length < 2 || event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    onIndexChange(dx < 0 ? (index + 1) % images.length : (index - 1 + images.length) % images.length);
  };
  return (
    <div className="fixed inset-0 z-[70] h-[100dvh] bg-black/95 flex flex-col gap-3 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:px-5 text-white" role="dialog" aria-modal="true" aria-label="Photo gallery viewer" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="shrink-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1"><p className="truncate text-sm sm:text-base font-bold" title={title}>{title || 'Photo Gallery'}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-white/75 tabular-nums"><span>Photo {index + 1} of {images.length}</span><span className="font-urdu" dir="rtl">تصویر {index + 1} از {images.length}</span><span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider"><BadgeCheck className="w-3 h-3" /> Verified Store Photo</span></div>
          </div>
          <button type="button" aria-label="Close photo viewer / بند کریں" title="Close photo viewer" onClick={onClose} className="min-h-11 min-w-11 shrink-0 px-3 rounded-full bg-white text-black shadow-lg ring-2 ring-white/40 inline-flex items-center justify-center gap-1.5 hover:bg-white/90 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"><X className="w-5 h-5 shrink-0" /><span className="text-xs font-extrabold whitespace-nowrap">Close / بند کریں</span></button>
        </div>
        <div className="flex items-center justify-end gap-2">
          <button type="button" aria-label={zoomed ? 'Reset zoom' : 'Zoom in'} title={zoomed ? 'Reset zoom' : 'Zoom in'} onClick={() => setZoomed((v) => !v)} className="min-h-11 min-w-11 rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25">{zoomed ? <ZoomOut className="w-5 h-5" /> : <ZoomIn className="w-5 h-5" />}</button>
          <a href={images[index]} target="_blank" rel="noopener noreferrer" download aria-label="Open or download full image" title="Download photo" className="min-h-11 min-w-11 rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25"><Download className="w-5 h-5" /></a>
          {onShare && <button type="button" aria-label="Share business" title="Share business" onClick={onShare} className="min-h-11 min-w-11 rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25"><Share2 className="w-5 h-5" /></button>}
        </div>
      </div>
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden touch-pan-y" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onTouchCancel={() => { touchStartRef.current = null; }}>
        {images.length > 1 && <button type="button" aria-label="Previous photo" onClick={() => onIndexChange((index - 1 + images.length) % images.length)} className="absolute start-1 sm:start-2 z-10 min-h-10 min-w-10 sm:min-h-11 sm:min-w-11 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 shadow-lg"><ChevronLeft className="w-6 h-6 rtl:rotate-180" /></button>}
        <button type="button" aria-label={zoomed ? 'Reset photo zoom' : 'Zoom photo'} onClick={() => setZoomed((v) => !v)} className="h-full max-h-full max-w-[calc(100%-5.5rem)] sm:max-w-[calc(100%-7rem)] flex items-center justify-center cursor-zoom-in">
          <ImageWithFallback src={images[index]} alt={'Gallery photo ' + (index + 1) + ' of ' + (title || 'business')} className={'max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl transition-transform duration-200 ' + (zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100')} fit="contain" fallbackLabel="Photo unavailable" />
        </button>
        <span className="pointer-events-none absolute bottom-2 sm:bottom-3 max-w-[85%] px-3 py-1 rounded-full bg-black/65 backdrop-blur-xs text-[10px] sm:text-[11px] text-center text-white/90">{zoomed ? 'Tap photo to reset zoom' : 'Swipe left or right to change photo · Tap photo to zoom'}</span>
        {images.length > 1 && <button type="button" aria-label="Next photo" onClick={() => onIndexChange((index + 1) % images.length)} className="absolute end-1 sm:end-2 z-10 min-h-10 min-w-10 sm:min-h-11 sm:min-w-11 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 shadow-lg"><ChevronRight className="w-6 h-6 rtl:rotate-180" /></button>}
      </div>
      <div className="shrink-0 space-y-2 max-w-3xl mx-auto w-full">
        {images.length > 1 && <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-mandatory py-1 px-1">{images.map((url, idx) => <button key={url + '-' + idx} type="button" aria-label={'View photo ' + (idx + 1)} aria-current={idx === index ? 'true' : undefined} onClick={() => onIndexChange(idx)} className={'w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 snap-center border-2 transition-all ' + (idx === index ? 'border-emerald-300 ring-2 ring-emerald-300/40' : 'border-white/20 opacity-70 hover:opacity-100')}><ImageWithFallback src={url} alt={'Gallery thumbnail ' + (idx + 1)} className="w-full h-full" /></button>)}</div>}
        {phone && <div className="grid grid-cols-2 gap-2 pt-1"><a href={buildTelUrl(phone)} className="min-h-11 px-3 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"><Phone className="w-4 h-4" /> Call Store</a>{whatsapp ? <a href={buildWhatsAppUrl(whatsapp, title ? 'Assalam o Alaikum! Regarding ' + title : undefined)} target="_blank" rel="noopener noreferrer" className="min-h-11 px-3 rounded-xl bg-whatsapp text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"><MessageCircle className="w-4 h-4" /> WhatsApp</a> : <span className="min-h-11 rounded-xl bg-white/10 text-white/65 text-xs font-semibold flex items-center justify-center">Business contact</span>}</div>}
      </div>
    </div>
  );
}

/**
 * Renders safe structured markdown (headings, bullet lists, bold) as React elements
 * with zero raw HTML injection.
 */
export function MarkdownSafe({ content }: { content: string }) {
  const lines = content.split('\n');

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((p, idx) =>
      p.startsWith('**') && p.endsWith('**') ? (
        <strong key={idx} className="font-bold text-on-surface">
          {p.slice(2, -2)}
        </strong>
      ) : (
        <React.Fragment key={idx}>{p}</React.Fragment>
      )
    );
  };

  return (
    <div className="space-y-2.5 text-sm text-on-surface-variant leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-base font-bold text-on-surface pt-2">
              {renderInline(line.slice(4))}
            </h3>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-lg font-bold text-on-surface pt-3">
              {renderInline(line.slice(3))}
            </h2>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 ps-2">
              <span className="text-primary font-bold mt-0.5">•</span>
              <span>{renderInline(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
