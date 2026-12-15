# Playground

A page that runs `<rx-flipbook>` from source, with a made-up catalogue that is drawn on the fly. No
account, no PDF.

```bash
pnpm install
pnpm dev
```

| File | What it shows |
| --- | --- |
| [`main.ts`](main.ts) | the integration: marks, articles for the open pages, cart, editing |
| [`catalogue.ts`](catalogue.ts) | the sample data |
| [`vite.config.ts`](vite.config.ts) | a server that answers like revenexx Storage |

Things to try: search for `08005075`, click a framed number, switch `editable` on and drag on the page,
make the window narrow. The events appear below the viewer.
