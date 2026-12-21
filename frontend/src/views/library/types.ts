// 发票库类型模块：定义父页面传入的工作区上下文、属性和事件。
import type { Folder, UserInvoice } from '@/api/invoices'

export interface Workspace {
  invoices: UserInvoice[]
  folders: Folder[]
  activeScope: string
  activeFolder: string
  error: string
  select: (ids: string[]) => void
  refresh: () => Promise<void>
  claim: () => void
  upload: () => void
  toast: (message: string) => void
}

export interface LibraryProps {
  categories: { name: string }[]
}

export interface LibraryEmitFn {
  (event: 'share', rows: UserInvoice[]): void
  (event: 'manageCategories'): void
}