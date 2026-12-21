// 工作台类型模块：定义页面作用域、页面标识以及文件夹弹窗状态。
import type { Folder } from '@/api/invoices'

export type WorkspaceScope = 'all' | 'unlinked' | 'linked' | 'folder'

export type WorkspacePageId =
  | 'all_invoice'
  | 'unlinked'
  | 'linked'
  | 'reimburse'
  | 'projectShare'
  | 'verify'
  | 'mail'
  | 'trash'
  | 'imports'
  | 'personal'
  | 'home'

export interface FolderDialogState {
  open: boolean
  mode: 'form' | 'settings'
  folder: Folder | null
}