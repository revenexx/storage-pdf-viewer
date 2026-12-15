declare module 'page-flip/dist/js/page-flip.module.js' {
  export class PageFlip {
    constructor(element: HTMLElement, settings: Record<string, unknown>)
    loadFromHTML(pages: HTMLElement[]): void
    on(event: string, handler: (event: { data: number | string }) => void): void
    getCurrentPageIndex(): number
    flip(page: number, corner?: 'top' | 'bottom'): void
    flipNext(corner?: 'top' | 'bottom'): void
    flipPrev(corner?: 'top' | 'bottom'): void
    turnToPage(page: number): void
    update(): void
    destroy(): void
  }
}
