# ADR-0001: Host on GitHub Pages

Date: 2026-12-16. Status: accepted (the owner's choice).

## Context

Vicharan is a static site: `pnpm build` writes `dist/`, and nothing runs on a server. It needs HTTPS on its own domain (`vicharan.udaybuilds.com`), and Kaksha must be able to embed it.

SAFETY_REVIEW.md assumed Vercel or Netlify, because both let a site set response headers. GitHub Pages does not. Checked on 2026-12-16, a Pages site sends `Cache-Control: max-age=600` and no `Content-Security-Policy`, `X-Content-Type-Options` or `Referrer-Policy`, and there is no way to add them. `frame-ancestors` cannot be set from a `<meta>` tag either: browsers ignore it there (CSP Level 3).

## Decision

Deploy with GitHub Pages from a GitHub Actions workflow (`.github/workflows/deploy.yml`). The workflow runs `pnpm check` and publishes `dist/` on every push to `main`. The custom domain is set in the repository's Pages settings; no `CNAME` file is needed with an Actions deploy.

## Consequences

- **No `frame-ancestors`:** any site can show Vicharan in an iframe. Accepted because Vicharan has no login, no stored data and no action that could be clicked against a visitor's interest (clickjacking needs something worth clicking). Messages from a parent window are still ignored unless their origin is in `VITE_ALLOWED_PARENTS`, so a stranger's page can embed Vicharan but not control it.
- **No `nosniff` or `Referrer-Policy` header:** Pages serves correct content types for our files (JS, JSON, JPG, PNG), and we send no URLs with private data.
- **Ten-minute caching:** browsers re-check files after 10 minutes. The answer is a quick "not modified" for unchanged files, so it costs a round trip, not a download. The roadmap's "long cache lifetimes" item cannot be met on Pages.
- **Limits:** a site up to 1 GB and a soft 100 GB a month of bandwidth (GitHub Pages limits). `public/` is about 12 MB, and each visit downloads only some of it.
- **Free and simple:** deploys and the planned daily data build can both be GitHub Actions in the same repository.

## Alternatives considered

- **Vercel or Netlify:** headers and long caching through a config file. Not chosen: the owner wants one place for code and hosting.
- **Cloudflare in front of Pages:** adds the headers, but the domain's DNS moves to Cloudflare, and HTTPS needs care while GitHub issues its certificate. Possible later if embedding by other sites ever matters.
