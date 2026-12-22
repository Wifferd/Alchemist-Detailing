# 62. Handoff: rebrand and redesign the whole website (Dec 22, 2026)

The owner, Dec 22: **"I want to rebrand and redesign the whole website, im not liking it too much, make an hand off."**

This is the starting point for the session that does it. It replaces doc 60 as the first thing to read. Nothing has been
designed, renamed or changed yet. Docs 56 to 61 stay as history.

## 1. What is decided, and what is not

**Decided:** the owner wants a new brand and a new design for the whole site.

**Not decided (don't guess):**

- **The new name.** On Nov 28 he had none: "i havent found a name i like and think fits with elegance and a unique sound."
  He has not given one since.
- What exactly he dislikes about today's site. He said "not liking it too much", no details.
- Colours, logo, typefaces, how much motion, the domain, and whether the alchemy theme goes.
- Whether the consoles (Admin, Team) get the new look too.

Doc 56 section 6 priced a smaller job: new name, logo and colours on the same website. A full redesign is bigger.

## 2. Ask the owner first

One round, plain words. Questions 1 to 3 shape everything else.

1. **What don't you like today?** Too dark, too much gold, too much animation, too busy, hard to use, looks like every other
   "luxury" site, or something else? Show the screenshots in `docs/redesign-baseline/` and let him point.
2. **Two or three websites or brands you love**, any industry. What do you like about each?
3. **The name:** do you have one, or do you want a list to react to? His words for it: elegance and a unique sound.
4. **Does anything stay?** The black and gold, the Reveal foam, the raindrops, the Table, the logo.
5. **Does the alchemy idea go completely?** Recommended: yes, if the name goes. A half-kept theme reads as a mistake.
6. **Motion:** calm, or a showpiece like now? Recommended: one signature moment on Home, calm everywhere else.
7. **Admin and Team pages:** new look now, or later? Recommended: later; customers never see them.
8. **When?** The current site keeps taking bookings until he says "push".

## 3. Suggested order (PROPOSED)

1. **Answers** to section 2.
2. **Name.** Offer a shortlist, then check each favourite: domain, Instagram handle, a Texas business-name search and a
   trademark search. The filing and any legal check are his. Buy nothing without his OK on a fresh price.
3. **Two or three clearly different directions**: Home on a phone and on a computer, plus one price card and one booking
   step, using his real photos and real prices. Real differences in layout, type and mood, not one layout in three colours.
   The name can be a placeholder here, so this needn't wait for step 2.
4. **He picks one**, or parts of two. Write it down as the new design system.
5. **Build on a branch**, public pages in this order: Home, Services, Booking, Gallery, Contact, About, FAQ, Tips, Reviews,
   Account and Appointments. Show him each.
6. **Check** (section 8), then his iPhone look, then "push".
7. **Domain and outside accounts** (section 7).

A new design can start before the name exists. The logo, icons, share image and domain can't.

## 4. The site today

Screenshots taken Dec 22 in preview mode: `docs/redesign-baseline/desktop-*.jpg` (1280 x 800) and `phone-*.jpg` (390 x 844)
for home, services, book, gallery, reviews, about and contact. First screen of each page only, dark theme.

What a designer sees in them. This is our reading, **not the owner's words**; use it to help him answer question 1:

- Every inner page opens the same way: small gold label, wide gold capitals, a line of text, a thin gold line, centred.
- Real cars are missing from the first screen of Home, Booking, Reviews and Contact. The owner's photos come later or are dimmed.
- Prices are one screen down on Services, below the photo header and the size switch.
- On a phone, Home's first screen has the deal banner, the logo, the wordmark, a tagline, two buttons and the area line.
- Since Nov 28 all the services on Home sit behind the Reveal button, with only the footer below it. A visitor who doesn't
  press it never sees the prices, Why, or How booking works on that page.
- Small text in wide capitals is common (labels, facts, the area line).
- Reviews explains how reviews work, because there are none yet (0 in the live database on Dec 22). Never invent any.

**Home, top to bottom:** hero, The Alchemist Standard (gold drips), before/after slider, Our work photos, the Reveal, four
service cards, Why, featured review (hidden), two doors, How booking works, closing band, footer.

**Size of the code:** about 15,900 lines of JavaScript, 6,122 of CSS, 675 of HTML. Static files, no build step.

## 5. Keep this: it works, and it is what takes the bookings

A redesign changes looks. These are the business, tested over many rounds, and should carry over in behaviour:

| Keep | Where |
| --- | --- |
| The database: prices, times, rules, deals, reviews, roles | Supabase live `efpzprranvgujkblnwdj`, Migrations 001 to 003, 005 to 008, 010 to 015 (no 004, no 009). A redesign needs no database change, except the alert link in section 6 |
| The data layer | `site/js/data.js`, `config.js`. Treat as fixed |
| Booking logic: 5 steps, the re-fit, holds, drafts, the receipt | `site/js/booking.js`. It builds its own page, so logic and looks are mixed in one file: restyle first, restructure only where the new design needs it |
| Price lines, deal lines, day-fit notes | `site/js/ui.js` |
| Sign-in, account, appointments | `account.js` |
| Admin, Team, Products guide | `admin.js`, `team.js`, `guide.js` |
| Page addresses | `#home`, `#services`, `#book`, `#appointments`, `#reviews`, `#gallery`, `#tips`, `#faq`, `#about`, `#contact`, `#account`, `#admin…`, `#team`, `#contact-zip`, `#services-deals`, `#book-bw` and the other tokens. Old links must still open |
| Back, the double-tap guards, "Are you sure?" | docs 40, 47, 52 |

**Facts that must survive word for word** (docs 53, 54, 58; the database is the source, never retype prices from here):

- Parker, Texas; mobile within about 10 miles, or the customer comes to us; the same price either way.
- Phone **(945) 361-7551**. Pay in person: card, Apple Pay or tap to pay, cash, Zelle. Nothing online.
- Six services and six add-ons, priced by size. First Timer Deals until Feb 17, 2027, one per phone and per address.
- Hours: Mon to Thu 7 to 4, Fri 7 to 12 and 5 to 8, Sat and Sun 7 to 8.
- The time is held 24 hours; the owner confirms each request.
- **The owner's home address is never shown.**

**Free to replace:** `alchemist.css`, the layout in `index.html`, the look in `services.js`, `gallery.js`, `reviews.js`,
`content.js`, and all the show pieces: `hero-gl.js` (raindrops), `foam.js` (the wash), `reveal.js`, `gilt.js` (gold drips).
Doc 59 lists every animation. Ask before dropping the foam: he spent several rounds on it and said "Its feeling good".

**Photos:** `site/img/work/` has the owner's real photos, exterior and interior, and one real before/after pair (the white side
is the *after*). Originals are in his Google Drive. More photos of whole, finished cars would help any new design: ask.

## 6. Everywhere the old brand lives

**Words a visitor reads**

- `index.html`: title, description and social tags, the business data for Google (name, url, image, logo), the menu, the
  hero `h1`, "The Alchemist Standard", "Why Alchemist", the footer, the copyright line, two "shine like gold" lines.
- `content.js` (About, Contact, "A note from Alchemist"), `reviews.js` ("Alchemist replied", the GOLD DETAIL ✦ ALCHEMIST seal),
  `account.js` ("Alchemist replied"), `services.js` ("The Alchemist's Table"), `gallery.js` ("The Transmutation"),
  `booking.js` (the notice, the calendar file's title and file name), `app.js` (page titles), `404.html`, `site.webmanifest`,
  `alchemist-detailing.vcf` (the contact card, its file name is linked from `content.js`, `booking.js` and `vercel.json`).
- `data.js` line 1073: the name shown in an authenticator app. Changing it affects new setups only.
- `admin.js` and `guide.js`: checked only for the name, not read through.

**Theme words that go if alchemy goes:** The Alchemist's Table and its element symbols (Bw, Hw, Io, Au…), the Ritual, the
Transmutation, "Our chemicals make your car shine like gold", "Choose your finish".
**The symbols are also the booking links** (`#book-bw`): change what people see, keep the links working.

**Gold as a rule, not only a colour:** bookings of $200 or more shine gold in Admin, on reviews and on the Gold client card
(docs 20 to 22). If gold goes, ask what replaces "gold". Don't drop the rule silently.

**The look**

- Colour tokens at the top of `alchemist.css`. Gold is also typed into `hero-gl.js` (GOLD, GOLD_HI, CORE, AMBER), `foam.js`
  (GOLD), `gilt.js` and `reveal.js` (fallback values) and two SVG gradients in `index.html` (`#adGold`, `#ringGrad`).
- Logo: the `#ad-mark` symbol, `img/mono-metallic.webp`, `brand/`. Icons and the share image come from `tools/make_icons.py`
  and `tools/make_og.py`; they still have the older metallic gold.
- Both themes, dark and cream. Ask if the new brand needs two. One is less work and easier to keep good.

**Leave alone:** code names such as `window.AlchemistData` and `ALCHEMIST_CONFIG` (about 20 of them), the browser-storage keys
(`ad-size`, `ad.book`), old migration files and the GitHub repository name. Nobody sees them and renaming only risks breakage.

**In the live database:** one function, `booking_alert` (Migration 010), carries a link to thealchemistdetailing.com. It needs a small
migration if the domain changes, with the owner's OK. A search of the live functions on Dec 22 found no other one with the name.

## 7. Domain and outside accounts

If the domain changes, **in this order**, or live bookings break:

1. Buy it (his OK on the price) and add it to the Vercel project `alchemist-detailing`.
2. **`config.js`:** add it to **both** checks, `publicHost` and `deployed`. Without this the new address talks to the *test*
   database, which is paused, and nobody can book.
3. `vercel.json`: the noindex rule names the current domain. Without a change, the new domain tells Google to stay away. Also the
   two redirects from the old vercel.app address. Check `index.html`'s own noindex script the same way.
4. Canonical and social links, `sitemap.xml`, `robots.txt`, the contact card, the calendar file, the alert link (section 6).
5. Supabase: check the allowed site address in the Auth settings.
6. **Keep thealchemistdetailing.com renewed and forwarding.** His printed cards and their QR code point to it (doc 56).

His own list: the business name filing, Square, Google Business Profile, Instagram (**@alchemy_details**), cards, the text-code
sender name in Twilio. Not legal advice.

## 8. How to work

- Repository `Wifferd/Alchemist-Detailing`. `Wiffy_Washes` is an old copy: don't build in it. Branch from `main`; never commit
  to `main` directly.
- **Nothing goes live until he says "push".** Then: fast-forward `main`, check both Vercel builds by the full commit id, write the
  ids in the docs. No pull request unless he asks.
- He is not a developer: plain words, pictures, one recommendation per question. He reviews on an iPhone.
- Preview: `python3 -m http.server 8080 --directory site`. Example data, nothing is sent.
- **Test database: paused, and he said it stays paused.** So live bookings can't be rehearsed on a real database. Keep the data
  layer untouched and that matters much less.
- Checks before a push: `tools/qa/check_site.sh`, `heads.py`, `budget.py`, a phone width of 360, no sideways scroll, keyboard,
  reduced motion, no WebGL, and one booking walked to the Summary. The kit was written for today's layout, so parts of it will need
  updating.
- iPhone lessons that cost days: no script that scrolls the page under a finger (doc 35), no `overflow: hidden` lock,
  `svh` and `lvh` differ (doc 55), no regex lookbehind.
- CLAUDE.md's "Design system" section describes the old look, and its gold values were already out of date (one flat gold since
  Nov 28, doc 58 section 19). Rewrite it when the new design is chosen.

## 9. State on Dec 22, 2026

- This handoff and the screenshots are on the branch `claude/zen-fermat-59sjyv`. `main` is `a2c9c4c`; its site code is that of
  `3b9b14a` (Nov 28), unchanged since.
- To return to the current site after a redesign: Vercel, promote live `dpl_5U4pxUgbhBGHTHNbjAXY3ddR3Dki` and test
  `dpl_7YyATaE5XpeSfiHJzMTZ5kxu4ihH` (both `a2c9c4c`, READY on Dec 22).
- Live database, read only: guest booking on; bookings so far 1 completed, 3 cancelled, 1 declined, none upcoming; 1 admin and 1
  customer account; 0 reviews; deals end 2027-02-17.
- **Accounts:** a customer account was made on Nov 28, so sign-ups worked that day. Today's setting was not checked (it is in the
  Supabase dashboard). The CLAUDE.md heading that calls accounts "not live" is out of date (doc 57).
- Never checked on a real iPhone, as far as the docs say: the page lock during the foam, the running drops, the flat gold.

## 10. Older questions still open

They matter only if the new design keeps the thing they are about: "Launch prices while we earn our first reviews" with the higher
prices; the returning visitor's price line; the inside question after the date (doc 56 section 4); the wallet and loyalty work saved on
the `wallet/*` branches; doc 59's animation ideas (**on hold** until the new direction is chosen).
