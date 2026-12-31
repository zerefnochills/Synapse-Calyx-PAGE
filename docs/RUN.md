# Running Synapse locally

The project uses npm, the Next.js App Router and TypeScript. The first pass was built with Node 24.14 and npm 11.9. From the Synapse directory on a fresh checkout, run `npm ci` and `npx playwright install chromium`.

## Development

Run `npm run dev` and open http://127.0.0.1:3000. The server binds to loopback. Use a second terminal for the checks.

```sh
npm run typecheck
npm run lint
npm test
node tools/check.cjs
```

The browser suite expects the supplied local artwork for the two development case studies. It writes screenshots under test-results/local. The standalone check only tests prototype/motion.html.

## Production check

```sh
npm run build
npm run start -- --port 3001
```

In a second terminal run `npm test -- http://127.0.0.1:3001 --production`. This includes checks of the compiled output, restricted URLs and a throttled Chromium mobile load. Screenshots go under test-results/production.

The current production build contains zero approved projects. The Work index explains that project stories are in preparation. The preview handler returns 404 in production. Restart the development server or rebuild after editing src/content/site.json. See [the launch checklist](OUTSTANDING.md) for artwork clearance.

## Motion

The homepage uses one lazy Three.js renderer. Native scroll drives the camera and shader. The desktop work track is 342svh and the phone track is 241svh. Particle collection runs from 56% to 91% of the measured travel. Sphere rotation and the Selected work marquee run only during their scenes, with independent pause controls. Short screens, reduced motion and unavailable WebGL use normal-flow sections. The two-curve SVG is the final mark. To regenerate the GLB's supplementary normal map from tools/curves.json, run `node tools/relief.mjs`.

## Contact and type

The address in src/content/site.json drives both the direct link and the prefilled email draft. All brief fields are optional. Copying the address or brief works without a configured mail client. No inquiry data goes to a server through the form.

Space Grotesk and DM Sans use local variable WOFF2 files. Their SIL Open Font License texts are in public/fonts.

## Verification

- TypeScript, ESLint, the production build and the prototype check passed.
- Local and production Chromium checks passed at 1440 × 900, 768 × 1024, 390 × 844 and 844 × 390. They cover repeated reverse-scroll screenshot comparison, resizing and reloading mid-scene, navigation, keyboard activation, emulated touch, reduced motion, blocked WebGL and context loss. Contact checks use a clipboard stub and simulate unavailable clipboard access. No messages are sent.
- The local production homepage measured 456 ms LCP and 0 CLS on the last automated profile at 390 × 844, DPR 2, 4× CPU slowdown, 80 ms latency and 10 Mbps down. This is a loopback lab sample without candidate projects. WebGL was software-rendered. Physical phone GPU performance, real networks and Safari remain unverified.
- Automated checks compare moving, paused and resumed frames for the sphere and work strip. They also compare the draft recipient and message with the configured address and generated brief.

