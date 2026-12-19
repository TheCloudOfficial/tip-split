# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is whoever closes the bar: a manager or lead bartender. At the end of a shift they enter the tip pool and who worked, run the split, and send or show the payout list to the team. They use their own phone, standing behind the bar in low light, usually in a hurry.

Secondary: other staff who open the shared link to install the app on their own phones.

## Product Purpose

Tip Split splits a bar's tip pool between bartenders and barbacks, correct to the cent. It shows any cents left over or short from rounding, so nobody has to do the math by hand at close. Success means the closer gets the right payouts in under a minute and can send a list the team trusts.

## Positioning

It's built for one bar rule rather than a generic bill splitter: a bartender gets one share and a barback gets half. There's also an hours-worked mode on the same rule, fixed payouts for anyone, and honest rounding. It's a single offline web page with no account and no server.

## Operating Context

- Used at close, behind the bar, in a dark room, often one-handed.
- Saved to the Home Screen from a link texted, AirDropped or scanned as a QR code from another staff member's phone.
- The payout list is screenshotted or sent as text to the team's group chat.
- Built for COBA (Dallas) first, and usable at other bars and events the owner runs.

## Capabilities and Constraints

- Tip pool entry is register-style: digits fill in from the cents.
- Bartender and barback counts can be typed or stepped with + and −.
- Split modes:
  - **Equal shares** (the default): per hour = pool ÷ (bartenders + ½ × barbacks).
  - **Hours worked**: per hour = pool ÷ (bartender hours + ½ × barback hours). Barbacks earn half the hourly rate.
- Fixed payout for any person. The rest of the pool is split among everyone else.
- Each payout is rounded to the cent, and cents left over or short are always shown.
- Optional names, a payout list to screenshot, and sharing as text.
- The app link can be shared through the native share sheet, a QR code or copy link.
- **Must keep:**
  - The 1 hr / ½ hr rule as the default.
  - Nothing leaves the phone: no login, no server, and data lives only in that phone's local storage.
  - It works offline once opened, through a service worker, and can be installed to the Home Screen.
  - The payout list stays screenshot-ready.
- Hosting: GitHub Pages (thecloudofficial.github.io/tip-split). The site is a static HTML page plus a manifest, service worker and icons.

## Brand Commitments

- Name: Tip Split. Voice: plain and short, no exclamation marks.
- Colors follow the COBA Supply Order Report (see DESIGN.md).
- The COBA logo, pyramid mark and sheet watermark are never used in the app.

## Evidence on Hand

- No testimonials, usage numbers or reviews exist. Don't invent any.
- Worked example to keep true: a $1,200 pool with 4 bartenders and 2 barbacks pays $240 per bartender and $120 per barback.

## Product Principles

1. The number is the product. The two per-person results must read instantly in a dark bar.
2. Correct to the cent, and honest about rounding.
3. Fast at close: few taps, nothing to sign up for, and it works with no signal.
4. Private by default: nothing is stored anywhere but the phone in use.
5. The list must be trustworthy enough to send to the whole team as is.

## Accessibility & Inclusion

- Readable in low light, with text contrast of at least 4.5:1 and large figures.
- Touch targets of at least 44px. The app must be usable one-handed.
