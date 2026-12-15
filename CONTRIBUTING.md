# Contributing to `@revenexx/storage-pdf-viewer`

What the package is and how to use it is in the [README](README.md). This file is about changing it.

## Setup

```bash
pnpm install
pnpm dev             # the playground, running from source
```

## Before you push

CI runs the same on every pull request:

| Command | What it checks |
| --- | --- |
| `pnpm lint` | ESLint |
| `pnpm test:types` | TypeScript, including the playground |
| `pnpm test` | data, events, search, failures, without a layout (jsdom) |
| `pnpm test:browser` | turning, touch, layout, focus, hosts that mirror the page, in an installed Chrome |
| `pnpm build` | the bundle |

Anything about turning pages, touch or size needs a test in `test/browser`. jsdom has no layout and
would pass whatever you do.

## Where things are

| File | Job |
| --- | --- |
| `src/index.ts` | the element: state, toolbar, panels, articles, input |
| `src/book.ts` | the book with the page curl, at 100 % |
| `src/desk.ts` | the flat pages: enlarged, without the curl, and for editing |
| `src/sheet.ts` | one page: thumbnail, sharp image, marks, hits |
| `src/source.ts` | loading, and renewing an address that ran out |
| `src/search.ts` | finding text and numbers in the words of a page |
| `src/vendor/page-flip.js` | the page curl, third-party code with our changes listed at its top |
| `src/nuxt.ts` | the Nuxt module |

Two rules hold everywhere. The viewer knows nothing about products or carts. And text from a PDF or
from article data is foreign input: it is set as text, never as markup.

## Releases

[Changesets](https://github.com/changesets/changesets). A pull request that changes what ships carries
one:

```bash
pnpm changeset       # choose patch, minor or major, and describe the change for users
```

On push to `main`, `.github/workflows/release.yml` opens or updates a **Version Packages** pull request.
Merging it bumps the version, writes the changelog and publishes to npm with provenance, and to GitHub
Packages. npm trusts this repository and this workflow file name, so there is no token, and
`release.yml` keeps its name.

npm binds a trusted publisher only to a package that exists. The very first version of a package
therefore goes up by hand, with `--provenance=false`.
