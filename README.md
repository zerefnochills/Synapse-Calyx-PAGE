# Synapse

Run `npm ci` and `npm run dev` from this directory. Open http://127.0.0.1:3000. See [local setup and checks](docs/RUN.md) for the contact form, tests and production preview.

## What's here

- AGENTS.md gives persistent implementation instructions. START.md is the first task.
- docs/SCENES.md translates the screen recording into scroll beats. docs/BUILD.md covers implementation and checks. docs/ASSETS.md explains remaining production assets.
- public/brand contains your supplied SVGs. public/models/synapse.glb is a new 3D treatment derived from your S. Rebuild with Blender from the root using blender -b -P tools/build.py and the supplied control points.
- src/content/site.json holds editable draft copy. src/tokens.css holds the palette. The website uses self-hosted Space Grotesk and DM Sans. The offline demo uses system fonts.
- private/ contains the supplied reference recording, original guide and portfolio candidates. Keep it local. Never serve the project root or upload private/ to hosting. The local guide and recording are optional for cloud builds.

## Before publishing

Configure the studio mail account, confirm credits and publication rights, and select approved work. See [outstanding assets](docs/OUTSTANDING.md).
