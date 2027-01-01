export interface ApiSuccessEnvelope<T> {
    data: T;
    meta: Record<string, unknown>;
}

export interface ApiFieldError {
    field: string;
    code: string;
    message: string;
}

export interface ApiErrorBody {
    error: {
        code: string;
        message: string;
        details?: {
            fields?: ApiFieldError[];
            [key: string]: unknown;
        };
        request_id?: string;
    };
}
