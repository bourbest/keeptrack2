export enum EProvince {
  AB = 'AB',
  BC = 'BC',
  MB = 'MB',
  NB = 'NB',
  NL = 'NL',
  NS = 'NS',
  NT = 'NT',
  NU = 'NU',
  ON = 'ON',
  PE = 'PE',
  QC = 'QC',
  SK = 'SK',
  YT = 'YT',
}

export interface Example {
  id: number
  firstName: string
  lastName: string
  email: string
  phone: string
  address: string
  city: string
  province: EProvince
  postalCode: string
  createdOn: string
}

export type ExampleListEntry = Example & { fullName: string }
