# EFEL · Calendar and club progression

## 27 November 2026 · Starting point

Branch upgrade/calendar-club-progression starts at b72da01 (efel-prod06). Production contains the 09–11 friendly, appearances, sanctions, roster and fair-market upgrades. Read these before changing any financial or fixture RPC.

### Planned work, recorded before implementation

1. Trace the scheduling controls through both the match modal and main calendar. Use one proposed time, keep existing multi-time invites answerable, and provide invitations from a selected day.
2. Build availability and private manager communication around existing match and friendly records. Verify participant access, optional messages and responses with isolated accounts.
3. Count confirmed friendlies for relationships, opponent variety and fan progress. Verify the rolling weekly payment caps of eight per club and three per opponent independently from activity recognition.
4. Model a gentler three-season euro economy. Reserve a modest salary for ordinary players and a visibly higher salary for elite players. Check champion and active mid-table routes to a marquee signing. Check stable identities, verified max rating, actual GP costs and existing ownership before any production conversion.
5. Record actual files, commits, test results, release status and data gaps here as work progresses.

Existing evidence: standard.json rows contain a card ID, name, position, rating and artwork index. The rating field alone does not establish a trained MAX OVR. Keep the live GP ledger intact while evaluating conversion.

## Implemented on the release branch

The first commit d3c9dbb contains the plan alone. The baseline b72da01 remains a recoverable frontend checkpoint.

- app.js, assets/ui/v5.css, index.html and sw.js implement efel-prod07. The match action now opens a single-time editor directly in the visible modal. All calendar dates open, including dates without fixtures. Managers can publish/remove availability intervals, select a day or opponent, invite to a friendly or an existing open fixture, and accept or counter a proposal. Existing multi-time proposals remain answerable. Date inputs and calendar markers use the browser's local time zone and database timestamps carry offsets.
- supabase/migrations/20261127103836_calendar_club_activity.sql adds manager availability, participant-only private messages, two invoker RPCs for invitations with optional messages and a confirmed-match aggregate. A failed note rolls back the associated proposal. New reciprocal friendly requests share a transaction lock. In Messages, managers can open a contact, read the latest 50 messages, refresh and reply. No message content is copied to league news.
- The migration changes friendly limits to eight paid per club and three per pair over the existing rolling seven-day window. The live fee and win bonus retain their configured GP values. Each finalized friendly contributes one fan to each club regardless of payout. Pair badges unlock at 5/10/30. Opponent-variety badges unlock at 3/5. Counts come from finalized database records, independent of the recent-news cutoff.
- tools/review-ratings.py checks the exact card ID on PESDB, standard category, name, position and base rating. assets/verified-ratings.json contains ten verified cards. Mbappé is 85 base / 95 MAX. Salah's two versions peak at 93 and 92. Son's peak at 89 and 83. Both market lists prefer the highest verified MAX for a group only if every version in that group has been verified. Owned variants, a manager's bids, and shortlisted variants remain accessible. Legacy transactions and server-side ownership still use card IDs. The source rate-limited subsequent checks. See each JSON record for its reference.
- The administration screen provides a working three-season euro simulator using assets/ui/economy-model.js. The active schedule is 14 rounds spaced three days apart. At six modeled weeks per season the champion playing six paid friendlies per week can fund a €200m signing and €6m salary after season two, including the existing squad's next payroll. Fourth place with eight per week can do so after season three. The model assumes repeated placings, full season completion and no gains from player sales. Optional 82 MAX purchases cost €35m with a €2m seasonal wage each.

### Verification

- tests/calendar-db.cjs loads repository SQL 01–03 and 06–11 plus the new migration into isolated PostgreSQL with synthetic users and clubs. It covers both invite types, acceptance, participant-only message reads, availability ownership, payout caps and activity totals. Sixteen confirmed friendlies produced eight paid matches for the tested club, with all sixteen counting towards relationships.
- tests/calendar-postgres.cjs additionally runs 40 simultaneous authenticated reads and competing reciprocal friendly requests against a disposable PostgreSQL 17 server. Only one invitation was created. Run with node tests/calendar-db.cjs --postgres with embedded-postgres and pg installed, or run the default test with @electric-sql/pglite.
- tests/browser.cjs checks 12 manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px using isolated Supabase fixtures. It exercises the modal, calendar invitations, availability, messages, verified MAX, canonical Son entry and simulator as well as existing auction, transfer, score and auth UI checks. tests/economy.cjs validates three seasonal paths and the opening budget arithmetic.
- Browser screenshots use synthetic QA data. [Mobile calendar](docs/calendar/calendar-390.png) and [desktop calendar](docs/calendar/calendar-1440.png).

### Handoff for the next contributor

The euro simulator is a preview. The active ledger, contracts, bids, offers, transfers, squad eligibility and prices still use the established GP rules. The 200-to-1 example is a design anchor. This release did not establish official GP acquisition prices for the catalogue. Obtain verified bulk card/price data, measure the pool below 70 MAX by position, reconcile existing ownership and commitments, and validate an explicit season-boundary conversion including NPC budgets before activating euros or retiring IDs in the database. The prototype reserves next-season salaries when assessing affordability. It does not charge clubs.

Mid-season and final fan awards, archived winners, read receipts, push messaging and full-catalogue MAX coverage are not part of this release. Threads currently load the latest 50 messages; old messages remain in the database. New proposals from this release use one time. Prior clients can still use the legacy scheduling RPCs. The SQL tests use fixtures and production verification is read-only apart from the release migration itself.

### Production release record

Release implementation commit 087beb73451f66d11975f7e6e7504b7f0c65b0df. [PR #5 and its integration status](https://github.com/vktenidis/efel/pull/5). [GitHub Pages deployment history](https://github.com/vktenidis/efel/deployments/github-pages). [Production website](https://vktenidis.github.io/efel/).

Applied the calendar_club_activity migration to the connected EFEL Supabase project. Read-only verification found both new tables enforcing RLS, five policies, both new RPCs executing with caller privileges, and anonymous roles excluded from private messages and invitations. Live payment settings were confirmed as 8/3, participation 1,500 GP and win bonus 500 GP. No production match, invitation, message, roster, balance or payout was created for testing. The post-migration security advisor returned no finding naming a new calendar object. For frontend deployment verification compare the published app.js and index.html to this release; the cache marker is efel-prod07.

## Euro equivalents and player presentation · 27 November 2026

Starting from f4c2f1c. Add display equivalents using the requested eFootball GP anchor, audit the price inputs actually present, correct the office league-position suffix, integrate player photography into cards and check the published UI at mobile and desktop sizes. Keep all financial actions in the current EFEL unit and distinguish verified reference values from estimates.

### Release efel-prod08

The display anchor is €200 per eFootball GP. With the active conversion setting of three eFootball GP per EFEL GP, an offer of 65,000 EFEL GP displays as €39 million. The club office, budget, catalogue, cards and transfer screens show the equivalent. Offer fields still accept EFEL GP, update their euro preview as the manager types and submit the original GP amount. No SQL or financial rule changed in this release.

The club office has a locally optimized original tunnel photograph and more spacing between the league rank and ordinal suffix. The player card combines a portrait, rating, position, value and ownership crest on one surface. Original art and photo credits are available in player details. Fourteen credited Commons photographs were added, including Neymar Jr, Jack Grealish, João Cancelo and Dominic Solanke. Portrait coverage increased from 115 to 129 card IDs (100 to 114 footballer IDs). Across the 19,254-card catalogue, 776 cards have direct artwork and 819 have at least one identified image, up from 811. Manager-league rosters have 87 of 199 cards with an identified image. The dated roster snapshot and methodology are reflected in media-coverage.json.

The catalogue and seed agree on all 19,254 IDs, names, positions, base ratings and artwork indexes. All seed prices are 5,000 GP. A read-only check of the live player table found 16 different EFEL prices and no column for a sourced in-game GP acquisition price. Current eFootball estimates come from base OVR brackets. No complete official GP list was verified or imported.

There are now 337 verified MAX ratings, previously ten. New records use the original artwork index and the matching printed base value. Cards without a legible matching value retain base OVR unless an independent card-specific source verifies MAX. A total of 18,917 still need a MAX source. Of 1,094 candidate multi-version groups sharing a base identity and name, three have complete MAX evidence. The market can hide three secondary variants, with exceptions for ownership, bids and shortlists. Existing card IDs remain intact.

[Download the card-ID handoff CSV (gzip)](docs/catalogue/standard-review.csv.gz). It includes all cards, current MAX evidence and empty columns for verified in-game GP and its source. Use the exact card_id for matching, and keep version-specific evidence. Regenerate with `python tools/audit-standard.py --export standard-review.csv`. Author, licence and modification details for the new photographs are in assets/media.json.

Playwright passed 12 manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px. The browser measured a positive gap between the numeral and suffix at each width. It decoded an added local photograph, displayed 65,000 GP as €39m, updated the preview to €36m for 60,000 GP and asserted that the transfer requested 60,000 GP. Other isolated flows include bids, scores, scheduling, private messages and admin gating. JavaScript syntax, economy scenarios, catalogue reconciliation and image decoding also passed. Screenshots use test clubs and budgets.

[Mobile office](docs/matchday/home-390.webp) · [Desktop office](docs/matchday/home-1440.webp) · [Mobile player details](docs/matchday/player-390.webp)

## Euro transactions and navigation · 27 November 2026

Baseline b4e3873. Audit manager-facing currency entry, confirmation and settlement. Introduce exact euro entry with validation against the league's existing settlement precision, review navigation groups and mobile access, expand licensed portraits, test financial requests on fixtures and check the published build.

### Release efel-prod09

Managers enter euros for sealed bids, transfer proposals and counters. The confirmation, offer history, fees, balances, admin budgets, prizes and friendly payouts use the league's euro denomination. Market price filters take millions of euros. One historical accounting unit settles exactly €600. This rate is fixed independently of the card-pricing configuration. With the existing integer ledger, €600 is the smallest settlement step. Unsupported amounts are rejected before submission and in the euro RPCs. Existing clients, pending bids, rosters, balances and audit records keep their original accounting units.

The additive euro_transactions migration adds three caller-privilege euro RPCs and a checked numeric conversion. It delegates settlement, locks, permissions and competition checks to the existing routines. Its production verification checked the four functions, denied anonymous execute, authenticated grants and the exact read-only conversion of €39,000,600 to 65,001 units. The security advisor returned no entry naming the new functions. No production transaction or balance change was used for QA.

The phone navigation has five primary destinations. The Menu groups club operations, competition and account actions, with direct access to the formation, finances, messages and role-gated administration. Desktop users can use the same directory. The office allows long club names to wrap. Local photography increased from 129 to 144 mapped card IDs and from 114 to 128 identified players. Fourteen additional optimized, attributed photographs include Haaland, Kane, Vinícius Júnior and Neuer. One rear-view image was excluded from this and future imports of that photograph.

Player details show the league price in euros and the current Standard GP price from PES Master where available. The price review checked the player's card ID, name, position, Standard category, GP field and visible price. There are 210 sourced current prices, including all 199 cards in the manager-league roster snapshot. The source reports a different base rating for all 210. Details distinguish the source OVR from the catalogue OVR and link to the dated quote. The other 19,044 cards use a labeled base-OVR estimate when configured. Neither verified MAX records nor league prices were derived from these quotes. The matching CSV distinguishes a current Standard quote from an exact historical quote. Run tools/review-standard-prices.py with explicit card IDs to refresh selected records.

The isolated database test covers an actual euro bid, proposal, counter, acceptance, both wallet deltas and ownership. It rejects fractional, out-of-step, negative, null and overflowing amounts, and denies anonymous access. PostgreSQL 17 also passed the existing 40-reader and reciprocal-invitation tests. Browser QA uses fixtures at 360, 390, 430, 768, 1024, 1440 and 1920 px. Production smoke tests are signed out.

[Mobile menu](docs/euro/menu-390.webp) · [Desktop menu](docs/euro/menu-1440.webp) · [Player details and sourced GP](docs/euro/player-390.webp) · [Updated card-ID handoff](docs/catalogue/standard-review.csv.gz)

## Manager office and club match history · 28 November 2026

Baseline 19ab084. Compress office alerts into actionable symbols and short labels, make the week and budget tiles fully clickable, improve supporter contrast and friendly help, and show top squad market values plus dated, crested scorelines. Verify at phone and desktop widths before publication.

### Release efel-prod10

The manager office now renders short alerts with symbols for contract expiries, missing managers, pre-agreements, positional cover, lineups, offers and scheduling. The contract badge reflects the current count. Unmanaged opponents display their crest and a suited manager with a red cross. Existing actions for accepting a result or activating a player remain explicit.

The entire week and budget panels open their analyses with a pointer or keyboard. Both the weekly summary and detail include renewal costs. Raised edges and restrained gradients distinguish actionable tiles. The mobile modal sits above the fixed navigation.

Club profiles list the five highest current EFEL market values, with deterministic tie-breaks. The roster valuation sums those market values. Each scoreline shows home and away crests and the home-first score, with the latest dated results first on the profile. The app stores agreed kickoff and result events, without a dedicated played-at timestamp. The date label identifies agreed kickoff, finalization, or the last score update. Unknown dates remain explicit.

The fan button pairs a high-contrast count and meter with a crowd icon. Tapping it opens the explanation, current opponents and badges. Friendly payouts and weekly limits have a separate help bubble with live configuration. Bubbles support closing by button, outside click and Escape.

Playwright passed 12 manager routes at seven widths from 360 to 1920 px. At 390 and 1440 px it also exercised mouse and keyboard tile activation, the 13-contract fixture, manager vacancy icon, price-based ranking, two-crested away scoreline, timestamp fallback and fan/friendly bubbles. The popover stayed within the viewport and Escape left the underlying club dialog open. Fixtures were isolated. JavaScript syntax and the existing three-season economy tests passed. No database migration required.

[Office alerts](docs/office/office-alerts-390.webp) · [Club profile](docs/office/club-390.webp) · [Friendly help](docs/office/friendly-help-390.webp)

## Navigation directory refinement · efel-prod11

Starting from c2db00f, refined the full menu with clearer group headings, higher-contrast labels, subtle photographic backgrounds and raised touch surfaces. Added visible keyboard focus and reduced-motion support. Existing destinations, role checks and actions are retained. Playwright passed 12 manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px, including the menu-to-calendar transition, mobile navigation and admin gating. The font inheritance adjustment was inspected alongside the menu layout. Subsequent sections remain available for separate, complete upgrades.

## Club workspace refinement · efel-prod12

Starting from 37a2f36, refreshed the club header, surfaces, squad rows and seven-section navigation. Selected tabs now expose their state to assistive technology. On narrow screens, financial statistics and tab buttons use two columns for readability. Playwright traversed all seven tabs at 360, 390, 430, 768, 1024, 1440 and 1920 px and checked selection and horizontal overflow. The broader twelve-route suite and existing action tests passed. No database changes.

## Market workspace refinement · efel-prod13

Starting from ad8226d, refined the catalogue surface, search controls, filters, result rows and card-view selection. Empty searches now explain how to clear filters. View toggles expose their pressed state and keyboard focus is visible. Playwright passed twelve routes at 360–1920 px and verified search, empty results, reset, card/list switching, player details, pagination and an isolated bid. No database changes.

## Calendar and matchday refinement · efel-prod14

Starting from 6d97981, refreshed calendar days, month navigation, matchday selector, match rows and friendly panels. Added accessible names to month navigation and visible keyboard focus. The browser suite passed at 360, 390, 430, 768, 1024, 1440 and 1920 px. It checked next/previous month, calendar invitations, friendly invitations, match result submission and the existing twelve manager routes with fixtures. No database changes.

## Standings and club directory refinement · efel-prod15

Starting from 2b8ac8d, refined the standings table and club directory surfaces, row contrast, club-colour headers and keyboard focus. The horizontally scrollable standings region now has an accessible name and can receive keyboard focus. Playwright passed twelve routes at seven widths from 360 to 1920 px and opened club profiles from both standings and the club directory. No database changes.

## Mobile standings correction · efel-prod16

Starting from 7c6a36c, aligned each club crest with its name and restored all statistics to the horizontally scrollable mobile table. A visible hint explains the gesture. Playwright checked logo/name geometry, horizontal scrolling and club-profile opening at 360, 390 and 430 px, plus the twelve-route suite through 1920 px. No database changes.

## Mobile office fitting · efel-prod17

Starting from d34bb30, the weekly summary and lineup each occupy a full mobile row. Weekly amounts can wrap within their tile, and the PES and portrait lineup views have more room. Browser QA checked widths 360, 390 and 430 px, both pitch modes, an eleven-player fixture and a long monetary value. The twelve-route suite passed through 1920 px. No database changes.

## Transfer desk and league paper refinement · efel-prod18

Starting from f747f96, refined transfer scouting rows, offer surfaces, window status and input focus. Adjusted the newspaper header and close control for mobile. Playwright passed twelve routes at seven widths, including transfer search, offer and counter-offer fixtures. A populated newspaper fixture was opened and closed at 390 and 1440 px with no document overflow. No database changes.

## Newspaper and rules refinement · efel-prod19

Starting from 647aab0, redesigned the league newspaper with warm paper colour, fine texture, serif headlines, double rules and a single-column mobile reading layout. Refined the rules reading surface and search focus. Playwright passed twelve routes at seven widths, including rules search/reset and a populated newspaper opened and closed at 390 and 1440 px. No database changes.

## Messages and manager profile refinement · efel-prod20

Starting from c8451c2, refined contact rows, conversation messages, the message editor and manager profile statistics. On narrow screens, profile statistics use two columns and long text can wrap. Playwright passed twelve routes at seven widths, opened manager profiles without dialog overflow and sent a message using isolated fixtures. No database changes.

## Sign-in and organiser workspace refinement · efel-prod21

Starting from cb0b041, refined the sign-in surface and organiser form contrast, touch targets and mobile sizing. Playwright passed twelve routes at seven widths, verified sign-in wiring and role-gated administration, and checked the admin screen at 390 px without document overflow. Configuration actions used isolated fixtures. No database changes.

## Player and transaction dialogs · efel-prod22

Starting from 5d6c207, refined player detail and transaction confirmation surfaces, keyboard focus, value wrapping and mobile amount fitting. Playwright passed twelve routes at seven widths, checked player values and a transfer confirmation using isolated fixtures. No database changes.

## Match and notification dialogs · efel-prod23

Starting from fbdd554, refined match and notification dialog surfaces, team-name wrapping, score presentation, touch targets and keyboard focus. Playwright passed twelve routes at seven widths, opening notifications and a match dialog without horizontal overflow. The existing scheduling, friendly and result fixture flows passed. No database changes.

## Budget and lineup editor refinement · efel-prod24

Starting from b9f489a, refined budget analysis surfaces, amount wrapping, lineup rows, empty slots and keyboard focus. Browser tests passed twelve routes at seven widths, changed formation and invoked automatic lineup using fixtures, and checked the budget dialog for overflow. No database changes.

## Loading and empty states · efel-prod25

Starting from 74a32bb, refined loading, error and empty-result surfaces, added status/alert semantics and reduced-motion handling. Playwright passed twelve routes at seven widths, including an empty match schedule at 390 px and the existing empty player search. No database changes.

## First-time guidance and help · efel-prod26

Starting from 76675f5, refined the onboarding and contextual help dialogs, mobile action layout and keyboard focus. Updated the onboarding match description to mention calendar availability and friendly invitations. Playwright passed twelve routes at seven widths, including onboarding advance/skip and activation help at 390 and 1440 px. No database changes.

## Product issues and handoff · 28 November 2026

The owner requested small, independently testable changes, with this handoff kept current for Claude. Ordered backlog:

1. Remove the redundant "Ενδεκάδα" entry beside "Η ομάδα μου" in the main menu. Keep lineup accessible inside the club workspace and retain existing direct links.
2. Unify the market and transfers navigation and reduce the density of transfer screens.
3. Combine matches and calendar navigation into a single coherent destination.
4. Redesign the club directory to reduce noise and make clubs understandable at a glance.
5. Replace the Transfermarkt player link with a verified EFHub or eFootball database search link.
6. Review catalogue cards below 65 rating and design a mid-season academy exception. Avoid removing owned records or losing player history.
7. Review game-GP-to-euro pricing at 1,000 euros per game GP. Distinguish an in-game acquisition cost from EFEL transaction prices; actual bids can exceed the starting value. Review existing budgets, contracts and incomplete price coverage before financial changes.
8. Design dynamic season pacing around completion of the first half and unanimous manager consent, with notification and bounded nudges. Recalculate transfer windows and proposed dates coherently, including concurrency and missed votes.
9. Create layered navigation with simple first-level choices and connected detail screens.
10. Add discoverable mobile installation and investigate notifications.
11. Improve player image loading speed.
12. Investigate duplicate lineup players; design drag-and-drop and reliable automatic saving.
13. Centralize player actions in player details, including contract management and a game database search; reconsider comparison.
14. Show both managers and their photographs on the match card.

The finance, academy, season progression, push and lineup persistence items need end-to-end design and isolated tests. No production data migration should be assumed. Existing verified MAX and source-price limitations are recorded in the earlier release entries.

### Completed first item · efel-prod27

Removed the duplicate lineup entry from the full navigation menu. The club entry, lineup tab and existing direct links remain available. Playwright verified one club entry, no duplicate lineup menu entry, and twelve routes at widths from 360 to 1920 px. The remaining items above are pending.

### Player search link · efel-prod28

Completed backlog item 5 as a small independent change. Player details now link to a Google search restricted to eFootBase and the exact displayed name. The link identifies Google as the intermediary. It does not assert a verified player match; users select the correct result. Browser QA checked the encoded Mbappé query and passed twelve routes at seven widths. No database changes. Items 2–4 and 6–14 remain pending.

### Match managers · efel-prod29

Completed backlog item 14 for league match details. Both home and away managers appear with their existing avatar and profile link; clubs without a manager and automatic clubs have explicit labels. Playwright checked two manager links and avatar elements in a match fixture, plus twelve routes at seven widths. No database changes. Remaining backlog items 2–4 and 6–13 are pending.

### Roster player entry · efel-prod30

Partial progress on backlog item 13. Removed the redundant "Διαχείριση" button from roster rows; the existing player name and portrait open the same player detail. Playwright checked the roster-to-player interaction and passed twelve routes at seven widths. Contract-management consolidation and other item 13 work remain pending. Image audit found existing lazy/async loading and service-worker caching; no performance improvement was asserted or deployed, and item 11 remains pending measurement.



## Lineup duplicate correction · efel-prod31

A starter selected from the roster list could be inserted into another occupied position without removing them from the original slot. The editor now swaps starters, and handles a starter/substitute swap regardless of selection order. Focused JavaScript checks covered starter swaps, bench swaps and empty slots; Playwright checked the populated lineup at mobile width and passed all twelve manager routes at seven widths from 360 to 1920 px. A read-only live query found zero clubs with duplicate saved starters at the time of review. No database or saved lineup data was changed.

Remaining item 12: the server endpoints still save starters and bench separately and do not enforce uniqueness across both arrays; automatic saving, drag-and-drop, and atomic persistence require further design and isolated tests. Existing Supabase security advisor notices about authenticated SECURITY DEFINER functions warrant a separate authorization review; they do not alone establish an exploit. The advisor also reports unindexed foreign keys and a policy performance warning. No broad permission or data changes were made.
## Atomic lineup and bench saving · efel-prod32

The squad editor now submits formation, all eleven starter slots and up to twelve bench players in one call to efel_save_squad. The server validates the formation, slot counts, active starter ownership, bench ownership, and uniqueness across both lists before one update; malformed or rejected submissions leave the previously saved squad untouched. The editor retains unsaved status after an error, prevents simultaneous saves, and does not clear edits made during an in-flight request. Existing squad records were not rewritten.

The migration 20261128165112_atomic_squad_save was applied to the connected production database; anonymous execution is denied and authenticated access uses efel_require_club. The security advisor reports the new function in the existing category of authenticated SECURITY DEFINER calls; this endpoint is deliberately callable and performs club ownership checks. PGlite tests with isolated users verified successful save, atomic rejection, duplicate starter/cross-list rejection, ownership and anonymous access. Playwright tested failure and retry with isolated fixtures and passed twelve routes at 360–1920 px. No live test squad was written.

Old clients can still invoke the existing separate lineup and bench functions; they are retained for compatibility and do not enforce the new cross-list checks. Review legacy endpoint retirement and stale clients separately. Automatic saving and drag-and-drop remain backlog item 12 and are not implemented in this release.
## Squad autosave and drag controls · efel-prod33

The squad editor now debounces changes and saves the current formation, starters and bench using the atomic RPC. Saves are serialized: changes made while a request is in flight are saved afterwards. The pending state survives in-app navigation; closing or reloading with pending changes invokes the browser's leave warning. The editor reports saving and failed saves, retains failed edits, and offers an immediate retry. Once saved, the local club view updates before the next data refresh. Automatic lineup selection now chooses only activated roster players, as required by the existing server rule.

Each roster row has a drag grip for moving a player onto another roster row or pitch position using pointer or touch input; existing tap/keyboard selection remains available. The rest of the row retains normal touch scrolling. Browser fixtures tested an unsuccessful save and retry, sequential changes during a delayed save, navigation while saving, mouse dragging, emulated touchscreen dragging, and twelve routes across 360–1920 px. No database schema or production squad data was changed.

Limits: drafts are retained in the current page session, not across forced tab termination; the browser warning cannot guarantee delivery when the page is forcibly closed. Legacy separate save endpoints remain available to older clients as documented in prod32.


## Squad drag layout and feedback correction · efel-prod34

The owner reported that prod33's new grip broke the squad row layout and gave no visible indication of dragging. Restored a compact three-column row for grip, player and card at mobile and desktop widths. Dragging now shows a floating player label, dims the source, highlights the drop target, and scrolls at viewport edges. Existing selection and autosave remain available.

Browser QA checked row geometry and horizontal overflow at 360, 390, 430 and 1440 px; inspected the 390 px row and an active drag screenshot; tested visible feedback, drop and cleanup using mouse and emulated touch; and passed the twelve-route suite at 360–1920 px. No production squad data or database schema was changed.


## Drag from pitch to squad list · efel-prod35

Managers can drag an occupied pitch position directly onto a player in the squad list or another position. The moving label identifies the player, the target highlights, edge scrolling permits reaching the list, and tap selection remains available. Both PES and portrait pitch views support dragging; image native dragging is suppressed. Pointer capture begins only after movement so normal taps keep working.

Playwright verified pitch-to-bench swaps with emulated touch and automatic scrolling on 390 px, and with mouse in the portrait view on desktop; it checked selected-state taps, visual feedback, autosave, and the existing twelve routes at 360–1920 px. Tested with isolated fixtures; no database changes.


## Matches and calendar navigation · efel-prod36

Backlog item 3: the main navigation and menu now use one calendar entry for the combined matches/calendar destination. Both calendar and matches pages show a shared heading and clear links to switch between the calendar and matches/friendlies. Existing #calendar and #matches URLs remain valid, including links from alerts and existing match actions. The main navigation identifies either view as the same destination. Existing match, friendly and calendar behavior is unchanged.

Playwright checked both direct links, navigation between views, active state, one menu entry, no horizontal overflow, existing invitations/results flows and twelve routes at 360–1920 px. Inspected both hub states at 390 px. No database changes.


## Market and transfer navigation · efel-prod37

Backlog item 2: the main navigation and menu now use the single market entry for the player catalogue and transfers. Both existing #market and #transfers routes remain valid and show a shared switcher; incoming-offer counts appear on the market entry and transfers tab. Transfer scouting is collapsed by default and can be opened from its heading or the New Proposal button; search and offer functions remain available.

## Club directory clarity · efel-prod37

Backlog item 4: added an introductory heading, simplified manager status, compacted club statistics and made all roster panels initially collapsed with a visible player count. Club profiles, roster details and eligible claim/release actions remain available.

Browser QA verified direct links and switching, active navigation, one market menu entry, collapsed scouting and the New Proposal shortcut, transfer search/counter-offer/new-offer flows, club profile and roster expansion, and twelve routes at widths 360–1920 px. The 390 px market header and club cards were visually inspected with synthetic data. No database changes.


## Owner clarification · simulation and economy

On 28 November 2026 the owner clarified that the league and progress are a simulation and explicitly authorized changes to the economy. The existing pricing backlog remains in scope, including the requested €1,000 per eFootball GP reference; verify the actual meaning and coverage of source GP prices and test resulting balance/contract behavior before choosing a concrete conversion. Previous notes describing production-data migration as out of scope should not be read as withholding the owner's current authorization.

## Install guidance and player image caching · efel-prod38

Backlog item 10: added an Install EFEL action in the account menu. It gives iPhone and general browser instructions and offers the browser's installation prompt when available; an already-installed app gets an appropriate message. The app explicitly states that closed-app notifications are not yet available. Web Push was investigated: support requires browser permission, service-worker subscription and a server sender; on iOS it is supported in installed home-screen web apps. No notification subscription or server sender was added.

Backlog item 11: player portraits and sprite sheets now use a separate, bounded cache (200 entries), retained across application releases. Only same-origin public static player assets are included; external crests and application data are unaffected. Existing lazy image loading remains. On an isolated local test with 350 ms simulated network delay, the first sprite fetch took about 402 ms and the repeated fetch 2 ms without a network request; the cache remained available after a service-worker update. This is a simulated measurement, not a live-device speed guarantee. Cache-first assets at the same URL persist: bump MEDIA_CACHE when replacing existing images, so clients receive updated files.

Browser QA exercised install guidance, an iPhone user-agent fixture, a simulated install prompt and all twelve routes at 360–1920 px. The service-worker test checked repeat fetches and worker upgrade retention. No database change or production squad data write.


## Owner correction: official Standard GP prices only · 28 November 2026

The owner explicitly rejected calculating card prices from OVR. The required inputs are official GP prices for the specific Standard cards, with the requested conversion of 1 GP to EUR 1,000; transaction bids may differ from the starting price. Do not implement or deploy an OVR-derived substitute, and do not label unofficial or mismatched data as official. The working OVR-pricing proposal was abandoned before any migration or live price update. Existing EFEL prices remain in place and are still based on the old OVR approximation until official data can be verified.

The current catalogue contains 19,254 cards; assets/standard-prices.json has 210 PES Master quotes and 19,044 entries without a quote. All 210 available quotes report a base OVR different from the catalogue, so neither identical card version nor official provenance is established. `tools/audit-standard-coverage.py` reports the current comparison; matching OVR alone is not sufficient to establish identity. The official eFootball Standard Player List is accessible within the game; no complete official price export was established during this review. Await the owner's direction on a source or access to the game before applying prices.

Any future change must validate identity, price source and version; handle missing or removed cards explicitly; test the treatment of open offers and pre-agreements; and retain clear accounting for prior balances and history. The owner has authorized financial changes within this simulation; the blocker here is missing verified card-price data, not permission to modify the economy.

## Official-price collection and account safety · 28 November 2026

The owner authorized viewing the open eFootball game only if it did not risk a flag or ban. Konami's published terms prohibit unapproved scraping or data mining and warn against automation software or bots for unfair advantage; Konami has also reported suspensions for suspected automated tools or macros. Because zero risk cannot be established, do not automate the game or systematically gather its data on this authorization. Ask the owner about a permitted source or a safe, user-controlled way to share specific prices. The earlier OVR-derived pricing proposal was not applied. References: https://legal.konami.com/games/efootball/terms/tou/en-us.html and https://www.konami.com/efootball/en/topic/news/5907



## Owner-authorized in-game Standard sample · 28 November 2026

After the account-risk explanation, the owner explicitly directed us to obtain the information from the open game. Seven GP prices were visually read from the game's Standard Player List and recorded in `docs/catalogue/in-game-standard-sample-2026-11-28.json`. Matches to EFEL catalogue entries use visible name, position and base OVR only; the game did not expose its underlying card IDs, so these remain candidate matches, not verified identical historical cards. No player was purchased and no EFEL prices or budgets were changed.

Visible sample: Kylian Mbappé 450,000 GP; Vitinha 420,000; Erling Haaland 450,000; Vinícius Júnior 420,000; Harry Kane 300,000; Mohamed Salah 200,000; Son Heung-Min 200,000. These are direct observations from the open game on the date above, not an assertion that they remain current indefinitely.

The owner was warned that collecting the full 19,412-player on-screen list manually would be very costly in time and usage. Keyboard and mouse inputs did not reliably move the list in this session; controller/key mapping is being clarified before more collection. The previous safety note applied to the earlier conditional instruction; the subsequent explicit user instruction authorizes a limited trial after the risk was disclosed, not any claim of zero account risk.


## Player contract actions · efel-prod39

At the owner's direction the official GP price collection is paused; the seven in-game observations remain in the repository and no GP-based repricing was applied. Continued with backlog item 13: an owned player's detail card now groups contract expiry, eligibility, exact renewal costs for one and two seasons, and release availability near the top. The contract table opens that same player card; the club-directory roster no longer has a separate release button. Existing renewal and release confirmation and server-side rules remain unchanged. Other clubs' players do not expose this contract panel. Comparison and any further player-action consolidation remain open under item 13.

Browser QA used isolated manager and roster fixtures at 390 and 1440 px, verified exact one/two-season costs, expiry and transfer-window states, no renewal/release RPC before confirmation, isolated confirmed actions, ownership gating, club-directory routing, and player-card overflow. Inspected both mobile and desktop contract panels. The twelve-route suite passed at 360–1920 px. No database changes or real roster transactions.

## Player comparison correction · efel-prod40

Starting from 52b9efa (prod39), reviewed the latest contract consolidation and remaining backlog. Owned-player contract actions are centralized; comparison and broader player-action consolidation remain open. This release addresses comparison: a missing numeric statistic no longer marks either player as better, and selecting the same player again cancels a pending comparison. Existing prices and the paused official GP collection are unchanged. No database change or live transaction.

Playwright with isolated fixtures passed the twelve manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px. At 390 and 1440 px it exercised selection, cancellation, a two-player comparison, missing values and dialog overflow. The first test run inadvertently reached a pre-existing local server on port 8765; rerunning against the actual checkout on a separate port passed. JavaScript syntax passed.

Priority for the next contributor: review legacy separate lineup/bench endpoints and stale-client compatibility before changing server enforcement; design academy handling below 65 without losing owned history; design season pacing and manager consent; revisit comparison and remaining player actions. Official Standard GP pricing remains paused: seven observations are candidate matches only, and the mismatched third-party quotes do not establish exact card identity or official provenance. Push notifications and layered navigation also remain open.

## Legacy squad save retirement · 28 November 2026

Reviewed the production definitions and current editor following prod40. The two legacy functions wrote lineup and bench separately and bypassed the atomic save's uniqueness checks. The current editor uses `efel_save_squad`; its old `saveLU` definition is overridden by the later atomic implementation. A read-only aggregate found 23 of 24 clubs had no saved lineup/bench/formation, so synthesizing missing state for legacy clients would be unsafe.

Applied migration `20261128215639_retire_legacy_squad_saves` to production. Both old RPCs remain callable by authenticated clients but now return a Greek message to refresh or reopen the app; they cannot change any data. They run as invoker and anonymous execution is denied. The current atomic RPC and existing squad records were not changed. This intentionally means stale clients must update before saving; users should preserve any unsaved edits before refreshing. A read-only production check verified definitions and grants. The security advisor no longer lists these two functions as authenticated security-definer functions; it still lists the intentionally callable atomic endpoint and other pre-existing functions, which need their own authorization review.

PGlite tests on isolated fixtures passed the new stale-client and anonymous rejection checks, unchanged squad state, valid atomic save, duplicate and ownership rejection, and the existing euro, calendar, messaging and friendly tests. No live squad was written. No frontend or visual change was required; prod40 remains the website version. The SQL migration was applied using the Supabase connection and its production migration-history version is reflected in the filename.

Remaining priorities: review other security-definer authorizations separately; academy treatment for cards below 65 without losing history; season pacing and manager consent; further player action/comparison work. Official Standard GP collection remains paused and seven observations remain candidate matches only.

## Explicit activation and transfer consent · 29 November 2026 (Athens)

Reviewed the live authenticated SECURITY DEFINER surface, associated table policies and Supabase security/health advisors after the legacy squad change. Being executable by an authenticated user is not by itself an exploit: many RPCs intentionally enforce manager or administrator checks internally. This is a targeted review, not a complete authorization audit. The advisor also reports leaked-password protection disabled; evaluate it separately against the actual sign-in methods before changing authentication settings.

Found a concrete SQL NULL logic bug: `if not p_terms` did not reject NULL in player activation or offer acceptance, and NULL `p_accept` entered the acceptance branch. Applied migration `20261128220008_explicit_squad_and_offer_consent` to production. Activation and an accepted transfer now require explicit `true` terms; a missing accept/reject decision is rejected. A normal `false` decision still rejects/cancels an offer. No existing roster, contract, offer, budget or authentication setting was changed. The functions retain existing authenticated access and deny anonymous execution; production definitions and grants were checked read-only. The security advisor retains its existing intentional SECURITY DEFINER category and leaked-password warning.

Isolated PGlite tests verified null and false activation consent leave a pending player unchanged, true activates, null decision and null/false acceptance consent leave an offer open, false decision rejects, and true acceptance settles as before. The complete existing atomic squad, euro settlement, calendar, private-message and friendly tests passed. No live transaction was executed. No frontend or visual changes; prod40 remains active.

Open: continue a bounded review of authorization and invalid inputs; in particular the legacy OVR-based administrative repricing function remains available to administrators and must not be used as official GP pricing. Academy, season pacing and official card-specific GP sourcing remain open; GP collection is paused.

## Pause legacy OVR repricing · efel-prod41 · 29 November 2026 (Athens)

Starting from 75eca7f, removed the two administrative controls that could reprice the catalogue using the old OVR approximation. A separate home-gate revenue setting remains available. Production migration `20261128220457_pause_ovr_repricing` makes the legacy admin reprice RPC return a clear paused message and blocks the two obsolete pricing configuration keys, including for old cached clients. This prevents the old save-values sequence from changing those settings before reaching the blocked repricing RPC. Other admin settings remain available. No existing player prices, balances, contracts, offers, GP observations or other configuration were rewritten. The legacy reprice endpoint now runs as invoker; anonymous access is denied. Live definitions and permissions were checked read-only.

Important remaining issue: player detail, roster totals, help content and financial summaries still display estimates derived from OVR and/or third-party current Standard quotes whose exact historical identity and official provenance have not been established. These are pre-existing displays, not verified official prices. Review and remove or clearly replace misleading displays as the next pricing-related step without starting official price collection or changing live transaction values. The seven observed in-game prices remain candidate matches only.

PGlite isolated tests verified old repricing and the two settings are rejected without changing catalogue prices or pricing settings, admin home-gate updates still work, non-admin updates and anonymous repricing are rejected, and existing squad/euro/calendar/friendly tests pass. Browser fixtures passed twelve routes at 360–1920 px; at 390 and 1440 px checked the admin controls, no horizontal overflow and home-gate-only save. The admin panel was visually inspected at both sizes. No live financial transaction was used for QA.

### New owner-requested backlog · 29 November 2026

- Simplify the selected calendar-day dialog shown in the owner's screenshot: it currently combines proposed friendly entries and View buttons, New Friendly, pending-match selection and time proposal, other managers' availability and invitations, and From/To availability inputs in one long scrolling sheet. Preserve existing scheduling, invitations and accessibility while making the primary choices easier to understand. Check phone and desktop.
- Add more discoverable, tappable explanation icons where users need help understanding actions and rules. Decide placement from actual screen context; keep explanations optional, concise, keyboard-accessible and usable on mobile. Existing help bubbles can inform behavior.

The requested calendar and help changes are backlog for a separate focused pass; the owner's screenshot was described here as the reference. Official Standard GP collection remains paused. Academy, season pacing and the broader authorization review remain open.

## Calendar day dialog refresh · efel-prod42 · 29 November 2026

Implemented the owner's request to simplify and beautify the selected-day dialog. The day groups scheduled/proposed games, planning actions and manager availability into distinct panels. Games and availability rows show the relevant club crest, name and time; proposed and agreed games have distinct labels and their existing detail action. New friendly remains prominent. The league match selector and own availability form are collapsed until requested. Other managers' invitations and removal of one's own availability remain available. A tappable, keyboard-accessible information icon explains availability. Empty and past-day states remain explicit; cross-day availability retains both dates.

Browser fixtures passed twelve manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px. Focused scenarios at 390 and 1440 checked a proposed friendly and available opponent with crest, invitation prefilling opponent/time, league match time proposal, collapsible forms, help popover/Escape and dialog overflow. Existing availability submission and calendar/friendly invitation flows passed; mobile and desktop dialog screenshots were visually inspected with synthetic data. No database changes or real invitations. Remaining owner request: add contextual explanation icons elsewhere in a separate screen-by-screen pass; the calendar day dialog now has one. The pre-existing OVR/third-party GP displays remain a separate high-priority issue; official price collection stays paused.

## Clear unverified Standard GP displays · efel-prod43 · 29 November 2026

Removed the old base-OVR estimate and the mismatched third-party Standard quotes from player cards, roster valuations and budget. The Standard card panel now says the official GP price for the specific card is unavailable until verified; current EFEL league values and euro settlement are unchanged. Rewrote pricing help and rules to distinguish existing EFEL values from official game prices and removed the misleading OVR/GP comparison table. The app no longer downloads the unverified price dataset at runtime, but the source data, seven in-game observations and matching caveats remain in the repository for future review. No database or economic data was changed and official GP collection remains paused.

Browser fixtures passed twelve routes at 360–1920 px; focused mobile and desktop checks covered a card with a previously displayed third-party quote, another card, EFEL price, GP unavailable message, rules/help, budget and lack of runtime price-data fetch. Inspected price panels at 390 and 1440 px. Existing isolated auction, transfer, scheduling and calendar tests passed. During QA an accidentally removed visual helper caused the initial local build to fail; it was restored and the full suite passed before release. No live transaction.

### New owner-reported issue · schedule presentation

The owner supplied a screenshot of the club's `ΠΡΟΓΡΑΜΜΑ` strip: many fixtures and results are squeezed into a long horizontal scroller, with dates/statuses clipped or crowded, small crests and scores; it is hard to read and unattractive on both desktop and mobile. Add a focused redesign for both screen sizes that preserves actual fixtures, results, dates, team identity and existing match actions, while avoiding dense horizontal scrolling. The screenshot in the chat is the visual reference. Keep the request for more contextual, tappable help icons in the backlog too. Academy, season pacing and broader authorization review remain open.

## Office schedule redesign · efel-prod44 · 29 November 2026

Addressed the owner's screenshot of the crowded horizontal schedule strip. The office now presents the next three unfinished league matches and two most recent results as readable, clickable match cards; all remaining matches are available in an expandable section. Cards retain home/away ordering, both club names and crests, matchday, scores for finalized matches, status, and the existing date source/fallback label. The next unfinished match is highlighted. The empty schedule has an explicit message. The layout uses one column on narrow phones and two on wider screens, without horizontal scrolling. The existing match-detail action is retained for every card; no fixture, result or date was changed.

Browser fixtures passed the twelve manager routes at 360–1920 px. A 14-match synthetic schedule was checked at 360, 390 and 1440 px for ordering, both teams and crests, score/date labels, all 14 retained, expansion of the remaining nine, match-detail navigation and lack of horizontal overflow. An empty schedule was checked separately; 390 and 1440 screenshots were visually inspected. No database changes or live match updates. Remaining owner request: expand contextual explanation icons elsewhere as a separate focused pass. Academy, season pacing, and paused official Standard GP sourcing remain open.

## Contextual help controls · efel-prod45 · 29 November 2026

Continued the owner's request for optional, tappable explanations. Added compact information buttons beside the sealed-bid market heading (during draft), the budget commitments section and an owned player's contract panel. They explain sealed bids, reserved roster funds and outgoing commitments, and when renewal/release are available. The controls use the existing dismissible popovers, have accessible names and keyboard focus, and do not invoke transactions. Existing contextual calendar availability and friendly help remain in place. More help can be added in future where a specific unclear workflow warrants it; avoid blanket clutter.

Browser fixtures passed twelve manager routes at 360–1920 px. At 390 and 1440 px verified all three help controls, correct explanatory content, on-screen popovers, Escape and close-button behavior, preservation of the underlying player/budget dialog, and absence of renewal, release or bid RPCs. Mobile contract and desktop market were visually inspected. No database changes or live transactions. Official Standard GP collection stays paused; academy, season pacing and the broader authorization review remain open.

## Academy audit and activation guidance · efel-prod46 · 29 November 2026

Reviewed the requested below-65 academy exception before changing league rules. Read-only production counts (at review time) found 19,254 Standard catalogue records, including 4,836 with base OVR below 65, 1,204 at 65 and 13,214 above. Of the under-65 records, 83 are already owned, including 22 in human clubs (all 22 active). The unowned below-65 pool by coarse position is GK 695, DEF 1,376, MID 1,479 and FWD/other 1,203. These are card records and base ratings, not unique footballers, verified MAX ratings, current game-card availability or official GP prices. Existing owners, unique card IDs, bids, offers, appearances and history must be preserved.

Found a current mismatch: previous activation text claimed an automatic temporary substitute up to OVR 65, but the current squad save accepts only owned, activated starters and the server does not provide or enforce an academy/cover player. The player could be marked unable or locked with no substitute created. Updated activation help, rules, status labels and confirmation guidance to say that the manager must select another activated roster player and no automatic replacement is added. The deadline/locked behavior and existing activation transaction are unchanged. This corrects the explanation; it does not create the academy or alter a gameplay rule.

Design starting point for the next academy pass: define a narrowly scoped, temporary emergency registration for a documented shortage when the transfer window is closed; retain exact card identity, require the manager to confirm owning the actual Standard card in-game, and specify expiry, limits, roster/position accounting and treatment at the next window before implementation. Decide explicitly whether the threshold means base or verified MAX OVR and whether temporary registrations may reuse a card already owned by another club; neither follows from the current database. Any implementation needs server-side authorization, locking and uniqueness rules, isolation from existing permanent ownership, bids/offers and historical appearances, and tests for expiry, concurrent claims and season/window changes. Do not derive official GP prices from OVR. This is a proposed design direction, not an implemented rule.

Browser fixtures passed twelve manager routes at 360–1920 px. Focused 390 and 1440 px checks covered the rules text, pending-player activation dialog, explicit missing substitute message, unable status and isolated declaration request; no activation was submitted and no live player or roster was changed. Mobile and desktop guidance screenshots were inspected. No database or economic changes. Broader academy design, season pacing, contextual help and the authorization review remain open; official GP collection remains paused.

## Owner idea: academy discovery only below 65 · 29 November 2026

The owner clarified their concept: reduce catalogue search noise by hiding cards below 65 from ordinary search without deleting player records, and potentially offer a request flow for a manager to identify such a card through an eFootBase link or screenshot, with initial approval by an administrator and a distinctive discovery status. The proposal concerns only below-65 cards, not adding players absent from the catalogue. It is an idea for consideration, not an instruction to implement it now. The earlier emergency temporary substitute concept does not reflect the owner's intended direction. Do not remove cards or change ownership, acquisition or prices. Preserve existing owned players, bids/offers and history; exact OVR basis, card matching, approval/price rules and later transfer handling remain to be designed if the owner chooses to proceed. Official GP collection remains paused.

## Watchlist action clarity · efel-prod47 · 29 November 2026

Completed a small separate usability improvement. The player-detail watchlist star now has a clear text label that changes between adding and removing; the compact stars elsewhere expose their current pressed state and action to assistive technology. Toggling inside a player dialog updates the control in place, retaining focus and scroll position instead of reopening the dialog. Existing browser-local watchlist storage and all player/economic data are unchanged. Confirmed production served prod46 before this release.

Browser fixtures passed twelve manager routes at 360–1920 px. At 390 and 1440 px tested keyboard addition, pressed state, text, retained focus and scroll, closing/reopening the card, removal, and synchronization to the market star; screenshots of the control were inspected. No offer or purchase request was sent; no database changes. Academy remains an unimplemented idea as above; season pacing and broader authorization review remain open.

## Agreed kickoff time in schedule · efel-prod48 · 29 November 2026

Corrected an omission in the office schedule and club result date: when a match has a recorded agreed kickoff, the displayed date now includes its time in the viewer's local time zone, with the existing agreed-kickoff label. Dates based only on the fixture schedule, result finalization or score update remain dates and are not represented as kickoff times. The stored timestamp, scheduling rules and match data are unchanged.

Browser fixtures passed the twelve manager routes at 360–1920 px. At 360, 390 and 1440 px the 14-match fixture checked an agreed kickoff with an offset, local-time display and exact machine-readable timestamp, plus unscheduled and score-update dates without invented times. Mobile and desktop schedule screenshots were inspected. The first full run encountered a transient existing transfer-search drawer timing failure after a counteroffer; a complete rerun passed. Investigate whether a post-action data refresh can collapse that drawer if a user opens it immediately; no transfer UI change was made here. No database changes or live match updates.

Academy remains the owner's unimplemented idea for cards below 65 only; do not begin implementing it without a later decision. Official Standard GP collection remains paused. Season pacing, optional contextual help and broader authorization review remain open.

## Preserve transfer search and market filters · efel-prod49 · 29 November 2026

Investigated the intermittent transfer-search drawer closure noted in prod48. Reproduced it in isolated browser fixtures: opening the native details control and triggering a screen refresh before its deferred toggle event could record the new state caused the drawer to close. The advanced market filters used the same pattern. Rendering now captures the current open/closed state before replacing the view and ignores delayed toggle events from detached controls. This preserves a manager's chosen state through refreshes and filter changes, while still allowing either panel to be closed normally. Search, filters, offers and transaction rules are unchanged.

A focused pre-fix reproduction closed the drawer; after the fix the same sequence retained it. Browser fixtures passed the twelve manager routes at 360–1920 px, with race-condition, filter selection, search and normal closing tested at 390 and 1440 px for the transfer drawer and market filters. Existing isolated transfer counteroffer and new-offer flows passed. No database changes, live offers or visual redesign. Academy remains an unimplemented owner idea for cards below 65 only; official Standard GP collection remains paused. Season pacing and the broader authorization review remain open.

## Watchlist budget projection · efel-prod50 · 29 November 2026

Corrected the market watchlist planner, which previously subtracted the remaining roster reserve twice and used the maximum roster size rather than the configured reserve target, potentially showing a false affordability warning. It now shows the total of current base prices and available roster slots. When the full finance snapshot is available, there are no open sealed bids, and the selected free players fit, the indicative balance accounts for reserve released by the hypothetical acquisitions. With open sealed bids or incomplete finance data it does not calculate a potentially misleading balance; if the players exceed free roster slots it says so. The UI explains that final amounts and position restrictions are checked at acquisition. This is only a preview: existing prices, balances, bids, offers and server-side settlement are unchanged.

Browser fixtures passed twelve manager routes at 360–1920 px. Focused tests at 390 and 1440 px covered released reserve, no reserve, open sealed bids and incomplete finance data; a 29-player roster fixture checked the capacity warning. Mobile and desktop summaries were visually inspected using synthetic data. JavaScript syntax passed; no live transaction or database change. The owner's below-65 academy concept remains an unimplemented idea; official Standard GP collection remains paused. Season pacing and broader authorization review remain open.

## Purchase confirmation balance · efel-prod51 · 29 November 2026

Corrected the free-player purchase confirmation. The previous preview always added one minimum-price reserve slot back, even when the roster had reached its reserve target and no reserve remained, overstating the available balance. The preview now uses the finance snapshot's actual reserve, target and roster count to calculate the released reserve for one acquisition; the result is explicitly indicative. When finance information is missing or incomplete, unavailable figures show a dash and the explanation says the after-purchase preview is unavailable instead of substituting the total club budget. Transaction confirmation, server-side checks, prices, balances and settlement are unchanged.

Read-only production inspection confirmed the finance snapshot and free-player purchase functions' current behavior. Browser fixtures passed twelve manager routes at 360–1920 px. Focused 390 and 1440 px scenarios checked purchase previews before and at the reserve threshold, incomplete/missing finance data, and no purchase request before confirmation; one explicitly confirmed mock purchase verified the existing request. Screenshots of the confirmation at phone and desktop widths were inspected. No live transaction or database change. Academy remains an unimplemented owner idea for below-65 cards; official Standard GP collection remains paused.

## Handoff verification and next priorities · 29 November 2026 (Athens)

Reviewed the complete worklog and reconciled the previous backlog with the latest owner directions. GitHub access worked for vktenidis/efel; the release baseline is 56ebcce (#42), with efel-prod51 in the repository service worker and in the scripts served by GitHub Pages. The signed-in office rendered at 390 and 1281 px with no horizontal document overflow. This was a read-only production smoke check, without submissions or an isolated transaction-suite run. Supabase project status was ACTIVE_HEALTHY and the health advisor returned no notices.

Bounded authorization check: production metadata confirms anonymous execution is denied for the atomic squad save, both retired separate squad saves, and both repricing functions. The atomic save references the club authorization guard. The retired saves and paused admin repricer are invoker functions with rejection guards. The internal repricer is unavailable to the anonymous and authenticated roles. These are static checks of definitions and grants. No application release, schema change, live transaction, or league data write was made in this pass.

Next priorities: (1) continue endpoint-by-endpoint authorization review on a single manager workflow using isolated synthetic clubs and role checks, (2) design season pacing and manager consent with explicit timing, simultaneous votes and transfer-window behavior, (3) take small usability fixes as concrete friction is identified, including contextual help and further navigation or player-action refinement. Web Push remains an open design item. Academy remains an owner idea for discovery of existing cards below 65 only. Official GP collection stays paused, the seven observations remain candidate matches, and active EFEL values continue to govern transactions.

## Private-message access and season pacing design · 29 November 2026 (Athens)

Checked the live manager_messages table metadata. RLS is enabled. The read policy limits rows to sender or recipient. The insert policy requires the signed-in sender and active managers at both ends. Anonymous SELECT/INSERT/UPDATE/DELETE and authenticated UPDATE/DELETE grants are absent. Copied the current SELECT predicate into a temporary RLS fixture and ran it as authenticated with three synthetic identities. The sender and recipient each saw the fixture row; the unrelated identity saw zero rows. Rolled back the fixture. Insert authorization was inspected statically; no live messages or other league data were read or written during this check.

Season pacing design candidate, pending review of existing scheduling and transfer-window code: offer one acceleration proposal per season after all first-half league results are final. Show the exact proposed dates, affected rounds and transfer-window impact before voting. Snapshot the eligible human managers, require explicit unanimous approval, and expire without applying on any rejection, missing vote, or manager turnover. Use in-app notices and at most one reminder. Compute the proposed dates from one server snapshot and preserve agreed kickoffs and finalized results; if the proposed schedule would conflict with an agreed kickoff or transfer-window obligations, reject it and keep the existing schedule. Under a season-scoped transaction lock, recheck the schedule and electorate before applying after the final yes; enforce one vote per manager and make retries idempotent. Before implementation, trace the current schedule/window sources and specify the proposed cadence, notice period, expiry, and handling of open bids, transfer offers and pre-agreements. Test simultaneous final votes, stale proposals, missed votes and the transfer-window boundaries with synthetic fixtures.

Published this worklog update only. The application release remains efel-prod51. No frontend change or responsive retest was needed for these checks. Further authorization review, the season design details, and small usability improvements remain open. Official GP collection stays paused and the below-65 academy remains an idea.

## Season pacing dependencies and first-release scope · 29 November 2026 (Athens)

Traced app.js and the deployed SQL definitions read-only. The client and efel_md_date both derive nominal dates from the season start and a single cadence. Changing that cadence globally would rewrite the nominal dates of earlier rounds as well. efel_window_dates derives the midseason window from its configured anchor round, with inclusive open and close dates; efel_window_sync compares against current_date (database timezone UTC) when automatic windows are enabled in season phase. The current configuration uses a three-day cadence, round 9 as the transfer anchor and a seven-day window (2–8 December 2026). Completing half of a 14-round season means round 7 and is a separate milestone. The live free-player purchase function checks window_open. The remaining transfer settlement and pre-agreement paths still need a full trace before ever proposing changes to window dates.

Narrowed the first-release design to post-window acceleration. Keep the first-half completion gate, plus require the configured midseason window to have finished and the market to be closed before voting and at application. Preserve both window dates, the configured cadence and earlier nominal dates. Use server-provided season/league-specific dates for affected rounds, consumed by the calendar, office and other fixture-date surfaces. Candidate rules for isolated implementation: move eligible future rounds from a three-day to a two-day cadence, require at least 24 hours of notice after the vote deadline before the first changed date (Europe/Athens), limit voting to 48 hours and send at most one reminder. Reject stale proposals, proposals with no date gain, and any proposal that changes a round containing a finalized result or agreed kickoff. Revalidate the exact proposed dates, eligible managers, season config, window and fixture status at approval. Coordinate season and scheduling writes at apply time before treating the final-approval recheck as race-safe. Existing league rules allow fixtures to be played out of order, so an already recorded future-round result is a real eligibility case. The 24/48-hour timings are design defaults for evaluation.

Ran eight local date assertions with a synthetic 14-round schedule. Keeping round 12 fixed in the example yielded rounds 13 and 14 on 12 and 14 December rather than 13 and 16 December, with the midseason close still on 8 December. The tests also show why compressing immediately after the round-9 anchor can place a changed date inside the window and why a season with no remaining date gain is ineligible. A first run caught two incorrect hand-calculated expectation dates; corrected them and reran all eight successfully. This is date arithmetic only. Voting, scheduling races, and browser behavior remain untested for this design.

Published documentation only. efel-prod51 remains live. No frontend, production data, financial rules or database schema changed. Next implementation slice: isolated server date resolution and tests for historical dates, unchanged transfer boundaries and no-op proposals before adding voting or UI. Official GP collection remains paused and the below-65 academy remains an idea.

## Isolated server calculation for season acceleration · 29 November 2026 (Athens)

Added a pure SQL prototype and its regression checks in docs/season-pacing. Given a three-day nominal schedule, the inclusive transfer-window close, the first eligible Athens date and protected matchdays, it returns only the rounds that would move to the two-day cadence. It preserves earlier nominal dates, excludes changes within the window, and returns no proposal when a protected round would move, the schedule is invalid, or no date gain remains. The first eligible date is supplied by the future caller; notice timing and live eligibility belong at that integration boundary. The prototype is outside the migration directory and revokes execution by anonymous and authenticated app roles if installed as written.

Executed the SQL and saved assertions against PostgreSQL in a rolled-back transaction using a temporary schema and a synthetic 14-round schedule. Passed exact dates and unchanged earlier rounds, the inclusive window boundary, protected rounds, expired notice, invalid spacing, missing dates and empty input. The test created no persistent object and touched no league data. The code and this update are published to the repository only; efel-prod51 remains live and there is no frontend change.

Next: connect the tested calculation to a read-only server preview that derives eligible dates and protected rounds from the current league/season snapshot. Verify first-half completion, market closed, Athens notice cutoff and unchanged window dates with synthetic fixtures before adding voting or applying schedule changes. Official GP collection stays paused; the below-65 academy remains an idea.

## Read-only season pacing preview prototype · 29 November 2026 (Athens)

Added an internal SQL preview outside the migration directory. It derives nominal and protected rounds from the active human league season, requires a complete first half and closed market, and uses the existing midseason window's inclusive UTC closing date. The date floor reserves 48 hours to vote and another 24 hours of notice, measured as elapsed hours and rounded up to an Athens calendar date when necessary. It returns only candidate changes and has no application-role execution grants. These files are a repository prototype, not installed in production.

Passed PostgreSQL checks in a temporary schema with rolled-back synthetic fixtures for human league and season scoping, incomplete first half, open market, inclusive UTC window, the Athens midnight cutoff and the following second, agreed kickoff, finalized future round and unchanged transfer close. Initial expectations overstated the gain when rounding to an Athens date; corrected the fixture expectations and reran the suite successfully. Under the 14-round fixture with the current configuration, the earliest preview after the window closes moves only round 14 from 16 to 15 December. The small gain is worth evaluating before committing to a voting workflow. No production league data or persistent database objects changed. No frontend change or new app release; efel-prod51 remains active.

Open: decide whether a one-day gain merits a proposal, verify preview status/reason messaging before any interface, and design concurrent voting and schedule application. Official GP collection remains paused and the academy remains an idea.

## Simpler manager menu · efel-prod52 · 29 November 2026 (Athens)

Renamed the main groups and clarified where to find the lineup, results, friendlies and financial information. Compact cards keep their icons and action descriptions, with a single column at phone widths and a scannable grid on wider screens. Profile editing, app installation and logout now sit behind a keyboard-operable account settings disclosure. Messages, manager card and role-gated administration remain directly accessible. Existing URLs and destination actions are preserved.

Playwright with synthetic league data passed the twelve-route navigation checks at 360, 390, 430, 768, 1024, 1440 and 1920 px. The checks covered calendar navigation, profile, installation and opening account settings by keyboard. Inspected menu screenshots at 390 and 1440 px and corrected the avatar alignment. The complete suite stopped at a watchlist keyboard-focus assertion in Chromium 131; the same assertion failed in a separate run on prod51. No live transactions or database changes.

Published the app and service-worker version to the GitHub Pages source. Remaining usability work can target specific actions where managers still get stuck. Season pacing remains a repository prototype and the official Standard GP and academy scope are unchanged.

## Shared market and match submenus · efel-prod53 · 29 November 2026 (Athens)

Unified the Market and Matches switchers with compact two-option navigation, familiar EFEL icons, short Greek labels, and a gold active state. The four existing routes and their main-navigation selection remain intact. The incoming offer count remains visible in Transfers and is included in the accessible link name. Phone layouts expand both options across the bar, and desktop layouts put the heading and switcher on the same line. No extra decorative image assets or database changes.

Playwright with synthetic manager data passed the twelve-route checks at 360, 390, 430, 768, 1024, 1440 and 1920 px. Covered both directions between views, keyboard activation, active-page semantics, decorative icons hidden from assistive technology, 44 px targets and no horizontal overflow. Visually inspected the mobile and desktop switchers. The broader run stopped at the known watchlist keyboard-focus assertion already reproduced on prod51 and recorded in prod52. No live league action was run.

Published app and service-worker version efel-prod53 to the GitHub Pages source. The Club workspace tabs are the next candidate for this visual pattern. The watchlist focus assertion remains open for a separate focused investigation. Season pacing remains a prototype, Standard GP collection paused, and the academy an idea.

## Club workspace navigation · efel-prod54 · 29 November 2026 (Athens)

Moved the seven Club tabs above their content and aligned their icons, short labels and active state with the Market and Matches submenus. The pitch appears in Lineup, where desktop keeps the side-by-side pitch and editor and mobile stacks them. Roster and contract badges retain their counts and expose their meaning. Arrow keys and Home/End switch views with focus retained, and the active tab labels its panel. Existing club actions and direct squad entry remain available.

Playwright with synthetic fixtures passed all twelve manager routes at 360, 390, 430, 768, 1024, 1440 and 1920 px, including all seven tabs, keyboard focus and wrapping, panel labels and pitch visibility. Visually inspected club navigation and lineup at 390 and 1440 px. The normal suite stopped at the existing watchlist focus assertion. A separate local run omitted only the two watchlist focus assertions and passed the remainder, including touch and mouse lineup dragging, autosave and isolated transaction flows. Repository assertions remain intact. No production league data or schema changed.

Published efel-prod54 to the GitHub Pages source. Remaining: investigate the watchlist keyboard-focus issue in its own change and simplify dense explanatory copy where it obstructs an action. Season pacing remains a prototype, Standard GP collection paused, and the academy an idea.

## Lineup guidance and empty slots · efel-prod55 · 29 November 2026 (Athens)

Replaced the persistent lineup instructions paragraph with a one-line cue and the shared information popover. It explains dragging and tap-based swapping, plus the out-of-position border. Replaced repeated empty-slot transfer links with a single Find player action and kept the slot count. No lineup, market or league-data rules changed.

Playwright used synthetic fixtures to cover 12 manager routes at 360–1920 px and verified the information popover, Escape dismissal and the single transfer shortcut at 390 and 1440 px. Inspected phone and desktop layouts. The extended local run omits only the two known watchlist keyboard-focus assertions, which remain in the repository; existing isolated lineup and transaction flows are included. No live actions or schema changes.

Published efel-prod55 to the GitHub Pages source. Remaining usability work includes shorter contextual copy in the market and contracts. The watchlist focus issue remains open. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Contract overview cards · efel-prod56 · 29 November 2026 (Athens)

Replaced the contract table and its duplicate player actions with one clickable card per player. It presents the portrait and name, expiration season, and existing per-season renewal price. Contracts expiring this season are marked in gold. The existing contract rules moved to an optional information popover. The player card remains the entry point to renewal and release confirmation. No contract or pricing rule changed.

Playwright passed the 12 manager routes at seven widths. At 390 and 1440 px verified the expiring label, exact renewal amount, help keyboard and Escape behavior, single player action, and the isolated renewal and release confirmation flows. Inspected both card layouts. The local extended run skipped only the two known watchlist focus assertions, which remain in source. No live league actions or schema changes.

Published efel-prod56 to the GitHub Pages source. Remaining usability candidates include contextual market copy and the separate watchlist focus issue. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Compact market status · efel-prod57 · 29 November 2026 (Athens)

Replaced the long player-market banner with a lock icon, concise round or transfer-window status and existing deadline where available. The closed-window state explicitly shows that club offers remain available. Reused the contextual information control for sealed-bid rules, and added transfer-window help covering free-agent purchases, offers and pre-agreements. No transaction, price or window rule changed.

Playwright used isolated fixtures for the 12 manager routes at seven widths. At 390 and 1440 px checked the open and closed transfer labels, continued offer guidance, keyboard-opened help and Escape dismissal, and the draft help. Inspected mobile and desktop snapshots. The extended local run omits the two known watchlist focus assertions only; those remain in the repository. No live actions or schema changes.

Published efel-prod57 to the GitHub Pages source. Remaining: investigate watchlist keyboard focus and look for similar dense copy in Transfers. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Transfer proposal views · efel-prod58 · 29 November 2026 (Athens)

Grouped the five transfer views in one symbol-and-label switcher with visible reply, waiting and pre-agreement counts. The selected button exposes its pressed state and retains keyboard focus after rendering. Reused the compact market status and information popover for window and proposal rules, including the distinction between EFEL value and official GP. The existing player catalogue and proposal help remain available. No transaction, pricing, data or schema changes.

Playwright with synthetic fixtures covered twelve manager routes at seven widths. At 390 and 1440 px verified the five controls, keyboard selection, focus retention, information popover and Escape. Inspected both layouts. The extended local test run omits the two known watchlist-focus assertions only; source assertions remain intact.

Published efel-prod58 to the GitHub Pages source. Remaining: investigate the watchlist focus issue. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Watchlist keyboard focus · efel-prod59 · 29 November 2026 (Athens)

Restore focus to the connected watchlist button after its in-place update if the action dispatcher temporarily moved focus to the page body. Focus is restored without scrolling, and focus intentionally moved elsewhere is preserved.

The complete Chromium Playwright suite ran successfully in GitHub Actions with the existing watchlist assertions enabled. It verified adding and removing players at 390 and 1440 px, preserving focus and scroll, and the twelve manager routes across seven widths. Tests used isolated fixtures. No database or league-data changes. Published efel-prod59 to the GitHub Pages source; the temporary CI workflow exists only on the QA branch.

Remaining: further responsive usability work as concrete friction is identified. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Visible active market filters · efel-prod60 · 29 November 2026 (Athens)

Show the selected zone, position and price/OVR bounds as compact labels on the advanced filter summary, including while it is collapsed. Defaults and reset behavior are unchanged. The existing drawer regression also checks that an active label survives collapse and disappears on reset. Browser checks use isolated fixtures, including 390 and 1440 px for the drawer, and no live transactions. This release changes frontend presentation only. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

The entire Playwright suite passed with all assertions enabled at 360–1920 px, including visual inspection of the collapsed summary at 390 and 1440 px. The first screenshot attempt encountered a detached node during a redraw; the page-level capture resolved the test issue. Published efel-prod60 to the GitHub Pages source.

## Visible scouting search filters · efel-prod61 · 29 November 2026 (Athens)

Reuse the market filter labels in the Transfers scouting drawer. Keep the entered player search, zone, position, OVR limits, maximum EFEL value and budget-only selection visible when the drawer is collapsed. Search and transfer behavior are unchanged.

Checked a synthetic scouting search at 390 and 1440 px: the drawer retains its open state through a data refresh, closes normally, and keeps the query visible. Inspected both layouts. The first full run reached all twelve manager routes at seven widths and hit an intermittent scroll assertion in the watchlist scenario; reran before publishing. No production data or schema changes. Published efel-prod61 to the GitHub Pages source. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Scouting empty results and reset · efel-prod62 · 29 November 2026 (Athens)

Added a reset action beside empty scouting results. It clears the query and constraints, selects all availability, and returns focus to search. An empty watchlist retains its star guidance. Existing filtering and proposal behavior are preserved.

The full Chromium Playwright suite passed across seven widths with all existing assertions enabled. Focused synthetic checks at 390 and 1440 px also confirmed reset from a restricted availability filter, result recovery and keyboard focus. Inspected empty-state screenshots at both widths. No league data or schema changes. Published efel-prod62 to the GitHub Pages source. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Scouting availability and result counts · efel-prod63 · 29 November 2026 (Athens)

Show the selected availability in the scouting summary and the filtered player count plus the current range when paginated. The featured target is drawn from the visible page, so saved players outside its results do not inflate the list. No price, transaction or schema changes.

The full Chromium Playwright suite passed with isolated fixtures at seven widths. Focused checks and screenshots at 390 and 1440 px verified availability, collapse, result count, no-results and reset. Published efel-prod63 to the GitHub Pages source. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

## Scouting availability controls on phones · efel-prod64 · 29 November 2026 (Athens)

Availability choices wrap onto additional rows on narrow screens, so all choices remain visible and have 44 px touch targets. Their filtering behavior is unchanged. Browser verification uses synthetic fixtures; no league data or schema changes. Season pacing remains a prototype, official Standard GP collection paused, and the academy an idea.

The full Chromium Playwright suite passed at 360–1920 px using isolated fixtures, including transfer search and proposal flows. Published efel-prod64 to GitHub Pages source.

## Club directory visual redesign · efel-prod65 · 29 November 2026 (Athens)

Redesigned the team cards with larger crests, clearer club-colour headers, a Profile action and simpler budget and roster surfaces. Existing club profiles, manager and roster actions remain. The full Playwright suite passed on synthetic fixtures at 360–1920 px. The 390 px directory was visually inspected; desktop was tested for behavior and overflow but not visually inspected in this pass. No league data or schema changes. The unrelated scouting accessibility change was deferred. Season pacing remains a prototype, official GP collection paused, academy an idea.

## Team directory desktop and roster verification · 29 November 2026 (Athens)

Visually inspected efel-prod65 with an expanded synthetic roster at 390 and 1440 px. The team cards and expanded player list fit without horizontal document overflow at both widths; the desktop profile is arranged in three columns. Checked roster expansion with isolated fixture data. No application release, league transaction or database change. The team roster remains a dense text list and is a candidate for a focused visual refinement. Official GP collection remains paused and academy remains an idea.

## Team directory league context · efel-prod66 · 29 November 2026 (Athens)

Reworked each club card around manager, league position, points and roster size, with budget and profile/roster actions still accessible. Position and points use the existing standings calculation. Updated the directory header and expanded-roster spacing. Full Playwright suite passed across seven widths with synthetic fixtures. Inspected expanded-roster layouts at 390 and 1440 px. No schema or league data changes. Official GP collection remains paused and academy remains an idea.

## Club directory roster presentation · efel-prod67 · 29 November 2026 (Athens)

Expanded club rosters now show player portraits, position groups with counts, and an explicit acquisition-price label. Player-card actions and roster contents are unchanged. Focused browser checks with synthetic data opened player details and verified layout at 390 and 1440 px; both screenshots were inspected. The full browser suite passed across 360–1920 px on rerun. The first run timed out waiting for a player in an unrelated market interaction. No league data or schema changes. Official Standard GP collection remains paused and academy remains an idea.

## Team identity and availability · efel-prod68 · 29 November 2026 (Athens)

The manager's own club is marked with a gold outline and a text label, and vacant-manager status has improved legibility. No role, claim or club data changed. The complete Playwright suite passed across seven widths with synthetic fixtures; mobile appearance was inspected at 390 px. Desktop behavior and overflow were tested, but desktop visual inspection remains pending. Official GP collection remains paused and academy remains an idea.

## Owner design tasks and prod69 verification · 29 November 2026 (Athens)

Owner direction for the matches navigation and visual consistency:
1. Rename the primary Calendar navigation destination to Αγώνες, keeping existing direct links functional.
2. Present Ημερολόγιο and Αγώνες & Φιλικά as clearly separate primary buttons, with an unmistakable active state.
3. Use the stronger EFEL yellow in the match navigation, with treatment that fits the subtle gold framing in the office schedule. Keep the visual language coherent across pages.
4. Check appearance and behavior on phone and desktop, including direct links and both navigation directions. Use isolated fixtures for actions.

The current main commit 4aae78e already implements the first matches-focused pass as efel-prod69. The public site served prod69 at review time. Visually inspected the calendar and matches switchers at 390 and 1440 px; ran the full Playwright suite successfully with isolated fixtures across 360–1920 px, including direct links and switching. No production transaction or database change in this verification. Remaining: review calendar day states and other major page controls for consistent gold hierarchy in a separate focused pass, and adjust the match buttons if the owner wants another visual direction. Official Standard GP collection remains paused and the academy remains an idea.

## Unified selected controls · efel-prod70 · 29 November 2026 (Athens)

Aligned the active matchday, market navigation and club tabs with the vivid EFEL gold used in the match switcher. Today's calendar date uses the same gold as a restrained outline. The existing schedule-card accent and all navigation behavior remain intact. Full Playwright suite passed at 360–1920 px with synthetic fixtures; inspected mobile club tabs and desktop match navigation. No live transaction or schema change. Official Standard GP collection remains paused; academy remains an idea.

## League selection consistency · efel-prod71 · 29 November 2026 (Athens)

Aligned league-selection buttons with the match navigation's stronger gold active state and framed inactive choices. Exposed the selected state to assistive technology. The full Playwright suite passed across seven widths with synthetic fixtures. A focused fixture with Premier, Europe and Classic checked switching and selected state at 390 and 1440 px; both layouts were visually inspected. No live transactions or database changes. Official GP collection remains paused and academy remains an idea.

## Continuation audit · 29 November 2026 (Athens)

Read the current main worklog and reconciled the newer owner clarifications with earlier plans. GitHub authenticated as vktenidis with repository push access. Main's service worker and the publicly loaded page identify efel-prod71; the public signed-out screen loaded successfully. The connected eFootball Evolution League Supabase project reports ACTIVE_HEALTHY, and public-table metadata reports RLS enabled. This was a read-only connectivity check, not a comprehensive security or data audit. No league records or schema were changed.

Priorities: (1) visually inspect the prod68 own-club and vacant-manager treatment on desktop with isolated fixtures; mobile was inspected previously, while desktop behavior was tested but visual inspection remains open. (2) Review additional navigation controls for concrete consistency or usability problems before making another small, independently verified change. The prod59 watchlist focus issue is resolved and must not be reopened based on older notes. Season pacing remains a design prototype. Official Standard GP collection remains paused; the seven in-game observations are only candidate historical-card matches. Academy is an idea for existing cards below 65 only, with no deletion of players, ownership or history. Existing league prices remain in use.

No application change or new release in this audit. A fresh isolated mobile/desktop visual check has not yet been performed in this session.

## Team identity desktop verification · 29 November 2026 (Athens)

Visually inspected the current prod71 team directory in a desktop browser using a local preview and synthetic manager, club and roster fixtures. The manager's own club displayed the gold outline and label; vacant clubs displayed the manager vacancy label. Expanded the fixture roster, opened the club profile and closed it with Escape. No league data, schema or application files were changed and no release was published. The preview used a substitute test client, not a production session.

A fresh mobile visual inspection was not completed in this session; the prod68 worklog records its previous 390 px inspection. The attempted local Playwright run could not start because the Chromium executable was missing; do not treat it as a passing automated test. Further focused mobile and desktop checks should accompany future appearance changes. Official GP collection remains paused, academy remains an idea and season pacing remains a prototype.

## Transfer view selection consistency · efel-prod72 · 29 November 2026 (Athens)

Aligned the active transfer-view button with the vivid EFEL gold used by the primary market switcher; added distinct framed inactive options and a visible keyboard focus outline. Existing view controls, labels, counts, behavior, financial rules and data remain unchanged.

Inspected the result in a desktop browser and in a 390 px embedded mobile viewport with a local preview and isolated synthetic manager and league fixtures. Switched to History in both views and confirmed the selected state and content; the five mobile controls each measured 44 px high and retained their counts. Desktop keyboard focus moved between controls. The full Playwright suite was not run because the local Chromium executable is missing. No production transaction or database change. The update is committed to the GitHub Pages source; live deployment must be checked separately. Official GP collection remains paused, academy remains an idea and season pacing remains a prototype.

## Published prod72 verification · 29 November 2026 (Athens)

GitHub Pages workflow run 46262391919 completed successfully for commit 6b22d1f4f650c180ce44991dd35a8247ff7fad51. The public signed-out site loaded and its app and stylesheet URLs identified efel-prod72. The original match-navigation owner list was addressed in prod69–71 and the transfer-view color adjustment in prod72; the prior worklog records the isolated mobile and desktop checks. This check did not run the full browser test suite or use live league transactions. No application change or database change in this verification. Official Standard GP collection remains paused, academy remains an idea, and season pacing remains a prototype.

## Prod72 full browser verification · 29 November 2026 (Athens)

Ran the existing complete Playwright suite in GitHub Actions run 46263428124 against prod72 on temporary QA branch qa/prod72-browser, using isolated synthetic fixtures. Chromium installation and the full browser job completed successfully; the suite covers twelve manager routes at seven widths and its existing isolated transaction scenarios. Draft PR #45 was closed without merging; the workflow remains only on the QA branch. No application release, production league transaction or schema change. Official Standard GP collection remains paused, academy remains an idea and season pacing remains a prototype.

## Adjacent-month matchday readability · efel-prod73 · 29 November 2026 (Athens)

Matchday cells belonging to an adjacent month no longer fade all fixture content. The date number remains muted to distinguish it from the current month; the fixture remains readable. This changes CSS only and does not alter calendar dates, fixture data or actions.

Visually checked the synthetic December 1 fixture shown in November at desktop width and a 390 px embedded mobile viewport; opening the day showed the expected matchday schedule action in both. No league data, transactions or schema changed. The update is committed to the Pages source; check live deployment separately. Official Standard GP collection remains paused, academy remains an idea, and season pacing remains a prototype.

## Prod73 deployment and browser verification · 29 November 2026 (Athens)

GitHub Pages run 46264468593 completed successfully for prod73 commit 2fed5c810debd8576f3af62dd736726325faa79b. The existing full Playwright browser suite passed in GitHub Actions run 46266374938 on a temporary branch, using isolated synthetic fixtures across seven viewport widths. Draft PR #46 was closed without merging; the QA workflow remains on the temporary branch. No production league transactions or database changes. Official Standard GP collection remains paused, academy remains an idea and season pacing remains a prototype.

## Calendar transfer symbol · efel-prod74 · 29 November 2026 (Athens)

Replaced the transfer-window text in calendar cells with a compact gold ⇄ symbol and added a legend. The day button announces the transfer period to assistive technology. Calendar dates, actions and league data remain unchanged. JavaScript syntax checked; browser and deployment verification are pending.

## Standard GP prices and 1 GP = €1,000 · efel-prod75 · 29 November 2026 (Claude)

Owner decision (29/11): base price of every card = its Standard GP price in game, 1 GP = €1,000 (450,000 GP = €450m), league floor €5m. Prices come from the efootballdb.com/players list collected on 29/11 (558 pages). Player IDs match the EFEL catalogue for 19,201 of 19,254 cards; positions match for all 19,201. The OVR differs because efootballdb shows level-1 OVR and EFEL a higher level (Mbappé 77 vs 85): same cards, different rating level, not a mismatch. All 7 in-game observations match exactly (Mbappé 450k, Haaland 450k, Vitinha 420k, Vinícius 420k, Kane 300k, Salah 200k, Son 200k). 3,054 cards at 0 GP and the 53 unmatched cards take the 5,000 floor.

Migration 20261129190000_gp_prices_euro_1000: new column players.gp, price = greatest(gp, 5000), efel_units_from_eur at €1,000 per unit, efel_ratio 1, approved economy amounts (budget 500,000 for the reset, win 18,000, draw 6,000, home gate 3,000, prizes 120k…25k, friendlies 4,000 + 2,000, 3 paid per week, 1 per pair). Tested on a local PostgreSQL built from the repo SQL. app.js: EUR_PER_UNIT 1000, player card shows league price and the game price in GP, texts updated. Existing balances are not converted (the test season is reset before launch). Next: catalogue below OVR 70 hidden, Scouting, NPC limits, league reset. UI polish requests are tracked in CLAUDE_HANDOFF.md.


## GP import completion audit and accurate display · efel-prod76 · 30 November 2026 (Athens)

Resumed after Claude's prod75 import at the owner's request. Read-only exact-ID reconciliation against the committed compact migration verified all 19,201 source GP entries and their league prices: zero GP mismatches, zero price mismatches, and identical source/database GP sum 178,380,800. The live catalogue has 19,254 cards, including 3,054 source zero values and 53 null GP entries. Every league price follows greatest(coalesce(gp,0),5000). The currency function converts EUR 450,000,000 to 450,000 units and EUR 5,000,000 to 5,000 units. Approved economy config values from prod75 are present. No migration was rerun and no balance, roster or transaction changed in this audit.

The frontend previously derived the game's GP from the league price and labeled every floor-priced card as up to 5,000 GP, including missing quotes. Load players.gp alongside id and price, including all floor-priced rows, and display positive source GP directly. Zero/null quotes say the GP price is unavailable, while preserving the EUR 5m league floor. A low positive quote (e.g. 3,100 GP) is now shown exactly and separately from the floor. A future league-price change cannot silently change the displayed GP quote.

Validation: JavaScript syntax and tests/gp-display.cjs passed. The regression exercises 2,001 synthetic rows over three pages, exact low GP, null/zero handling, differing league and GP prices, cache reuse and failed-page propagation. Browser QA could not start because the native browser connection was unavailable; no visual verification is claimed. Publication status is recorded after the source update.

The collection source was eFootballDB, not an efscout file; the owner's later instruction authorized using the collected file. The rating difference alone does not establish that the catalogue is obsolete or that all versions match; this audit did not modify ratings or positions. No new collection from eFootballDB was performed. League reset and blocking purchases during draft rounds remain separate tasks and were not executed.

Production publication: GitHub Pages build and deploy jobs succeeded in run 46320666264 for commit 7cf95e88dc524688023915062c36de5d4d2d5861 (efel-prod76). Source was read back after publication. Direct browser/site smoke verification remained unavailable; the SQL reconciliation and focused local regression above passed.


## Greek text encoding repair · efel-prod77 · 30 November 2026 (Athens)

Commit 7cf95e8 (prod76) saved app.js, index.html and tests/gp-display.cjs with a lossy encoding: every Greek character became U+FFFD or a stray CJK character, € became "?", and emoji/arrows were lost (about 25,000 characters). The damage cannot be reversed from the broken files. app.js and index.html were restored from ad1cc96 (prod75), and the prod76 logic changes were re-applied by hand: players.gp is loaded with id and price for all rows, pickCat sets player.gp, and valueBox shows the exact positive GP or "Μη διαθέσιμη τιμή GP". The two short Greek notes under the GP value were rewritten because the originals were lost. Version bumped to efel-prod77 (index.html, sw.js cache) so clients drop the broken cached build. No rules, amounts, schema or data changed.

Validation: zero U+FFFD characters remain in any repository text file; node --check app.js; tests/gp-display.cjs, economy.cjs and service-worker.cjs passed. browser.cjs and calendar-db.cjs could not run here (missing dependencies).

Rule for every agent: save files as UTF-8 without conversion, and grep for U+FFFD and for Greek text before committing.


## Free-agent purchase lock during bid rounds · efel-prod78 · 30 November 2026 (Athens)

efel_buy_free now refuses a purchase while any bid round has status 'open', with the message «Τρέχει γύρος κρυφών προσφορών: κάνε προσφορά στον γύρο.» Applied to production as migration 12_round_buy_lock (source: supabase/12_round_buy_lock.sql); EXECUTE grants unchanged (authenticated yes, anon no). The UI hides the free-agent Buy button in the player card, the market list and the quick action while a round is open, and shows the same message. Season-phase bidding UI was not added. No data, amounts or other rules changed. Tests gp-display, economy and service-worker passed; JavaScript syntax checked.


## League reset (admin) with automatic backup · efel-prod79 · 30 November 2026 (Athens)

Owner decisions (30/11): every manager is released; accounts, profiles, config, player catalogue, manager messages and the audit log are kept; a backup is taken before every reset.

Database (migration 13_league_reset, source supabase/13_league_reset.sql): efel_admin_reset_preview() returns the counts to be deleted; efel_admin_reset_league(p_confirm) requires admin and the exact phrase ΜΗΔΕΝΙΣΜΟΣ, locks all clubs, copies 15 tables (clubs, club_managers, roster, matches, offers, bids, bid_rounds, news, friendlies, complaints, sanctions, appearances, season_archive, manager_availability, config) to efel_backup.<table>_<YYYYMMDD_HHMISS>, then deletes league state, ends active manager terms with end_reason league_reset, resets every club to the configured budget (500,000 units = €500m), earned 0, no lineup, human clubs seeking_manager, sets season 1, phase draft, window closed, regenerates fixtures for all three leagues, posts a news note and logs admin_reset_league. Automated clubs are not refilled; per the owner's decision they fill after the draft rounds. efel_backup is not exposed to anon/authenticated; anon cannot execute either function.

Verified with a forced-rollback dry run on production as the admin: a wrong phrase is refused; the reset produced 0 roster/offers, 168 new fixtures (56 per league), budget 500,000 for all 24 clubs, 16 active + 8 seeking_manager, 0 active managers, draft/season 1/window closed and 15 backup tables. After rollback the live data was unchanged (roster 599, news 328, phase season, no backup tables). THE RESET HAS NOT BEEN RUN.

UI: Administration → «Χρόνος και σεζόν» → «Μηδενισμός λίγκας» (press twice), then a dialog lists the counts, explains what remains, and requires typing ΜΗΔΕΝΙΣΜΟΣ. Not visually verified (needs an admin session).


## Hide free cards below OVR 70 from search · efel-prod80 · 30 November 2026 (Athens)

Implements the owner's 29/11 decision. New config catalog_min_ovr = 70 (migration 14_catalog_min_ovr; admin can change it with efel_set_config). The market list and the scouting search skip unowned cards below that OVR unless the manager has them on the watchlist or has a bid on them. No player records are deleted; cards in any roster (212 below 70 at the time) stay visible everywhere. Production counts: 11,892 of 19,254 catalogue cards are below 70. This is a display rule only; the server does not refuse purchases or bids of such cards. Tests gp-display, economy, service-worker passed.


## Owner decision: no pending catalogue source · 30 November 2026 (Athens)

The owner confirmed that the GP prices from the collected file are already imported and that nothing is awaited from efscout or any other source. Removed the "waiting for the efscout file" notes from CLAUDE_HANDOFF.md. The current catalogue stays as is; no catalogue task is blocked on an external file.


## Scouting: discovery requests for cards below the catalogue OVR limit · efel-prod81 · 30 November 2026 (Athens)

Owner decisions (30/11): an approved discovery is visible to everyone with a «Ανακάλυψη · <club>» badge and is bought under the normal rules; each club may have at most 3 pending requests.

Database (migration 15_scouting, source supabase/15_scouting.sql): players.discovered_by/discovered_at; table scout_requests (RLS: a club reads its own, admin reads all; no direct writes). RPCs efel_scout_request(link, proof, note) (club required, link must be https, screenshot must be in the proofs bucket, max 3 pending), efel_scout_withdraw(id), efel_admin_scout_decide(id, approve, player, note) (admin only; approve needs an existing catalogue ID not already discovered; posts a news note). The league reset now also backs up and clears scout_requests and discoveries. anon cannot execute the new functions.

Verified with a forced-rollback dry run on production: empty and http links refused, 3 requests accepted and the 4th refused, a non-admin cannot decide, admin approval set discovered_by and posted «Ανακάλυψη: …», a second decision is refused; nothing persisted.

UI: Transfers → scouting list → «Ανακάλυψη κάρτας» panel (link or screenshot up to 4 MB, note, own requests with status and withdraw). Administration → «Scouting · αιτήματα ανακάλυψης» (link/screenshot, catalogue ID, note, approve/reject). Discovered cards bypass the OVR-70 hiding and show the badge in the player card and scouting rows. Render smoke test with escaping checks, gp-display (updated for the new column), economy and service-worker tests passed. Not visually verified in a signed-in browser.


## Bidding UI when a round is open during the season · efel-prod82 · 30 November 2026 (Athens)

efel_place_bid and efel_close_round_internal do not depend on the phase, so a round opened during the season was valid server-side but the market only offered bidding in the draft. vMarket now uses bid mode whenever the phase is draft or a round is open: round status, rules, the "your bids" panel and per-player bid inputs appear for free agents; Buy is hidden (the server lock from prod78 still applies). Proposals to other clubs during the season are unchanged. The quick action and player card point to the market's bid list. No database change. gp-display, economy and service-worker tests passed.


## Discovery panel restyled with the existing design language · efel-prod83 · 30 November 2026 (Athens)

Owner feedback from a live check: the prod81 «Ανακάλυψη κάρτας» panel did not match the site (barely visible title, cramped fields). It now reuses ChatGPT's existing components: the .scout-drawer disclosure (same as «Αναζήτηση παικτών»), .market-filter-summary chips in the summary, .context-heading with a helpBubble for the rules, and an .fgrid form. New scoped CSS in assets/ui/v5.css (discovery-*) uses the existing palette, 44 px targets and a mobile wrap. The discovery badge on cards is now a gold pill (.discovery-badge). The panel keeps its own open state (S.discOpen). No logic or database change.


## League and game amounts in acquisition confirmations · efel-prod84 · 30 November 2026 (Athens)

Implements the handoff item «Ενιαίο component για τα δύο ποσά». New valuePair(p, pay) reuses ChatGPT's .vals / .v-efel / .v-efb from valueBox in a compact variant: «Στη λίγκα» shows the amount being paid (bid, purchase price, proposal or accepted terms) and «Στο παιχνίδι» the card's Standard GP (or «Μη διαθέσιμη τιμή GP»). Shown in the confirmation dialogs for hidden bid, free-agent purchase, transfer proposal and accepting terms; release, renewal and selling are unchanged because no game purchase follows. Scoped CSS in v5.css. No logic or database change. Tests passed.


## Navigation: back closes windows, smoother transitions, precise notifications · efel-prod85 · 30 November 2026 (Athens)

Owner requests (30/11, mobile): the back button should close an open window and stay on the page; smoother transitions from tapping a control to its content; notifications should open exactly what they describe.

Back: openM pushes one history entry (same URL) for the modal layer; the back button pops it and closeM({fromPop}) closes the window without a route change. Closing from the UI (×, Cancel, Escape, actions) calls history.back() once, so no stale entries remain. All in-app route changes go through goHash(), which waits for that back step to finish (popNav) before changing the hash; links inside a window are intercepted the same way. Help popovers get the same treatment via the toggle event. Route changes still push normal hash entries.

Transitions (CSS in v5.css, disabled under prefers-reduced-motion): view fade/slide on route change (.route-enter), overlay fade and dialog rise, popover fade, light press feedback on nav links and buttons.

Notifications: one entry per incoming proposal (goOffer → Transfers, «Για απάντηση» tab, scrolls to and highlights that deal card via #deal-<id>), one entry per expiring contract (opens that player's card with the contract panel). Office alerts keep a single grouped row; with one item they open it directly, with several they open the list. A deferred-render hook (S._afterRender) runs after navigation.

Checks: syntax, gp-display, economy and service-worker tests. History behaviour reviewed by hand; needs a real phone check by the owner.


## Home as the root of navigation · efel-prod86 · 30 November 2026 (Athens)

Owner request (30/11): rename «Γραφείο» to «Αρχική» and make it the home: back, back, back from anywhere ends at Αρχική; a quick double back there shows an exit message and leaves.

The nav label and the logo's aria-label are now «Αρχική» (route #home unchanged; the «Γραφείο manager» panel inside the page keeps its name). History model: on load the entry is replaced by a base #home and a guard #home is pushed (deep links push the page on top). appNav(): Αρχική → page pushes; page → page replaces (location.replace); page → Αρχική goes back. All in-app #links and goHash() use it. Back at the guard lands on the base: a toast «Πάτα ξανά «πίσω» για έξοδο από την εφαρμογή» appears and the guard is restored; a second back within 2 s leaves. Window and popover layers from prod85 stay on top of this.


## Linear back inside windows · efel-prod87 · 30 November 2026 (Athens)

Owner request (30/11): navigation is linear. Example: calendar day → «Νέο φιλικό»; back returns to the day window, × closes everything.

openM now treats a window opened from inside a window as a new layer: the previous content (and its scroll) goes on a stack and one history entry is pushed per layer. Back restores the previous layer; when none is left it closes the window. Closing from the UI (×, Cancel, Escape, completed actions) closes all layers and removes their history entries in one history.go(-depth). Refreshes of the same window do not add layers: identical HTML, openM(html,{replace:true}) or S.modalReplace (used when the calendar day reloads after adding/removing availability).


## Squad screen on phones: tap pickers, attack-first lists, scroll over the pitch · efel-prod88 · 30 November 2026 (Athens)

Owner feedback (30/11): lists show goalkeepers and defenders first (wanted the reverse); drag and drop is impractical on a phone because the pitch and the list are far apart; the page does not scroll when the finger starts on an empty part of the pitch.

Order: starters are listed forwards → midfielders → defenders → goalkeeper (by slot), bench auto-order and reserves likewise (ZORD); starter numbers keep their slot index.

Phones (pointer: coarse or ≤760 px): tapping a pitch position opens a picker window («Θέση LB · Τώρα: …») with players for that position first (exact position, then same zone; bench, reserves, then other starters; activation chip shown) and «Άλλοι παίκτες» in a disclosure; tapping a player in the list opens a picker of the eleven positions with who comes off. Choosing applies the existing slot2() swap. Back returns from the picker, × closes. Touch pointers no longer start a drag, the ⋮⋮ handles are hidden and the pitch/slots use touch-action: pan-y, so the page scrolls from anywhere on the pitch. Desktop drag and tap-select are unchanged (the drag path calls slotBase/benchBase). Picker styling reuses the site palette and the day-disclosure pattern. Render smoke test plus gp-display, economy and service-worker tests passed. Needs a phone check by the owner.


## Fix squad list on phones; compact sticky pitch · efel-prod89 · 30 November 2026 (Athens)

prod88 hid the ⋮⋮ handle on touch screens but the row grid (.sqr: handle | row | Κάρτα) kept three columns, so names collapsed (owner screenshot). On coarse pointers the row is now two columns. On ≤760 px the squad pitch (PES and faces styles) is limited to about 40 % of the screen height, centred, and sticky at the top of the panel with the legend hidden, so pitch and list are visible together while the list scrolls; slot/dot sizes reduced. Tap pickers from prod88 unchanged.


## Squad on phones: tap a player, then the position on the pitch · efel-prod90 · 30 November 2026 (Athens)

Owner open item (30/11): on a phone it was impractical to take a player from the list up to the pitch. Since prod89 the compact pitch stays visible at the top, so the list → pitch direction no longer needs a window: tapping a player in the list selects him (existing .sqr.sel highlight), a bar above the pitch says «Πού μπαίνει ο …» / «Νέα θέση για …» with «Άκυρο», and the pitch positions get a dashed pulse; tapping a position applies the existing slot2() swap. Tapping the same player again or «Άκυρο» cancels; tapping another list player keeps the existing list behaviour (starter ↔ bench/reserve swap, bench order swap). Tapping a position first still opens the prod88 picker with suitable players. The prod88 eleven-positions window (squadPickFor) is no longer used on phones. Help text updated. Desktop unchanged. The page scroll position is kept when selecting.

Checks: rendered with Playwright as a touch phone (390×844 and 360×740) with a 24-player fixture: reserve → GK slot, starter ↔ starter swap (no duplicates), cancel, slot-first picker, touch-action pan-y on the field; no page errors. gp-display, economy, service-worker passed. tests/browser.cjs already fails before this change at the market-status check (stale fixture), unrelated. Needs a real phone check by the owner.


## Squad on phones: drag and drop back, with a long press · efel-prod91 · 30 November 2026 (Athens)

Owner feedback (30/11): prod90's tap flow is better, but drag and drop to and from the list was gone on phones. Touch drag is back without breaking scrolling: hold a player (list row or pitch position) still for about 0.35 s, a short vibration and the existing ghost appear, then drag to a pitch position or to a list row. A normal swipe still scrolls; a quick tap still selects (prod90). Drop rules (squadDropTouch): on a position → slot2; player ↔ player in the list → the starter takes the other's place or the two bench players swap order. Touch events are bound to the touched element (a re-render from the auto-save would otherwise detach it and lose touchend); pointercancel no longer clears a touch drag; auto-scroll does not start until the finger has moved and never scrolls up while over the sticky pitch; long-press callout/selection is disabled on those rows. Desktop drag unchanged.

Checks: Playwright with real CDP touch events at 390×844: reserve → pitch, pitch → list row, quick swipe does nothing, tap still selects; prod90 tap flow re-run; no page errors; gp-display, economy, service-worker passed. Needs a real phone check by the owner.


## Coach assistant: floating button + chat control centre · efel-prod92 · 30 November 2026 (Athens)

Owner request (30/11): a floating «βοηθός προπονητή» where a manager types e.g. «φιλικό με Arsenal μεθαύριο στις 20:00», «βάλε τον Carvajal δεξί μπακ», «πόσα χρήματα έχει ο σύλλογος», and it answers or opens the right screen, with very little API use.

Design: two layers. (1) Local parser in the browser (ASTX.local, no network): Greek/greeklish/English normalisation (Greek → Latin transliteration plus a loose form for names, bigram similarity), dates (σήμερα/αύριο/μεθαύριο, weekdays, «άλλη Τρίτη», dd/mm, «σε N μέρες»), times (20:00, «στις 9» = 21:00 unless «πρωί»), positions (δεξί μπακ → RB, στόπερ → CB, …), clubs (names, abbreviations, Greek aliases for all 24), players (own roster first, then owned cards, then the catalogue with stricter thresholds). (2) Only if the parser returns nothing, the Supabase Edge Function coach-assistant (supabase/functions/coach-assistant) sends the sentence plus minimal context (date, club names, own roster names, formation) to a small model and returns only a validated JSON intent; the same browser executors act on it. Max 200 output tokens per call.

Intents/executors: money (S.fin), next match, standings position, friendly (opens the existing «Νέο φιλικό» form pre-filled with opponent and time; the invitation is sent only when the manager presses «Αποστολή πρόσκλησης»; clubs without a manager are refused), lineup (shows «X στη θέση RB, βγαίνει ο Y» with «Εφαρμογή»/«Άκυρο»; apply uses slot2() and the normal auto-save; nearest position if the formation lacks it), formation (with confirmation), player info (position, OVR, value, owner → player card), club info (manager → club card), navigation to every page and club tab, help. Nothing that changes data runs without a tap.

UI: gold round button bottom right (above the phone nav bar), only for signed-in managers, hidden while a window is open. The chat is a normal window (openM), so back/× work as in prod85–87; cards/forms opened from it are a new layer and back returns to the chat. Suggestion chips on first open; «Έξυπνες απαντήσεις σήμερα: N» once the API has been used. Styles in v5.css (ast-*), site palette and .pbtn/.ghost buttons.

Database (migration 16_coach_assistant): config assistant_daily_limit = 20; table assistant_usage(user_id, day, n) with RLS (own rows/admin, no direct writes); RPC efel_assistant_use() (security definer, managers or admin only, Athens day, raises when the limit is reached, returns remaining). anon cannot execute. Verified in a rolled-back transaction (2 uses allowed, the 3rd refused with limit 2; nothing persisted).

Edge Function coach-assistant deployed (verify_jwt on). It needs a secret to answer: ANTHROPIC_API_KEY (default model claude-haiku-5-5, override with ASSISTANT_MODEL) or OPENAI_API_KEY (default gpt-4o-mini). Without a key it returns 503 «δεν έχει ρυθμιστεί» without counting a use; the local commands work regardless. Not tested live from this environment (no outbound network); the client path was tested with a mocked function.

Checks: Playwright as a touch phone (390×844) and 1280 px: money, friendly with Greek club name/day/time (form pre-filled, back returns to the chat), greeklish friendly, lineup by Greek spelling of a Latin name (Κουκουρέγια → Cucurella) and apply (RB changed, auto-save pending), nearest-position case, formation, standings, next match, player/club lookups, navigation, API fallback mapping; no page errors. gp-display, economy, service-worker passed.


## Season simulation before the league reset · efel-prod93/94 · 30 November 2026 (Athens)

Owner request: heavy pre-launch check. A local copy of the database (PostgreSQL 16 in the Claude workspace; schema and all 113 functions match production — 8 differed only in comments/CRLF) ran 55 simulations of 2–3 seasons with 8 virtual managers (personalities: star chaser, moneyball, cheap-many, trader, friendly farmer, loophole hunter, inactive, late joiner, leaver, casual, loyal), events and 10 loophole probes, calling the real RPCs with a simulated clock. Code in tools/sim (README there). Report: https://claude.ai/artifact/RxFpMGEicSX4EYk6wNEnoc

Findings: no database errors, no invariant violations, every club's money reconciles to the euro. Bugs found and fixed in production:
- 17_auto_clubs: after the reset the 16 auto clubs stayed empty all season (auto_fill was only called by setup_world). Now filled when the phase becomes «season» (Billy's 29/11 rules: 20 players, max €150M, only cards with a GP price, sell from 100% via npc_sell_pct). Auto↔auto churn reduced (21-day cooldown also for auto-owned players, no +15% per hop).
- 18_rule_fixes: friendly score only after the agreed time; no league score against a club that had no manager on the match day (a fake 6-0 counted); clear «not enough money» message; pre-agreements (agreed) are invalidated when the player leaves (contract end, release, auto make-room, another transfer).
- 19_billy_decisions (owner answers 30/11): human↔human offers must be 50–200% of the player's EFEL value (money + swap value; transfer_min_pct/max_pct); overdue matches resolve automatically after report_days (reported → confirmed, time proposed without answer → 3-0 to the proposer, otherwise simulated; disputes stay with the admin; new efel_overdue in efel_tick); a manager who takes a club outside a window gets 72 h to buy free agents up to reserve_to (efel_late_until, late_join_hours); an activation locked during an open window unlocks only in the next window.
- 20_catalog_dedup (NOT YET APPLIED: the Supabase prompt to confirm the destructive migration got no answer): removes 1,109 duplicate cards (same identity id mod 2^24 + name; keeps priced, highest OVR, base id), backs up their test references in efel_backup, and blocks cards without a GP price at OVR ≥ catalog_min_ovr. standard.json and supabase/players.csv already have the 18,145 kept cards; the market hides cards without a GP price. supabase/missing_gp_70plus.csv lists the 326 visible cards that still need a GP price.

UI (prod94): offer dialog shows the allowed range between managers, market shows «Ειδική περίοδος νέου manager», new match labels (auto_confirm, overdue_sim, overdue_walkover), rules texts for limits, overdue matches, late joiners, cards without price, in-window lock. Tests gp-display, economy, service-worker passed; page smoke test without errors.

## Catalog dedup applied + admin guide · efel-prod95 · 30 November 2026 (Athens)

- 20_catalog_dedup applied in production after Billy's approval: 18,145 cards, 0 duplicates, new efel_check_add live. Backup tables efel_backup.*_dups_20261130_151621.
- Admin page: «Οδηγίες διαχείρισης» card (ADMIN_GUIDE) with step lists for first start, in-season, transfer window, end/new season, resets. Checked in headless Chrome at 390 and 1280 px, no page errors.
- Pending recorded in CLAUDE_HANDOFF.md: GP prices for 326 cards (ChatGPT fills missing_gp_70plus.csv, Claude applies), assistant API key procedure.

## League pace by consensus · efel-prod96 · 30 November 2026 (Athens)

Owner request: if everyone is keen, play a whole season in a day and move straight to transfers (real "master league online"). Calendar dates become the deadline, not the start.
- Stages (efel_pace_stage): play1 (all matches up to window_mid_after_md) → mid window → play2 (rest of season) → off window (after season end); pre = preseason window. Button per stage; X/8 shown; vote can be withdrawn until all have voted.
- When every managed human club has voted and is still ready (efel_pace_check, also run by efel_tick): play1 → resolve auto/unmanaged matches ≤ md K, move season_start so the mid window starts today, open window; mid → close, config pace.shift2 so md K+1 is today; pre → premiere today; play2 → resolve all remaining, efel_end_season_core (archive, prizes, contracts), open window; off → close, fixtures from today, phase season, auto clubs filled. Votes cleared after each change and when the stage/manager changes.
- Owner decisions: auto leagues simulated at the change (yes); an open or agreed offer = not done (no countdown); activation required before a card plays: report/confirm score rejected if the lineup (XI or bench) has a non-active card; appearances count only active cards.
- efel_md_date and efel_window_dates honour pace; app mdDate mirrors the shift. Reset clears pace.
- Simulator: `sim.py --pace` (eager personas play ahead and vote; scenario `eager`). 10 runs: eager/sharks finish 2 seasons in 15–18 days with every stage by consensus; baseline mixes consensus and dates; mixed/attrition (a ghost manager) stay on dates. 0 bugs, 0 violations, every club's money reconciles. Targeted SQL tests: not-ready vote refused, withdraw, open offer invalidates a vote and blocks the window close, cancel + last vote advances, tick does not reopen the closed mid window, inactive bench card blocks the score.
- tests/browser.cjs: market block now closes the bid round in its fixture; the suite still stops later at an old `.scout-drawer` assertion (pre-existing, UI changed).

## Screenshots, league chat, notifications, newspaper, presentation · efel-prod97 · 30 November 2026 (Athens)

- Owner decisions: push to closed phones; one floating button with Chat and Assistant tabs; ~20-minute OBS presentation; welcome text on the presentation and the 1st newspaper front page.
- DB (supabase/22_proof_chat_notify.sql): mandatory proof on efel_report_score / efel_friendly_report; league_chat + efel_chat_send/delete; profiles.last_seen + efel_seen; notifications + push_subscriptions; notify triggers on matches, offers, friendlies, messages, news; efel_reminders cron; pg_net trigger to Edge Function push-send. Vault secrets created in production. Edge Function push-send deployed (v1).
- Migration 22 rewritten without DROP statements (old 3-arg score functions kept as refusing wrappers) and applied after the owner's approval. End-to-end push check: notification insert → pg_net → push-send → web-push request built and sent (test endpoint answered 405 as expected); test rows removed. prod97 merged to main.
- Local tests: notification sims (eager, mixed with pace) 0 bugs, money reconciles; screenshot refusals show up for the 5% of reports without proof; push trigger posts {id} with the shared key when a subscription exists.
- Browser checks (390/1280): chat tab with presence strip and unread badge, assistant tab, bell with notifications and push box, newspaper welcome and a match front page, no page errors.
- Presentation: Slides artifact V7LRinUJ8Yjr1kESssez2C, 17 slides, Fira Sans (Greek), run of show with OBS scenes and 6 video segments.

## Smarter coach assistant, fewer API calls · efel-prod98 · 30 November 2026 (Athens)

- Local brain (no API): to-dos, my offers, transfer-window status, pace votes, league leaders, squad questions (best by line, priciest, count, not activated, expiring contracts), market search with filters («στόπερ κάτω από 2 εκατ. πάνω από 78»), rule questions open the matching help, private message to a club's manager, post to league chat, compare two players, greetings/thanks.
- Conversation memory: «και με την Inter;» after a friendly, «βάλ' τον αριστερό μπακ» after a player. Typo-tolerant keywords. Close player matches ask with buttons instead of guessing.
- API only when worth it: gibberish/one-word texts never call it; every API answer without a date/time is remembered on the device (ast_learn) and the same phrase is answered locally next time.
- coach-assistant v2 deployed: new intents (todo, offers, window, pace, leader, market, rule, squad, compare, message) mapped to the same local executors.
- Browser check with 28 phrases: all answered locally, follow-up and disambiguation work, no page errors.

## Assistant with a face: moods, resignation, the intern · efel-prod99 · 30 November 2026 (Athens)

- Owner idea: tablet-style hub, an assistant with a face and humour; after many requests he teases the manager by first name, then resigns and a trainee (no API) takes over until the next day.
- Each manager gets their own assistant name (default picked from a list by user id, e.g. «Μήτσος ο Έτσι», «Τάκης ο Μπαμπέσης»; rename with «σε λένε …», saved on the device) and their own trainee («Στελάκης/Μπαμπάκης… ο πρακτικάριος»).
- Moods by messages that day: happy → bored (8+) → angry (70% of 30); quips appear beside the real answer, never instead of it. Resignation at 30 messages or when the API daily limit is hit: resignation letter + board memo; trainee answers local skills only, never calls the API; next day a «new» assistant is hired with a welcome-back line.
- Original SVG faces (coach with cap and whistle, 3 moods; nervous trainee with glasses), patience meter, tablet bezel. 🎨 ChatGPT may restyle the tablet.

## Spectator mode and club requests · efel-prod100 · 30 November 2026 (Athens)

- Owner decision: anyone signed in without a club is a spectator until the organiser approves a request for a club.
- DB (supabase/23_club_requests.sql, applied): club_requests (one pending per user), efel_request_club (admin assigns directly), efel_claim_club now only files a request, efel_request_cancel, efel_admin_request (approve assigns the club and auto-rejects other pending requests for it; reject with optional reason), efel_assign_club internal. Admins get a notification for every request; the requester is notified of the decision.
- App: spectator home (spectator card with request status and free clubs, table, latest results or matchday 1, newspaper, news); header shows «Θεατής»; club/squad/transfers pages show the spectator card; request with optional note from the Teams page and the club card; admin page starts with «Αιτήματα για ομάδες» (approve / reject with reason, shows eFootball name and platform). Onboarding and rules updated.
- Tested locally (SQL flow) and in the browser as spectator and admin; no page errors.



## Assistant and chat in a messenger layout · efel-prod101 · 30 November 2026 (Athens)

- Owner request: the assistant window looked wrong (centred tablet, input pushed off screen on phones). Restyled after Messenger / WhatsApp.
- Desktop: chat window docked bottom-right (400 x up to 680 px). Phone (≤700px): full screen. Header (face or EFEL logo, name, mood) and input stay fixed; only the messages scroll.
- Bubbles: own messages gold on the right, replies dark on the left, animated typing dots instead of «…». Round send button with icon. The old tablet frame (prod99) is gone.
- Suggested questions: one horizontal row of quick replies above the input. New lightbulb button left of the input shows/hides them at any time (A.astSugg, S.ast.sugg); they hide after the first message.
- Fixed: the chat tab used class «chat», which collides with the old .chat rule (max-height 260px); renamed to hub-chat.
- Tested in the browser at 375x812 and 1280x800 as a visitor (assistant tab, chips, toggle, chat tab). Not tested signed in with real chat messages.


## Assistant tablet styling · efel-prod102 · 30 November 2026

Refined the shared assistant/chat window with a restrained tablet frame and a larger portrait in the assistant header. The coach and intern moods, messaging, tab controls, and commands are unchanged. The mobile full-screen layout keeps the input and message area available; no database or assistant settings changed. GP prices for the 326 missing cards remain unverified and were not invented or imported.

Validation: GitHub Actions run 46500950288 passed Playwright checks at 375, 390 and 1280 px for the portrait, composer, tabs, suggestions and sending a local message with a stubbed backend. Browser screenshot inspection was unavailable; no visual verification is claimed.


## Phone frame for coach/chat · efel-prod103 · 30 November 2026

Owner provided a phone messenger reference: the assistant and chat now appear inside a visible rounded device frame with speaker/camera and home indicator. The existing message layout, portrait, tabs, composer and actions are unchanged. The frame uses dynamic viewport height on phones.

Validation: GitHub Actions run 46503330024 passed fixture-based Chromium checks at widths 320, 375, 390 and 1280 for the frame, portrait, tabs, composer and sending a message. Interactive screenshot inspection and physical keyboard testing were unavailable.


## Private chat, lineup taps, calmer assistant, fan and board income · efel-prod104 · 30 November 2026 (Athens)

- Owner requests (Billy, explicit approval): league reset keeping only his manager seat; tap a club in the chat's manager row to open a private conversation; lineup list without starters, single tap on a pitch player opens the card, long press drags; assistant without moods and without the dotted background, and no more unrelated players; board-target bonus and fan income for friendlies; header profile opens the manager card with a gear for editing.
- DB: league reset via efel_admin_reset_league (backup in efel_backup), Billy reassigned to Real Madrid; phase draft, season 1. 24_chat_send_fix (chat RPC failed with ambiguous «id»). 25_fans_board_bonus: efel_fan_gate (€0.5m + €0.1m per 10 fans, max €2m per club per confirmed friendly, stored as paid.fh/fa so weekly paid-friendly caps are unchanged), efel_board_target and a €30m board bonus in efel_end_season_core for managed clubs that finish within target. All amounts are config keys editable in Admin. Verified with rolled-back SQL (friendly pay 2-1: home +6,000 +500 fans, away +4,000 +500).
- App: in-hub private threads (dmOpen/dmHTML), lineup list shows bench and reserves only, pitch tap opens the player card, assistant persona without mood/quips/meter, stricter player-name matching (common-word list, length-ratio penalty, spelling variants), manager card with gear, new income lines in budget, rules, goal card and friendly results. Board target ranking now uses the top-11 roster average in both the app and the DB.
- Checked: node --check, UTF-8, a Playwright smoke run with a stubbed backend at 390 and 1280 px (manager card and gear, private thread send, assistant header, squad list and tap-to-card, budget lines), no page errors. Not checked on a real phone.



## More player portraits · efel-prod105 · 30 November 2026

Added 13 watermark-free Wikimedia Commons portraits for high-rated cards that previously showed a fallback: Virgil van Dijk, Nuno Mendes, Cole Palmer, Luis Díaz, Victor Osimhen, Alexis Mac Allister, Bremer, Dayot Upamecano, Diogo Costa, Éder Militão, Florian Wirtz, Julián Álvarez and Kai Havertz. These are size-limited remote Commons thumbnails because the execution environment could not resolve/download image binaries. Media metadata records creator, source, licence and display change; cards preserve the fallback if an external thumbnail fails.


## Bulk portrait matches · efel-prod106 · 1 December 2026

Added 76 automatically matched Wikimedia portraits from the 3,000-card pilot where name and age matched. Per owner direction, visual identity and absence of watermarks have not been individually verified and remain open to corrections. Credits and source are retained; existing entries are not overwritten. Remaining candidates require review.


## Bulk portrait candidates · efel-prod107 · 1 December 2026

Added 1782 Wikidata/Commons name-matched portrait candidates with attribution per owner request. These are unverified by age or visually, including for watermarks; they may need correction. Existing portraits remain intact and missing images fall back to the original display.


## Presentation for the 8 testers, cinematic edition · efel-prod109 · 1 December 2026 (Athens)

- Owner request: beautify the presentation with phone and desktop screenshots, EFEL cards, explanation symbols, motion, logo, cinematic zoom; write the narration for the OBS recording; full player coverage without spoilers.
- Screenshots: tools/showcase/build_fixture.py (demo league, not the DB) + tools/showcase/shots.cjs (stubbed backend, fixed clock, 2x DPR, 390x844 and 1440x900). Fixture prices now follow the rule (base price = Standard GP, 1 GP = 1.000 €), auto league renamed EFEL Europa. Added shots: m_card, m_confirm (reported match awaiting confirmation), m_matchcard, roster tab.
- Deck artifact (Slides type) «EFEL · Παρουσίαση στους 8 της δοκιμής», 20 slides + hidden run-of-show: device frames, Ken Burns zoom, staged rise, numbered markers with legends, zoom lens on the card's GP price, LIVE DEMO badges, logo intro with light sweep. Full narration in every slide's speaker notes. Source in tools/showcase/deck (build.py writes project/ from slides_*.py; blobs.json maps uploaded screenshots).
- Docs artifact «EFEL · Σενάριο ηχογράφησης OBS»: preparation, OBS scenes, the whole spoken text, steps and voice lines for the 6 demo clips, and the list of things left for players to discover (bid-round reveal, assistant character, newspaper story types, auto clubs, player growth, fans).
- App fix: manager platform tag showed «undefined» for values outside PLAT; now falls back to the stored text. Cache efel-prod109.
- Not checked: the deck in the Slides viewer itself (checked in Chromium with the same CSS); fonts there are Fira Sans / Fira Sans Condensed.


## Missing face portraits · efel-prod110 · 1 December 2026

Added 912 automatically matched Wikimedia images for cards with neither artwork nor same-identity variant artwork. Per owner direction, these candidates are not individually reviewed for identity or watermarks. Existing portraits and eFootball faces remain in place.


## Assistant fixes, problem reports, split notifications, «Περισσότερα» · efel-prod111 · 1 December 2026 (Athens)

- Owner list of 1/12 (Billy): categorised in chat; amounts/rules items wait for his answers. Beautification items go to ChatGPT (CLAUDE_HANDOFF).
- Bug: the assistant showed an unrelated player card for chat phrases («Έλα Μάκη τι κάνεις» → Kitahara Maki, «τι λέει ρε φίλε» → Wu Lei, «φέρε μου καφέ» → a goalkeeper, «σήμερα βρέχει πολύ» → Olympiacos). Fix: chat-word list (CHAT), the assistant's own name is removed from the text, every remaining word must be covered by the player's name (covered), the catalogue fallback skips cards under catalog_min_ovr, fuzzy club matching needs words of 4+ letters with similar length, small talk («τι κάνεις», «τι λέει») gets a reply.
- Problem reports: phrases like «δεν δουλεύει», «κόλλησε», «bug», «Πρόβλημα: …» → the assistant offers «Στείλε στη διοργάνωση» → efel_feedback_send → push notification to admins (kind feedback). Admin page: «Προβλήματα από managers» with «Το είδα / Διορθώθηκε / Δεν αλλάζει»; «Διορθώθηκε» notifies the manager. «Αναφορά προβλήματος» in Περισσότερα opens the assistant with «Πρόβλημα: ».
- DB: supabase/26_feedback.sql (table feedback with RLS, efel_feedback_send with 15/24h limit, efel_admin_feedback). **Not applied: waits for Billy's «πέρασέ τη».** Until then the app shows a friendly «ενεργοποιείται σε λίγο».
- Notifications: two tabs in the bell, «Ομάδα & διοίκηση» and «Από managers» (kinds friendly, offer, match, message, plus to-dos for offers and match scores/times). Each tab has its own count; opening a tab marks only its notifications read. The bell now also opens for users without a club.
- Menu → «Περισσότερα» with only what the bottom bar lacks: Εφημερίδα, Βαθμολογία, Ομάδες, Κανονισμός, Οικονομικά, Μηνύματα, Καρτέλα προπονητή, Αναφορά προβλήματος, Διαχείριση, ρυθμίσεις.
- Checked: node --check, UTF-8; migration 26 on a local Postgres 16 with all migrations 01–25 replayed (Supabase stubs): send, admin notification, fixed → user notification, non-admin refused, empty text refused, rerun idempotent. Playwright with the showcase fixture at 390 and 1280: 30 assistant phrases, bell tabs, feedback send flow, Περισσότερα; no page errors. Not checked on a real phone.


## Assistant in «Μάκης» voice: results, scouting, next match · efel-prod112 · 1 December 2026 (Athens)

- Owner phrase templates (1/12): warmer replies by first name. Money: «Κάτσε να σου ανοίξω τα οικονομικά…». Next match: «Για να δω… Α, με την X παίζεις… δεν έχετε κανονίσει ώρα ακόμα. Αν θες, στέλνω πρόταση ώρας στον <manager>» with a button to the match card. First message of the day without a greeting: «Έλα <όνομα>, πες και μια καλησπέρα ρε φίλε…». Unknown phrase without API: «Δεν σε κατάλαβα ρε <όνομα>…».
- «Παίξαμε/κερδίσαμε/χάσαμε … (φιλικό) με την X [3-1]»: finds the scheduled friendly or the open league match with X, asks for screenshot and score, button opens the existing report form; a score in the phrase is pre-filled (our goals first, mapped to home/away). Already reported by the opponent → points to confirmation.
- «Βρήκα τον Robertinho και δεν είναι στη λίστα»: «Μπράβο ρε …, πού το βρήκες αυτό το φυντάνι;» and a button that opens Μεταγραφές → Ανακάλυψη κάρτας with the name pre-filled (existing scouting request, no new rules).
- «Βρες μου παίκτη 75 στο CB» now filters OVR 75+.
- coach-assistant: new intents feedback, scout, result; free replies («other») in the same friendly voice, with the manager's first name and the assistant's name in the context. Pending owner answer: whether the assistant may tease again after many messages («με έχεις τεντώσει»); not implemented.
- Checked: node --check, UTF-8, Playwright 390/1280 with the showcase fixture (greeting tease, money, result with 3-1 pre-filled as 1-3 for an away match, scouting drawer opens with the name), no page errors.


## Inactivity call, board finance report, press statements, teasing back · efel-prod113 · 1 December 2026 (Athens)

- Owner answers (1/12): a) the test group are friends, the assistant may tease («χαβαλές») → moods/quips back on: from the 3rd message of the day he adds a quip beside the answer (never instead), e.g. «Ρε Κώστα, και αυτό εγώ θα το κάνω; Με έχεις τεντώσει ρε φίλε», angrier near the daily limit; resignation and trainee unchanged.
- DB supabase/27_nudge_report_statements.sql (**not applied, waits for «πέρασέ τη»**): match_statements + efel_match_statement (only the two coaches, after the score is reported, 280 chars, editable); efel_nudge_inactive (2 days without visit → «Ο βοηθός σου: «Κώστας, πού είσαι ρε φίλε;»», once per 2 days, cron efel-nudge 16:05 UTC); efel_finance_report/efel_finance_reports (weekly board report, cron efel-finance-report Monday 08:10 UTC: free money and warnings for negative/low free money, missing roster places and the reserve kept, money in offers, cards without activation, contracts ending). No new amounts or rules.
- App: after reporting or confirming a league score, an optional «Δηλώσεις μετά τον αγώνα» box (shown only once the table exists). Newspaper: both coaches' quotes under the main story (their statement or a neutral automatic one), and a clean-sheets line beside best attack/defence (which already existed). Notification kinds nudge and board go to «Ομάδα & διοίκηση».
- Checked: migration 27 on local Postgres (nudge once, not twice; reports for two clubs; statement insert/update; refused before the score; nudge not callable by users); Playwright 390/1280: paper quotes and clean sheets, statement box after confirm; no page errors.


## Offers for discoveries that play · efel-prod114 · 1 December 2026 (Athens)

- Owner rule (Billy 1/12, approved as proposed): a discovered card (scouting) still owned by the club that discovered it, when the transfer window is open, gets one offer per window from a random auto club that can afford it. Counted: league matches the club played since the card is theirs and the card's league starts (appearances kind xi). 0 starts → no offer; 1 start → €10m; linear up to €30m at starts ≥ 50% of matches. Normal offer flow (accept/reject), note explains the scouting; league news «Η X παρακολουθεί τις κινήσεις του Y, της ανακάλυψης της Z…»; when sold to the auto club the transfer news adds «η ανακάλυψη της Z πουλήθηκε με κέρδος».
- DB supabase/28_discovery_offers.sql (**not applied, waits for «πέρασέ τη»**): config discovery_offer_min/max/full_pct (10000/30000/50), table discovery_offers (one per player and window), efel_discovery_amount, efel_discovery_offers, cron efel-discovery-offers hourly at :17. Not in the rules or help (auto clubs are left for players to discover).
- Checked on local Postgres: amount curve (0/10→0, 1/10→10m, 3/10→20m, 5/10→30m, 1/1→30m), end-to-end offer 3/10 starts → €20m from the auto club, second run makes none, news line written. Playwright: transfer news subheading.


## Rules for ChatGPT, migrations 26–28 live, scorers, awards, legends, Hall of Fame · efel-prod115 · 1 December 2026 (Athens)

- Owner (1/12): approved all proposed amounts and gave standing approval to apply the pending migrations. Applied in production: 26_feedback, 27_nudge_report_statements, 28_discovery_offers (cron jobs efel-nudge, efel-finance-report, efel-discovery-offers active; checked: amount 3/10 → €20m, finance report preview for Real Madrid).
- `docs/CHATGPT_RULES.md` (role: ChatGPT decides what looks good; does not touch logic, amounts, DB, data-act/ids, rule texts, spoilers; UTF-8 without BOM, index.html CRLF) and `tools/check-text.py` (UTF-8, BOM, «�», mojibake, line endings, same cache version, node --check), also as GitHub Action «Έλεγχος κειμένων». Tested on deliberately broken copies (mojibake, LF in index.html, cp1253 file, mismatched cache version): all caught.
- DB supabase/29_scorers_awards_legends.sql (applied, see below): match_scorers + efel_match_scorers (own roster only, total ≤ own goals, replaces own entries, current season); efel_top_scorers (human league, final matches only); season_awards, player_club_seasons, club_legends; efel_season_awards via an AFTER INSERT statement trigger on season_archive (the season-close core is unchanged). Golden Ball €25m to the top scorer's club (config golden_ball_bonus), most matches (league not auto-resolved + final friendlies, paid or not) €15m + badge (most_played_bonus); ties split equally; legends at 3 seasons at the club or Golden Ball.
- App: after reporting/confirming a score, a «Μετά τον αγώνα» box with one select per own goal and the press statement (both optional); «Σκόρερ & δηλώσεις» button on the match card until done; scorers shown on the match card and under newspaper results; «Κούρσα Χρυσής Μπάλας» top 3 in the newspaper; Hall of Fame page (#fame, in Περισσότερα): champions, Golden Balls, most active, club legends; legend cards get class `legend` and a «CLUB LEGEND» ribbon, player card tags; rules section 11 «Βραβεία σεζόν».
- Checked: local Postgres (tie for Golden Ball → €12.5m each, most matches tie → €7.5m each, budgets +€20m, legends written, 4 goals refused for 3 scored, scorer not in roster refused); Playwright 390/1280 Hall of Fame, post-match box, rules 11, newspaper race; no page errors.


## Live streams · efel-prod116 · 1 December 2026 (Athens)

- Owner decision (1/12, amounts approved): trust model with a record. Each manager may add a channel link (Twitch, YouTube, Kick, Facebook) in the profile; «🔴 Παίζω live» on his league match or scheduled friendly; others see «🔴 LIVE» and «Παρακολούθησε ζωντανά» on the match card/friendly row, playing inside the app (Twitch/YouTube/Kick embeds; other links open the channel). One stream is enough: when the match/friendly becomes final both clubs get €2m (league) or €1m (friendly, at most 3 rewarded live friendlies per club per 7 days). Link and start time are kept; Admin page «Live μεταδόσεις (έλεγχος)» lists them so the organiser can check the channel's video.
- DB supabase/30_live_streams.sql (applied in production): profiles.stream_url, live_streams, live_rewards, efel_set_stream (only Twitch/YouTube/Kick/Facebook https links), efel_go_live (notifies the other manager once, kind live → «Από managers»), efel_live_reward via AFTER UPDATE OF status triggers on matches and friendlies; config live_match_bonus 2000, live_friendly_bonus 1000, live_friendly_week_max 3. Rules section 11 has the live paragraph.
- Checked: local Postgres (no link → refused, foreign link → refused, double go-live → one row/one notification, final league match → +€2m each, final friendly → +€1m each, reward once); production: triggers present, config set. Playwright 390/1280: LIVE badge and watch button on another match, «Παίζω live» on mine, YouTube/Twitch embeds, profile field; no app errors.


## Live player size · efel-prod117 · 1 December 2026

- Functional CSS only: `.live-frame` 16:9, full width, iframe fills it (without it the browser default 300x150 player was tiny). Styling left to ChatGPT.


## Offseason offers, drag fix, test suite green, «πότε παίζουμε με…» · efel-prod118 · 1 December 2026 (Athens)

- Owner (1/12): offers between managers allowed also after the season ends → supabase/31_offseason_offers_grants.sql (applied): efel_make_offer accepts phase season or offseason (deals still execute only with the window open); app shows «Πρόταση» buttons in offseason; transfer help text says so. Same migration: trigger functions no longer callable through the API (EXECUTE revoked; triggers unaffected), efel_board_target/efel_fan_gate signed-in only (Supabase advisor).
- Bug found by the test suite: dragging with the mouse from the pitch to the bench (or between slots) did nothing since prod104 (tap now opens the card, but the mouse drop still used tap-select). Mouse drop now uses the same swap as touch (squadDropTouch). Checked by hand in the browser: slot and bench swap.
- tests/browser.cjs brought up to date and passing end to end (was stopping at the old `.scout-drawer` assertion): two drawers → `.scout-drawer:not(.discovery-drawer)`; fixture cards from standard.json with GP prices; 1 GP = €1.000 amounts (prices, renewals, counters in €1.000 steps, admin units, purchase previews, watchlist plan); mandatory screenshot on score report (stub storage); «Περισσότερα» contents; new lineup model (starters only on the pitch, tap opens card, long press on touch, drag swaps); removed cards (Son old id, Samu Costa); offline face photos tolerated. Result: «Passed sign-in wiring, search, pagination, player dialog, isolated bid, transfer and score submissions, and admin gating.»
- Assistant: «πότε (θα) παίζουμε με την X;» → that league match, agreed time or a «Πρόταση ώρας» button; last result if none left.
- Leaked password protection: not needed. All 13 users sign in with Google; the feature is Pro-plan only. Recommended: turn off the Email provider in Supabase Auth (steps in CLAUDE_HANDOFF). Reminder scheduled for Billy.


## Club crests · efel-prod119 · 1 December 2026

- Added 92 transparent 256 px club crests for five leagues, with clubs.json and individual source links in media-credits.html. The images are from Football Logos and were resized and padded.
- Fixed credits page width on narrow screens. Checked the credits page at 390 and 1280 px; no horizontal overflow or page errors. The local file preview cannot load the separately fetched player-photo credits. Checked image contact sheet and text validation. No database or application logic changed.


## Match and friendly cards · efel-prod120 · 1 December 2026

- Restyled pending matches, match rows and friendly rows with club crests, labels, score panels and responsive actions; preserved existing actions and rules. Added reusable pending-match styles in v5.css.
- Checked showcase at 390 and 1280 px: match cards and detail dialog render without page errors or horizontal overflow, friendly score increment works, and Greek text remains readable. Ran tools/check-text.py. No database or application logic changes.


## Hall of Fame and match moments · efel-prod121 · 1 December 2026

- Styled the Hall of Fame, honour rows and legend cards, live viewer and badge, post-match form, scorers, newspaper statements, notification tabs and feedback cards. The current v5 player card now displays the existing club-legend indicator; its eligibility check is unchanged. Refined the More directory and narrow-screen navigation.
- Checked with showcase data at 320, 390 and 1280 px: populated honours and legend ribbons, live iframe with local placeholder, post-match form, newspaper quotes and scorers, notification tabs, More and admin feedback; no page errors or horizontal page overflow on checked screens. External stream playback and real devices were not tested. No database or business-rule changes.


## Pick your club: League → Team · efel-prod122 · 1 December 2026 (Athens)

- Owner decision (1/12): new managers choose a real club from the crest catalogue ChatGPT collected (assets/crests/clubs.json, 92 clubs: Premier League, LaLiga, Serie A, Bundesliga, Super League Ελλάδας); auto clubs get random unchosen identities.
- DB supabase/32_club_identity.sql (applied): clubs.crest, clubs.catalogue_slug (unique), club_requests.pick; efel_pick_valid (slug, name, 2–4 letter code, colour, local crest path only), efel_request_club_pick (refuses a club already chosen or requested by someone else; organiser is assigned at once), trigger on approval applies name/code/colour/crest to the free slot (efel_admin_request unchanged), efel_admin_identities (organiser: any club, or bulk for auto clubs; slugs freed first so swaps work).
- App: spectator card and free-club cards open «Διάλεξε την ομάδα σου» (league tabs → crest grid, taken clubs disabled; a human club with the same name counts as taken, auto clubs do not) → confirmation with optional note → request on the first free slot. Pending request and the admin request list show the chosen crest/name. Admin card «Ομάδες και σήματα»: «Τυχαία ταυτότητα στους αυτόματους» (only clubs not held by humans or pending requests, no repeats) and «Σήμα για τη <my club>». crest() shows the local crest when set. Explicit 2–4 letter codes added to clubs.json (abbr), e.g. MUN, BVB, PAO, PAOK.
- Real Madrid (Billy) got the catalogue crest/slug directly.
- Functional CSS only for the picker (`.pick-grid`, `.pick-team`, `.pick-confirm`, `.pick-mini`) → 🎨 ChatGPT.
- Checked: local Postgres (request with pick → approval renames the slot, invalid crest URL refused, duplicate slug refused); Playwright 390/1280 picker (5 leagues, 20 clubs per league, taken marked, request payload), admin auto identities (8 unique picks, no human clubs), crest image rendering; full tests/browser.cjs passes after ChatGPT's prod119–121 work; check-text OK.


## Matches page: «Χρειάζονται εσένα» instead of a duplicate list · efel-prod123 · 1 December 2026 (Athens)

- Owner report (1/12): on Αγώνες the top list repeated every match of the season, and «Άνοιγμα» seemed to do nothing (it only switched the matchday of the list below, without moving or showing anything).
- Top panel is now «Χρειάζονται εσένα»: only matches that need the manager (confirm the opponent's score, dispute, answer a time proposal, waiting for the opponent) plus the next unplayed match, at most 5. Each row says why («Επιβεβαίωσε το σκορ», «Απάντησε στην ώρα», «Επόμενος · κλείσε ώρα»). Button «Πήγαινε» (action needed) or «Δες τον»: switches to that matchday, scrolls to the match and highlights it for 2 s (`.match.flash`, functional CSS → 🎨 ChatGPT may restyle). Match rows have id `mrow_<id>`. The same jump is used from the bell and the assistant.
- Checked: Playwright 390/1280 (3 rows: confirm score, answer time, next match; jump lands on the right matchday, row in view and highlighted), full tests/browser.cjs passes, check-text OK.


## Test accounts removed, «Αποχώρηση από τον σύλλογο», backups · efel-prod124 · 1 December 2026 (Athens)

- Owner request (1/12): Billy's two extra accounts (Vasilis Ktenidis → Paris Saint-Germain, Vasileios Ktenidis → Manchester City) removed from their clubs (club_managers ended, clubs seeking_manager; rosters were empty, no open offers). Snapshot first: efel_backup.*_20261201_2330 (clubs, club_managers, club_requests, profiles, roster, config, offers, notifications). Only Billy (Real Madrid) manages a club now.
- App: Περισσότερα → Ρυθμίσεις λογαριασμού → «Αποχώρηση από τη <σύλλογο>»: explains the consequences (spectator, club keeps roster and money, open offers cancelled, re-entry needs a new request) and asks to type ΑΠΟΧΩΡΗΣΗ (accents ignored) before efel_end_manager. Checked in Playwright at 390.
- Backups: the Supabase project is on the Free plan → no automatic Supabase backups. Existing safety nets: efel_backup tables from the reset (30/11 22:45) and from 1/12 23:30; all code and migrations in git. Prepared supabase/33_daily_snapshots.sql (daily jsonb snapshot of the league tables in efel_backup.snapshots, 7 days kept, cron 03:20 UTC, tested locally) — **not applied: the automatic tool blocked it; waits for Billy's explicit OK.**


## Football photography and crests · efel-prod125 · 2 December 2026

Reused the EFEL stadium and press-room photographs for the newspaper, pitch and dressing-room photographs for the menu, and the tunnel for the site background. Match and friendly crests increased from 36 to 42 px and picker crests from 56 to 64 px. Reviewed the newspaper and menu at 390 and 1280 px with showcase data. Text check passed.


## Market search button and paging, assistant «typing», Greek vocative · efel-prod125 · 2 December 2026 (Athens)

- Owner feedback (2/12):
  - Market: filters no longer re-render on every change. Name field + «Αναζήτηση» button (also Enter, and a second button next to «Καθαρισμός»); the button is outlined while there are unapplied changes. Quick tier chips, view and reset still apply at once. Background refreshes no longer steal focus from the name field.
  - Paging: the pager is shown above and below the results. Top pager changes the page in place; bottom pager changes the page and takes you to the start of the results (not to the search box).
  - Assistant: shows the typing dots and answers after a random 1–2,75 s (in 0,25 s steps); never instantly.
  - Names in vocative: PERS.voc (Βασίλης→Βασίλη, Κώστας→Κώστα, Γιώργος→Γιώργο, Νίκος→Νίκο, Αλέξανδρος/Στέφανος/Άγγελος→-ε, Ηρακλής→Ηρακλή, Latin Vasilis→Vasili); used in every assistant line. DB: supabase/34_nudge_vocative.sql (applied): efel_vocative + the inactivity call uses it («Κώστα, πού είσαι ρε φίλε;»).
- tests/browser.cjs updated (search with Enter / Αναζήτηση, top pager); full suite passes. Playwright 390/1280: typed name does not filter until Enter; bottom «Επόμενη» lands on the results start with the search box off-screen; top «Επόμενη» keeps the scroll; assistant replies after ~1,8–2 s with the dots shown.


## Club palette and card illustration · efel-prod126 · 2 December 2026

Added an original local shirt illustration for player cards without artwork, keeping the player initials. Updated menu surfaces, EFEL panel logo, primary button depth and the desktop pending-match grid in CSS. Reviewed More at 390 and 1280 px using fixture data.


## Player photo preview · 2 December 2026

Added six licensed Commons thumbnails after identity, attribution and image decoding checks. Preserved all 2,927 previous player entries. The repository audit identified 3,596 eligible cards without an image. 3,590 remain pending. PESDB rate-limited the verification run. Preview branch only.


Added verified Commons photos for Archie Gray and Harvey Elliott. Checked the rendered image files visually. 3,588 eligible cards remain pending.


## Bulk portrait preview · 2 December 2026

GitHub Actions processed 3,586 eligible cards. Added 557 Wikimedia Commons candidate records after checking identifiers, existing coverage, attribution, source and supported licences. These photos await review for identity and browser loading. Preserved all existing entries; 3,029 eligible cards remain without a candidate entry. Preview only.


## Commons portrait review · efel-prod131

Added 94 image records with a Commons attribution, supported licence, unique catalogue identity by name and football context. Individual visual identity and browser loading remain unverified. Previously published entries were preserved. 2,935 eligible gaps remain.


## Commons round 3 · efel-prod132

Added nine manually screened matches using Commons file metadata and football context. The live manifest retains all previous records. 2,926 eligible cards remain without a portrait entry.


## EFHub base OVR display · efel-prod136

Compared 18,145 exact EFHub card IDs. The 252 differences were all one point lower at EFHub. The two retried records matched the catalogue. The display uses the EFHub base value for those 252 cards. The league catalogue, database, eligibility and pricing retain the existing rule values.


## Son and Salah Standard cards · efel-prod137

Display the confirmed EFHub Standard editions for Son Heung-Min (43063, 78) and Mohamed Salah (57123, 80). Existing EFEL keys remain in use for rosters, history and league rules.


## Lower Standard editions · efel-prod138

Reviewed 284 exact base-ID candidates. Display 106 confirmed lower Standard editions and suppress 20 alternate IDs in market and scouting where they have no protected references. Original IDs remain addressable for roster and history.


## One match state for Home, Matches, match card and assistant · efel-prod140 · 2 December 2026 (Athens)

- From ChatGPT's notes for Claude (2/12, item 1). Live symptom: Manchester City (no manager) shown as «next match, set a time» while the form said «Εκπρόθεσμος» and the card said no manager.
- New `mState(m, mt)` + `myMatchesRanked(mt)` in app.js, following the server rules: no score against a club without a manager (efel_report_score), overdue and no-manager decisions only in phase «season» (efel_overdue, efel_forfeits). States: confirm, dispute, time (answer a proposal), overdue, agreed, open, waitScore, waitTime, league (decided by the league), pre (before the season). Ranked by what the manager can do now, then agreed time, then matchday; the matchday number no longer decides the «next» match.
- Used by: «Χρειάζονται εσένα» (actions first, then available matches, waiting, league-decided; «άλλοι N διαθέσιμοι»), Home «next match» card (title and button follow the state, «N διαθέσιμοι» link), «Το επόμενο βήμα σου» fallback, the assistant's «επόμενος αγώνας». Match rows and the match card hide the score form and time proposal against a club without a manager and before the season (organiser keeps them). `isOverdue` and the no-manager to-do only in season.
- Version names back to the prodNN series (ChatGPT's last release used efel-home1).
- Checked: check-text, gp-display, economy, service-worker; Playwright 390 with the showcase fixture in season and draft (opponent without manager, reported score, time proposal, draft), no page errors. tests/browser.cjs stops at `.skp>b` on Home: pre-existing since ChatGPT's dashboard (c3e9de4), not from this change.


## Market clarity, «Έχω την κάρτα», «Προσφορά» everywhere, first/last page · efel-prod141 · 2 December 2026 (Athens)

- ChatGPT notes item 2 + Billy's list (2/12). No rule or amount changed; no database change.
- Market status says what the manager can do now (bid / buy and propose / propose with pre-agreement / wait for the next round) and, during a round in season, the transfer window state separately.
- Bids box: budget, money in this round's bids, roster reserve and money available for a new bid shown separately (was «σύνολο X από budget»).
- Round results: won cards show «Έχω την κάρτα» / «Δεν μπορώ» while activation is pending, «✓ Ενεργή» after (`rrAct`).
- New `acqBtn(pid)`: the one acquisition button for the player card and each watchlist chip: «Προσφορά» (opens `bidAsk`, a small hidden-bid dialog that reuses the existing bid flow) during a round, «Αγορά» in an open window, «Πρόταση» for cards of other clubs in season/offseason. The player card no longer says «κάνε προσφορά από τη λίστα της Αγοράς».
- Pager: « first and » last page buttons.
- Functional CSS only (`.rr-act`, `.schip-act`, `.pg-edge`, `.bid-money`, `.mk-can`) → 🎨 ChatGPT.
- Checked: check-text, gp-display, economy, service-worker; Playwright 390 (draft with an open round, season): results buttons, bid dialog from the watchlist, budget breakdown, first/last page; no page errors.


## Score correction, opponent picker, bigger crests · efel-prod142 · 2 December 2026 (Athens)

- Billy (2/12): the club that reported a score may correct it while the opponent has not confirmed. DB `supabase/35_edit_score.sql` (applied with Billy's approval): `efel_edit_score(match, hg, ag, proof)` only for status reported and reported_by = caller's club; same range and screenshot checks as efel_report_score (new screenshot optional, else the old one stays); a club's scorers are removed if they exceed its new goals; notification «Διορθώθηκε το σκορ» to both clubs with the previous score; audit edit_score. Tested in production inside a rolled-back transaction: edit ok, 31 goals refused, opponent's report refused, final refused.
- App: «Διόρθωση σκορ» next to «Περιμένει επιβεβαίωση» on my own reported score → dialog with the current score pre-filled and an optional new screenshot.
- Matches: «Αγώνες με [σύλλογος ▾]» beside «Μπορείς να παίξεις οποιονδήποτε…»: lists opponents with pending league matches; choosing one shows only those matches in the top panel (now «Αγώνες με X») and opens the matchday of the first one below.
- Crests: catalogue crests have transparent padding and looked smaller than the generated shields (Real Madrid most visibly). They are scaled 1.32 inside their box (`.cat-crest`); club crest on the player card 18 → 26 px.
- Checked: check-text, gp-display, economy, service-worker; Playwright 390: opponent picker, edit dialog values, crests on Teams/header; no page errors.


## Real statements only, one badge style, OVR off the card face · efel-prod143 · 2 December 2026 (Athens)

- Billy (2/12): newspaper statements appear only when a manager actually writes one (PRESS_AUTO fallback no longer used).
- Bell: the count is a number badge like the chat button and the tabs (`.hub-badge`), not a 10 px dot with «9+» spilling out; window header «N νέες · M εκκρεμότητες»; to-dos and notifications under their own headings; unread marked by colour only (no «● »).
- OVR removed from the player card face (v5 card and old card); the position takes its place; club crest on the card 22 → 30. OVR stays small in the market list, filters and the 70 rule. Market and scouting default sort: price, high to low.
- Checked: Playwright 390 (bell, newspaper, card), check-text, no page errors.


## Second newspaper sheet «Παρασκήνιο» · efel-prod144 · 2 December 2026 (Athens)

- Billy approved (2/12). Tabs «Φύλλο 1 · Πρωτοσέλιδο / Φύλλο 2 · Παρασκήνιο» under the edition line. Sheet 2 (`vPaper2`), last 7 days, only real data, empty sections hidden: Fabrizio Rufiano rumours (news type `rumor`, stages approach/rival/raise/done; mapping and texts ready for the 48-hour transfers), friendlies, managers' own statements, latest matchday of the automatic leagues, «Ποιος χάθηκε;» (managers not seen for 2+ days), agreed match times.
- Checked: Playwright 390 with rumour fixtures, no page errors.


## Manager levels (XP) · efel-prod145 · 2 December 2026 (Athens)

- Billy approved the design doc (2/12). DB `supabase/36_manager_levels.sql` (applied in two parts): table manager_xp (unique user/kind/ref, readable by signed-in users, written only by functions), efel_xp_award (caps: friendly 5/7 days, live 3/7 days, assistant 5/day; double XP during a manager's first 14 days), efel_level_of / efel_user_level (thresholds 0,100,250,450,700,1000,1400,1900,2500,3200), efel_levels(), efel_xp_assistant(). Triggers: league match final, not simulated (30, +10 win; +5 to whoever confirms within 24 h), friendly final (10), live stream (15), roster insert (transfer 10), scouting approved (20), statement or scorers (3 once per match), pace vote (5). Perks in the DB: L3 +1 bid per round (efel_place_bid), L4 +1 paid friendly per week and L8 +5% fan gate (efel_friendly_pay), L5 +1 open scouting request (efel_scout_request), L9 efel_my_front (own headline once a season, news type front). Tested in production in a rolled-back transaction: match XP 60 (double), confirm 10, assistant capped at 5, level 10 at 3,200.
- App: level box on the manager card (XP, progress, next perk, «?» help with both tables), avatar frames bronze L2 / silver L5 / gold L8, bid counters use bidLimit(), L6 opponent report on the match card (form, goals, XI, key players), L7 assistant never resigns, L9 «Το δικό μου πρωτοσέλιδο» on the newspaper + 48 h banner, Hall of Fame «Θρύλοι της EFEL (level 10)» and «Levels managers» top 10, rules section 12, assistant XP call.
- Checked: Playwright 390 with level fixtures (card, Hall of Fame, newspaper banner, opponent report), check-text, tests; no page errors.


## 48-hour transfers with Fabrizio Rufiano · efel-prod146 · 2 December 2026 (Athens)

- Billy approved the design doc (2/12). DB `supabase/37_transfer_sagas.sql` (applied in parts; tested on a fresh local copy built from all migrations and in production inside rolled-back transactions):
  - offers.status gains 'saga'; tables transfer_sagas (one open per player) and saga_bids (amounts visible only to the clubs involved and the seller; RLS).
  - efel_buy_free in season/offseason with the window open starts a saga instead of buying (the new-manager special period stays instant). efel_respond_offer between two human clubs validates as before (min roster, 50–200%) and starts a saga (offer status 'saga'; other open offers for the player invalidated; new offers blocked by trigger).
  - efel_saga_bid: rivals 0–24 h at +10% (max 3 active per club), one raise per non-leading club until 48 h, money checked against free (efel_finance now has in_sagas and subtracts it), check_add and, for a human seller, the 50–200% value check. Rumours (news type rumor: approach / rival / raise / done), at most 2 articles before the closing one.
  - efel_saga_tick (cron efel-sagas every 15'): at 48 h free players go to the highest valid bid (next one if it fails); human seller with several bids gets 12 h (efel_saga_choose), then highest. Sagas started in the window complete even if it has closed. Losing original offers become invalid. Notifications to everyone involved. efel_saga_withdraw for rivals; efel_saga_view for the app (incl. my_kind).
- App: «Συμφωνίες σε εξέλιξη» panel on Μεταγραφές (countdowns, leader, Διεκδίκηση / Ανέβασε μία φορά / Απόσυρση, seller's choice buttons), saga banner and button on the player card, buy dialog explains the 48 hours, money in sagas in finance boxes, help topic «saga», rules section 7.
- Checked: local DB scenarios (free contest, raise once, already-leading refusal, +10% refusal, seller choice of a lower bid, rival auto-win after 12 h, offer block), production rollback test (buy → saga → tick → roster, money and news), Playwright 390 with saga fixtures, check-text, tests.


## Release clause · efel-prod147 · 2 December 2026 (Athens)

- Billy approved (2/12). DB `supabase/38_release_clause.sql` (applied; tested locally): config clause_mult 3, clause_mult_last 2, clause_from_season 2; efel_clause_of(player) = EFEL value × 3 (× 2 when the contract ends this season); efel_window_starts(); efel_pay_clause(player): only for players of human clubs, from season 2, in season/offseason; not for club legends, not for a player who arrived in the current or previous window, not when the player already has an agreement/saga; one clause per club per window; money checked against free; min-roster check for the seller. Window open → efel_execute_offer now; closed → an 'agreed' offer (note 'clause'), the money is held in in_offers and moves when the window opens (efel_execute_agreed). News type `clause`, notification to the seller. The saga block trigger ignores clause offers.
- Note for Billy: the design said «τα χρήματα φεύγουν αμέσως»; with a closed window they are held at once and paid to the seller when the player moves, so a failed move cannot lose money.
- App: clause line on the player card of every player at a human club (amount, multiplier, «Πλήρωσε τη ρήτρα» or «Από τη 2η σεζόν»), confirmation dialog, news line, rules section 7.
- Checked: local DB (season 1 refused, 3× amount, transfer now, second clause in the same window refused), Playwright 390, check-text, tests.


## Championship and relegation · efel-prod148 · 2 December 2026 (Athens)

- Billy approved (2/12). DB `supabase/39_relegation.sql` (applied; tested locally): EFEL Europa renamed EFEL Championship (config second_league = 2); config relegation, promoted_budget 200000, relegation_carry 3, relegation_carry_pct 50. efel_relegate(season) runs inside efel_end_season_core after contract expiry (same core otherwise, checked identical to production before replacing; errors only warn): last of the Premier moves to the Championship as an automatic club with its roster; the Championship champion moves up; if the relegated club had a manager, his club_managers row ends with end_reason 'relegated', he takes over the promoted club (budget €200m, its cards set to pending activation) and gets a relegation_moves row: during the offseason efel_relegation_pick(player) brings up to 3 players of his old roster for 50% of their value (paid to the old club). News type relegation, notification.
- App: «Πάρε μαζί σου από την X» panel on Home in the offseason, career line «υποβιβασμός · απόλυση», Hall of Fame «Υποβιβασμοί», news line, rules section 9.
- Open from the design: no minimum strength top-up for a weak promoted club yet (proposed as «ανοιχτό» in the doc).
- Checked: local DB (season end without manager → swap only; with manager → swap, new manager row, budget 200000, pick at 50%), Playwright 390, check-text, tests.


## Offer form in place, friendly invite opens the time picker · efel-prod149 · 2 December 2026 (Athens)

- Billy (2/12, live test): «Πρόταση στην X» on a player card sent him to the market list. A.offer now opens the existing offer form (offerM) as a window over the card, with the player shown; back returns to the card.
- Friendly invite: to-do, «Το επόμενο βήμα σου» and the bell notification «Πρόσκληση σε φιλικό» open `frGo`, a window with the inviter's note, the proposed times as buttons (one tap closes the friendly), «Άλλες ώρες» and «Απόρριψη». Previously they pointed to #matches / #calendar.
- Checked: Playwright 390 (offer form from the card, invite window from the bell), check-text, tests.


## League-pace to-do opens the vote · efel-prod150 · 2 December 2026 (Athens)

- Billy (2/12): «Δες την εκκρεμότητα» on «Προχώρα στη μεταγραφική μεσοπεριόδου» pointed to #home, where he already was, so nothing happened. The to-do now opens `paceGo`, a window with the pace card (who is ready, the vote button, undo); the window refreshes after voting.


## Calendar «Ποιος παίζει» panel and Makis availability answers · efel-prod151 · 3 December 2026 (Athens)

- Calendar: a «Ποιος παίζει» card above the month grid with two lists, «Διαθέσιμοι σήμερα» and «Διαθέσιμοι αύριο». Each row: crest, club, manager, declared interval(s), sorted by start time. Source is the existing `manager_availability` rows written by «Δήλωση διαθεσιμότητας» (no new field or migration). The own club is excluded; auto clubs and intervals that already ended are dropped. Empty list: «Κανείς δεν έχει δηλώσει ακόμα για σήμερα / αύριο».
- «Σήμερα/αύριο» are Europe/Athens days, whatever the browser's time zone (`athDay`, `athAt` with DST). An interval across midnight appears in both lists («23:30 – 01:00 (μετά τα μεσάνυχτα)» today, «από απόψε 23:30 – 01:00» tomorrow). The card refreshes itself at Athens midnight and when an interval ends.
- If the manager has not declared for today (or else tomorrow), a «Δήλωσε τη διαθεσιμότητά σου» button opens that day's dialog with the declaration form open.
- Tap a club → quick actions: «Πρόσκληση σε φιλικό» and, when there is an open league match with that club without an agreed time, «Κανόνισε τον αγώνα». Both open the existing forms (`frNew`, `leagueTimeForm`) with a time prefilled inside the declared interval (its start, or the next quarter-hour if it has started; at least 30' before its end). Nothing is sent until «Αποστολή».
- Makis: «ποιος είναι διαθέσιμος σήμερα;», «ποιος παίζει αύριο;», «ποιος είναι ελεύθερος απόψε μετά τις 21:00;» (also «πριν τις …»). Same data (`whoPlaysData`) as the card. Answers with club and hours and proposes one action: a time proposal for an untimed league match with that club, otherwise a friendly invite. Sends only after «Ναι, στείλε» (or a typed «ναι»); «Όχι»/«όχι» cancels; «Άλλαξε ώρα» opens the prefilled form. Squad questions such as «ποιος παίζει στόπερ;» keep their old answer.
- Checked: `node tests/who-plays.cjs` (pure logic in UTC, Athens, New York, Tokyo: two managers at different hours, a 23:30–01:00 interval, the 00:10 transition, DST). In-app browser with a mocked backend and clock: lists, quick-action prefill, Makis questions, no RPC before confirmation, one RPC after «Ναι», automatic switch at Athens midnight, declare button, 375px without horizontal scroll. Playwright is not installed on this machine, so tests/browser.cjs was not run.


## «Ποιος παίζει» in the side column, Makis photo and wording · efel-prod152 · 3 December 2026 (Athens)

- Billy (3/12): the panel was too big above the month. It now sits compact in the right column above «Επόμενα» (`.cal-side`); on phones it follows the month grid.
- «Μάκη είναι κανένας διαθέσιμος σήμερα;» went to finances, because only «ποιος…» counted as a who-question and «διαθέσιμ» also triggers money(). Now κανένας/κανείς/κάποιος and «διαθέσιμοι/ελεύθεροι + σήμερα/απόψε/αύριο» count too; «πόσα διαθέσιμα χρήματα έχω» stays with money. «Ποιος παίζει σήμερα;» added to the suggestions.
- Makis photo: `assets/ui/makis.webp` from the unmerged preview commit dff0580 (branch card-photo-preview) replaces the drawn face in the assistant header. The default name is «Μάκης» (as in that commit); a name the manager chose with «σε λένε …» is kept.
- Checked: who-plays test, check-text, in-app browser at 1024 and 375 with mocked data (panel position, Makis answers, photo loads).


## Μορφή δοκιμαστικής λίγκας · efel-prod153 · 3 December 2026 (Athens)

- Billy approved (3/12) and asked for no shortcuts. DB `supabase/40_trial_format.sql`:
  - Season in two halves: md every 2 days, mid window after md 7. Mid window Friday 20:00 – Monday 08:00 Athens (config `mid_window`), opens on the first Friday after the 1st half closes: all manager-vs-manager matches of md 1–7 final (`pace.half1_done`) or season_start + 14 days, whichever first. md 8 = the day it closes. `efel_mid_plan()` (config only) drives `efel_md_date`, `efel_window_dates` (now with from_ts/to_ts/state), `efel_window_sync` (Athens time; records mid_open_at / mid_close_at in `pace`; resolves auto/no-manager matches at opening) and `efel_pace_stage` (the «Προχώρα στη μεταγραφική μεσοπεριόδου» vote is gone; «Ολοκλήρωσα μεταγραφές» still closes early). Preseason window `window_days` 1.
  - No deadlines: `report_days` 0 and `efel_overdue` does nothing at 0. 1st-half matches cannot be reported after the mid window opens (Billy decides with admin set-score); 2nd-half matches only after it closes (`efel_match_half_block`). A score reported before the opening can still be confirmed.
  - Match squad: `match_squad_min` 23 and `min_zone` GK 2 · DEF 5 · MID 6 · FWD 4 checked in `efel_report_score` and `efel_confirm_score` (`efel_squad_short`). Quota GK 2. `build_max_roster` 25 during draft and before md 1 (`efel_build_phase`, in `efel_check_add`, human clubs only). `reserve_to` 23. Budget 600000 (applies from the reset).
  - Emergency list: `efel_emergency_list()` = lowest catalog cards per zone (config `emergency_list` 2/6/6/6, refills), `efel_emergency_sign(player)` at `min_price`, only in season, below 23, window closed and no late-join period, deficient zone first; news `buy` with `emergency: true`.
  - Friendlies: `friendly_half_max` 7, `friendly_pair_half_max` 1 per half (`efel_half_since`, `efel_season_since`); old weekly keys deleted; view `efel_friendly_relationships` now has paid_a_half/paid_b_half/paid_a_season/paid_b_season.
  - `efel_schedule()` for the app: md dates, mid plan, half, counters. One-time fix in the migration: a season already past its mid window is recorded as closed.
- App: `mdDate` from `efel_schedule`; window texts with Athens times (`fmtAth`, `winRange`, `windowText`, `nextWindow`); match card shows «2ο μισό · σκορ μετά τη μεταγραφική» / «Τον κρίνει η διοργάνωση» and hides the score form for managers (owner can set the score, also for his own 1st-half match); home card: season bar with a transfer marker at md 7 and a paid-friendlies bar 0/14 with a marker at 7; «Λίστα έκτακτης ανάγκης» panel on Αγορά, to-do «Συμπλήρωσε την 23άδα»; friendly texts and admin form per half; Κανονισμός sections 2, 5 and «Συμβόλαια και μεταγραφική περίοδος», help score/pace, L4 perk per half.
- Checked: local DB built from all migrations (scenarios: plan dates, early half completion, opening, report blocks for both halves, confirm after opening, unanimous early close, scheduled close, overdue off, 23 and zone blocks, emergency list and signing incl. wrong zone and open window, GK quota, build cap 25, friendly limits per half and new half reset, tick), Playwright 390/1280 with fixture (home bars, market panel, calendar, rules, bell), check-text, tests economy, gp-display, service-worker, who-plays.

## Λίστα έκτακτης ανάγκης αυτόματα · efel-prod154 · 3 December 2026 (Athens)

- Billy (3/12): the list is visible only when needed; if a manager ignores the warning, players from the list are added automatically in the missing positions and charged; without enough money they are not charged and leave when the window opens.
- DB `supabase/41_emergency_auto.sql`: `clubs.squad_short_since`, config `emergency_auto_hours` 24. `efel_emergency_auto()` in `efel_tick` (wrapped): when a human club is short (23 / min_zone) with the window closed and no late-join period, it notifies the manager with the deadline; after 24 h it fills from `efel_emergency_list()` by `efel_emergency_zone()` (deficient zone first, then the zone with least cover, within quota) via `efel_emergency_add()`: charged `min_price` (via 'emergency') or, if the budget is below it, a loan at 0 (via 'emergency_loan'). Manual `efel_emergency_sign` uses the same add (loan when poor) and now works for any squad gap. `efel_release_loans()` runs from a trigger on config `window_open` → true (every path): loans leave the roster and the lineup, news + notification, no money. Triggers block a manager from releasing/selling a loan (roster), making an offer or a saga for one; automatic clubs' offers on loans are skipped silently.
- App: the Αγορά panel appears only when the squad is short with the window closed (shows only the missing positions, the automatic deadline and the loan case); to-do shows the automatic time; roster chips «Έκτακτης ανάγκης» / «Δανεικός · ως τη μεταγραφική»; news lines for automatic and loan signings; Κανονισμός updated.
- Checked locally (warning, no action before 24 h, automatic fill with charge and loan, zone order, release blocked, offer blocked, NPC offer skipped, manual sign when full refused, loan leaves on window open incl. lineup, tick) and Playwright (market panel, home to-do, roster chip, no console errors).


## Προσυμφωνίες στο κινητό · efel-prod155 · 4 December 2026 (Athens)

- Billy (4/12): στο κινητό σε κάθετη προβολή η καρτέλα «Προσυμφωνίες» έμενε κενή.
- Αιτία: η κάρτα προσυμφωνίας έχει την κλάση `s-a` (agreed). Ο κανόνας της Αναζήτησης παικτών `.s-a{grid-row:1/3;grid-column:4}` (μέσα στο `@media(max-width:720px)`) την έστελνε στην 4η στήλη, εκτός οθόνης. Μόνο κάτω από 720px και μόνο οι προσυμφωνίες.
- Διόρθωση (index.html): οι δύο κανόνες περιορίστηκαν σε `.srow>.s-a`. Η Αναζήτηση παικτών δεν αλλάζει (το `.s-a` εκεί είναι άμεσο παιδί του `.srow`).
- Έλεγχος: Playwright 412px, η κάρτα στο 12/387 αντί για 436/24.

## 5 Δεκεμβρίου 2026 · efel-prod157

Εγκεκριμένη εμφάνιση για την καρτέλα σχέσης στην ιδιωτική συνομιλία, τις ώρες διαθεσιμότητας στο Ημερολόγιο και την κύρια πρόσκληση σε φιλικό. Οι αλλαγές εμφάνισης βρίσκονται στο assets/ui/v5.css.

## Έλεγχος τιμών GP · 5 Δεκεμβρίου 2026

Η πηγή eFootball攻略Lab συμφωνεί σε 5/7 δείγματα Standard: Openda 125370 70.000 GP, Mbappé 110718 450.000, Vitinha 135067 και Vinícius 117047 από 420.000, Kane 47287 300.000. Στις εκδόσεις που εμφανίζει η EFEL διαφέρουν ο [Salah 57123](https://game.technophere.com/efootball/player/mohamed-salah-57123/) (180.000 έναντι 200.000) και ο [Son 43063](https://game.technophere.com/efootball/player/son-heung-min-43063/) (51.000 έναντι 200.000). Οι σελίδες τους φέρουν ημερομηνία 3/12. Η [καταχώριση Openda](https://game.technophere.com/efootball/player/lois-openda-125370/) εμφανίζει ήδη 70.000 σε αντίγραφο πριν από την ενημέρωση της 3/12. Η αιτία της παλιάς τιμής 110.000 παραμένει ανοιχτή. Καμία νέα διόρθωση. Εκκρεμεί η αντιπαραβολή των 737 καρτών, αρχίζοντας από τις 142 στην κατώτατη τιμή, αφού επικυρωθεί η πηγή.

## GP · ταυτοποίηση εκδόσεων από το παιχνίδι (5/12/2026)

Τα screenshots Standard Player του Billy δείχνουν Salah Αιγύπτου RWF 83 στα 200.000 και Trabzonspor RWF 80 στα 120.000. Στον κατάλογο EFEL το s83943203 εμφανίζει την 57123 (80), ενώ το s50374711 εμφανίζει την 43063 του Son (78, 51.000). Και οι δύο τιμές στη βάση ήταν 200.000. Στα ίδια screenshots ο Théo Hernández LB 80 και ο Cristiano Ronaldo CF 80 είναι στα 82.000 έναντι 120.000 στη βάση. Yamal, Pedri, Danilo CB και Casemiro συμφωνούν. Ο Openda έχει price 70.000 και gp 110.000. Καμία εγγραφή τιμής δεν πραγματοποιήθηκε σε αυτόν τον έλεγχο. Η εξωτερική πηγή των 180.000 για τον Salah 80 αποκλίνει από το παιχνίδι. Το STANDARD_CARD_DISPLAY περιέχει 106 αντιστοιχίσεις που πρέπει να λαμβάνονται υπόψη στον συνολικό έλεγχο.

## Πρώτη επιβεβαιωμένη παρτίδα τιμών αγοράς · 5/12/2026

Με ρητή έγκριση του Billy και πηγή τις εικόνες Standard Player του παιχνιδιού, ενημερώθηκαν τέσσερις γραμμές στο players.price: Salah (83943203, εμφανιζόμενη 57123) 200.000 → 120.000, Son (50374711, εμφανιζόμενη 43063) 200.000 → 51.000, Cristiano Ronaldo (4522) και Théo Hernández (111252) 120.000 → 82.000. Η ενημέρωση στόχευσε το ID και την προηγούμενη τιμή. Εκκρεμεί ο συνολικός έλεγχος. Το πεδίο players.gp διαβάζεται χωριστά από την εφαρμογή.

## Έλεγχος Standard GP · 05/12/2026 · δεύτερη παρτίδα

Η αναζήτηση κάλυψε τις 737 επισημασμένες εγγραφές και 101 επιπλέον με διαφορετικό εμφανιζόμενο ID. Σε 87 βρέθηκε ίδια θετική τιμή σε PES Master και eFootball攻略Lab για το εμφανιζόμενο ID. Οι 19 παρακάτω τιμές αγοράς και ενδείξεις GP ενημερώθηκαν. Στις άλλες 68 συμφωνούσαν ήδη. Για 751 δεν προέκυψε διπλή επιβεβαίωση από αυτή την αναζήτηση. Επιπλέον συγχρονίστηκαν από τις εντός παιχνιδιού επιβεβαιώσεις οι ενδείξεις GP Salah 120000, Son 51000, Théo Hernández 82000, Cristiano Ronaldo 82000 και Openda 70000. Επαναληπτικός έλεγχος βάσης: 24/24. Η εργασία αφορά τον κατάλογο, όχι ιστορικές αγορές.

| Παίκτης | EFEL | Standard ID | Πριν | GP τώρα |
|---|---|---:|---:|---:|
| Rafael Leão | s119153 | 119153 | 5000 | 76000 |
| Ito Hiroki | s124107 | 124107 | 5000 | 47000 |
| Kawamura Takumu | s124148 | 124148 | 5000 | 14000 |
| Leonel Pérez | s160344 | 160344 | 5000 | 18000 |
| Marco Palestra | s162196 | 162196 | 5000 | 18000 |
| Luka Modrić | s34098 | 34098 | 5000 | 76000 |
| Lionel Messi | s7511 | 7511 | 5000 | 200000 |
| Machida Koki | s50440135 | 50440135 | 5000 | 15000 |
| Itakura Ko | s50447307 | 115659 | 5000 | 22000 |
| Jesse Lingard | s61181 | 61181 | 5000 | 15000 |
| Goto Keisuke | s157396 | 157396 | 5000 | 13000 |
| Geovany Quenda | s166570 | 166570 | 24000 | 18000 |
| Shiogai Kento | s168618 | 168618 | 5000 | 13000 |
| Pape Matar Sarr | s84026729 | 140649 | 70000 | 43000 |
| Mathew Ryan | s50390151 | 58503 | 32000 | 22000 |
| Mbwana Samatta | s84005774 | 119694 | 15000 | 10000 |
| Aaron Wan-Bissaka | s84000956 | 114876 | 34000 | 32000 |
| Noussair Mazraoui | s84005969 | 119889 | 34000 | 32000 |
| Nicolas Jackson | s84026950 | 140870 | 76000 | 70000 |

## Ολοκλήρωση ελέγχου τιμών GP της λίστας 05/12/2026

**10 κάρτες άλλαξαν τιμή. Από τις 132 με OVR ≥72 στα 5.000 GP διορθώθηκαν 6 και έμειναν 126.** Και οι 126 έχουν εγγραφή για έλεγχο στο παιχνίδι. Ελέγχθηκαν οι 737 μοναδικές κάρτες του `efel_backup.price_check_20261205`, αρχίζοντας από τις 132 σε φθίνουσα σειρά OVR. Από τις 737, οι 120 είχαν ήδη τη σωστή τιμή και ένδειξη GP. Άλλες 607 μπήκαν στον πίνακα διαφωνιών. Η προαιρετική επέκταση στο σύνολο των 6.892 καρτών OVR ≥70 εκκρεμεί.

Πριν από τις αλλαγές δημιουργήθηκε το `efel_backup.players_price_20261205_pre` με `id, price, gp` για 18.145 παίκτες. Η αντιπαραβολή με την παραγωγή έδωσε 0 αποκλίσεις. Η κύρια πηγή ήταν το eFootball攻略Lab. Για την ταυτότητα ελέγχθηκαν το εμφανιζόμενο ID (`STANDARD_CARD_DISPLAY.cardId` ή ID κωδικού), ο τύπος Standard, η θέση και το βασικό OVR που δείχνει η EFEL. Και στις 10 διορθώσεις η τιμή του PES Master για το ίδιο ID συμφώνησε με το Lab. Η συναλλαγή έλεγξε τις παλιές τιμές πριν ενημερώσει τα `players.price` και `players.gp`. Οι εγγραφές αγορών και το `roster.paid` έμειναν ανέπαφα.

| Κάρτα και πηγή | EFEL ID | Εμφανιζόμενη θέση / OVR | Πριν (GP) | Μετά (GP) |
|---|---:|---|---:|---:|
| [Christian Pulišić](https://game.technophere.com/efootball/player/christian-pulisic-112104/) | 112104 | SS 79 | 5.000 | 76.000 |
| [Sano Kaishu](https://game.technophere.com/efootball/player/sano-kaishu-128774/) | 128774 | DMF 76 | 5.000 | 47.000 |
| [Vincent Sierro](https://game.technophere.com/efootball/player/vincent-sierro-126353/) | 126353 | CMF 74 | 5.000 | 15.000 |
| [Yan Matheus](https://game.technophere.com/efootball/player/yan-matheus-110566/) | 110566 | RWF 73 | 5.000 | 14.000 |
| [Carney Chukwuemeka](https://game.technophere.com/efootball/player/carney-chukwuemeka-143418/) | 143418 | CMF 73 | 5.000 | 20.000 |
| [Kerim Alajbegović](https://game.technophere.com/efootball/player/kerim-alajbegovic-173637/) | 173637 | LWF 72 | 5.000 | 18.000 |
| [Thorgan Hazard](https://game.technophere.com/efootball/player/thorgan-hazard-63916/) | 63916 | LWF 74 | 32.000 | 22.000 |
| [Derik Lacerda](https://game.technophere.com/efootball/player/derik-lacerda-137271/) | 137271 | CF 71 | 5.000 | 9.800 |
| [Takai Kota](https://game.technophere.com/efootball/player/takai-kota-148035/) | 148035 | CB 71 | 5.000 | 13.000 |
| [Vózinha](https://game.technophere.com/efootball/player/vozinha-170522/) | 170522 | GK 71 | 5.000 | 8.000 |

**Πίνακας ελέγχου στο παιχνίδι:** `efel_backup.price_disputes_20261205`. Οι κατηγορίες παρακάτω μετρούν μία φορά κάθε κάρτα, κατά κύριο λόγο εκκρεμότητας. Στη στήλη `note` αναφέρονται το εμφανιζόμενο ID, η θέση, το OVR και τυχόν πρόσθετες αποκλίσεις. Κενή τιμή πηγής σημαίνει ότι δεν τεκμηριώθηκε ποσό. Η αδυναμία ανάκτησης της σελίδας δεν αποδεικνύει ότι η Standard κάρτα απουσιάζει από το παιχνίδι.

| Κύριος λόγος ελέγχου | Από τις 737 | Από τις 126 που έμειναν στα 5.000 GP με OVR ≥72 |
|---|---:|---:|
| Δεν επαληθεύτηκε η σελίδα ή το ID της πηγής | 509 | 94 |
| Απόκλιση στην ταυτότητα, τη θέση ή το OVR | 19 | 4 |
| Χωρίς τεκμηριωμένη θετική τιμή GP στο Lab | 30 | 24 |
| Διαφορετικές τιμές στο Lab και στο PES Master | 49 | 4 |
| **Σύνολο** | **607** | **126** |

Ο τελικός έλεγχος `select count(*) from public.players where price=5000 and ovr>=72` επέστρεψε **126**. Η σύγκριση όλων των γραμμών με το αντίγραφο βρήκε ακριβώς 10 αλλαγμένες κάρτες και 0 αλλαγές στις 607 του πίνακα ελέγχου. Πέντε τυχαίες διορθώσεις από τη ζωντανή βάση συμφώνησαν σε ταυτότητα και ποσό με τις σελίδες Lab του παραπάνω πίνακα: Sano Kaishu 47.000, Thorgan Hazard 22.000, Vincent Sierro 15.000, Christian Pulišić 76.000 και Vózinha 8.000 GP. Για τον Vózinha χρησιμοποιήθηκε το περιεχόμενο της σελίδας που είχε ανακτηθεί στον ίδιο έλεγχο, καθώς η επαναφόρτωσή της δεν ήταν διαθέσιμη.

Για να εμφανιστούν πρώτα οι 126 κάρτες προτεραιότητας και, μέσα σε αυτές, τα μεγαλύτερα OVR:

```sql
select id, name, pos, ovr, efel, lab, pesmaster, note
from efel_backup.price_disputes_20261205
order by (efel = 5000 and ovr >= 72) desc, ovr desc, name, id;
```
