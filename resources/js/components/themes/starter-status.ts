/**
 * Shared starter-import status labels and badge styles for admin UI.
 */

export type StarterStatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const STATUS_META: Record<string, { label: string; tone: StarterStatusTone }> = {
    pending: { label: 'Pending', tone: 'neutral' },
    inspecting: { label: 'Inspecting', tone: 'info' },
    inspected: { label: 'Ready to review', tone: 'info' },
    previewed: { label: 'Ready to import', tone: 'info' },
    importing: { label: 'Importing', tone: 'info' },
    completed: { label: 'Completed', tone: 'success' },
    failed: { label: 'Failed', tone: 'danger' },
    rolled_back: { label: 'Rolled back', tone: 'warning' },
};

export function starterStatusMeta(status: string | null | undefined): { label: string; tone: StarterStatusTone } {
    if (!status) {
        return { label: 'Unknown', tone: 'neutral' };
    }
    return STATUS_META[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' };
}

export function starterStatusBadgeClass(tone: StarterStatusTone): string {
    switch (tone) {
        case 'success':
            return 'bg-[#d8fbe3] text-[#087536]';
        case 'info':
            return 'bg-[#efe6ff] text-violet-800';
        case 'warning':
            return 'bg-amber-100 text-amber-900';
        case 'danger':
            return 'bg-red-100 text-red-800';
        default:
            return 'bg-[#f1eff7] text-[#3a3650]';
    }
}
