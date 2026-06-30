# Stream_control

A small local web app that lets your Twitch moderators put images/gifs on your
stream in real time and draw on it with a few color options — nothing else.
It runs on your own machine alongside OBS:

- **Overlay** — a page added to OBS as a Browser Source. It's read-only and
  transparent; it just renders whatever mods draw or post.
- **Control panel** — a page you give each mod a personal link to. They can
  draw on a canvas (a small color palette + clear button) and upload an
  image/gif and click where it should appear on stream.

Mods are authenticated with a per-mod secret token baked into their link —
there's no Twitch login involved, so revoking a mod's access just means
deleting their token.

## Setup

1. Install dependencies:
   ```
   cd server
   npm install
   ```
2. Generate a token for each moderator:
   ```
   npm run gen-token
   ```
   Copy `tokens.example.json` to `tokens.json` and add one `{ "token": "...", "label": "..." }`
   entry per mod using the generated tokens. `tokens.json` is gitignored —
   keep it private. You can add/remove entries at any time without
   restarting the server.
3. (Optional) Copy `.env.example` to `.env` to change the port or upload
   size limit.
4. Start the server:
   ```
   npm start
   ```
   It prints the overlay and control panel URLs.

## Using it

- In OBS, add a **Browser Source** pointing at `http://localhost:4848/overlay`
  (match its width/height to your canvas resolution, leave background
  transparent).
- Send each mod their own link: `http://<your-address>:4848/control?token=<their token>`.
  On `localhost` this only works on the same machine — for remote mods you'll
  need to share your server over your LAN or a tunnel (e.g. ngrok) yourself.
- Mods can draw directly on stream and upload an image/gif, then click where
  it should appear. Placed media auto-disappears after the duration they pick;
  "Clear Drawing" / "Clear All Media" wipe things instantly.

## Notes

- Uploaded files are validated by type (png/jpg/gif/webp) and size-capped
  (8 MB default, configurable via `UPLOAD_MAX_BYTES`).
- Drawing and overlay state is in-memory only and resets when the server
  restarts.
