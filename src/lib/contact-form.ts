import { actions, isInputError } from 'astro:actions';
import { SITE } from '../data/site';
import { describeContactError } from './contact-messages';
import { PROJECT_TYPE_LABELS, type ProjectType } from './contact-schema';
import type { Locale } from './i18n';

export interface ContactFormElements {
  formId: string;
  statusId: string;
  submitBtnId: string;
  submitLabelId: string;
  nameInputId: string;
  emailInputId: string;
  messageInputId: string;
  successStatusClass?: string;
  errorStatusClass?: string;
}

const DEFAULT_ELEMENTS: ContactFormElements = {
  formId: 'story-contact-form',
  statusId: 'contact-status',
  submitBtnId: 'contact-submit-btn',
  submitLabelId: 'contact-submit-label',
  nameInputId: 'contact-name',
  emailInputId: 'contact-email',
  messageInputId: 'contact-message',
  successStatusClass:
    'rounded-xl border border-espresso bg-marigold/30 text-espresso px-4 py-3 text-sm font-medium',
  errorStatusClass:
    'rounded-xl border border-vermilion bg-vermilion/10 text-vermilion-ink px-4 py-3 text-sm font-semibold',
};

/**
 * Binds client validation, Astro Actions submission (/_actions/contact),
 * and honest localized status reporting to a contact form.
 */
export function initContactForm(
  getLocale: () => Locale,
  onSuccess?: () => void,
  overrides: Partial<ContactFormElements> = {}
): void {
  const ids = { ...DEFAULT_ELEMENTS, ...overrides };
  const form = document.getElementById(ids.formId) as HTMLFormElement | null;
  const statusEl = document.getElementById(ids.statusId);
  const submitBtn = document.getElementById(ids.submitBtnId) as HTMLButtonElement | null;
  const submitLabel = document.getElementById(ids.submitLabelId);
  if (!form || !statusEl || !submitBtn || !submitLabel) return;

  const idleLabelLo = submitLabel.dataset.lo ?? 'ສົ່ງຂໍ້ມູນຕິດຕໍ່ ↗';
  const idleLabelEn = submitLabel.dataset.en ?? 'Send inquiry ↗';

  const setStatus = (tone: 'success' | 'error', text: string) => {
    statusEl.hidden = false;
    statusEl.textContent = text;
    statusEl.dataset.tone = tone;
    if (tone === 'success' && ids.successStatusClass) {
      statusEl.className = ids.successStatusClass;
    } else if (tone === 'error' && ids.errorStatusClass) {
      statusEl.className = ids.errorStatusClass;
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const locale = getLocale();

    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const message = String(formData.get('message') ?? '').trim();

    if (name.length < 2) {
      setStatus(
        'error',
        locale === 'lo'
          ? 'ກະລຸນາລະບຸຊື່ ຫຼື ຊື່ອົງກອນຢ່າງໜ້ອຍ 2 ຕົວອັກສອນ.'
          : 'Please enter your name or organization (at least 2 characters).'
      );
      document.getElementById(ids.nameInputId)?.focus();
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus(
        'error',
        locale === 'lo'
          ? 'ກະລຸນາລະບຸທີ່ຢູ່ອີເມວໃຫ້ຖືກຕ້ອງ.'
          : 'Please enter a valid email address.'
      );
      document.getElementById(ids.emailInputId)?.focus();
      return;
    }

    if (message.length < 10) {
      setStatus(
        'error',
        locale === 'lo'
          ? 'ກະລຸນາລະບຸລາຍລະອຽດໂຄງການຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ.'
          : 'Please share at least 10 characters about your project.'
      );
      document.getElementById(ids.messageInputId)?.focus();
      return;
    }

    const isStaticPages =
      typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_STATIC_PAGES === 'true';

    if (isStaticPages) {
      if (String(formData.get('website') ?? '').trim()) return;
      const rawType = String(formData.get('projectType') ?? 'other') as ProjectType;
      const typeLabels = PROJECT_TYPE_LABELS[rawType] ?? PROJECT_TYPE_LABELS.other;
      const typeLabel = locale === 'lo' ? typeLabels.lo : typeLabels.en;
      const brief = [
        `Hello Vanhnasook (${typeLabel})`,
        `Name: ${name}`,
        `Email: ${email}`,
        `Brief: ${message}`,
      ].join('\n');
      const waUrl = `${SITE.contact.whatsappHref}?text=${encodeURIComponent(brief)}`;
      setStatus(
        'success',
        locale === 'lo'
          ? 'ກຳລັງເປີດ WhatsApp ພ້ອມລາຍລະອຽດໂຄງການຂອງທ່ານ — ຫຼື ສາມາດສົ່ງອີເມວໂດຍກົງຫາ vanhnasook@gmail.com'
          : 'Opening WhatsApp with your project inquiry — or email vanhnasook@gmail.com directly.'
      );
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      form.reset();
      onSuccess?.();
      return;
    }

    submitBtn.disabled = true;
    submitLabel.textContent = locale === 'lo' ? 'ກຳລັງສົ່ງຂໍ້ມູນ…' : 'Sending inquiry…';
    statusEl.hidden = true;

    try {
      const { data, error } = await actions.contact(formData);

      if (error) {
        if (isInputError(error)) {
          const firstFieldError = Object.values(error.fields).flat()[0];
          setStatus(
            'error',
            firstFieldError ??
              (locale === 'lo'
                ? 'ຂໍ້ມູນບາງຊ່ອງບໍ່ຖືກຕ້ອງ ກະລຸນາກວດຄືນ.'
                : 'Some form fields need attention. Please check and try again.')
          );
        } else {
          setStatus('error', describeContactError(error.code, error.message, locale));
        }
        return;
      }

      if (data?.ok) {
        setStatus('success', locale === 'lo' ? data.messageLo : data.messageEn);
        form.reset();
        onSuccess?.();
      }
    } catch {
      setStatus(
        'error',
        locale === 'lo'
          ? 'ເກີດຂໍ້ຜິດພາດໃນການເຊື່ອມຕໍ່ ກະລຸນາລອງໃໝ່ ຫຼື ສົ່ງອີເມວທີ່ vanhnasook@gmail.com'
          : 'Network error. Please retry or email vanhnasook@gmail.com directly.'
      );
    } finally {
      submitBtn.disabled = false;
      const latestLocale = getLocale();
      submitLabel.textContent = latestLocale === 'lo' ? idleLabelLo : idleLabelEn;
    }
  });
}
