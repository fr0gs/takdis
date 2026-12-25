---
name: ship-feature
description: Take a change to the Portfolio app from an idea to a pull request that is ready to merge, with tests, screenshots and passing checks. Use when asked to build, add, change or fix something in the app and open a pull request for it.
---

# Ship a feature

The result is a pull request that the owner only has to read and merge. Never merge it, never push
to `main`, and never start an EAS build.

1. **Branch.** Fetch, then branch from `origin/main` with a short name such as `sort-by-gain`. If
   the work is already on a branch, stay there.
2. **Implement with tests.** Rules go in `src/portfolio` with unit tests next to them. Anything the
   user sees gets a browser test in `e2e`. Anything that only exists on the phone (SQLite, file
   pickers, sharing) gets a flow in `.maestro`. Push after the first commit that works.
3. **Verify.** Run `npm run verify`, fix what fails, and repeat until it passes. If an Android
   emulator is installed, do the same with `npm run verify:native`. If there is none, say so in the
   pull request. Don't weaken or skip a check to get past it.
4. **Look at it.** Run `npm run screenshots` and open the pictures in `screenshots/`, light and
   dark. Tests don't notice cut-off text or a broken layout. If the change is on a screen that has
   no picture yet, add it to `e2e/screens.shots.ts`. Only demo data may be visible.
5. **Open a draft pull request.** Say what changes for the user, how it was tested, and whether it
   changes native code. `node scripts/publish-screenshots.mjs` uploads the pictures and prints the
   Markdown for them; include the ones that show the change.
6. **Wait for the checks** with `gh pr checks --watch`. Fix failures and push again. Read the comment
   about the APK: if merging starts a build, put that at the top of the description.
7. **Mark it ready** with `gh pr ready` once every check passes. Report the link, whether merging
   starts a build, and anything the owner has to do by hand.
