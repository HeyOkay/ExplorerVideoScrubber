# Explorer Video Scrubber

A Windhawk mod for scrubbing videos **inside their native File Explorer thumbnails**. Move the pointer horizontally across a file: the left edge selects the beginning, the right edge selects the end. No popup player and no audio.

Submitted to the Windhawk catalog: [PR #8242](https://github.com/ramensoftware/windhawk-mods/pull/8242). Review is pending; manual installation is available below.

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

Until the mod is accepted into the Windhawk catalog:

1. In Windhawk, choose **Create a new mod**.
2. Replace the editor contents with [explorer-video-scrubber.wh.cpp](explorer-video-scrubber.wh.cpp) and compile.
3. Open the mod's settings and set **FFmpeg executable** to its full path, for example `D:\Dev\ffmpeg\bin\ffmpeg.exe`. `ffprobe.exe` should be alongside it. An empty setting searches PATH and WinGet Links.
4. Open an ordinary filesystem folder in Explorer and select Medium, Large or Extra large icons.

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

## Credits and license

Inspired by the interaction in [ExplorerVideoPreview](https://github.com/AleksaB98/ExplorerVideoPreview) by AleksaB98. This is an independent implementation.

[MIT](LICENSE). FFmpeg is distributed separately under its own applicable licenses. Prepared with AI assistance, disclosed in the Windhawk submission.
