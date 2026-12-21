// 上传弹窗类型模块：定义上传队列、核对弹窗、历史记录以及组件属性和事件结构。
import type {
  InvoiceCategory,
  RecognizedInvoice,
  UserInvoice,
} from '@/api/invoices'

export type UploadStatus = 'waiting' | 'recognizing' | 'success' | 'error'
export type UploadPhase = 'empty' | 'files' | 'recognizing' | 'done'
export type UploadTab = 'files' | 'failed'
export type PreviewKind = 'pdf' | 'image' | 'other'

export interface UploadItem {
  id: string
  file: File
  status: UploadStatus
  recognition: RecognizedInvoice | null
  error: string
}

export interface ReviewItem {
  file: File
  recognition: RecognizedInvoice | null
}

export interface ReviewState {
  file: File
  url: string
  items: ReviewItem[]
  index: number
  recognition: RecognizedInvoice | null
  recognitionError: string
  outdatedServer: boolean
  previewKind: PreviewKind
}

export interface SavedHistoryItem {
  id: string
  name: string
  seller: string
  amount: number
  invoice_date: string
  buyer: string
  goods: string
  status: 'success'
}

export interface UploadProps {
  invoices: UserInvoice[]
  categories: InvoiceCategory[]
}

export interface UploadEmitFn {
  (event: 'saved', invoice: UserInvoice): void
  (event: 'completed'): void
  (event: 'toast', message: string): void
}