// 工作台图标：统一从旧版 workspace.js 迁移到 TypeScript 模块，避免在模板里重复写 SVG 路径。

export const actionIconPaths: Record<string, string> = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  sort: '<path d="M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3"/>',
  filter: '<path d="M4 5h16l-6.5 7.5V19l-5-2v-4.5L4 5Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  invoices: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h5M9 12h7M9 16h7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  shield: '<path d="M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m9 12 2 2 4-5"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  toolbox: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v2h4v-2"/>',
  link: '<path d="M9 15 7 17a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 2 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0m-5-5h10"/>',
  report: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h4"/>',
};

export function actionIconSvg(name: string): string {
  const path = actionIconPaths[name] ?? actionIconPaths.invoices ?? ''
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`
}

export const navIconPaths: Record<string, string> = {
  home:
    '<path d="M3.5 10.7 12 4l8.5 6.7"/><path d="M5.7 9.5V20h12.6V9.5"/><path d="M10 20v-5.2h4V20"/>',
  folder:
    '<path d="M3.4 7.5A2.1 2.1 0 0 1 5.5 5.4h3.6c.6 0 1.2.3 1.6.7l1.4 1.6h6.4a2.1 2.1 0 0 1 2.1 2.1v7.7a2.1 2.1 0 0 1-2.1 2.1H5.5a2.1 2.1 0 0 1-2.1-2.1z" fill="currentColor" fill-opacity=".14"/><path d="M3.4 10.4h17.2"/>',
  all:
    '<path d="M3.4 7.5A2.1 2.1 0 0 1 5.5 5.4h3.6c.6 0 1.2.3 1.6.7l1.4 1.6h6.4a2.1 2.1 0 0 1 2.1 2.1v7.7a2.1 2.1 0 0 1-2.1 2.1H5.5a2.1 2.1 0 0 1-2.1-2.1z" fill="currentColor" fill-opacity=".14"/><path d="M3.4 10.4h17.2"/>',
  claim:
    '<path d="M5.8 5.6A1.8 1.8 0 0 1 7.6 3.8h8.8a1.8 1.8 0 0 1 1.8 1.8v12.5l-2.1 1.5-2-1.5-2.1 1.5-2.1-1.5-2 1.5-2.1-1.5z" fill="currentColor" fill-opacity=".14"/><path d="M9 8.4h6M9 11.9h4.4"/>',
  pending:
    '<circle cx="12" cy="12" r="8.3" fill="currentColor" fill-opacity=".14"/><path d="M12 7.2v5l3.2 1.9"/>',
  linked:
    '<circle cx="12" cy="12" r="8.3" fill="currentColor" fill-opacity=".14"/><path d="m8.2 12.1 2.5 2.5 5.1-5.3"/>',
  projectShare:
    '<circle cx="9.2" cy="8.1" r="3.2" fill="currentColor" fill-opacity=".14"/><path d="M3.4 19.2c.5-3.1 2.8-5 5.8-5s5.3 1.9 5.8 5"/><path d="M15.4 5.2a2.9 2.9 0 0 1 0 5.7"/><path d="M17 14.2c2 .6 3.3 2.1 3.8 4.2"/>',
  personalShare:
    '<circle cx="9.6" cy="8.1" r="3.2" fill="currentColor" fill-opacity=".14"/><path d="M3.6 19.2c.5-3.1 2.8-5 6-5 1.4 0 2.7.3 3.7.9"/><path d="M15.8 15.2h4.4m-1.8-1.8 1.8 1.8-1.8 1.8"/>',
  tools:
    '<rect x="4" y="4.2" width="16" height="15.6" rx="2.6" fill="currentColor" fill-opacity=".14"/><path d="M8.2 9.2h7.6M8.2 12.4h7.6M8.2 15.6h4.6"/>',
  verify:
    '<path d="M12 3.1 19.2 5.8v5.4c0 4.7-2.9 7.9-7.2 9.7-4.3-1.8-7.2-5-7.2-9.7V5.8z" fill="currentColor" fill-opacity=".14"/><path d="m8.9 11.7 2.2 2.2 4.1-4.5"/>',
  mail:
    '<rect x="3" y="5.4" width="18" height="13.2" rx="2.6" fill="currentColor" fill-opacity=".14"/><path d="m4.8 8.5 6.2 4.5a1.7 1.7 0 0 0 2 0l6.2-4.5"/>',
  trash:
    '<path d="M4.6 7h14.8"/><path d="M9.6 7V5.4a1.4 1.4 0 0 1 1.4-1.4h2a1.4 1.4 0 0 1 1.4 1.4V7"/><path d="M6.6 7.2 7.3 18a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.7-10.8z" fill="currentColor" fill-opacity=".14"/><path d="M10.3 10.9v5M13.7 10.9v5"/>',
  history:
    '<circle cx="12" cy="12" r="7.9" fill="currentColor" fill-opacity=".12" stroke="none"/><path d="M4.1 12a7.9 7.9 0 1 0 2.3-5.6L4.1 8.6"/><path d="M4.1 4.8v3.8h3.8"/><path d="M12 7.8v4.4l3 1.8"/>',
};

export function navIconSvg(name: string): string {
  const path = navIconPaths[name] ?? navIconPaths.all ?? ''
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`
}

export const folderIcons: Record<string, string> = {
  folder: '<path d="M3 6h7l2.5 3H21v10H3z"/><path d="M3 9h18"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bag: '<rect x="4" y="8" width="16" height="13" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  stamp: '<path d="M10 4a2 2 0 1 1 4 0v5l2 3H8l2-3z"/><path d="M5 14h14v6H5zM3 22h18"/>',
  printer: '<path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3"/><path d="M7 14h10v7H7zM18 11h.01"/>',
  wrench: '<path d="M14 6a6 6 0 0 0-7.5 7.5L3 17a2.1 2.1 0 0 0 3 3l3.5-3.5A6 6 0 0 0 17 9l-4 4-3-3z"/>',
  plane: '<path d="m3 14 8-2V4a2 2 0 0 1 4 0v8l6 2v2l-6-1v4l2 2v1l-4-1-4 1v-1l2-2v-4l-8 1z"/>',
  coffee: '<path d="M4 9h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h2a2 2 0 0 1 0 5h-2M7 3v3m4-3v3m4-3v3"/>',
  phone: '<path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3a2 2 0 0 1-2 2C10 19 5 14 4 5a2 2 0 0 1 3-2z"/>',
  bed: '<path d="M3 20V5m0 11h18v4M3 12h5a3 3 0 0 1 3 3v1m0-4h6a4 4 0 0 1 4 4M7 12V8h4a3 3 0 0 1 3 3v1"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M8 21h8m-4-4v4"/>',
  gift: '<path d="M3 10h18v11H3zM2 7h20v3H2zM12 7v14"/><path d="M12 7H7a2 2 0 1 1 2-2c0 1 1 2 3 2zm0 0h5a2 2 0 1 0-2-2c0 1-1 2-3 2z"/>',
  bedside: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/>',
  book: '<path d="M4 5a3 3 0 0 1 3-3h13v18H7a3 3 0 0 0-3 3z"/><path d="M4 5v18M8 6h8M8 10h8"/>',
  car: '<path d="m4 12 2-5h12l2 5 2 2v5h-2v-2H4v2H2v-5z"/><circle cx="6" cy="15" r="1"/><circle cx="18" cy="15" r="1"/><path d="M7 7l1-3h8l1 3"/>',
  heart: '<path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8z"/>',
};

export const folderIconOptions = [
  'folder',
  'receipt',
  'bag',
  'stamp',
  'printer',
  'wrench',
  'plane',
  'coffee',
  'phone',
  'bed',
  'monitor',
  'gift',
] as const;

export function folderIconSvg(name: string | undefined): string {
  const key = name && folderIcons[name] ? name : 'folder'
  return `<svg class="folder-glyph folder-glyph-${key}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${folderIcons[key] ?? ''}</svg>`
}