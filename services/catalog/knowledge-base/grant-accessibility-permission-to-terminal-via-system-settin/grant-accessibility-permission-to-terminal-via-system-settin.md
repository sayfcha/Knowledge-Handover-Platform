# Grant Accessibility Permission to Terminal via System Settings

> Job-process handbook reconstructed from a screen recording (claude-cli claude-cli-0.1.0). Category: **Electron (Relay Recorder)**.

## When you do this
When Terminal requests control of the computer and macOS prompts you to grant Accessibility access.

## The procedure

**In Electron (Relay Recorder) — Start-Hack-Bangers — Electron Helper (Renderer):**
1. Review the current audio recording permissions in System Settings to confirm Relay Recorder is active and recording.  `recording_status: Recording` _(frame 5e3599d0-464d-49d7-aa62-5650beda850f)_
2. When the Accessibility dialog appears asking Terminal to control the computer, click 'Ouvrir Réglages système' to open System Settings directly.  `requesting_app: Terminal` · `permission_type: Accessibilité` _(frame 82a21722-cac7-4cfa-a5b8-ea4a8dcd25b6)_ ⚠ confirm value
3. Use the app-switcher (Cmd+Tab) to locate and switch to System Settings if the window does not come to the foreground automatically. _(frame 78acadc8-ee97-471c-94c8-01b9160bc09a)_
4. If you do not want Terminal to have Accessibility access, click 'Refuser' (Deny) in the dialog to reject the permission request.  `dialog_title: Accès à Accessibilité` · `button_clicked: Refuser` _(frame 1197694b-29c1-4188-bb6a-4bfadf443151)_ ⚠ confirm value

**In Claude — Claude:**
5. Switch to the Claude desktop app and open the Knowledge Transfer agent architecture conversation.  `expected_chat_title: Knowledge Transfer agent architecture` _(frame 55cae811-8da1-4990-abc2-f3eb944aeb55)_
6. Type a test message in the chat input to trigger a live analysis run — for example, type something descriptive of what you did on screen so the harness has input to process.  `example_message: j'ai essye de tapper des trucs sur mon ecran pour voir` _(frame d877c269-6e1a-4ac7-bde6-fa374a4c4980)_ ⚠ confirm value
7. Read Claude's response and verify all five checklist items are confirmed: (1) harness completes with no errors, (2) keyframe count drops indicating deduplication fired, (3) at least one value is flagged «unverified» indicating the M3 guard is active, (4) the SOP reads like steps a real trainee could follow, (5) JSON and DB artifacts are written to disk.  `expected_windows: 44` · `expected_frames: 583` · `expected_extracted: 1215` · `expected_queue: 9` · `sample_path: services/catalog/generated/sample-session/` _(frame 60c39e84-3204-4d64-bcf6-b74ddce1a18a)_ ⚠ confirm value
8. Scroll up or continue reading to review Claude's explanation of the VLM-based architecture and OCR limitations, and confirm the Relay Recorder panel on the right is active and streaming updated frame and queue counts.  `model: Opus 4.8 High` · `expected_frames: 621` · `expected_queue: 1454` · `expected_skipped: 47` _(frame 91d4fb4c-6592-4099-b48f-5f54ec532633)_ ⚠ confirm value
9. Open Claude and navigate to the 'Knowledge Transfer agent architecture' conversation. _(frame 0936b610-4003-4f31-9d60-5e520b90102c)_
10. Read the explanation of why OCR is demoted: OCR output is secondary evidence only; the VLM (Claude API) reads the actual screenshot as the primary evidence channel.  `primary_channel: VLM (Claude API)` · `secondary_channel: OCR` · `key_rule: VLM reads the raw screenshot — OCR is a fallback, not the product output` _(frame 0936b610-4003-4f31-9d60-5e520b90102c)_ ⚠ confirm value
11. Scroll down to the pipeline status table and verify the acquisition metrics are healthy: frames captured, dedup selector working, and active app/window tracking correct.  `frames_captured: 57` · `frames_with_dhash: 67157` · `active_app_window: Claude` · `model: Opus 4.0` · `tokens: 1.2k` _(frame e8c2d4b0-8680-4ba9-853c-3388f7da5003)_ ⚠ confirm value
12. Continue reading to confirm Phase 1 screen capture details: full-resolution PNGs on disk, dedup ratio, DB size, and the clarification that garbled OCR overlay is non-critical.  `frames_captured: 57` · `dedup_result: 57/57 unique` · `screenshot_size: 1.1 MB each` · `db_size: 684K` · `branch: feat/recorder-phase1-acquisition` · `diff: +647 -256 lines` _(frame 920a014a-ecb1-45d3-82f9-e5c3af20ed96)_ ⚠ confirm value

## Data involved
- **section**: Enregistrement de l'audio système uniquement
- **recording_status**: Recording
- **dialog_title**: Accès à Accessibilité
- **requesting_app**: Terminal
- **permission_type**: Accessibilité
- **visible_apps**: Discript Installer, Discord, Electron, Install League of Legends.exe, RiotClientServices, Terminal, zoom
- **button_clicked**: Ouvrir Réglages système
- **chat_title**: Knowledge Transfer agent architecture
- **checklist_item_1**: Harness completes with no errors
- **checklist_item_2**: Keyframe count drops (dedup fires)
- **checklist_item_3**: At least 1 value flagged «unverified» (the M3 guard is alive)
- **checklist_item_4**: The SOP reads like real steps a trainee could follow
- **checklist_item_5**: JSON/DB artifacts get written
- **active_window**: Claude - Claude
- **date**: Sam. 30 mai 15:07
- **typed_text**: j'ai essye de tapper des trucs sur mon ecran pour voir
- **session_stats**: 44 windows, 583 frames, 1215 extracted, 9 queue
- **sample_path**: services/catalog/generated/sample-session/
- **tokens**: 41s · 464 tokens
- **frames**: 621
- **queue**: 1454
- **skipped**: 47
- **model**: Opus 4.8 High
- **app**: Claude
- **window**: Knowledge Transfer agent architecture
- **message_topic**: OCR is NOT the product output anymore — VLM (Claude API) reads the actual screenshot as primary evidence
- **key_point**: OCR is a secondary evidence channel; VLM is the real understanding component
- **frames_captured**: 57 frames
- **frames_with_dhash**: 67157
- **active_app_window**: Claude
- **verdict_frames**: capturing steadily
- **verdict_dhash**: dedup selector working
- **conversation**: Knowledge Transfer agent architecture
- **dedup_result**: 57/57
- **screenshot_size**: 1.1 MB each, full-res
- **db_size**: 684K
- **branch**: Soundbox main
- **diff**: +647 -256

## Decision rules
- If you are on a shared or sensitive machine, click Refuser unless you explicitly need Terminal to automate UI interactions.
- If System Settings does not open automatically after clicking 'Ouvrir Réglages système', use Cmd+Tab to switch to it manually.
- If Relay Recorder shows Recording status, do not close System Settings abruptly — audio capture may be interrupted.
- If any checklist item shows a failure or is absent from the response, stop and check the harness logs before proceeding.
- If the keyframe count does not drop, deduplication is not firing — verify the dedup configuration in the pipeline.
- If no value is flagged «unverified», the M3 guard may be disabled or misconfigured — do not treat the SOP as production-ready.
- If the queue number keeps growing and never drains, the analysis worker may be stalled — restart the run.sh process.
- If JSON or DB artifacts are missing, check write permissions on the services/catalog/generated/ directory.
- If OCR output looks garbled or incomplete, do not treat this as a bug — OCR is non-critical secondary evidence; VLM is authoritative.
- If frames_captured is 0 or dedup result shows 0 unique frames, stop and investigate the acquisition service before proceeding to analysis.
- If dhash frame count (67157) far exceeds captured frame count (57), this is expected — dhash is applied to the full candidate stream; the dedup selector filters down to unique frames.
- If the active app/window field is blank or wrong, the acquisition tracker is not reading window focus correctly — check the recorder process.

## Gotchas
- Clicking 'Ouvrir Réglages système' does not automatically grant permission — you must still toggle the switch inside System Settings.
- Denying the dialog only dismisses it; Terminal may prompt again the next time it needs Accessibility access.
- Relay Recorder may appear in the excluded apps list, meaning its audio is not captured even while recording status shows active.
- 3 value(s) could not be verified against on-screen text — confirm them manually before relying on this SOP.
- The model shown (Opus 4.8 High) may differ from what is configured — confirm the model ID matches your intended pipeline setting before a real session.
- Queue numbers in the Relay Recorder panel update live; a snapshot in this procedure may not reflect current state — always read the live panel.
- The test message does not need to be in English; the harness processes screen events, not chat language.
- Do not close the Claude window while the queue is non-zero — unprocessed frames will be lost.
- 6 value(s) could not be verified against on-screen text — confirm them manually before relying on this SOP.
- Do not confuse the dhash candidate count (67157) with captured frames (57) — they measure different things and the large gap is expected and correct.
- The OCR overlay may appear garbled in the UI; this is a known cosmetic issue and does not affect pipeline correctness.
- Full-res PNGs are 1.1 MB each — make sure disk space is monitored if running long recording sessions.
- Model version matters: responses above used Opus 4.0; if you are running a different model, token counts and response quality may differ.
- 9 value(s) could not be verified against on-screen text — confirm them manually before relying on this SOP.
