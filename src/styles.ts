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
.list__head{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 14px;border-bottom:1px solid var(--_line);flex:none}
.list__title{flex:1;display:flex;align-items:center;gap:8px;min-width:0}
.list__head h2{font-size:14px;font-weight:600}
.count{min-width:22px;height:20px;padding:0 6px;display:inline-grid;place-items:center;border-radius:10px;font-size:12px;font-weight:600;background:color-mix(in srgb,var(--_accent) 18%,transparent)}
.segs{display:flex;padding:2px;border-radius:9px;background:color-mix(in srgb,var(--_text) 7%,transparent)}
.seg{width:30px;height:28px;display:grid;place-items:center;border-radius:7px;color:var(--_muted)}
.seg svg{width:18px;height:18px}
.seg[aria-pressed=true]{background:var(--_surface);color:var(--_text);box-shadow:0 1px 3px rgba(0,0,0,.15)}
.list__tools{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px 0;flex:none}
.pill{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:16px;border:1px solid var(--_line)}
.list__actions{display:contents}
.pill svg{width:16px;height:16px}
.pill[aria-pressed=true] svg{fill:currentColor}
.button--small{min-height:32px;padding:0 12px}
.button--small svg{width:16px;height:16px}
.page-group+.page-group{margin-top:14px}
.page-group__head{display:flex;justify-content:space-between;align-items:baseline;padding:2px 4px 6px;font-size:12px;font-weight:600;color:var(--_muted);text-transform:uppercase;letter-spacing:.03em}
.page-group__head small{text-transform:none;letter-spacing:0;font-weight:400}
.family-group summary{display:flex;align-items:center;gap:8px;padding:8px 4px;cursor:pointer;list-style:none}
.family-group summary::-webkit-details-marker{display:none}
.family-group summary svg{width:16px;height:16px;color:var(--_muted);transform:rotate(90deg);transition:transform .15s}
.family-group:not([open]) summary svg{transform:none}
.family{flex:1;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.02em}
.article{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:8px;border-radius:8px;border:1px solid transparent;break-inside:avoid}
.article:hover,.article--hot{border-color:var(--_accent)}
.article__image{width:48px;height:48px;object-fit:contain;background:#fff;border-radius:6px;align-self:start}
.article__image--none{display:grid;place-items:center;color:var(--_muted);background:color-mix(in srgb,var(--_text) 6%,transparent)}
.article__text{display:grid;text-align:left;min-width:0}
.article__text strong{font-weight:500;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.article__text small{color:var(--_muted)}
.article .article__text small{order:-1;color:var(--_text);font-weight:600;font-variant-numeric:tabular-nums}
.article .article__text strong{font-weight:400;color:var(--_muted)}
.article__price{font-size:12px;color:var(--_muted);text-align:right;align-self:start}
.article__buy{grid-column:2 / -1;display:flex;justify-content:flex-end;gap:6px}
.article__buy .quantity{height:32px;width:56px}
.article__action{width:32px;height:32px;color:var(--_muted)}
.article__action:hover{color:var(--_text)}
.article__action svg{width:18px;height:18px}
.available{color:#1a7f37}
.pop{position:absolute;z-index:6;width:340px;max-width:calc(100% - 16px);background:var(--_surface);border-radius:var(--_radius);box-shadow:0 8px 30px rgba(0,0,0,.22);padding:14px;display:grid;gap:10px}
.pop__head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:start}
.pop__head small{color:var(--_muted);font-size:12px}
.pop__head strong{font-size:15px;font-weight:600}
.pop__price{font-size:16px;font-weight:600}
.pop__menu{display:grid;gap:2px;border-top:1px solid var(--_line);padding-top:8px}
.pop__item{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:6px 10px;border-radius:8px;text-align:left}
button.pop__item:hover{background:color-mix(in srgb,var(--_text) 6%,transparent)}
.pop__item>span{flex:1;display:grid;min-width:0}
.pop__item strong{font-weight:500}
.pop__item small{color:var(--_muted);font-size:12px}
.pop__item--main{background:color-mix(in srgb,var(--_accent) 14%,transparent)}
.pop__item--main:hover{background:color-mix(in srgb,var(--_accent) 22%,transparent)!important}
.pop__item--cart .quantity{width:56px}
.quantity{width:64px;height:36px;text-align:center;border:1px solid var(--_line);border-radius:8px;background:none}
.toast{position:absolute;bottom:18px;left:50%;transform:translateX(-50%);z-index:7;background:var(--_text);color:var(--_surface);padding:8px 14px;border-radius:8px}
.reopen{position:absolute;right:50px;bottom:10px;z-index:4;box-shadow:0 2px 10px rgba(0,0,0,.18)}
.root--bottom{grid-template:"bar bar" auto "side stage" minmax(0,1fr) "side list" minmax(160px,36%) / auto minmax(0,1fr)}
.root--bottom .list{width:auto}
.root--bottom .rows{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:2px 12px}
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
  .root--bottom{grid-template:"bar bar bar" auto "side stage list" minmax(0,1fr) / auto minmax(0,1fr) auto}
  .root--bottom .rows{display:block}
  .side,.list{position:absolute;z-index:5;left:0;right:0;bottom:0;width:auto;height:62%;border-radius:var(--_radius) var(--_radius) 0 0;box-shadow:0 -6px 30px rgba(0,0,0,.25)}
  .reopen{right:10px}
  .thumbs{grid-template-columns:repeat(3,1fr)}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`
