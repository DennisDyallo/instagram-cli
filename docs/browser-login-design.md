# Browser Login Design

Browser login is a human-in-the-loop authentication path for accounts that
Instagram rejects through the private API's username/password endpoint.

## Observed Login Ceremony

The initial successful ceremony used Meta/Facebook login, a YubiKey passkey,
an Instagram six-digit OTP, Instagram account selection, and approval of the
Facebook/Instagram web integration. Playwright must keep this ceremony headed
and manual. Its responsibility starts after Instagram issues authenticated web
cookies.

## Session Handoff

The browser's Instagram cookies are converted into the cookie jar expected by
`instagram-private-api`. Device fields continue to come from
`State.generateDevice()` so browser authentication does not replace the CLI's
configured Android device identity.

Current mobile API clients also represent the same session in the
`Authorization` header as `Bearer IGT:2:` followed by base64-encoded JSON. The
payload contains `ds_user_id`, the unchanged `sessionid`, and
`should_use_header_over_cookies: true`. This envelope is not a new credential;
the server-issued `sessionid` remains the secret. Browser cookies without this
mobile representation were rejected by the private API during the initial
validation spike.

Before installing a browser-derived session, validate it with one read-only
`GET /api/v1/accounts/current_user/` request and confirm that Instagram returns
the expected username. Install the resulting state atomically only after that
check succeeds.

## Re-authentication Follow-up

The production integration must distinguish expired authentication from
ordinary provider failures. Treat these conditions as requiring browser
re-authentication:

- `login_required`, logout, or invalid-session responses from Instagram
- missing `sessionid` or `ds_user_id` cookies
- unreadable or incomplete local session state
- a session whose returned Instagram account does not match the configured
  account

The CLI should report that re-authentication is required and offer the headed
browser ceremony. It must not retry login continuously or delete the existing
session before a replacement has been validated.
