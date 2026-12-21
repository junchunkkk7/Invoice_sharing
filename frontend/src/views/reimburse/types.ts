// 报销单页面类型模块：定义报销单分组、详情分类统计、组件属性和事件类型。
import type { UserInvoice } from '@/api/invoices'

export interface Claim {
  id: string
  name: string
  created: string
  items: UserInvoice[]
}

export interface ClaimGroup {
  label: string
  claims: Claim[]
}

export interface DetailGroup {
  name: string
  rows: UserInvoice[]
  cents: number
}

export interface ReimburseProps {
  invoices: UserInvoice[]
  active: boolean
  selectedIds: string[]
}

export interface ReimburseEmitFn {
  (event: 'created', name: string): void
  (event: 'changed'): void
  (event: 'toast', message: string): void
}