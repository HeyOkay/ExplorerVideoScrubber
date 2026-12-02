# Demo provenance

`assets/demo.gif` is a recording of a real Windows `IExplorerBrowser` native shell view. The mod's actual thumbnail draw hooks, FFmpeg frame decoding and progress painting supply the changing thumbnail.

A recording harness supplies the target and sampled scrub positions. It does not run the hover sensor or inject into Explorer.exe. Its own host window is offscreen and uses `WS_EX_NOACTIVATE`, `WS_EX_TOOLWINDOW` and `SW_SHOWNOACTIVATE`; recording uses `WM_PRINTCLIENT`. No foreground activation, pointer movement, keyboard input or input capture is used.

Only a generated FFmpeg `testsrc2` clip named `Demo clip.mp4` appears. The GIF crops the native view, doubles the pixels for readability, applies a time scale, adds a title and an explicit provenance footer, and palette-encodes the recording. The native thumbnail and filename are not mocked or painted in postproduction.

The caption explicitly identifies a **native ExplorerBrowser capture**, **scripted scrub** and **generated clip**. This demonstrates the thumbnail rendering interaction; it is not evidence of physical mouse input, real Explorer.exe injection or end-to-end cold-hover latency.

The final GIF is 660×570, 85 frames, 7.08 seconds, approximately 1.35 MB. The source capture produced 132 successful native thumbnail paints. Both a source frame and the encoded preview were visually checked.
