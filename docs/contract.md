# File format

What the viewer reads. revenexx Storage renders these files from a PDF. If you want to use the viewer
with another server, answer the same requests; [`playground/vite.config.ts`](../playground/vite.config.ts)
does it in 20 lines.

## Requests

The viewer adds parameters to `src` and keeps those that are there, such as a signature.

| Request | Answer |
| --- | --- |
| `{src}?d=manifest` | JSON, see below. The first request. |
| `{src}?d=page&n=50&v=…` | image of page 50 |
| `{src}?d=thumb&n=50&v=…` | small image of page 50 |
| `{src}?d=text&n=3&v=…` | JSON, the words of text block 3 |
| `{src}?d=outline&v=…` | JSON, the table of contents |

- Pages and blocks count from 1. `v` is the revision from the manifest, so every answer but the
  manifest can be cached for good.
- Any image format a browser can show will do. Storage sends WebP, 2000 px and 320 px on the long side.
- `403` means the address ran out. The viewer then asks `renewSrc`.
- On another origin the answers need `Access-Control-Allow-Origin`.

## Manifest

```json
{
  "format": 1,
  "revision": "a1b2c3",
  "page_count": 596,
  "text_block_pages": 20,
  "pages": [[595, 842], [595, 842]]
}
```

`pages` holds width and height of every page, in any unit. Only the ratio counts, and pages may differ.
Another `format` than `1` is refused with the error `format`.

## Text

One block holds the words of `text_block_pages` pages. Page `n` is in block
`ceil(n / text_block_pages)`.

```json
{ "41": [[0.1, 0.2, 0.05, 0.012, "Socket"], [0.16, 0.2, 0.06, 0.012, "outlet"]], "42": [] }
```

A word is `[x, y, width, height, text]`, relative to the page, from the top left, in reading order.
The search joins words, so `088`, `345` and `00` next to each other are found as `08834500`.

## Table of contents

```json
[{ "title": "Switches", "level": 0, "page": 10 }, { "title": "Dimmers", "level": 1, "page": 14 }]
```

An empty list is fine.
