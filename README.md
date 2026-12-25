# Yug Thakkar — AI Engineer

Portfolio featuring THOR, project contributions, interactive 3D skills and particle typography.

## Development

- Run `npm ci`.
- Run `npm run build` to recreate the static website in `dist/`.
- Serve `dist/` with a local static web server (for example, `python -m http.server --directory dist 8000`).

## Deployment

Import this repository into Vercel. The configuration sets the build command and output directory. Three.js and Rapier are pinned to the versions used in the original project. Font files are stored as base64 text to make the source portable, and the build restores their original bytes.
