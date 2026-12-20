# Optional Google sign-in

Voxel Earth always starts as a guest. Signing into Google is optional and does not enable multiplayer, cloud saves, mail access, or synchronization. A sign-in only creates a one-hour browser session that remembers that Google verified the login. This app does not retain a Google account ID, email address, name, profile picture or Google tokens.

The account API stays disabled unless all four values are set on the server for the exact HTTPS origin:

- **VE_ACCOUNT_ORIGIN**: the site's single HTTPS origin, for example **https://voxel-earth.vercel.app**.
- **VE_GOOGLE_CLIENT_ID** and **VE_GOOGLE_CLIENT_SECRET**: credentials for an approved Google OAuth **Web application**. Set its exact authorized redirect URI to the configured origin followed by **/api/account**.
- **VE_ACCOUNT_COOKIE_KEY**: a fresh random 32-byte secret, encoded as unpadded base64url. Store this and the client secret in the hosting environment, never in the repository or browser. Restrict the variables to the intended environment; no implicit Preview origin is trusted.

The only requested scopes are **openid profile**, Google's minimal sign-in combination without email. The code verifies a short-lived state and nonce, uses PKCE, and discards any returned access token. Signing out clears this browser's local game session, not the Google-wide account session. There is no server database or account linking. Expired, malformed, or rotated cookies return the browser to guest.

Deploy from a verified source checkout, with the locked dependencies installed using **npm ci**. The existing build verifies and copies only browser assets into **public/**. The single Vercel function is **api/account.mjs**; its source, dependency manifests, documentation and test fixtures must not be copied to public. For a staged release instead, **node bench/stage.mjs --account-bundle** emits separate browser and six-file function/build-input receipts. No credentials are copied. Real sign-in needs operator approval and a configured Google OAuth client; the focused tests only use offline fixtures.

## Sign-in artwork

The launcher uses Google's unmodified [pre-approved Sign in with Google artwork](https://developers.google.com/identity/branding-guidelines): Android + Web, light theme, pill, label shown, PNG @3x. The color G and Google Sans label are already in the image. Its same-origin copy is **assets/icons/google-signin-light.png**; no Google-side images, fonts or scripts are requested to display the button.
