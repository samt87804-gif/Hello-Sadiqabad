export type StorePaymentMethodKey = 'bank_transfer' | 'jazzcash' | 'easypaisa';

export interface StorePaymentMethodConfig {
  method: StorePaymentMethodKey;
  enabled: boolean;
  account_title: string;
  bank_name: string;
  account_number: string;
  iban: string;
  mobile_number: string;
}

export interface OwnerStoreSettingsConfig {
  business_id: string;
  cod_enabled: boolean;
  cod_delivery_fee_pkr: number;
  cod_minimum_order_pkr: number;
  delivery_area_ids: string[];
  payment_methods: StorePaymentMethodConfig[];
}

export const STORE_PAYMENT_METHOD_KEYS: StorePaymentMethodKey[] = [
  'bank_transfer',
  'jazzcash',
  'easypaisa',
];

export function createEmptyOwnerStoreSettings(businessId: string): OwnerStoreSettingsConfig {
  return {
    business_id: businessId,
    cod_enabled: false,
    cod_delivery_fee_pkr: 0,
    cod_minimum_order_pkr: 0,
    delivery_area_ids: [],
    payment_methods: STORE_PAYMENT_METHOD_KEYS.map((method) => ({
      method,
      enabled: false,
      account_title: '',
      bank_name: '',
      account_number: '',
      iban: '',
      mobile_number: '',
    })),
  };
}

export function normalizePakistaniStorePhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (/^03\d{9}$/.test(digits)) return '+92' + digits.slice(1);
  if (/^923\d{9}$/.test(digits)) return '+' + digits;
  if (/^3\d{9}$/.test(digits)) return '+92' + digits;
  return null;
}

export function validateOwnerStoreSettings(settings: OwnerStoreSettingsConfig): string | null {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(settings.business_id)) {
    return 'Select a valid business before saving store settings.';
  }
  if (!Number.isFinite(settings.cod_delivery_fee_pkr) ||
      settings.cod_delivery_fee_pkr < 0 || settings.cod_delivery_fee_pkr > 9999999.99 ||
      !Number.isFinite(settings.cod_minimum_order_pkr) ||
      settings.cod_minimum_order_pkr < 0 || settings.cod_minimum_order_pkr > 9999999.99) {
    return 'COD delivery fee and minimum order must be valid non-negative PKR amounts.';
  }
  if (settings.cod_enabled && settings.delivery_area_ids.length === 0) {
    return 'Select at least one delivery area before enabling COD.';
  }
  if (new Set(settings.delivery_area_ids).size !== settings.delivery_area_ids.length) {
    return 'Duplicate delivery areas are not allowed.';
  }
  if (settings.payment_methods.length !== STORE_PAYMENT_METHOD_KEYS.length ||
      new Set(settings.payment_methods.map((method) => method.method)).size !== STORE_PAYMENT_METHOD_KEYS.length ||
      STORE_PAYMENT_METHOD_KEYS.some((key) => !settings.payment_methods.some((method) => method.method === key))) {
    return 'All supported payment methods must be configured exactly once.';
  }

  for (const method of settings.payment_methods) {
    if (!method.enabled) continue;
    if (method.account_title.trim().length < 2 || method.account_title.trim().length > 120) {
      return 'Enter a valid account holder/title for every enabled payment method.';
    }
    if (method.method === 'bank_transfer') {
      if (method.bank_name.trim().length < 2 || method.bank_name.trim().length > 120 ||
          !/^[A-Za-z0-9 -]{5,64}$/.test(method.account_number.trim())) {
        return 'Enter a valid bank name and account number.';
      }
      const iban = method.iban.replace(/\s/g, '').toUpperCase();
      if (iban && !/^[A-Z]{2}[0-9A-Z]{13,32}$/.test(iban)) return 'Enter a valid IBAN or leave it blank.';
    } else if (!normalizePakistaniStorePhone(method.mobile_number)) {
      return 'Enter a valid Pakistani mobile number for JazzCash/Easypaisa.';
    }
  }
  return null;
}
