# Relive website

This is the iPhone landing page built with React, TypeScript, Vite and plain CSS. All page images, fonts and the QR code are local. It needs no API keys or backend.

## Run locally

Use Node.js 22.12 or later and npm. Open a terminal in the extracted `relive-website` folder and run

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Start with `src/App.tsx` to change the section order. Each section imports its own stylesheet.

## Find a component

Each row names a folder inside `src/components/`. For example, the hero cards live in `HeroCards/HeroCards.tsx` and `HeroCards/HeroCards.css`.

| Component | What to edit |
| --- | --- |
| Header, Logo, Footer | Navigation, wordmark, copyright and footer links |
| Hero | Headline, description, download button and phone placement |
| HeroCards | Card alignment and background behind the phone |
| HeroMockup | Initial app screenshot and iPhone status bar |
| PhoneFrame | Reusable iPhone frame, screen and side buttons |
| EventCard | Cover photo, event title and month |
| CardGrid | Stacked and staggered column layouts, overlays and motion |
| HowItWorks | Clickable steps, keyboard navigation and matching app screens |
| FAQ | Expandable questions |
| CTA | Full-width gallery and dark overlay download sections |
| DownloadButton | App Store link, Apple and QR icons, and desktop dialog trigger |
| DownloadDialog | QR code, close button and App Store link |

Global typography, layout variables, focus styles and reduced motion rules are in `src/styles/global.css`.

## Switch the CTA

Use one of these in `src/App.tsx`. The current page uses the gallery.

```tsx
<CTA id="download-title" variant="gallery" />
```

```tsx
<CTA id="download-title" variant="overlay" />
```

You can reuse the CTA in another section. Give each copy a unique ID or leave out the optional ID. Keep one `<DownloadDialog />` on the page to enable the desktop QR code. On touch devices the download links open the App Store directly. The hero link always opens the App Store.

## Edit content and assets

- Change event titles, months and column order in `src/data/events.ts`. The backdrop uses five columns and the gallery uses seven. Each event key matches a photo in `public/moments/`. For instance, the key `festival` loads `public/moments/festival.webp`. Photos are credited in `Photography.md`.
- Edit the walkthrough in `src/data/steps.ts` and questions in `src/data/faq.ts`. The three app screenshots are `public/trips.webp`, `public/countdown.webp` and `public/gallery.webp`.
- Update external URLs in `src/data/links.ts`. The privacy and support pages are separately hosted. If the App Store destination changes, update `public/download.svg` and the Apple app ID in `index.html` too.
- Edit the page title and description in `index.html`. The Inter and Anton fonts and license files ship in `public/` and `public/moments/`.

## Build and publish

The archive contains a production build in `dist/`. To rebuild after editing, run

```sh
npm run build
npm run preview
```

The build runs the TypeScript checks first. Preview the page at the address printed in the terminal. Use a web server to load JavaScript modules. For static hosting, upload the contents of `dist/` or configure the host to run `npm run build` and publish `dist`. Relative asset paths support hosting under a subdirectory.
