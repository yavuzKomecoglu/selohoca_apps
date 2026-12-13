/** Uygulama sürümü (package.json) ve derleme tarihi — derleme sırasında gömülür. */
export const APP_VERSION = __APP_VERSION__;
export const BUILD_DATE = new Date(__BUILD_DATE__);
export const BUILD_DATE_TEXT = BUILD_DATE.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
