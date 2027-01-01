import { cva, type VariantProps } from 'class-variance-authority';

export { default as Badge } from './Badge.vue';
export { default as StatusBadge } from './StatusBadge.vue';

export const badgeVariants = cva(
    'inline-flex max-w-full items-center gap-1.5 truncate font-medium transition-colors',
    {
        variants: {
            variant: {
                default: 'rounded-[8px] bg-[#f1e8ff] px-2.5 py-1.5 text-[12px] text-[#6423c5]',
                muted: 'rounded-full bg-[#f1eff6] px-2 py-1 text-[11px] text-slate-800',
                outline: 'rounded-[8px] border border-[#d9d5e7] bg-white px-2.5 py-1 text-[12px] text-slate-700',
                success: 'rounded-full bg-[#e2f7e9] px-2.5 py-1.5 text-[11px] font-semibold text-[#12652d]',
                warning: 'rounded-full bg-[#fff4cc] px-2.5 py-1.5 text-[11px] font-semibold text-[#865400]',
                neutral: 'rounded-full bg-[#efedf5] px-2.5 py-1.5 text-[11px] font-semibold text-[#555267]',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
);

export type BadgeVariants = VariantProps<typeof badgeVariants>;
