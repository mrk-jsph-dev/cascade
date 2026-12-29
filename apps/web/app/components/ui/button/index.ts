import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as Button } from './Button.vue'

// Focus styling comes from the global :focus-visible outline in main.css, so variants only
// define colors. Disabled buttons drop pointer events; wrap them in DisabledReason to keep
// their explanation reachable by hover and keyboard.
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        'default': 'bg-mint text-mint-ink hover:bg-mint/90',
        'destructive': 'bg-failure text-canvas hover:bg-failure/90',
        'danger': 'border border-control-border bg-transparent text-failure hover:border-failure hover:bg-failure/10',
        'outline': 'border border-control-border bg-transparent text-text hover:bg-elevated',
        'accent-outline': 'border border-mint/70 bg-transparent text-mint hover:bg-mint-soft',
        'soft': 'bg-mint-soft text-mint hover:bg-mint/15',
        'secondary': 'bg-elevated text-text hover:bg-elevated/80',
        'ghost': 'text-text-muted hover:bg-elevated hover:text-text',
        'link': 'text-mint underline-offset-4 hover:underline',
      },
      size: {
        'default': 'h-8 px-3 has-[>svg]:px-2.5',
        'xs': 'h-6 gap-1 px-2 text-2xs has-[>svg]:px-1.5 [&_svg:not([class*=size-])]:size-3',
        'sm': 'h-7 gap-1.5 px-2.5 has-[>svg]:px-2',
        'lg': 'h-10 px-5 text-sm has-[>svg]:px-4',
        'icon': 'size-8',
        'icon-xs': 'size-6 [&_svg:not([class*=size-])]:size-3',
        'icon-sm': 'size-7',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>
