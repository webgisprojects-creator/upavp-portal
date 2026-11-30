// Password hashing with scrypt (built into Node, deliberately slow and memory-hungry, a fresh salt for every password).
// Stored form:  scrypt$N$r$p$<salt base64>$<hash base64>   - the cost settings travel with the hash, so they can be raised later.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const N = 2 ** 15, R = 8, P = 1, KEY_BYTES = 32
const options = (n, r, p) => ({ N: n, r, p, maxmem: 256 * n * r })

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await scryptAsync(password.normalize('NFKC'), salt, KEY_BYTES, options(N, R, P))
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password, stored) {
  const [kind, n, r, p, salt, hash] = String(stored).split('$')
  if (kind !== 'scrypt' || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const key = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length,
    options(Number(n), Number(r), Number(p)))
  return timingSafeEqual(key, expected)
}
