import { describe, expect, it, vi } from "vitest";
import { isSignedIn, signIn } from "./authClient";

const reply = (status, body = {}) => vi.fn(async () => ({ ok: status < 300, status, json: async () => body }));

describe("signIn", () => {
  it("posts the credentials as JSON", async () => {
    const fetchImpl = reply(200);
    expect(await signIn("officer", "secret", fetchImpl)).toEqual({ ok: true });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/auth/login");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ username: "officer", password: "secret" });
  });

  it("shows the server's message for a refused sign-in", async () => {
    expect(await signIn("a", "b", reply(401, { error: "Nope" }))).toEqual({ ok: false, message: "Nope" });
  });

  it("explains rate limiting, outages and network errors", async () => {
    expect((await signIn("a", "b", reply(429))).message).toMatch(/Too many/);
    expect((await signIn("a", "b", reply(502))).message).toMatch(/unavailable/);
    const offline = vi.fn(async () => { throw new TypeError("offline"); });
    expect((await signIn("a", "b", offline)).message).toMatch(/Cannot reach/);
    expect(await isSignedIn(offline)).toBe(false);
  });
});
