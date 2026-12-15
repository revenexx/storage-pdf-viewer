# Theming

The viewer lives in a shadow root, so the styles of your page do not reach in. These custom
properties do. Set them on the element or on anything around it.

| Property | Default | Used for |
| --- | --- | --- |
| `--rx-flipbook-accent` | `#1f6feb` | buttons, frames of the marks, focus, current page |
| `--rx-flipbook-on-accent` | `#fff` | text on the accent colour |
| `--rx-flipbook-surface` | `#fff` | toolbar, panels, the box of an article |
| `--rx-flipbook-background` | `#ececec` | behind the book |
| `--rx-flipbook-text` | `#1a1a1a` | text; borders and grey text follow from it |
| `--rx-flipbook-radius` | `12px` | corners |

The font is the one of the surrounding page.

```css
rx-flipbook {
  --rx-flipbook-accent: #ffd000;
  --rx-flipbook-on-accent: #000;
  --rx-flipbook-radius: 4px;
}

/* dark mode, in whatever way your page switches */
.dark rx-flipbook {
  --rx-flipbook-surface: #1d2126;
  --rx-flipbook-background: #111418;
  --rx-flipbook-text: #f2f4f7;
}
```

Pages keep their printed colours in dark mode.

Check the contrast between `--rx-flipbook-accent` and `--rx-flipbook-on-accent`: the cart button
stands on it. The classes inside the shadow root are not an interface and may change at any time.
