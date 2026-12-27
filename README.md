# J.A.R.V.I.S. — Local Assistant

A local-first personal assistant with Gemini-powered microphone transcription, Fish Audio text-to-speech, notes, and a 3D filesystem explorer.

## Project rules

- Runs locally on Windows.
- No Docker.
- Keep installation and startup simple.
- Every user creates their own local `.env` and enters their own credentials.
- Never commit `.env`, API keys, tokens, or private credentials.
- Use only the environment variable names listed below; do not introduce duplicate credential names.

## Environment setup

1. Copy the example file: `copy .env.example .env`
2. Open `.env` and fill in your own values:

```env
GEMINI_API_KEY=
JARVIS_CITY=
JARVIS_SUPABASE_URL=
JARVIS_SUPABASE_PUBLIC_KEY=
JARVIS_SUPABASE_OWNER_ID=
FISHAUDIO_API_KEY=
JARVIS_PORT=2310
```

- `GEMINI_API_KEY`: your Gemini API key. Also used to transcribe microphone recordings through the local server.
- `JARVIS_CITY`: city used for weather, local time, and location-aware features.
- `JARVIS_SUPABASE_URL`: your Supabase project URL.
- `JARVIS_SUPABASE_PUBLIC_KEY`: your Supabase public/anon key. Configure Supabase Row Level Security policies.
- `JARVIS_SUPABASE_OWNER_ID`: owner/user ID used to scope this Jarvis instance's data.
- `FISHAUDIO_API_KEY`: your Fish Audio API key for speech generation.
- `JARVIS_PORT`: local server port; defaults to `2310`.

Optional local settings:
- `FS_ALLOWED_ROOTS`: comma-separated filesystem roots Jarvis may browse.
- `APP_ALLOWLIST_JSON`: JSON map of approved application names to executable paths.

Example Windows app allowlist (edit paths for your installation):

```env
APP_ALLOWLIST_JSON={"notepad":"C:\\\\Windows\\\\System32\\\\notepad.exe","calculator":"C:\\\\Windows\\\\System32\\\\calc.exe"}
```

Approved apps appear in the **APPROVED APPS** row. You can also say or type `open app notepad`. Jarvis will refuse apps that are not in your allowlist; it does not execute arbitrary shell commands.

## Holographic desktop controls

- Enable **hand control** and allow camera access to use hand gestures.
- With one hand, point your index finger at a galaxy node to highlight it, pinch to open it, and use a medium pinch distance to control zoom.
- The holographic overlay draws a live 21-point skeleton for each detected hand, including fingertips and a thumb-to-index pinch link. The camera feed itself stays hidden.
- With two hands, move your right index finger to rotate the galaxy while your left index finger points at a node; pinch with the left hand to open the highlighted folder or file. The skeleton highlights both hands when a pinch is detected.
- Folders navigate inside Jarvis; files use the configured local file opener. Release your pinch after selecting before pinching again.
- You can still use mouse drag, scroll, and double-click. Disable hand control to stop the camera.
- Hand landmarks are processed in your browser; the app does not send webcam video to the Jarvis server.

## Voice input

- Voice input records from your microphone using the browser MediaRecorder API, then sends the recording to the local Jarvis server for transcription with your configured Gemini API key.
- The browser's online SpeechRecognition service is not used, avoiding its intermittent `network` errors.
- Recordings are processed by Gemini for transcription; use the microphone button or Insert to start/stop continuous-mode recording, and Home to record one prompt.
- Microphone access is requested only when voice input is started. Audio is not stored by Jarvis.

## Install and run

Requirements: Windows 10/11, Node.js 20+, and npm.

```powershell
npm install
copy .env.example .env
# Edit .env and enter your own keys
npm run dev
```

Open the local address printed by the app. For a production build, run `npm run build` then `npm start`.

## Security

- `.env` is excluded by `.gitignore`. Do not upload it.
- Do not put keys in frontend source code or commit history.
- Keep the server bound to localhost; do not expose it directly to the internet.
- Supabase must have appropriate Row Level Security policies. A public key is not a substitute for access policies.
- Filesystem access must be limited to folders explicitly allowed by the user.

## Integration status

The app should use the exact environment names above for Gemini, city-based utilities, Supabase, and Fish Audio. Do not silently substitute providers or invent API endpoints. Preserve existing voice/model settings when the original adapter is available.
