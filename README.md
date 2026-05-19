# Reel View Counter

A simple Next.js app for tracking public Instagram reel view counts. Enter a username, choose a
reel from the grid, and watch a smooth live counter refresh from the latest scraped public count.

## Getting Started

Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Instagram Scraping

The app uses Instagram's public web profile endpoint from server-side API routes:

```txt
https://i.instagram.com/api/v1/users/web_profile_info/?username=...
```

Anonymous requests are unreliable because Instagram rate-limits and sometimes requires login.
First try adding a logged-in Instagram `sessionid` cookie to `.env.local`:

```bash
cp .env.example .env.local
```

Then set:

```bash
IG_SESSION_ID=your_instagram_sessionid_cookie
```

If Instagram still returns `429`, use the full logged-in browser cookie instead:

1. Open Instagram while logged in.
2. Open DevTools, go to the Network tab, and reload `https://www.instagram.com/<username>/`.
3. Click a request to `www.instagram.com` or `i.instagram.com`.
4. Copy the full `Cookie` request header value.
5. Put it in `.env.local`:

```bash
IG_COOKIE=csrftoken=...; ds_user_id=...; sessionid=...; rur=...
```

Restart `npm run dev` after changing environment variables.

## Important Limits

- Only public accounts can be read.
- Instagram may return `401`, `403`, or `429` without a valid `IG_SESSION_ID` or `IG_COOKIE`.
- Reel view counts update on Instagram's side every few minutes, not every second. This app polls
  every 10 seconds and animates changes smoothly when the upstream count changes.
- The scraper intentionally lives behind API routes so your Instagram session cookie never reaches
  the browser.

## Scripts

```bash
npm run dev
npm run lint
npm run build
```
