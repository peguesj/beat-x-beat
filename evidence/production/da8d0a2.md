# First Beat by Beat production release

On December 10, 2026, at 18:18 EST, a fresh Chrome session opened [the live room](https://bxb.lgtm.build/), subscribed to the event room, and found all 16 beat controls. It played and stopped First Four in [the studio](https://bxb.lgtm.build/demo/) and verified the print control and print layout on [the stage sheet](https://bxb.lgtm.build/builder-day/). All five canonical and slashless URLs in the [browser receipt](da8d0a2-origin-browser.json) returned 200 with no page errors. The check did not claim a participant's beat.

- Source: [da8d0a23408148ac866ffb74bce34237274e56eb](https://github.com/peguesj/beat-x-beat/commit/da8d0a23408148ac866ffb74bce34237274e56eb), pushed to main. Build used only this Git snapshot and the event project's browser configuration.
- Artifact: 10 files; all ten matched the [SHA-256 manifest](da8d0a2-dist.sha256) on the origin before activation. The manifest's SHA-256 is `77d3de1e0087168c1e50b596c18cbf4bc814f9b3156384b9317de4eca8592a96`.
- Build checks: three arrangement unit tests; desktop (1366 × 850) and mobile (390 × 844) browser regression, including editing, navigation, and measured Web Audio output.
- Hosting: dedicated Plesk virtual host for `bxb.lgtm.build`, serving release `da8d0a234081-77d3de1e0087`. Atomic release switching keeps earlier artifacts available.
- DNS/TLS: only the exact `bxb` A record was added. All four authoritative nameservers and Cloudflare and Google public resolvers returned the new address. The certificate is valid for `bxb.lgtm.build`; HTTP redirects to HTTPS and preserves the path and query. The browser receipt pinned the new IP because the deployment workstation still cached parking. A separate request using normal DNS from the host returned HTTPS 200 on all three main routes.

This receipt verifies the public software release. It does not record a human rehearsal or an event submission.
