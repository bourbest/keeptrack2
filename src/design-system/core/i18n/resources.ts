import enumFR from '../locales/fr/enum.json'
import globalFr from '../locales/fr/global.json'
import validationFR from '../locales/fr/validation.json'

interface Resources {
  enum: typeof enumFR
  validation: typeof validationFR
  global: typeof globalFr
}

export default Resources
