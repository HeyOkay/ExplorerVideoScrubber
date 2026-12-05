# Explorer Video Scrubber

A Windhawk mod for scrubbing videos **inside their native File Explorer thumbnails**. Move the pointer horizontally across a file: the left edge selects the beginning, the right edge selects the end. No popup player and no audio.

The original Explorer version was accepted in [PR #8242](https://github.com/ramensoftware/windhawk-mods/pull/8242). Version 0.2.9 adds native Windows file-dialog support and an application picker in the mod's settings.

![Scrubbing and saving a video thumbnail in dark File Explorer](assets/demo-driveclub.gif)

The demo records the author's real mouse actions in dark File Explorer using DRIVECLUB footage: horizontal scrubbing, a middle-click, then the saved Windows thumbnail after moving away. See [demo provenance](docs/demo.md) and [footage attribution](assets/ATTRIBUTION.md).

## Features

- Preview frames replace the hovered thumbnail in Medium, Large and Extra large icon views.
- Fast mode shows a seek-point frame first and refines the requested position at the selected resolution.
- Sharp and Balanced quality profiles, smoothed rendering and a bounded RAM cache. No custom disk cache of scrubbing frames.
- A timeline using the Windows accent color. Native filmstrip and file-type adornments are hidden while the preview is displayed; Explorer's existing background remains around the video.
- Optionally enable **Middle button → Save frame as Windows thumbnail**, then **middle-click** the visible preview to use that exact frame as the ordinary Windows thumbnail.
- **Shift+middle-click** to restore Windows' automatically generated thumbnail.
- Saving and restoring run on a worker and leave the video file unchanged. A saved thumbnail remains after disabling the mod, until Windows rebuilds that cache entry or the file's cache identity changes.

## Requirements and installation

- Windows 11 x64 is the tested configuration.
- [Windhawk](https://windhawk.net/).
- [FFmpeg](https://ffmpeg.org/download.html): both `ffmpeg.exe` and `ffprobe.exe` are required. FFmpeg is a separate dependency and is not included in this repository.

To build the source manually:

1. In Windhawk, choose **Create a new mod**.
2. Replace the editor contents with [explorer-video-scrubber.wh.cpp](explorer-video-scrubber.wh.cpp) and compile.
3. Open the mod's settings and set **FFmpeg executable** to its full path, for example `D:\Dev\ffmpeg\bin\ffmpeg.exe`. `ffprobe.exe` should be alongside it. An empty setting searches PATH and WinGet Links.
4. Open an ordinary filesystem folder in Explorer and select Medium, Large or Extra large icons.

## Standard Open/Save dialogs

On **Windhawk 2.0 beta 1 or newer**, enable the mod and open **Settings →
Additional target applications** at the bottom of the page. Choose a running 64-bit application from the
dropdown, or enter its executable name, then apply the list. Fully exit and
reopen that application, including its background processes, before testing.

The control edits Windhawk's actual **Custom process inclusion list** and keeps
existing entries. The Advanced tab remains available for manual configuration
and older Windhawk versions. Explorer is the default preview target; a small
settings-only branch also runs in `windhawk-ui.exe` to display this control.
It does not initialize video preview in Windhawk itself. Disabling the mod or
excluding the Windhawk UI process hides the control. Applications are included
only when selected explicitly.

Use Medium, Large or Extra large icons in an ordinary filesystem folder.
Application-specific file pickers, 32-bit applications and virtual folders
are excluded. Reopen an existing dialog after enabling the mod, especially
for embedded Shell browser hosts. Preview workers start when a native file
view appears, and each process has its own RAM cache.

If the host cannot initialize UI Automation, discovery falls back to native
MSAA item names and bounds. It does not select files or scroll the view.

During development, installed builds were manually checked in Chrome's Open
dialog: horizontal scrubbing, folder navigation and closing/reopening the
dialog work, with normal file selection and scrolling. The user also confirmed
that the settings picker saves its selection and preview works after restarting
Chrome. Runtime captures confirmed both UI Automation and the MSAA fallback in
actual Chrome dialog processes. Save dialogs and other hosts remain unverified.

## Controls

| Action | Result |
| --- | --- |
| Move horizontally over a video thumbnail | Scrub sampled positions across the video |
| Move away | Return to the ordinary Windows thumbnail |
| Esc | Dismiss the preview until you leave that item |
| Middle-click the preview | Save the currently displayed frame in Windows' thumbnail cache |
| Shift+middle-click | Restore the automatically generated Windows thumbnail |

The **Middle button** setting defaults to the ordinary action. Enable saving explicitly to use these shortcuts; existing saved settings are preserved when updating. In Fast mode, wait for refinement if you want the accurate requested sample rather than the earlier seek-point frame currently on screen.

## Settings

- **Sharp:** up to 512 pixels, 128 MiB of cached frame pixels.
- **Balanced:** up to 384 pixels, 96 MiB.
- **Custom:** use the frame-size and RAM-budget controls.
- **First frame:** fast preview followed by refinement, or accurate extraction immediately.
- **Hover delay:** zero by default; previous saved settings remain when updating.
- **Sample positions:** 48 by default. More positions give finer scrubbing and require more preparation.
- Optional stationary cycling, timeline display, network-file access and diagnostic logging.

FFmpeg processes and their decoding buffers consume additional transient memory beyond the cached-pixel budget.

## Compatibility and limitations

- This is sampled scrubbing, not full-rate playback. First visits still require reading metadata and decoding frames; response depends on the codec, keyframe interval, storage and source dimensions.
- Details/List views and virtual views such as Home, search results and merged libraries are not supported. Ambiguous displayed names are skipped.
- Network videos are disabled by default; cloud placeholders are not automatically downloaded.
- Explorer painting differs between Windows builds. Unsupported rendering paths retain the normal thumbnail.
- Saving uses Windows' internal thumbnail-stream cache interface, documented by Microsoft as internal and intended for Photos. It has been verified on the development installation, but may be unavailable on another build. Failed writes can partially update thumbnail sizes.
- A saved frame is a system cache entry, not an embedded poster. Cache cleanup, file renaming or file modification can discard it.
- Some MPEG-TS positions near the end of a file may fail input seeking; an available nearby frame or the original thumbnail remains.

Versions 0.2.5–0.2.8 were manually checked in real Explorer for scrubbing, directory transitions, normal scrolling and middle-click thumbnail saving. Version 0.2.7 fixes hook tracking across terminated UI threads; 0.2.8 removes a dependency on an internal Windhawk helper. Closing and reopening Explorer windows was also checked. The release retains event-driven discovery, idle worker waits, the read-sharing guard and opt-in saving. See [verification](docs/verification.md) for the automated checks and their limits.

## Development

`tools/build.ps1` builds with an existing Windhawk installation; it installs nothing. `.clang-format` follows the official mod repository style. The official Windhawk submission contains only the `.wh.cpp` file; its embedded README links to the GIF hosted here.

Run `node tests/process-picker.test.cjs` to exercise the embedded settings
script's selection, configuration messages, conflicts and cleanup. This uses a
small simulated DOM and host; it supplements live Windhawk testing.

Manual dialog checks should cover navigation, close/reopen, unchanged file
selection and middle-button behavior, plus a regression check in Explorer.
Check DPI-unaware, system-aware and per-monitor-aware hosts at 100%, 150% and
200%, including movement between monitors. The hidden native DPI fixture was
run at the development monitor's actual 125%; it does not replace that matrix.

## Credits and license

Inspired by the interaction in [ExplorerVideoPreview](https://github.com/AleksaB98/ExplorerVideoPreview) by AleksaB98. This is an independent implementation.

[MIT](LICENSE). FFmpeg is distributed separately under its own applicable licenses. Prepared with AI assistance, disclosed in the Windhawk submission.
