# UPAVP Geo-enabled Dashboard — Login page

A real responsive React/Vite login-page frontend using the actual uploaded aerial housing video as its full-screen background. No invented state boundary/map silhouette.

## Start

```bash
npm install
npm run dev
```

Open the address printed by Vite (usually `http://localhost:5173/AwasVikas/`).

## Immediate preview without npm

Open `preview.html` in Chrome or Edge. It uses the same styles and local video, with standalone form interactions (no actual authentication). The React app is the implementation to continue developing.

## Files
- `src/App.jsx` — accessible login form, background video controls and API-ready submit handler.
- `src/styles.css` — desktop/mobile styles.
- `public/assets/housing-aerial-bg.mp4` — compressed 28-second extract (from second 8) of the user-supplied video, H.264 with `faststart`, muted in browser.
- `public/assets/housing-poster.jpg` — poster/fallback when autoplay is blocked or reduced motion is requested.
- `public/assets/upavp-mark.png` — UPAVP four-house mark extracted from the supplied official departmental letterhead (low-resolution reference); replace with a department-approved high-resolution logo before deployment.

## Sign-in

The server checks the password and sets an HttpOnly session cookie; see [../../docs/login.md](../../docs/login.md).

## Branding

UPAVP branding is taken from the user-provided government letterhead. The right-hand Government of Uttar Pradesh seal is referenced from Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Seal_of_Uttar_Pradesh.svg (CC BY-SA 4.0, author Furfur). For an offline/deployed portal, replace the externally loaded emblem with an organisation-approved local emblem asset after verifying reuse and deployment permissions. If the remote image is unavailable, the government text label remains visible.

## Production checklist

- Have UPAVP approve official logo variants and usage.
- Enable HTTPS and secure backend session management.
- Set CSRF protection, rate limiting and audit logging in the backend.
- Make video optional for slow networks and maintain the reduced-motion fallback.
- Replace sample destinations and configure routing to the actual dashboard.
- Confirm rights to display the supplied housing aerial footage.
