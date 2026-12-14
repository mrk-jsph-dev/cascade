import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Joins conditional class values (clsx) and resolves Tailwind conflicts so the last utility of a
 * group wins (tailwind-merge): `cn('px-2', props.dense && 'px-1')` yields `px-1`, not both.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
