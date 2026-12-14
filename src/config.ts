/**
 * REPLACE every example.com value with your own before publishing. The Play Store
 * build refuses to run while any of them remain (see .github/workflows/android.yml).
 */
export const PRIVACY_URL = 'https://example.com/privacy';
export const TERMS_URL = 'https://example.com/terms';
/** The public web page where someone can ask for account deletion without the app. */
export const DELETE_ACCOUNT_URL = 'https://example.com/delete-account';
export const SUPPORT_EMAIL = 'support@example.com';

export const isPlaceholder = (value: string) => value.includes('example.com');
