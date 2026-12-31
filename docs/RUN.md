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

The homepage uses one lazy Three.js renderer. Native scroll drives the camera and shader. The desktop work track is 342svh and the phone track is 241svh. Particle collection runs from 56% to 91% of the measured travel. The visor, rotating sphere and runway sequence have independent pause controls. The runway button also pauses the strip and footstep rings. The character is generated in src/app/motion/figure.ts. Its walk blends to a fixed pose before the dissolve. One projected silhouette supplies stable particle positions in either scroll direction. Short screens, reduced motion and unavailable WebGL use normal-flow sections. The two-curve SVG is the final mark. To regenerate the GLB's supplementary normal map from tools/curves.json, run `node tools/relief.mjs`.

## Contact and type

The studio address in src/content/site.json is the only sender and recipient for POST /api/contact. Clients enter an email address and a project description. Their address is the Reply-To. Services, timing and budget are optional. The page waits for the mail server to accept an inquiry before confirming it. Failed submissions keep the form contents available for retry or copying. The separate email link is optional.

1. On the studio Google account, enable [2-Step Verification](https://support.google.com/accounts/answer/185833?hl=en) and generate an [app password](https://myaccount.google.com/apppasswords) for Synapse.
2. Create .env.local from .env.example if missing. Set GMAIL_APP_PASSWORD there, using only the app password. Keep the file local and the variable server-side.
3. Run `npm run check:mail` to check Gmail sign-in without sending mail. Restart Next after changing configuration. The server needs outbound TLS access to smtp.gmail.com on port 465.
4. Test a real inquiry with authorization before launch. A successful SMTP response means Gmail accepted the message. Check the inbox separately. The burst and duplicate guards apply to one server process for ten minutes. Add shared rate limiting if running multiple instances.

Space Grotesk and DM Sans use local variable WOFF2 files. Their SIL Open Font License texts are in public/fonts.

## Verification

- TypeScript, ESLint, the production build and the prototype check passed.
- Local and production Chromium checks passed at 1440 × 900, 768 × 1024, 390 × 844 and 844 × 390. They cover repeated reverse-scroll screenshot comparison, resizing and reloading mid-scene, navigation, keyboard activation, emulated touch, reduced motion, blocked WebGL and context loss. Contact checks use a simulated sender, browser request interception and a clipboard stub. No messages are sent.
- The local production homepage measured 476 ms LCP and 0 CLS on the last automated profile at 390 × 844, DPR 2, 4× CPU slowdown, 80 ms latency and 10 Mbps down. This is a loopback lab sample without candidate projects. WebGL was software-rendered. Physical phone GPU performance, real networks and Safari remain unverified.
- Automated checks compare moving, paused and resumed frames for the visor, sphere and work strip. Server tests check recipient, reply address, message, validation, failure, retries, duplicates and rate limiting.

