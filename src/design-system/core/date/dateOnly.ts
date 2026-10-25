/**
 * A date-only type that extends the native Date class and resolves timezone issues with date-only strings.
 *
 * **Problems Solved:**
 * 1. The native Date constructor treats date-only strings (e.g., "2024-01-15") as UTC, which can cause
 *    timezone shifts. For example, "2024-01-15" becomes "2024-01-14" in timezones behind UTC.
 * 2. Provides better compatibility with C# DateOnly type through consistent JSON serialization format.
 *
 * **Solution:**
 * DateOnly parses date-only strings and ISO strings without timezone as local time, preventing
 * unwanted date shifts. All dates are normalized to the start of day (00:00:00.000) in local timezone.
 *
 * **Features:**
 * - Parses YYYY-MM-DD strings as local time (no timezone shift)
 * - Parses ISO strings without timezone (YYYY-MM-DDTHH:mm:ss) as local time
 * - Supports comparison operations (<, >, <=, >=, ==) like native Date
 * - toString() and JSON serialization return YYYY-MM-DD format in local time
 * - All times normalized to start of day in local timezone
 *
 * **Usage:**
 * ```typescript
 * const date1 = new DateOnly('2024-01-15')        // Parsed as local time
 * const date2 = DateOnly.today()                  // Current date
 * const isEarlier = date1 < date2                 // Comparison works
 * const jsonString = JSON.stringify(date1)        // "2024-01-15"
 * ```
 */
export class DateOnly extends Date {
  constructor(value?: string | number | Date | DateOnly | null) {
    if (value instanceof DateOnly) {
      // Handle DateOnly instances - extract date components for normalization
      super(value.getFullYear(), value.getMonth(), value.getDate())
    } else if (typeof value === 'string' && DateOnly.isDateOnlyString(value)) {
      // Parse date-only strings as local time to prevent timezone shifts
      const dateOnlyPattern = /^(\d{4})-(\d{2})-(\d{2})$/
      const isoWithoutTimezonePattern = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d{3})?$/

      const dateOnlyMatch = dateOnlyPattern.exec(value)
      const isoMatch = isoWithoutTimezonePattern.exec(value)

      if (dateOnlyMatch) {
        // Handle YYYY-MM-DD format
        const [, year, month, day] = dateOnlyMatch
        super(parseInt(year), parseInt(month) - 1, parseInt(day))
      } else if (isoMatch) {
        // Handle ISO format without timezone - extract only date part
        const [, year, month, day] = isoMatch
        super(parseInt(year), parseInt(month) - 1, parseInt(day))
      } else {
        // Fallback (shouldn't happen if isDateOnlyString is correct)
        super(value)
      }
    } else {
      super(value || new Date())
    }
    this.normalizeToStartOfDay()
  }

  /**
   * Normalizes the date to the start of the day (00:00:00.000) in local timezone
   */
  private normalizeToStartOfDay(): void {
    this.setHours(0, 0, 0, 0)
  }

  /**
   * Checks if a string is in date-only format (YYYY-MM-DD) or ISO without timezone
   */
  private static isDateOnlyString(value: string): boolean {
    // Match YYYY-MM-DD format
    const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
    // Match ISO format without timezone (no Z or +/- timezone offset)
    const isoWithoutTimezonePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?$/

    return dateOnlyPattern.test(value) || isoWithoutTimezonePattern.test(value)
  }

  /**
   * Formats the date as YYYY-MM-DD in local time
   */
  private formatAsLocalDateString(): string {
    const year = this.getFullYear()
    const month = String(this.getMonth() + 1).padStart(2, '0')
    const day = String(this.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  /**
   * Override toString to return local date format (YYYY-MM-DD) for JSON compatibility
   */
  toString(): string {
    return this.formatAsLocalDateString()
  }

  /**
   * Override toJSON to return ISO date format (YYYY-MM-DD) for JSON serialization
   */
  toJSON(): string {
    return this.toString()
  }

  /**
   * Override Symbol.toPrimitive to ensure proper comparison behavior
   */
  [Symbol.toPrimitive](hint: 'default'): string
  [Symbol.toPrimitive](hint: 'string'): string
  [Symbol.toPrimitive](hint: 'number'): number
  [Symbol.toPrimitive](hint: string): string | number
  [Symbol.toPrimitive](hint: string): string | number {
    if (hint === 'number') {
      return this.getTime()
    }
    return this.toString()
  }

  /**
   * Override util.inspect.custom for better console.log output in Node.js
   */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return this.toString()
  }

  /**
   * Override toISOString to return our custom format
   * Some console implementations may use this for display
   */
  toISOString(): string {
    return this.toString()
  }

  /**
   * Creates a DateOnly instance from the current date
   */
  static today(): DateOnly {
    return new DateOnly()
  }

  /**
   * Creates a DateOnly instance from a date string (YYYY-MM-DD)
   */
  static fromString(dateString: string): DateOnly {
    return new DateOnly(dateString)
  }

  /**
   * Creates a DateOnly instance from a native Date object
   */
  static fromDate(date: Date): DateOnly {
    return new DateOnly(date)
  }

  /**
   * Creates a DateOnly instance from year, month (0-11), and day
   */
  static fromComponents(year: number, month: number, day: number): DateOnly {
    return new DateOnly(new Date(year, month, day))
  }

  /**
   * Converts the DateOnly instance to a native Date object
   */
  toDate(): Date {
    return new Date(this.getTime())
  }
}