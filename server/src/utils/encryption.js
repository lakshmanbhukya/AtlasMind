const crypto = require('crypto');

// Ensure key is exactly 32 bytes (256 bits) for AES-256.
// It MUST be provided as a 64-character hexadecimal string in process.env.ENCRYPTION_KEY.
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const rawKey = process.env.ENCRYPTION_KEY;

if (!rawKey || typeof rawKey !== 'string' || !HEX_64_REGEX.test(rawKey)) {
    throw new Error('ENCRYPTION_KEY environment variable is required and must be a 64-character hexadecimal string');
}

const KEY = Buffer.from(rawKey, 'hex');

// New records use a separate subkey. Legacy CBC reads remain available
// until existing connections are saved again.
const GCM_KEY = crypto.hkdfSync('sha256', KEY, Buffer.alloc(0), 'AtlasMind/connection-uri/v2', 32);

function encrypt(text) {
    if (!text) return text;
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', GCM_KEY, nonce);
    const ciphertext = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return ['v2', nonce.toString('hex'), ciphertext.toString('hex'), cipher.getAuthTag().toString('hex')].join(':');
}

function decrypt(encrypted) {
    if (!encrypted) return encrypted;
    let decipher;
    let ciphertext;
    if (/^v2:[a-f0-9]{24}:(?:[a-f0-9]{2})+:[a-f0-9]{32}$/.test(encrypted)) {
        const [, nonce, data, tag] = encrypted.split(':');
        decipher = crypto.createDecipheriv('aes-256-gcm', GCM_KEY, Buffer.from(nonce, 'hex'));
        decipher.setAuthTag(Buffer.from(tag, 'hex'));
        ciphertext = data;
    } else if (/^[a-f0-9]{32}:(?:[a-f0-9]{32})+$/.test(encrypted)) {
        const [iv, data] = encrypted.split(':');
        decipher = crypto.createDecipheriv('aes-256-cbc', KEY, Buffer.from(iv, 'hex'));
        ciphertext = data;
    } else {
        throw new Error('Invalid encrypted format');
    }
    return Buffer.concat([decipher.update(ciphertext, 'hex'), decipher.final()]).toString('utf8');
}

/**
 * Creates a deterministic, standard SHA-256 hash of a string.
 * We use this to generate a predictable but opaque `connectionId`
 * from the user's connection string.
 */
function hashString(text) {
  if (!text) return text;
  return crypto.createHash('sha256').update(text).digest('hex');
}

module.exports = {
  encrypt,
  decrypt,
  hashString
};
