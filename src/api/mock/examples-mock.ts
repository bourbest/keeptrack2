import { EProvince, type Example } from '@src/types/example'

// Fictitious people generated from fixed lists, so the list is stable across reloads.
const FIRST_NAMES = ['Alice', 'Bruno', 'Chloé', 'David', 'Émilie', 'Félix', 'Gabrielle', 'Hugo', 'Inès', 'Jules']
const LAST_NAMES = ['Tremblay', 'Gagnon', 'Roy', 'Côté', 'Bouchard', 'Gauthier', 'Morin', 'Lavoie', 'Fortin', 'Gagné']
const CITIES: [string, EProvince, string][] = [
  ['Montréal', EProvince.QC, 'H2X 1Y4'],
  ['Québec', EProvince.QC, 'G1R 4P5'],
  ['Sherbrooke', EProvince.QC, 'J1H 5N4'],
  ['Ottawa', EProvince.ON, 'K1P 5J2'],
  ['Toronto', EProvince.ON, 'M5V 2T6'],
  ['Moncton', EProvince.NB, 'E1C 4B7'],
  ['Calgary', EProvince.AB, 'T2P 1J9'],
  ['Vancouver', EProvince.BC, 'V6B 4Y8'],
]
const EXAMPLE_COUNT = 137

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const examplesMock: Example[] = Array.from({ length: EXAMPLE_COUNT }, (_, index) => {
  const firstName = FIRST_NAMES[index % FIRST_NAMES.length]
  const lastName = LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length]
  const [city, province, postalCode] = CITIES[index % CITIES.length]
  const createdOn = new Date(Date.UTC(2024, 0, 1) + index * 2.5 * 86_400_000).toISOString().slice(0, 10)
  return {
    id: index + 1,
    firstName,
    lastName,
    email: `${normalize(firstName)}.${normalize(lastName)}${index + 1}@example.com`,
    phone: `514555${String(1000 + index).padStart(4, '0')}`,
    address: `${100 + index * 7} rue Principale`,
    city,
    province,
    postalCode,
    createdOn,
  }
})

export const matchesSearch = (example: Example, searchTerm: string): boolean => {
  const term = normalize(searchTerm.trim())
  if (!term) return true
  return [example.firstName, example.lastName, example.email, example.city].some((value) => normalize(value).includes(term))
}
