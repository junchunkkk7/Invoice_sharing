// 管理后台类型模块：定义侧边栏分区、审批状态、业务记录和确认弹窗的数据结构。
export type SectionId = 'dashboard' | 'applications' | 'users' | 'invoices' | 'recharges' | 'ledger' | 'logs'
export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type UserStatus = 'ACTIVE' | 'DISABLED' | 'PENDING'
export type InvoiceStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'USED' | 'REMOVED'
export type PointsType =
  | 'RECHARGE'
  | 'REDEEM'
  | 'SHARE'
  | 'SHARE_REFUND'
  | 'ADJUST'
  | 'USE_SHARE'
  | 'SHARE_EARN'
  | 'PLATFORM'
export type StatusTab = 'ALL' | ApplicationStatus

export interface AccountApplication {
  id: number
  name: string
  username: string
  reason: string
  submittedAt: string
  status: ApplicationStatus
  reviewedBy?: string
  reviewedAt?: string
  rejectReason?: string
}

export interface AdminUser {
  id: number
  name: string
  username: string
  status: UserStatus
  invoices: number
  createdAt: string
}

export interface AdminInvoice {
  id: number
  code: string
  title: string
  seller: string
  amount: number
  uploader: string
  submittedAt: string
  status: InvoiceStatus
}

export interface RechargeRecord {
  id: number
  user: string
  username: string
  points: number
  money: number
  note: string
  createdAt: string
}

export interface LedgerEntry {
  id: number
  user: string
  username: string
  delta: number
  balanceAfter: number
  type: PointsType
  note: string
  createdAt: string
}

export interface AuditLog {
  id: number
  time: string
  operator: string
  action: string
  target: string
  detail: string
}

export interface DialogState {
  title: string
  lead?: string
  message: string
  confirmText: string
  tone: 'primary' | 'danger'
  needReason?: boolean
  reasonLabel?: string
  reasonPlaceholder?: string
  showAmount?: boolean
  amountLabel?: string
  amountPlaceholder?: string
  onConfirm: (reason: string, amount?: string) => void
}

export interface CurrentAdminPayload {
  id?: number
  username?: string
  admin?: { id?: number; username?: string; display_name?: string; account_status?: string }
}

export interface SectionMeta {
  title: string
  desc: string
}

export interface NavItem {
  id: SectionId
  label: string
  icon: string
}