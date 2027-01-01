export interface HealthCheck {
    key: 'website' | 'database' | 'storage';
    label: string;
    status: 'healthy' | 'degraded' | 'error';
    value: string;
    detail: string;
}

export interface Infrastructure {
    checked_at: string;
    checks: HealthCheck[];
    runtime: {
        name: string;
        laravel_version: string;
        php_version: string;
        sapi: string;
        environment: string;
        debug: boolean;
        locale: string;
        timezone: string;
        extensions_count: number | null;
        cache: string;
        queue: string;
    };
}

export function runtimeRows(runtime: Infrastructure['runtime']) {
    return [
        ['Environment', runtime.environment],
        ['Debug mode', runtime.debug ? 'Enabled' : 'Disabled'],
        ['Server interface', runtime.sapi],
        ['Active extensions', runtime.extensions_count ?? 'Unavailable'],
        ['Cache driver', runtime.cache],
        ['Queue driver', runtime.queue],
        ['Time zone', runtime.timezone],
        ['Locale', runtime.locale],
    ] as const;
}

export function checkSummary(checks: HealthCheck[]) {
    if (!checks.length) return 'No results';
    const failed = checks.filter(check => check.status !== 'healthy').length;
    return failed ? failed + ' need' + (failed === 1 ? 's' : '') + ' attention' : 'All checks passed';
}

export function checkedTime(timestamp: string) {
    return new Date(timestamp).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
}
