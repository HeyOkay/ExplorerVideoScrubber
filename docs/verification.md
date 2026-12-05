# Verification

## Manual Explorer checks

Testing uses Windows 11 x64 with Windhawk 1.7.3. The user manually checked the installed 0.2.8 release for scrubbing, directory transitions, middle-click saving, normal scrolling and continued operation after closing and reopening Explorer windows, and confirmed that everything worked as before. The same late paint attachment and queue input path from the 0.2.5–0.2.6 fixes are retained.

A scrolling slowdown was also reproduced with Smooth Scroll for Win32 alone, with this mod disabled. The user reported normal scrolling with this mod and Smooth Scroll disabled. The slowdown therefore does not require these two mods to run together.

Earlier manual checks of 0.1.4–0.2.0 covered:

- Inline horizontal video scrubbing, returning to the native thumbnail after leaving.
- Smooth transitions in a large folder without the earlier jumping or automatic scrolling.
- Faster first preview and improved clarity.
- A timeline matching the Windows accent color.
- Suppression of the native filmstrip and application badge during preview.
- Middle-click saving the selected frame as the Windows thumbnail, which remained after the mod was disabled.

Persistence after disabling the mod was not separately repeated for 0.2.8. Transparent margins and Shift+middle-click restoration were verified in rendering/native-cache fixtures rather than through a separate manual confirmation. First visits can still take time to read metadata and decode a frame; no instant-preview guarantee is made.

## Native cache tests

An isolated generated fixture was used to test actual `IThumbnailStreamCache` writes, WIC encoding in RAM, and standard cache-only reads. A new process read the selected four-quadrant pixels at requested sizes 16 through 2560 after the writer had exited. Another round trip restored the original Windows thumbnail. Aspect ratio and 24-bit row padding were preserved; the fixture's SHA-256 stayed unchanged.

In that local test, the click handler took 0.080 ms, saving completed in approximately 244 ms on the worker, and restoring took approximately 521 ms. These are measurements of one fixture on one system, not performance guarantees. The current save path uses the last successfully painted raw frame, even when a newer decoded sample has already become available.

## Native navigation and painting

The event-driven refactor initially failed to show previews, including after directory changes. Local testing exposed native window initialization replacing an early paint subclass. The release observes GUI queues early but installs paint subclasses only after a real UI Automation candidate identifies a ready native view.

An automated test navigated an actual Explorer window into another filesystem folder and back. A temporary diagnostic target exercised the existing resolver, decoder and native paint path in each newly created view; displayed frames reached 512 × 288 pixels. Navigation preserved foreground focus and used no injected mouse input. This isolates the native pipeline; it is separate from the user's manual hover checks. The diagnostic target and worker are absent from the release.

A read-only observer of the ordinary 0.2.5 build also recorded actual hovered targets and decoded frames across multiple native view windows during the user's navigation test.

## Input, scrolling and lifecycle regression checks

The sensor waits for native window events instead of a permanent polling loop. A hidden-window harness includes the production implementation and intercepts the real `CreateWindowExW` with MinHook. Its process-owned windows check late paint attachment after constructor-style window-procedure replacement, W/A message queues and pretranslation, descendant coordinates, pointer IDs, cancellation, navigation, cross-window isolation, middle-click consumption, finite binding retries and unload cleanup.

For 0.2.6, twelve wheel messages retained their exact parameters and reached native dispatch once each. The preview was cancelled immediately. The actual sensor thread entered no hit tests and queued no binding work during the burst, discovered once after the final 140 ms quiet deadline, then returned to event-only idle. Discovery instrumentation counts entry into the production hit-test function and returns an empty fixture candidate; this is not a measurement of live UI Automation latency. Queued binding tasks are also rejected while a new scroll burst is active.

Over a 1500 ms idle interval, all three production worker threads measured 0.000 ms of thread CPU and had no periodic wait completions. A sensor-only signal left the decoder asleep. Stop completed while another GUI thread remained blocked in `GetMessage`, including with an unfinished scroll deadline. These local fixture measurements are not general performance guarantees.

The native-cache transaction now opens the video with `GENERIC_READ` and `FILE_SHARE_READ`. A regression test using that exact guard rejected competing write and delete opens with error 32, while a compatible reader succeeded. Save and restore completed under the guard, an independent process verified their thumbnail pixels at requested sizes 16–2560, and the fixture SHA-256 remained unchanged.

Hidden diagnostic controls, periodic status storage and stored runtime-status writes were removed. Thumbnail saving defaults to off for a fresh installation and remains available through an explicit setting. Existing saved settings are preserved.

The private Windows thumbnail interface is not guaranteed by Microsoft for third-party applications. No thumbnail-provider registration, video rewriting, Explorer restart or global thumbnail-cache deletion is part of the mod.

## Thread lifetime regression in 0.2.7

Each message-hook record now retains a synchronization handle to its actual thread object. Discovery retires records for terminated threads instead of treating a remembered numeric thread ID as proof of a live hook. Thread ownership and liveness are checked around installation. Stop unhooks live records, drains callbacks, then closes the retained handles. Cleanup runs during discovery, with no new polling clock or per-input thread-liveness checks.

A deterministic stale-ID fixture placed an exited thread object under a new live thread's key and verified installation for the correct new thread object. A live entry avoided duplicate hook installation and handle opens. Thirty-two real GUI-thread exit/cleanup cycles left the process handle count unchanged at 209. Stop closed every retained registry handle and rejected concurrent registrations after shutdown began.

The production-code queue, paint, binding, middle-click, scroll, idle and shutdown regressions also passed against 0.2.7. Unused queue counters, unused `Probe`/`Resolve` helpers, test-only trace blocks and duplicate includes were removed.

## Public helper boundary in 0.2.8

The queued-input path now calls the mod's own `RenderForWindow` directly. This function was already the fallback and computed the reference data stored by `Attach`. The mod no longer queries that data using `WindhawkUtils::detail::SubclassProcWrapper`; it retains the public `SetWindowSubclassFromAnyThread` and removal helpers.

Apart from the version metadata, this lookup replacement is the only source change from 0.2.7. The decoder, native thumbnail writer, rendering and thread-lifetime fixes are unchanged. Strict compilation and the production-code regression harness pass against this exact 0.2.8 source, including descendant mouse/pointer routing, late painting, middle-click handling, navigation, scroll quieting, stale thread records and callback cleanup. The 32 thread-exit cycles kept the process handle count stable at 215; idle workers had no periodic wakeups during the measured 1500 ms interval. These are fixture results, not a claim that the first video frame is faster.

Before publication, the normal 0.2.8 DLL and matching source were installed locally and independently verified, with all 13 saved settings preserved. The user then confirmed normal operation in Explorer.

## Native file dialogs and application selection in 0.2.9

Development builds were installed and tested before preparing the 0.2.9 update.
On Windows 11 x64, the user confirmed Chrome's native Open dialog scrubs videos,
continues after changing folders and closing/reopening the dialog, and leaves
ordinary selection and scrolling working. After upgrading the host to Windhawk
2.0 beta 1, the user confirmed previews in Explorer and Chrome and normal shell
appearance. The application picker was then checked in the actual Windhawk UI:
the selected list persisted, and preview worked after restarting Chrome.

Read-only runtime observations verified the exact installed DLL, live workers,
and both UI Automation and the MSAA fallback in Chrome dialog processes. The
UI-only branch creates no preview App or FFmpeg workers in Windhawk. Its process
enumeration worker is woken by settings requests and otherwise waits on events.
The original decoder, frame cache, painting and thumbnail-save functions remain
unchanged from 0.2.8.

The native Shell-view fixture passed lazy first-dialog creation, borrowed view
tracking, owner-thread/property guards, destruction, shutdown and native
delegation after shutdown. The Explorer-preseed fixture passed its lifecycle
assertions but failed its final unchanged-foreground assertion; that run is not
reported as a complete pass. The hidden DPI fixture passed 194 checks on the
development monitor at 125%, including unaware/system/per-monitor-aware callers.
MSAA helper tests passed 99 assertions covering API failures, geometry, bounded
parent traversal and resource cleanup. The input/scroll/thread/idle harness also
passed against the development implementation.

The native settings-host fixture checked early callbacks, event coalescing,
idle blocking, unregister ordering, busy-worker shutdown and handle cleanup.
The published Node tests extract the actual embedded script and cover selection,
acknowledged writes and readback, conflicts, failed writes, remounting and late
listener cleanup. Review found a delayed explicit reload could erase newer draft
edits; a revision guard fixes it, with regression cases for additions and removals.

The final 0.2.9 source and DLL were installed locally and independently matched
to the release candidate. The user checked reloading and editing the draft list
after the review fix, retaining Chrome and Photoshop. After requesting the picker
at the bottom of the settings page, the user confirmed that final placement on
the rebuilt and installed candidate. The 12 script tests also assert that order.

Live Save dialogs, other applications, mixed-monitor DPI and additional scale
factors have not been verified. MSAA is selected when UI Automation initialization
fails; individual UIA hit-test failures do not switch backends. These limits are
distinct from the verified Chrome Open-dialog behavior. The picker uses guarded
Windhawk UI selectors tested with 2.0 beta 1; future UI changes may need an update.

## Review fixes in the 0.2.9 candidate

Common dialogs now bind only through their tracked native Shell view. The
`DialogFolder` compatibility probe and its `WM_USER + 7` messages were removed.
If optional Shell-view prewarming fails in Explorer, tracking is disabled and
the mod continues using its primary `IShellWindows` binding path. The application
picker and the version number remain unchanged.

Four targeted native regression cases passed against this candidate: preseeded
and lazy first-dialog binding, forced hook-registration failure during Explorer
initialization, and initial same-address/different-signature rejection before
any hook is registered. Production dialog binding marshaled the exact native
folder while sending zero private probe messages; missing or disabled tracking
rejected binding safely. The fault-injected initialization retained the App and
returned success, existing native hooks continued to delegate, and Explorer's
browser-binding path remained reachable. These use owned hidden windows and
documented test instrumentation; they do not replace application testing.

The exact rebuilt DLL and matching source were installed locally, preserving
all 13 settings and the selected application list. Read-only observations
confirmed the new DLL in Explorer, Windhawk and a Chrome native dialog, with
successful folder binding and live workers. The user then confirmed working
previews in Explorer and Chrome and a stable VPN. The strict build and all 12
embedded-script tests passed. This candidate does not change the decoder,
painting, frame cache or middle-click thumbnail writer.

## Build and submission checks

The release passes a strict x64 build using the installed Windhawk compiler with `-Wall -Wextra -Werror`, the official repository validator and whitespace checks. Runtime testing is x64 only.

The [original Windhawk submission](https://github.com/ramensoftware/windhawk-mods/pull/8242) previously passed [changed-file validation and the manual-review precheck](https://github.com/ramensoftware/windhawk-mods/actions/runs/46925776067), plus [compatibility builds for Windhawk 1.6.1, 1.7.3 and 2.0.0-beta.1](https://github.com/ramensoftware/windhawk-mods/actions/runs/46925776243), on the 0.2.6 commit `6ba6a218f2654ec5acbfb5f676b258fab366e8c2`. Those historical results do not establish compatibility of 0.2.9; checks on the update PR's current head are authoritative. Passing checks and AI review do not imply catalog acceptance.
