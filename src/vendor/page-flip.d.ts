export class PageFlip {
  constructor(element: HTMLElement, settings: Record<string, unknown>)
  loadFromHTML(pages: HTMLElement[]): void
  on(event: string, handler: (event: { data: number | string }) => void): void
  getCurrentPageIndex(): number
  flipNext(corner?: 'top' | 'bottom'): void
  flipPrev(corner?: 'top' | 'bottom'): void
  turnToPage(page: number): void
  settle(): void
  update(): void
  destroy(): void
}
