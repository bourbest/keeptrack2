export type Getter<T> = () => T

export const lazyLoad = <T>(getter: Getter<T>): (() => T) => {
  let value: T | undefined
  return () => {
    if (!value) {
      value = getter()
    }
    return value
  }
}
