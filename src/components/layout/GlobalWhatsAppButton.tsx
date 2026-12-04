import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { fetchPublicSiteSettings } from '../../lib/api';
import { buildWhatsAppUrl, isValidPkMobile } from '../../lib/phone';

export function GlobalWhatsAppButton() {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicSiteSettings()
      .then((settings) => {
        const number = settings.contact_whatsapp?.trim() ?? '';
        if (active) {
          setHref(isValidPkMobile(number) ? buildWhatsAppUrl(number, 'Assalam-o-Alaikum, I need help with Hello Sadiqabad.') : null);
        }
      })
      .catch(() => {
        if (active) setHref(null);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!href || href === '#') return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact Hello Sadiqabad on WhatsApp"
      title="WhatsApp support"
      className="fixed end-4 bottom-24 md:bottom-5 z-[60] inline-flex min-h-12 items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-xl transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
      <span>WhatsApp</span>
    </a>
  );
}
