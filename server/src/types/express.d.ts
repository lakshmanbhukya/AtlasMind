




declare global {
    namespace Express {
        interface Request {
            connectionId?: string;
            /** Per-sign-in id from the session JWT; null for cookies issued before it existed. */
            sessionId?: string | null;
            sessionExpiresAt?: Date;
        }
    }
}

export {};
