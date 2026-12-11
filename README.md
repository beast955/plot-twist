# Plot Twist · 2026

[Play Plot Twist](https://plottwist-recap.vercel.app)

Mobile-first group awards and memory recap built with Next.js App Router, TypeScript, Motion, Zod, PostgreSQL and Canvas. Production uses Vercel and a Neon database in Singapore. The app needs no AI credentials, external font servers or paid services at runtime.

Hosts can add a group photo when creating a room, then replace or remove it in Host settings. JPG, PNG and WebP files up to 12 MB are resized in the browser. The server validates and re-encodes the image as a metadata-free JPEG. Only members can retrieve it. It appears on the room cover and opening recap card, including that card’s PNG when sharing is enabled. Deleting a room deletes its photo.

## Personality palettes and music

The [standalone palette](https://plottwist-recap.vercel.app/play) works immediately without a group or login. A friend opening a group invitation or personal award link can choose **Side quest**, **Soft spot**, or **On aux**. Each question comes with two ready answers. The dice picks a different question for the selected vibe. A group invitee can save an answer alongside their nickname in one submission. A personal award sender can select a line and send it anonymously. Custom writing and song-based lines sit under **Write your own or use a song**.

The palette includes 18 question cards and 36 ready answers. The dice draws a different question in the selected category. Members can also write their own line.

In a room, **Group music profiles** lets each member add or remove their own public Spotify, YouTube Music, or Apple Music profile. Other members can open those profiles. **Pick a music memory** opens the music-themed palette. Profile links do not grant access to listening history. **Use a song** also accepts a title or supported public track link and looks up its title. Public music profile links are visible only to members through the app, including after reveal. Deleting the room deletes its saved profiles.

On the homepage **Roll for the chat** provides a shareable line before joining a room. Groups of two to six can cast their first vote directly from the room.

## Personal awards

Open [/awards](https://plottwist-recap.vercel.app/awards), enter a nickname and share the personal link in a group chat or DM. Friends send a word or short sentence without entering a name. The recipient opens the inbox in the same browser, refreshes to see new cards and selects a card to share or save as a PNG. Inbox settings support pausing, reopening, and permanent deletion. The recipient can discard individual cards. The public link carries a random-looking inbox ID in its fragment. A separate HttpOnly cookie authorizes the recipient. No sender identifier is stored with a submission. The service uses the same short-lived traffic limits and database as group games.

## Host a recap

1. Choose **Create a group**, enter a group name and nickname, and decide whether members can export cards.
2. Save the invite and send it to trusted friends. Use the same browser for the entire game. The host cookie is the only host credential. Clearing it or using a private window that closes will lose host access.
3. Tap the settings icon to pause new joins once everyone is in. Each member can use **Create an award** to add a title and voting question to the shared ballot. New hosts can choose one award for the whole round or one category per member, up to 30. A custom award takes an unused category slot. Groups created before this update keep their existing ballots. Tap a custom award in the room to vote directly on it. Each member can vote once per award, revise picks and add or remove one memory. A single vote is enough to participate. The recap plays an original instrumental with a mute control.
4. After at least two people vote, the host can close voting and reveal. This permanently freezes membership and submissions. Ties produce a card for each joint winner. Unvoted categories are skipped.
5. Members reopen the original link in the same browser to replay. Swipe, tap either side, or use the left and right arrow keys to change cards. Escape returns to the group. **Save PNG** makes a 1080 × 1920 image. **Share** opens the system file share sheet where supported and downloads elsewhere. The host can permanently delete the group from settings.

## Local development and verification

Use Node 24 LTS and npm. From this directory run `npm ci` and `npm run dev`. With no database URL the server uses a shared local SQLite file in `.data`. Set GROUPLORE_DATA to choose another local data folder. Browser local storage holds only the last group ID. No test data is seeded.

For production-mode checks, keep DATABASE_URL and POSTGRES_URL unset to isolate local tests.

```sh
npm run typecheck
npm run build
GROUPLORE_LOCAL=1 npm start -- --hostname 127.0.0.1 --port 3181
```

In a second terminal run the following commands. The browser test uses installed Chrome, two isolated sessions, a desktop viewport and a 390 × 844 mobile viewport. The optional limit test intentionally exhausts the current minute's local create quota, so run it last.

```sh
npm test
npm run test:browser
CHECK_LIMIT=1 npm test
```

Set BASE_URL to a deployed origin without a trailing slash to repeat the two regular tests. They create and delete temporary groups. Use a test environment when changing them. Do not run a load test against production.

## Vercel

The live site uses CLI deployments. To deploy an update run `npx vercel login`, `npx vercel link --project grouplore` if the local link is missing, then `npx vercel deploy --prod`. Check the project and team before confirming. Start new games at https://plottwist-recap.vercel.app. Existing groups can keep using their original links. Avoid switching domains midway through a game. Preview and production domains have separate cookies. Roll back code through the Vercel Deployments page if needed. Code rollback does not roll back PostgreSQL data.

For a fresh project, link it in Vercel and add a Neon PostgreSQL database from Storage. Select the free plan and Singapore region. In the Neon resource settings choose **Production environment only** so Vercel stores credentials as unreadable secrets. Connect production and deploy. After rotating credentials, redeploy and run a group lifecycle test. Use a separate database for preview deployments. The server reads a pooled DATABASE_URL or POSTGRES_URL. Keep credentials server-only. Vercel refuses the local database fallback. The database owner role needs permission for initial schema creation and row-level security. On first use the server creates gl_groups and gl_limits with direct public access revoked. No manual seed or migration is needed for version 1. See [Vercel integration commands](https://vercel.com/docs/cli/integration).

## Privacy and operational limits

- Group IDs use 128 random bits in URL fragments. The server issues a separate random 256-bit HttpOnly session cookie for each membership, scoped to the group API and marked Secure on Vercel. Cookies expire after 180 days. Keep the production domain stable. There is no password reset or host transfer in this release.
- Anyone with an unlocked invite can join. Nicknames are unique within a group, but there is no identity proof. A person can join with more than one browser. The host should pause invitations after checking the roster. Groups are limited to 30 members.
- Only members can see the roster and the revealed stories. Ballots and notes are indexed by independent domain-separated session hashes. The API returns only a member’s own open votes and note. The host sees the number of voters. No individual vote totals appear. Small groups and distinctive stories can make authorship apparent. Raw ballots are discarded on reveal. Memories are shuffled. A host can disable export controls before reveal, but screenshots and already shared files cannot be recalled.
- Each room is a single versioned record. PostgreSQL locks one room during each update to preserve concurrent ballots. Visible open rooms poll at intervals starting at eight seconds, backing off to sixty seconds plus jitter while idle. Polling pauses in hidden tabs. Records persist until the host deletes them. Database provider backups may retain older versions per the provider's retention settings.
- Request validation includes same-host origin checks, a 4 KiB body limit, bounded names and text, and per-minute network address limits. Shared networks can hit limits. Short-lived counters use address hashes and are cleaned opportunistically. Check Vercel function errors, Neon usage and rate limits during launch. The MVP has no automatic content moderation or high-traffic load certification.

## Capacity checks

Build the app first. Run `npm ci --prefix tests/bench` and `npm test --prefix tests/bench` to start a disposable loopback PostgreSQL database and a local production server. Ports 3197 and 55439 must be available. The script seeds 40,000 groups of 25 synthetic members, checks concurrent reads and votes, verifies that 25 simultaneous ballots persist in one room, and checks throttling and recovery. This models one million stored memberships. Production capacity at 100,000 or one million simultaneous players remains unmeasured.

The December 11 local run returned success for all 200 reads at 32 concurrent requests and all 200 mixed reads and votes at 64 concurrent requests. All 25 simultaneous ballots in one room persisted. A 400-request burst at 256 concurrency from one network returned 173 successes and 227 rate-limit responses. All 25 recovery reads succeeded in the next minute. These short local measurements do not establish sustained Vercel or Neon throughput. An earlier burst also encountered client connection errors.

The browser suite can also run with `PLOT_TWIST_BROWSER=webkit` or `PLOT_TWIST_BROWSER=firefox` after the corresponding Playwright browser is installed. Each run exercises an invitation opened from a separate local website.

## Security checks

Run `npm audit --omit=dev` to check dependency advisories and `vercel security check` to review the linked project. Next.js generates a fresh script nonce for every document. Styles support Motion and story cards render on-device via Canvas. Credentials belong in the hosting provider’s secret settings.
