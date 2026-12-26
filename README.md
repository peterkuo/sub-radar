# Sub Radar

Live site (pending first GitHub Pages publish): `https://peterkuo.github.io/sub-radar/`

**Sub Radar** is a calm, pure static web app for tracking recurring streaming, cloud, AI, and SaaS subscriptions — with **no bank login**, **no subscription limit**, **no ads**, and **100% local privacy**.

Built for phones, tablets, and desktops. Preloaded with sample subscriptions so you can explore totals, category breakdowns, multi-currency conversion, and `.ics` calendar reminders immediately.

## Features

- **Manual subscription list (unlimited)**: Add monthly, yearly, quarterly, weekly, or custom-day recurring services with categories, notes, and active/paused status.
- **Multi-currency totals**: Normalize spending across `USD`, `TWD`, `JPY`, `EUR`, `GBP`, `HKD`, `SGD`, `CNY`, `KRW`, `AUD`, and `CAD` using editable offline reference rates (anchored to `USD = 1`, 2026-12 snapshot).
- **Renewal reminders (`.ics` export)**: Generate standards-compliant RFC 5545 `.ics` calendar files with recurring rules (`RRULE`) and advance alarms (`VALARM`) for Apple Calendar, Google Calendar, or Outlook.
- **Portable JSON backups**: One-click export and import of schema-versioned backups right inside Help (`?`), with Undo support for edits, deletes, clears, and imports.
- **Offline & installable PWA**: Works offline in the browser, as an installed Home Screen web app, or as a standalone single-file HTML download (`Ctrl+S` / `⌘S`).
- **Languages**: Full `en` and `zh-TW` product UI (Beta); shared help, install, version-history, and feedback shell covers 18 languages.

## Privacy & Analytics

- Subscription records, exchange-rate overrides, and language preference stay strictly in your browser (`localStorage`). Nothing is uploaded to any server.
- Online visits to the official GitHub Pages entry send one anonymous page-view hit to [GoatCounter](https://www.goatcounter.com/help/privacy) (`https://taione.goatcounter.com/count`) using only the fixed path `/sub-radar/` and title `sub-radar`. No URL parameters, notes, prices, or offline usage are ever sent.

## Add to Home Screen

- **iPhone / iPad (Safari)**: Tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome)**: Open the **⋮** menu and select **Install** or **Add to Home screen**.

## Limitations

- Exchange rates are approximate offline reference values (not live bank FX feeds) and can be edited manually inside Help (`?`).
- Clearing browser site data removes local records unless you export a JSON backup first.
- Single-file offline HTML downloads stay at a fixed release version and never auto-update.

## Local Development

```bash
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Requires Node.js 22.15+ (no runtime dependencies, no bundler, no CDN).

## Author & License

Written under the pen name **TaiOne** (sounds like Taiwan). If these little tools make your day a bit easier, I hope they bring Taiwan a little closer to your heart.

MIT License — see [LICENSE](./LICENSE).
