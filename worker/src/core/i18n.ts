import i18next from 'i18next'
import en from '../const/i18n-en'

void i18next.init({
  fallbackLng: 'en',
  lng: 'en',
  resources: {
    en: { translation: en }
  }
})

export const setLanguage = (_acceptLanguage: string | undefined): void => {
  void i18next.changeLanguage('en')
}

export const t = (key: string, values?: Record<string, unknown>): string =>
  values ? i18next.t(key, values) : i18next.t(key)
