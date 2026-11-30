// All SQL of the sign-in feature (schema "auth", see db/setup/007_portal_login.sql). Values are always passed as parameters.
export function createAuthRepository(db) {
  return {
    async findUser(username) {
      const { rows } = await db.query(
        `SELECT user_id, username, full_name, role, password_hash, is_active,
                coalesce(locked_until > now(), false) AS locked
           FROM auth.users WHERE username = $1`, [username])
      return rows[0] || null
    },

    // Counted inside one UPDATE so parallel guesses cannot overwrite each other. An expired lock starts a new count.
    async recordFailure(userId, maxAttempts, lockMinutes) {
      await db.query(
        `UPDATE auth.users SET
           failed_attempts = CASE WHEN locked_until <= now() THEN 1 ELSE failed_attempts + 1 END,
           locked_until = CASE
             WHEN (CASE WHEN locked_until <= now() THEN 1 ELSE failed_attempts + 1 END) >= $2
             THEN now() + make_interval(mins => $3) END
         WHERE user_id = $1`, [userId, maxAttempts, lockMinutes])
    },

    async recordSuccess(userId) {
      await db.query(
        'UPDATE auth.users SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE user_id = $1', [userId])
    },

    async logAttempt(username, success, ip) {
      await db.query('INSERT INTO auth.login_events (username, success, ip) VALUES ($1, $2, $3)', [username, success, ip])
    },

    async createSession({ tokenHash, userId, maxHours, ip, userAgent }) {
      await db.query('DELETE FROM auth.sessions WHERE expires_at <= now()') // housekeeping
      await db.query(
        `INSERT INTO auth.sessions (token_hash, user_id, expires_at, ip, user_agent)
         VALUES ($1, $2, now() + make_interval(hours => $3), $4, $5)`, [tokenHash, userId, maxHours, ip, userAgent])
    },

    // Returns the signed-in user and marks the session as used; null if it is unknown, expired, idle too long or the user was disabled.
    async touchSession(tokenHash, idleMinutes) {
      const { rows } = await db.query(
        `UPDATE auth.sessions s SET last_seen_at = now()
           FROM auth.users u
          WHERE s.token_hash = $1 AND u.user_id = s.user_id AND u.is_active
            AND s.expires_at > now() AND s.last_seen_at > now() - make_interval(mins => $2)
        RETURNING u.username, u.full_name, u.role`, [tokenHash, idleMinutes])
      return rows[0] || null
    },

    async deleteSession(tokenHash) {
      await db.query('DELETE FROM auth.sessions WHERE token_hash = $1', [tokenHash])
    },

    async checkAccess() {
      await db.query('SELECT 1 FROM auth.users, auth.sessions LIMIT 0')
    },
  }
}
