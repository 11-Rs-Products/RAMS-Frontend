# RAMS website

The website for RAMS, built with React and Vite. The server is in the RAMS repository.

```bash
npm install
npm run dev
```

It expects the server on `http://127.0.0.1:8000`; set `API_URL` to use another one. `npm run lint` and
`npm run build` should both pass before a change goes in.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/api.js` | Every call to the server, including the streamed answers |
| `src/talks.js` | Conversations, kept outside the page so answers continue while you look elsewhere |
| `src/speech.js` | Reading aloud: the device's voices, sorted by accent, gender and quality |
| `src/listen.js` | Speech typing, with the browser's own recogniser |
| `src/pages/` | Home, Workspace, Help, Admin |
| `src/parts/` | Composer, Trail, Answer, Reader, Shelf, Overview, VoiceDialog |
| `src/ui/` | Icons, menu, dialog, wording helpers |
| `src/styles/` | `base.css` has the colours and controls, `app.css` the layout |

Colour has a job here: slate is where sources are kept, stone is the working area, paper is a document, the
yellow-green marks evidence and nothing else, blue is a link, and clay is a problem. Words from a document are set in
Literata, the interface in Schibsted Grotesk, and sources sit in the margin beside the answer.

`legacy/` holds the previous version for reference; nothing uses it.

## Put it online

`npm run build` writes the site to `dist/`. It calls `https://rams-kgmh.onrender.com` unless `VITE_API_URL` is set
when building. Add the site's address to `ALLOWED_ORIGINS` on the server.
