export type ContactLocale = 'lo' | 'en';

const DIRECT_EMAIL = 'vanhnasook@gmail.com';

const CONTACT_ERROR_MESSAGES: Record<string, { lo: string; en: string }> = {
  SERVICE_UNAVAILABLE: {
    lo: `ຂໍ້ຄວາມຂອງທ່ານຍັງບໍ່ໄດ້ຖືກສົ່ງ: ລະບົບສົ່ງອີເມວເທິງເຊີບເວີນີ້ຍັງບໍ່ທັນໄດ້ຕັ້ງຄ່າ. ກະລຸນາສົ່ງອີເມວໂດຍກົງຫາ ${DIRECT_EMAIL}`,
    en: `Your message was NOT sent: email delivery is not configured on this server yet. Please email ${DIRECT_EMAIL} directly.`,
  },
  TOO_MANY_REQUESTS: {
    lo: 'ທ່ານໄດ້ສົ່ງຄຳຮ້ອງຖີ່ເກີນໄປ. ກະລຸນາລໍຖ້າປະມານ 1 ນາທີ ແລ້ວລອງໃໝ່.',
    en: 'Too many requests. Please wait about a minute and try again.',
  },
  BAD_GATEWAY: {
    lo: `ຜູ້ໃຫ້ບໍລິການອີເມວປະຕິເສດຄຳຮ້ອງ, ຂໍ້ຄວາມຂອງທ່ານຍັງບໍ່ໄດ້ຖືກສົ່ງ. ກະລຸນາລອງໃໝ່ ຫຼື ສົ່ງອີເມວໂດຍກົງຫາ ${DIRECT_EMAIL}`,
    en: `The email provider rejected the request, so your message was not sent. Please retry or email ${DIRECT_EMAIL} directly.`,
  },
  INTERNAL_SERVER_ERROR: {
    lo: `ຍັງບໍ່ສາມາດເຊື່ອມຕໍ່ລະບົບອີເມວໄດ້, ຂໍ້ຄວາມຂອງທ່ານຍັງບໍ່ໄດ້ຖືກສົ່ງ. ກະລຸນາສົ່ງອີເມວໂດຍກົງຫາ ${DIRECT_EMAIL}`,
    en: `Unable to reach the email service, so your message was not sent. Please email ${DIRECT_EMAIL} directly.`,
  },
  FORBIDDEN: {
    lo: 'ຄຳຮ້ອງຖືກປະຕິເສດດ້ວຍເຫດຜົນດ້ານຄວາມປອດໄພ. ກະລຸນາໂຫຼດໜ້າເວັບໃໝ່ ແລ້ວລອງອີກຄັ້ງ.',
    en: 'The request was blocked for security reasons. Please reload the page and try again.',
  },
};

const FALLBACK_MESSAGE = {
  lo: `ບໍ່ສາມາດສົ່ງຂໍ້ຄວາມໄດ້ຊົ່ວຄາວ. ກະລຸນາສົ່ງອີເມວໂດຍກົງຫາ ${DIRECT_EMAIL}`,
  en: `Unable to send right now. Please email ${DIRECT_EMAIL} directly.`,
};

/**
 * Maps an Astro Action error code to a localized, honest status message.
 * Lao visitors always get Lao text; English visitors get the localized text, falling back to the server message.
 */
export function describeContactError(
  code: string | undefined,
  serverMessage: string | undefined,
  locale: ContactLocale
): string {
  const known = code ? CONTACT_ERROR_MESSAGES[code] : undefined;
  if (known) {
    return known[locale];
  }
  if (locale === 'en' && serverMessage?.trim()) {
    return serverMessage.trim();
  }
  return FALLBACK_MESSAGE[locale];
}
