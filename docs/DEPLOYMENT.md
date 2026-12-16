# Backend deployment on Render

Create a Render Web Service with:

- Root directory: server
- Build command: npm install
- Start command: npm start

Set environment variables:

- NODE_ENV=production
- PORT=3001
- `CORS_ALLOWED_ORIGINS=https://app.example.org`
- MONGODB_URI=your_metadata_db_uri
- GROQ_API_KEY=your_groq_api_key
- JWT_SECRET=your_long_random_secret
- ENCRYPTION_KEY=64_hex_chars

## Cookies and CORS Notes

Session behavior:

- Cookie name: am_token
- In production: Secure=true, SameSite=None, HttpOnly=true
- Client requests must include credentials

CORS behavior in current server implementation:

- Credentials enabled
- In production, requests are allowed only from origins listed in CORS_ALLOWED_ORIGINS

If you need multiple allowed origins, separate them with commas:

- `CORS_ALLOWED_ORIGINS=https://app.example.org,https://preview.example.org`

For stricter production posture, restrict origin allow-list explicitly before go-live.

## Verification Checklist

1. Render service starts and /api/health returns success.
2. Connect flow sets cookie and /api/auth/me returns success.
3. Query, schema, voice, and dashboard routes work with authenticated session.

---

[Back to README](../README.md)
