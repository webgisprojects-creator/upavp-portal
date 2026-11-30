#!/usr/bin/env node
// Manage the portal's sign-in users. Run by an administrator who can `ssh db-primary` and `sudo -u postgres`.
//
//   node infra/server/portal-user.mjs list
//   node infra/server/portal-user.mjs add <user-id> <admin|officer|viewer> ["Full Name"]    asks for the password
//   node infra/server/portal-user.mjs passwd <user-id>      new password (also unlocks and signs the user out everywhere)
//   node infra/server/portal-user.mjs role <user-id> <admin|officer|viewer>
//   node infra/server/portal-user.mjs disable <user-id>     can no longer sign in; signed out within 30 seconds
//   node infra/server/portal-user.mjs enable <user-id>      also removes a lock
//   node infra/server/portal-user.mjs events                the last 20 sign-in attempts
//   option: --target <ssh alias>   (default db-primary)
//
// Passwords are typed hidden, hashed on this computer and only the hash is sent. They never appear on a command line.
import { spawnSync } from 'node:child_process'
import { hashPassword } from '../../apps/server/src/auth/password.js'

const MIN_LENGTH = 10
const ROLES = ['admin', 'officer', 'viewer']
const args = process.argv.slice(2)
let target = 'db-primary'
const at = args.indexOf('--target')
if (at >= 0) target = args.splice(at, 2)[1]
const [command, userArg, roleOrName, fullName] = args

const fail = (message) => { console.error(message); process.exit(1) }
const literal = (value) => `'${String(value).replace(/'/g, "''")}'`

function username() {
  const name = String(userArg || '').trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,32}$/.test(name)) fail('User ID: 3-32 characters, only a-z 0-9 . _ -')
  return name
}
function role(value) {
  if (!ROLES.includes(value)) fail(`Role must be one of: ${ROLES.join(', ')}`)
  return value
}

// the SQL travels on stdin, so there is no shell quoting of any value
function sql(statements) {
  const result = spawnSync('ssh', [target, 'sudo -u postgres psql -d upavp_geo -X -v ON_ERROR_STOP=1 -P pager=off'], {
    input: statements, encoding: 'utf8',
  })
  if (result.status !== 0) fail(result.stderr || 'database command failed')
  return result.stdout
}

// for an existing user: change one thing and say clearly when the user does not exist
function change(name, set, { signOut = false } = {}) {
  const output = sql(`BEGIN;
UPDATE auth.users SET ${set} WHERE username = ${literal(name)};
${signOut ? `DELETE FROM auth.sessions WHERE user_id = (SELECT user_id FROM auth.users WHERE username = ${literal(name)});` : ''}
COMMIT;`)
  if (/UPDATE 0/.test(output)) fail(`No such user: ${name}`)
  console.log(`done: ${name}`)
}

function readHidden(question) {
  if (!process.stdin.isTTY) fail('Run this in a real terminal (the password is typed hidden).')
  return new Promise((resolve) => {
    let text = ''
    process.stdout.write(question)
    process.stdin.setRawMode(true)
    process.stdin.setEncoding('utf8')
    process.stdin.resume()
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          process.stdin.off('data', onData)
          process.stdin.setRawMode(false)
          process.stdin.pause()
          process.stdout.write('\n')
          return resolve(text)
        }
        if (char === '\u0003') process.exit(130) // Ctrl+C
        if (char === '\u007f' || char === '\b') text = text.slice(0, -1)
        else text += char
      }
    }
    process.stdin.on('data', onData)
  })
}

async function newPasswordHash() {
  const first = await readHidden(`New password (at least ${MIN_LENGTH} characters): `)
  if (first.length < MIN_LENGTH || first.length > 128) fail(`Password must be ${MIN_LENGTH}-128 characters.`)
  if ((await readHidden('Repeat it: ')) !== first) fail('The two passwords are different.')
  return hashPassword(first)
}

switch (command) {
  case 'list':
    console.log(sql(`SELECT username, full_name, role, is_active AS active, coalesce(locked_until > now(), false) AS locked,
 date_trunc('second', last_login_at) AS last_login FROM auth.users ORDER BY username;`))
    break
  case 'events':
    console.log(sql(`SELECT date_trunc('second', occurred_at) AS time, username, success, ip
 FROM auth.login_events ORDER BY event_id DESC LIMIT 20;`))
    break
  case 'add': {
    const name = username(), userRole = role(roleOrName)
    const hash = await newPasswordHash()
    sql(`INSERT INTO auth.users (username, full_name, role, password_hash)
VALUES (${literal(name)}, ${literal(fullName || '')}, ${literal(userRole)}, ${literal(hash)});`)
    console.log(`created: ${name} (${userRole})`)
    break
  }
  case 'passwd': {
    const name = username()
    change(name, `password_hash = ${literal(await newPasswordHash())}, failed_attempts = 0, locked_until = NULL`, { signOut: true })
    break
  }
  case 'role': change(username(), `role = ${literal(role(roleOrName))}`); break
  case 'disable': change(username(), 'is_active = false', { signOut: true }); break
  case 'enable': change(username(), 'is_active = true, failed_attempts = 0, locked_until = NULL'); break
  default:
    fail('usage: portal-user.mjs list | events | add <id> <role> ["Name"] | passwd <id> | role <id> <role> | disable <id> | enable <id>')
}
