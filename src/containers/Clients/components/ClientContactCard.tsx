import { Card, CardContent, Grid, Link, Typography } from '@mui/material'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { Client, PhoneNumber } from '@src/types/client'
import { today, toDateOnly } from '@src/types/date-only'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { getAge } from '../client-view'
import { useClientChoiceLabel } from '../useClientChoiceLabel'

const Info = ({ label, children }: { label: string; children: ReactNode }) => (
  <Grid size={{ xs: 12, sm: 6 }}>
    <Typography variant="subtitle2" color="text.secondary">
      {label}
    </Typography>
    <Typography component="div" sx={{ overflowWrap: 'anywhere' }}>
      {children}
    </Typography>
  </Grid>
)

/** Age, contact details and address of a client file; an empty value reads "N/A". */
const ClientContactCard = ({ client }: { client: Client }) => {
  const { t } = useTranslation()
  const formatDay = useFormatDay()
  const choiceLabel = useClientChoiceLabel()
  const { values, acceptPublipostageModifiedOn } = client
  const notAvailable = t('common.notAvailable')
  const { civicNumber, streetName, app, city, postalCode } = values.address
  const street = [civicNumber, streetName].filter(Boolean).join(' ')
  const addressLines = [
    [street, app && t('formEngine.address.appShort', { app })].filter(Boolean).join(', '),
    [city, postalCode].filter(Boolean).join(' '),
  ].filter(Boolean)
  const age = values.birthDate && getAge(values.birthDate, today())

  const phone = (fieldId: string, { value, messageOption }: PhoneNumber) =>
    value ? (
      <>
        {value}
        {messageOption && (
          <Typography variant="body2" color="text.secondary">
            {choiceLabel(`${fieldId}.messageOption`, messageOption)}
          </Typography>
        )}
      </>
    ) : (
      notAvailable
    )

  return (
    <Card>
      <CardContent>
        <Typography variant="h3" sx={{ mb: 2 }}>
          {t('clients.view.contact')}
        </Typography>
        <Grid container spacing={2}>
          <Info label={t('clients.view.birthDate')}>
            {!values.birthDate
              ? notAvailable
              : age === null
                ? formatDay(values.birthDate)
                : t('clients.view.ageAndBirthDate', { count: age, date: formatDay(values.birthDate) })}
          </Info>
          <Info label={t('clients.view.gender')}>{choiceLabel('gender', values.gender) || notAvailable}</Info>
          <Info label={t('clients.view.pronoun')}>{choiceLabel('pronoun', values.pronoun) || notAvailable}</Info>
          <Info label={t('clients.view.email')}>
            {values.email ? <Link href={`mailto:${values.email}`}>{values.email}</Link> : notAvailable}
          </Info>
          <Info label={t('clients.view.publipostage')}>
            {values.acceptPublipostage ? t('common.yes') : t('common.no')}
            {acceptPublipostageModifiedOn && (
              <Typography variant="body2" color="text.secondary">
                {t('clients.view.publipostageSince', { date: formatDay(toDateOnly(acceptPublipostageModifiedOn)) })}
              </Typography>
            )}
          </Info>
          <Info label={t('clients.view.mainPhone')}>{phone('mainPhoneNumber', values.mainPhoneNumber)}</Info>
          <Info label={t('clients.view.alternatePhone')}>
            {phone('alternatePhoneNumber', values.alternatePhoneNumber)}
          </Info>
          <Info label={t('clients.view.origin')}>{choiceLabel('originId', values.originId) || notAvailable}</Info>
          <Info label={t('clients.view.address')}>
            {addressLines.length
              ? addressLines.map((line) => (
                  <Typography key={line} component="span" sx={{ display: 'block' }}>
                    {line}
                  </Typography>
                ))
              : notAvailable}
          </Info>
        </Grid>
      </CardContent>
    </Card>
  )
}

export default ClientContactCard
