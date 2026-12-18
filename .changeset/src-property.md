---
"@revenexx/storage-pdf-viewer": patch
---

`src`, `mode`, `flip`, `target` and `editable` can be set as properties too. Before, `element.src = …` did nothing, so a framework that binds properties never loaded the document.
