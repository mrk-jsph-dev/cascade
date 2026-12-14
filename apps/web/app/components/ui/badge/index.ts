import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Badge } from './Badge.vue'

export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-2xs font-medium [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'border-mint/60 bg-transparent text-mint',
        solid: 'border-transparent bg-mint text-mint-ink',
        secondary: 'border-transparent bg-elevated text-text',
        destructive: 'border-failure/60 bg-transparent text-failure',
        outline: 'border-line-strong bg-transparent text-text-muted',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)
export type BadgeVariants = VariantProps<typeof badgeVariants>
