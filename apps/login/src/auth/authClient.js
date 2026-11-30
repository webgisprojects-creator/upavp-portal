// Talks to the server's sign-in API. The browser never sees any user list or password hash; the session lives in an
// HttpOnly cookie that scripts cannot read.
const API = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api`; // "/AwasVikas/api" in the app, "/api" in unit tests

export async function signIn(username, password, fetchImpl = fetch) {
  let response
  try {
    response = await fetchImpl(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    return { ok: false, message: "Cannot reach the server. Check your connection and try again." };
  }
  if (response.ok) return { ok: true };
  if (response.status === 429) return { ok: false, message: "Too many attempts. Please wait a minute and try again." };
  if (response.status === 400 || response.status === 401) {
    const body = await response.json().catch(() => ({}));
    return { ok: false, message: body.error || "Invalid user ID or password." };
  }
  return { ok: false, message: "Sign-in is temporarily unavailable. Please try again or contact the administrator." };
}

// true when the visitor already has a valid session (then the login form can be skipped)
export async function isSignedIn(fetchImpl = fetch) {
  try {
    return (await fetchImpl(`${API}/auth/me`)).ok;
  } catch {
    return false;
  }
}
