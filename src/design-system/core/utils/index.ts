export * from './http'
export * from './currency'
export * from './date'
export * from './file'
export * from './history'
export type { Getter } from './lazy'
export * from './merchant'
export * from './number'
export * from './string'
export * from './url'

/**
 * Workaround de l'optimisation que fait Vite sur les check de constante et de variables d'environnement
 * Vite optimise tous les if avec une comparaison de 2 constantes ex: import.meta.env.UNE_VAR === 'true'
 * Vite efface le code qui n'est jamais utilisé. Dans l'exemple précédent Vite va seulement garder le code du if (si true) ou du else (si false)
 */
export const getEnvRuntimeVariable = <T = string>(variable: string): T => {
  const stripped =
    typeof variable === 'string' && variable.length >= 2 && variable.startsWith("'") && variable.endsWith("'")
      ? variable.slice(1, -1)
      : variable
  try {
    return JSON.parse(stripped) as T
  } catch {
    return stripped as unknown as T
  }
}
