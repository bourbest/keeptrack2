export const getStringArrayFromQueryString = (
  urlParams: URLSearchParams,
  paramName: string,
  defaultValue: string[] = [],
): string[] => {
  const value = decodeURIComponent(urlParams.get(paramName) ?? '')
  return !value ? defaultValue : value.split(',')
}

export const getNumberArrayFromQueryString = (
  urlParams: URLSearchParams,
  paramName: string,
  defaultValue: number[] = [],
): number[] => {
  const value = decodeURIComponent(urlParams.get(paramName) ?? '')
  return !value ? defaultValue : value.split(',').map((x) => +x)
}

export const getNumberFromQueryString = (
  urlParams: URLSearchParams,
  paramName: string,
  defaultValue: number,
): number => {
  const value = decodeURIComponent(urlParams.get(paramName) ?? '')
  return !value ? defaultValue : +value
}

export const getStringFromQueryString = <T extends string = string>(
  urlParams: URLSearchParams,
  paramName: string,
  defaultValue = '',
): T => {
  return decodeURIComponent(urlParams.get(paramName) ?? defaultValue) as T
}

export const getBooleanFromQueryString = (
  urlParams: URLSearchParams,
  paramName: string,
  defaultValue = false,
): boolean => {
  const value = urlParams.get(paramName)
  const decodedValue = decodeURIComponent(value!).toLowerCase()
  if (decodedValue === 'true') {
    return true
  }
  return defaultValue
}

export const serializeParameter = (params: Record<string, string | number | string[] | number[]> | undefined) => {
  const searchParams = new URLSearchParams()
  if (params)
    Object.keys(params).forEach((key) => {
      const v = params[key]
      if (v.toString()) searchParams.append(key, v.toString())
    })
  return searchParams.toString()
}
