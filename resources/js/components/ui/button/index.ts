import { cva, type VariantProps } from 'class-variance-authority';

export { default as Button } from './Button.vue';
export { default as PrimaryButton } from './PrimaryButton.vue';

const primaryButtonClasses = [
    'rounded-[10px] border border-[#5A20C2] bg-gradient-to-b from-[#8B5CF6] to-[#6828DA]',
    'font-medium text-white shadow-none transition-[background,border-color,opacity]',
    'hover:border-[#511BB3] hover:from-[#956AF8] hover:to-[#7233E2]',
    'active:border-[#4917A4] active:from-[#7A44F2] active:to-[#5B1EC8]',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED]',
    'disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:text-white',
].join(' ');

export const buttonVariants = cva(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: primaryButtonClasses,
                primary: primaryButtonClasses,
                destructive: 'bg-destructive text-destructive-foreground shadow-none hover:bg-destructive/90',
                outline: 'border border-input bg-background shadow-none hover:bg-accent hover:text-accent-foreground',
                secondary: 'bg-secondary text-secondary-foreground shadow-none hover:bg-secondary/80',
                ghost: 'hover:bg-accent hover:text-accent-foreground',
                link: 'text-primary underline-offset-4 hover:underline',
            },
            size: {
                default: 'h-[38px] px-4 py-2',
                sm: 'h-8 rounded-[9px] px-3 text-xs',
                lg: 'h-10 rounded-[11px] px-6',
                icon: 'h-[38px] w-[38px] p-0',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
