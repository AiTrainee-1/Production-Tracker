import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  authEmailForUsername,
  isSyntheticEmail,
  normalizeUsername,
  validateUsername,
} from "./username.ts";

describe("normalizeUsername", () => {
  it("lowercases and trims, so logins are case-insensitive", () => {
    assert.equal(normalizeUsername("  Ravi.Kumar  "), "ravi.kumar");
    assert.equal(normalizeUsername("ADMIN"), "admin");
  });
});

describe("validateUsername", () => {
  it("accepts the shapes an admin would reasonably type", () => {
    for (const ok of ["admin", "ravi.kumar", "line_1", "md-01", "abc"]) {
      assert.equal(validateUsername(ok), null, `${ok} should be valid`);
    }
  });

  it("rejects empty, too short and too long", () => {
    assert.match(validateUsername("")!, /required/i);
    assert.match(validateUsername("ab")!, /at least 3/i);
    assert.match(validateUsername("a".repeat(31))!, /at most 30/i);
  });

  it("rejects characters that would break the synthetic email", () => {
    for (const bad of ["ravi kumar", "ravi@kumar", "ravi/kumar", "ravi+1", "ravi#1"]) {
      assert.ok(validateUsername(bad), `${bad} should be rejected`);
    }
  });

  it("validates the normalised form, not the raw input", () => {
    assert.equal(validateUsername("  ADMIN  "), null);
  });
});

describe("authEmailForUsername", () => {
  it("builds a stable address from the normalised username", () => {
    assert.equal(
      authEmailForUsername("  Ravi.Kumar "),
      "ravi.kumar@productiontracker.local",
    );
  });

  it("round-trips through isSyntheticEmail", () => {
    assert.equal(isSyntheticEmail(authEmailForUsername("admin")), true);
    assert.equal(isSyntheticEmail("someone@uktex.net"), false);
    assert.equal(isSyntheticEmail(null), false);
  });

  it("produces an address Supabase Auth accepts", () => {
    // Basic RFC-ish shape: exactly one @, non-empty both sides, dotted domain.
    const email = authEmailForUsername("md-01");
    assert.match(email, /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/);
    assert.equal(email.split("@").length, 2);
  });
});
