export const SDK_JOB_DESCRIPTION_EN_MIN_LENGTH = 20;

export function getSdkJobDescriptionEnValidationError(value: string): string | null {
  return value.trim().length < SDK_JOB_DESCRIPTION_EN_MIN_LENGTH
    ? 'English job description kam az kam 20 characters ki honi chahiye.'
    : null;
}
