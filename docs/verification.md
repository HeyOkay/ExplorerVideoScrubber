# Verification

## Existing behavioral evidence

The user manually verified the 0.1.4–0.2.0 implementation in real Windows Explorer on Windows 11 x64, with Windhawk 1.7.3:

- Inline horizontal video scrubbing, returning to the native thumbnail after leaving.
- Smooth transitions in a large folder without the earlier jumping or automatic scrolling.
- Faster first preview and improved clarity.
- A timeline matching the Windows accent color.
- Suppression of the native filmstrip and application badge during preview.
- Middle-click saving the selected frame as the Windows thumbnail, which remained after the mod was disabled.

The transparent-margin change from 0.1.9 was checked in the rendering harness; it did not receive a separate manual confirmation. Shift+middle-click restoration was checked through the actual callback, worker and native cache, rather than a separate manual test.

## Native cache tests

An isolated generated fixture was used to test actual `IThumbnailStreamCache` writes, WIC encoding in RAM, and standard cache-only reads. A new process read the selected four-quadrant pixels at requested sizes 16 through 2560 after the writer had exited. Another round trip restored the original Windows thumbnail. Aspect ratio and 24-bit row padding were preserved; the fixture's SHA-256 stayed unchanged.

In that local test, the click handler took 0.080 ms, saving completed in approximately 244 ms on the worker, and restoring took approximately 521 ms. These are measurements of one fixture on one system, not performance guarantees. The current save path uses the last successfully painted raw frame, even when a newer decoded sample has already become available.

## Publication release

0.2.1 changes publication metadata, README/settings wording and formatting. Runtime behavior is preserved. The release is built using the installed Windhawk compiler and checked with the official repository validator. Results from the submission's CI and review remain authoritative for additional Windhawk versions and architectures.

The [Windhawk submission](https://github.com/ramensoftware/windhawk-mods/pull/8242) passed its initial official checks: changed-file validation, manual-review precheck, and compatibility builds for Windhawk **1.6.1, 1.7.3 and 2.0.0-beta.1**. AI and human review are separate from these successful checks. After applying the same formatter, the runtime token stream matches the tested 0.2.0 source exactly; all 13 setting keys and default values are preserved.

The private Windows thumbnail interface is not guaranteed by Microsoft for third-party applications. No thumbnail-provider registration, video rewriting, Explorer restart or global thumbnail-cache deletion is part of this mod.

## Review fixes in 0.2.2

The sensor now waits for native window events instead of a permanent 16 ms polling loop. A hidden-window regression harness includes the production implementation and intercepts the real `CreateWindowExW` with MinHook. It checks existing and newly created Explorer-shaped window hierarchies, atom class names, navigation invalidation, cancellation and subclass cleanup. These are isolated process-owned fixtures; they do not prove Explorer UI Automation or live thumbnail rendering.

Over a 1500 ms idle interval, all three production worker threads measured 0.000 ms of thread CPU and had no periodic wait completions. A sensor-only signal left the decoder asleep. This measures idle behavior on this system, not seek performance or a general zero-CPU guarantee.

The native-cache transaction now opens the video with `GENERIC_READ` and `FILE_SHARE_READ`. A regression test using that exact guard rejected competing write and delete opens with error 32, while a compatible reader succeeded. Save and restore completed under the guard, an independent process verified their thumbnail pixels at requested sizes 16–2560, and the fixture SHA-256 remained unchanged.

Hidden diagnostic controls, periodic status storage and stored runtime-status writes were removed. Thumbnail saving defaults to off for a fresh installation and remains available through an explicit setting. Existing saved settings are preserved. Live Explorer confirmation of the refactored event path is pending; the earlier manual 0.2.0 results are not presented as a test of 0.2.2.
