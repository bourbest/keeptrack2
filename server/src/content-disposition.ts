/** RFC 5987 `attr-char`: `encodeURIComponent` leaves `'`, `(`, `)`, `*` and `!` as they are, the first four are not. */
const encodeValue = (value: string) =>
  encodeURIComponent(value).replaceAll(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)

/** A download under `filename` (accents, quotes, spaces): `attachment; filename*=UTF-8''…`, as the mock. */
export const attachment = (filename: string) => `attachment; filename*=UTF-8''${encodeValue(filename)}`
