import { Box, Card, CardContent, Link, Stack, Tooltip, Typography } from '@mui/material'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { Client, PhoneNumber } from '@src/types/client'
import { today, toDateOnly } from '@src/types/date-only'
import { Mail, Mails, MapPin, Phone, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { getAge } from '../client-view'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'

/** `label` names the line on hover and for screen readers, when the value alone does not say what it is. */
const IconLine = ({ icon: Icon, label, children }: { icon: LucideIcon; label?: string; children: ReactNode }) => (
  <Stack direction="row" spacing={1}>
    <Tooltip title={label}>
      <Box role={label ? 'img' : undefined} sx={{ color: 'text.secondary', display: 'flex', pt: '1px' }}>
        <Icon size={18} />
      </Box>
    </Tooltip>
    <Typography component="div" sx={{ overflowWrap: 'anywhere' }}>
      {children}
    </Typography>
  </Stack>
)

/** Age, contact details and address of a client file, one compact line each; empty values are left out. */
const ClientContactCard = ({ client }: { client: Client }) => {
  const { t } = useTranslation()
  const formatDay = useFormatDay()
  const choiceLabel = useClientChoiceLabel()
  const { values, acceptPublipostageModifiedOn } = client
  const { civicNumber, streetName, app, city, postalCode } = values.address
  const street = [civicNumber, streetName].filter(Boolean).join(' ')
  const placeLines = [
    choiceLabel('originId', values.originId),
    [street, app && t('formEngine.address.appShort', { app })].filter(Boolean).join(', '),
    [city, postalCode].filter(Boolean).join(' '),
  ].filter(Boolean)
  const age = values.birthDate && getAge(values.birthDate, today())
  const birth =
    values.birthDate &&
    (age === null
      ? formatDay(values.birthDate)
      : t('clients.view.ageAndBirthDate', { count: age, date: formatDay(values.birthDate) }))
  const ageAndGender = [birth, choiceLabel('gender', values.gender)].filter(Boolean).join(' · ')
  const answer = values.acceptPublipostage ? t('common.yes') : t('common.no')

  const phone = (fieldId: string, { value, messageOption }: PhoneNumber) =>
    value && (
      <IconLine icon={Phone}>
        {value}
        {messageOption && ` (${choiceLabel(`${fieldId}.messageOption`, messageOption)})`}
      </IconLine>
    )

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h3" sx={{ mb: 1 }}>
          {t('clients.view.contact')}
        </Typography>
        <Stack spacing={1}>
          {ageAndGender && <Typography>{ageAndGender}</Typography>}
          {values.email && (
            <IconLine icon={Mail}>
              <Link href={`mailto:${values.email}`}>{values.email}</Link>
            </IconLine>
          )}
          {phone('mainPhoneNumber', values.mainPhoneNumber)}
          {phone('alternatePhoneNumber', values.alternatePhoneNumber)}
          {placeLines.length > 0 && (
            <IconLine icon={MapPin}>
              {placeLines.map((line) => (
                <Typography key={line} component="span" sx={{ display: 'block' }}>
                  {line}
                </Typography>
              ))}
            </IconLine>
          )}
          <IconLine icon={Mails} label={t('clients.view.publipostage')}>
            {acceptPublipostageModifiedOn
              ? t('clients.view.publipostageSince', {
                  answer,
                  date: formatDay(toDateOnly(acceptPublipostageModifiedOn)),
                })
              : answer}
          </IconLine>
        </Stack>
      </CardContent>
    </Card>
  )
}

export default ClientContactCard
