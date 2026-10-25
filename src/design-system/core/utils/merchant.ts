/**
 * Extract merchant id without source system prefix ex. monolith*123456789 -> 123456789
 */
export function extractNumbersFromMerchantId(merchantId: string) {
  const parts = merchantId.split('*').filter((x) => x.length > 0)
  return parts[1]
}
