/** Colours, radius and font follow the host page through custom properties. */
export const css = /* css */ `
:host{display:block;position:relative;width:100%;height:100%;min-height:320px;container-type:size;
  --_accent:var(--rx-flipbook-accent,#1f6feb);--_on-accent:var(--rx-flipbook-on-accent,#fff);
  --_surface:var(--rx-flipbook-surface,#fff);--_desk:var(--rx-flipbook-background,#ececec);--_text:var(--rx-flipbook-text,#1a1a1a);
  --_muted:color-mix(in srgb,var(--_text) 62%,var(--_surface));--_line:color-mix(in srgb,var(--_text) 14%,var(--_surface));
  --_radius:var(--rx-flipbook-radius,12px);
  font-family:inherit;font-size:14px;line-height:1.4;color:var(--_text)}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0}
button:disabled{opacity:.35;cursor:default}
:focus-visible{outline:2px solid var(--_accent);outline-offset:2px}
svg{width:20px;height:20px;flex:none;display:block;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
h2,h3,p,ul{margin:0;padding:0}ul{list-style:none}
.root{height:100%;display:grid;gap:10px;padding:10px;background:var(--_desk);border-radius:var(--_radius);overflow:hidden;
  grid-template:"bar bar bar" auto "side stage list" minmax(0,1fr) / auto minmax(0,1fr) auto}
.bar{grid-area:bar;display:flex;align-items:center;gap:4px;padding:6px 8px;background:var(--_surface);border-radius:var(--_radius);min-width:0}
.bar__gap{flex:1 1 0}
.icon{width:36px;height:36px;display:grid;place-items:center;border-radius:8px;flex:none}
.icon:hover:not(:disabled){background:color-mix(in srgb,var(--_text) 8%,transparent)}
.icon[aria-pressed=true]{background:color-mix(in srgb,var(--_accent) 18%,transparent)}
.icon--star[aria-pressed=true] svg{fill:currentColor}
.query{flex:0 1 260px;min-width:90px;display:flex;align-items:center;gap:6px;height:36px;padding:0 10px;border-radius:8px;background:color-mix(in srgb,var(--_text) 7%,transparent)}
.query input{border:0;background:none;outline:0;width:100%;min-width:0}
.query:focus-within{outline:2px solid var(--_accent)}
.pager{display:flex;align-items:center}
.pager input{width:62px;height:30px;text-align:center;border:1px solid var(--_line);border-radius:6px;background:none}
.pager span{padding:0 6px;color:var(--_muted);white-space:nowrap}
.zoom{min-width:52px;height:30px;border-radius:6px;font-variant-numeric:tabular-nums}
.side,.list{background:var(--_surface);border-radius:var(--_radius);overflow:hidden;display:flex;flex-direction:column;min-height:0}
.side{grid-area:side;width:264px}.list{grid-area:list;width:300px}
.tabs{display:flex;border-bottom:1px solid var(--_line);flex:none}
.tabs button{flex:1;padding:8px 2px 6px;display:grid;justify-items:center;gap:2px;font-size:12px;color:var(--_muted);border-bottom:2px solid transparent}
.tabs button[aria-selected=true]{color:var(--_text);border-color:var(--_accent)}
.panel{flex:1;overflow:auto;padding:12px;overscroll-behavior:contain}
.note{color:var(--_muted);padding:8px 2px}
.thumbs{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.thumb{display:block;text-align:center;font-size:12px;content-visibility:auto;contain-intrinsic-size:110px 170px}
.thumb img{width:100%;display:block;background:#fff;border:1px solid var(--_line);border-radius:4px}
.thumb[aria-current=true] img{outline:3px solid var(--_accent);outline-offset:1px}
.row{display:flex;width:100%;text-align:left;gap:10px;padding:7px 6px;border-radius:6px;align-items:baseline}
.row:hover{background:color-mix(in srgb,var(--_text) 6%,transparent)}
.row[aria-current=true]{font-weight:600}
.row span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
.row small{color:var(--_muted);font-variant-numeric:tabular-nums}
.row mark{background:color-mix(in srgb,var(--_accent) 30%,transparent);color:inherit}
.stage{grid-area:stage;position:relative;min-width:0;min-height:0;display:grid;place-items:center;overflow:hidden;touch-action:pan-y;outline:0}
.view{position:absolute;inset:0 46px;display:grid;place-items:center}
.turn{position:absolute;top:0;bottom:0;width:42px;display:grid;place-items:center;border-radius:8px;z-index:3}
.turn:hover:not(:disabled){background:color-mix(in srgb,var(--_text) 8%,transparent)}
.turn--prev{left:0}.turn--next{right:0}
.state{display:grid;gap:12px;justify-items:center;text-align:center;padding:20px}
.button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border-radius:8px;background:var(--_accent);color:var(--_on-accent);font-weight:600;text-decoration:none}
.button--quiet{background:none;color:inherit;border:1px solid var(--_line)}
.book{position:relative;box-shadow:none}
.sheet{background:#fff;overflow:hidden;position:relative}
.sheet__box{position:absolute;inset:0;margin:auto}
.sheet img{color:transparent;position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}
.overlay{position:absolute;inset:0;pointer-events:none}
.mark{position:absolute;border-radius:3px;pointer-events:auto;cursor:pointer;transition:box-shadow .12s,background-color .12s;box-shadow:0 0 0 1px color-mix(in srgb,var(--_accent) 35%,transparent)}
.mark:hover,.mark--hot,.mark--target,.mark:focus-visible{box-shadow:0 0 0 2px var(--_accent);background:color-mix(in srgb,var(--_accent) 16%,transparent)}
.mark--unknown{box-shadow:0 0 0 2px #d1242f;background:rgba(209,36,47,.12)}
.hit{position:absolute;background:rgba(255,213,0,.45);mix-blend-mode:multiply;border-radius:2px}
.hit--active{background:rgba(255,140,0,.6)}
.desk{position:absolute;inset:0;overflow:auto;display:flex;outline:0;touch-action:pan-y}
.desk--zoomed{touch-action:pan-x pan-y;overscroll-behavior:contain}
.desk__row{display:flex;margin:auto;position:relative;flex:none}
.desk .sheet{flex:none}
.desk--panning,.desk--panning *{cursor:grabbing!important}
.text{position:absolute;inset:0;overflow:hidden;line-height:1}
.text span{position:absolute;color:transparent;white-space:pre;cursor:text;user-select:text;-webkit-user-select:text}
.text ::selection{background:color-mix(in srgb,var(--_accent) 40%,transparent);color:transparent}
.sheet__box--draw{cursor:crosshair;touch-action:none}
.draft{position:absolute;border:2px solid var(--_accent);background:color-mix(in srgb,var(--_accent) 16%,transparent);pointer-events:none}
.list__head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 8px 8px 14px;border-bottom:1px solid var(--_line);flex:none}
.list__head h2{font-size:14px;font-weight:600}
.family{font-size:12px;font-weight:600;color:var(--_muted);padding:12px 4px 4px}
.family:first-child{padding-top:0}
.article{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px;border-radius:8px;border:1px solid transparent}
.article:hover,.article--hot{border-color:var(--_accent)}
.article__image{width:48px;height:48px;object-fit:contain;background:#fff;border-radius:6px}
.article__image--none{display:grid;place-items:center;color:var(--_muted);background:color-mix(in srgb,var(--_text) 6%,transparent)}
.article__text{display:grid;text-align:left;min-width:0}
.article__text strong{font-weight:500;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.article__text small{color:var(--_muted)}
.available{color:#1a7f37}
.pop{position:absolute;z-index:6;width:280px;max-width:calc(100% - 16px);background:var(--_surface);border-radius:var(--_radius);box-shadow:0 8px 30px rgba(0,0,0,.22);padding:14px;display:grid;gap:10px}
.pop__head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:start}
.pop__price{font-size:16px;font-weight:600}
.pop__actions{display:flex;gap:8px;flex-wrap:wrap}
.pop__actions .button{flex:1 1 auto}
.quantity{width:64px;height:36px;text-align:center;border:1px solid var(--_line);border-radius:8px;background:none}
.toast{position:absolute;bottom:18px;left:50%;transform:translateX(-50%);z-index:7;background:var(--_text);color:var(--_surface);padding:8px 14px;border-radius:8px}
.reopen{position:absolute;right:50px;bottom:10px;z-index:4;box-shadow:0 2px 10px rgba(0,0,0,.18)}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.stf__parent{position:relative;display:block;transform:translateZ(0);touch-action:pan-y}
.stf__wrapper{position:relative;width:100%;height:100%}
.stf__block{position:absolute;inset:0;width:100%;height:100%;perspective:2000px}
.stf__item{display:none;position:absolute;transform-style:preserve-3d}
.stf__outerShadow,.stf__innerShadow,.stf__hardShadow,.stf__hardInnerShadow{position:absolute;left:0;top:0}
@container (max-width:1000px){.wide{display:none!important}}
@container (max-width:760px){
  .root{padding:0;gap:0;border-radius:0}
  .bar{border-radius:0;gap:0;padding:4px}
  .bar .medium{display:none}
  .query{flex:1 1 90px}
  .view{inset:8px}
  .turn{display:none}
  .side,.list{position:absolute;z-index:5;left:0;right:0;bottom:0;width:auto;height:62%;border-radius:var(--_radius) var(--_radius) 0 0;box-shadow:0 -6px 30px rgba(0,0,0,.25)}
  .reopen{right:10px}
  .thumbs{grid-template-columns:repeat(3,1fr)}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`
