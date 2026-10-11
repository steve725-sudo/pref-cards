# Preference Cards (PWA)

Offline-first, installable app of surgeon preference cards for theatre. Everything works with no network and no account;
signing in (More > Sync) adds optional multi-device sync through Supabase.

Live URL once deployed: `https://steve725-sudo.github.io/pref-cards/`

## Deploy to GitHub Pages

1. Create the repo `pref-cards` under `steve725-sudo` and push the contents of this folder to the root of `main`
   (`index.html`, `sw.js`, `manifest.webmanifest`, `css/`, `js/`, `vendor/`, `fonts/`, `icons/`). `tests/` and `_shots/` are optional.
2. Repo Settings > Pages > Build and deployment: Source = "Deploy from a branch", Branch = `main`, folder `/ (root)`.
3. Open `https://steve725-sudo.github.io/pref-cards/` once while online so the service worker can cache the app.
4. In Supabase > Authentication > URL Configuration add `https://steve725-sudo.github.io/pref-cards/` to **Redirect URLs**
   (needed for the confirm-email and password-reset links).

All paths are relative, so the app also works from any other sub-path or a local `python3 -m http.server`.

### Releasing an update
Change any file, then bump `VERSION` in `sw.js` (`pc-v1` -> `pc-v2`). Open copies show an "Update available" toast;
tapping **Reload** activates the new version.

## Install on iPhone / iPad
Open the URL in **Safari**, tap Share, **Add to Home Screen**, Add. It then launches full screen and runs offline.
Camera scanning needs the installed app or Safari with camera permission granted (HTTPS is required, which GitHub Pages provides).

## Move your data from the old (artifact) app
1. In the old app: More > Backup > **Export all data (JSON)**.
2. In this app: More > Backup > **Import JSON**, pick the file, confirm. The old export format is accepted as is.
   Records with the same id are overwritten, so importing twice is safe.

Note: photos were stored outside the old export's JSON, so they do not carry across. New exports can include photos and
PDFs (tick "include photos and PDFs"), and those do restore on import.

## Sync (Supabase)
- Table `public.pc_records(owner, collection, id, data, deleted, updated_at)` and private bucket `pc-photos`
  (`<user id>/<asset id>.jpg|pdf`), protected by row-level security. The anon key in `js/sync.js` is public by design.
- Local IndexedDB is the source of truth. Edits are queued and pushed when online; newer remote rows are pulled.
  Conflicts are last-writer-wins per record. Deletes are synced as tombstones.
- First sign-in on a device merges everything local with what is in the account (nothing is dropped).

## Layout
`js/store.js` local database and `window.claude` shim, `js/sync.js` Supabase sync, `js/gs1.js` barcode parsing,
`js/scanner.js` camera scanner, `js/app.js` the app, `vendor/` pinned libraries, `tests/` checks
(`node tests/gs1.test.js`; `python3 tests/e2e.py` needs Playwright and uses a mocked Supabase client).
