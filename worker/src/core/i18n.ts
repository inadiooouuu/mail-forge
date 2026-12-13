import i18next from 'i18next'
import en from '../const/i18n-en'
import zh from '../const/i18n-zh'

void i18next.init({
  fallbackLng: 'en',
  resources: {
    en: { translation: en },
    zh: { translation: zh }
  }
})

export const setLanguage = (acceptLanguage: string | undefined): void => {
  const lang = acceptLanguage?.split('-')[0]?.split(',')[0]?.trim() || 'en'
  void i18next.changeLanguage(lang)
}

export const t = (key: string, values?: Record<string, unknown>): string =>
  values ? i18next.t(key, values) : i18next.t(key)
