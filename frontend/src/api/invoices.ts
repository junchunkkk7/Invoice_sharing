export interface InvoiceItem {
  name: string
  spec?: string
  unit?: string
  quantity?: string
  unit_price?: string
  amount?: string
  tax_rate?: string
  tax_amount?: string
}

export interface Folder { id: string; name: string; icon: string }
export interface InvoiceCategory { id: string | null; name: string; rule: string; system: boolean }
export interface Attachment { id: string; name: string; url: string }

export interface InvoiceMetadata {
  invoice_number: string
  invoice_type: string
  title: string
  seller_tax_id: string
  issuer: string
  pre_tax_amount: string
  tax_amount: string
  note: string
  items: InvoiceItem[]
}

export interface InvoiceFields extends InvoiceMetadata {
  invoice_date: string
  amount: string
  seller: string
  buyer: string
  goods: string
  category: string
}

export interface RecognizedInvoice {
  fields: InvoiceFields
  raw_text: string
  line_count: number
  average_confidence: number | null
}

export interface UserInvoice extends InvoiceMetadata {
  ocr_preview_fields?: string[]
  folder: string
  claimId: string | null
  claim_name: string | null
  claimed_at: string
  linked_at?: string
  claim_seq?: number
  id: string
  name: string
  date: string
  amount: number
  seller: string
  buyer: string
  goods: string
  category: string
  file_url: string
  mime_type: string
  file_size_bytes: number
  uploaded_at: string
  deleted_at?: string | null
  status: 'unlinked' | 'linked'
  is_shared: boolean
  source_shared_by: string | null
}

export type ShareScope = 'selected' | 'all'
export type VerificationResult = 'matched' | 'mismatch' | 'not_found'
export interface VerificationForm {
  invoice_number: string
  invoice_code?: string
  invoice_date: string
  amount?: string
  check_code?: string
}
export interface VerificationRecord {
  id: string
  invoice_number: string
  invoice_code: string
  invoice_date: string
  amount: number | null
  result: VerificationResult
  issues: string[]
  created_at: string
}
export interface VerificationResponse {
  mode: 'local'
  id: string
  result: VerificationResult
  issues: string[]
}
export type RenameTemplate = 'date_seller_amount' | 'seller_date_amount' | 'number_seller' | 'category_date_amount'
export interface Recipient { id: number; username: string }
export interface ClaimDetail { id: string; name: string; created_at: string; updated_at?: string }
export interface SharedInvoice extends Pick<UserInvoice, 'id' | 'name' | 'file_url' | 'mime_type' | 'date'
  | 'amount' | 'seller' | 'buyer' | 'category' | 'goods' | 'invoice_number' | 'uploaded_at'> {
  scope: ShareScope
  uploaded_by: string
  is_mine: boolean
  saved: boolean
  recipients: string[]
  review_status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'USED' | 'REMOVED'
  used_by_user_id?: number | null
}

async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 413) throw new Error('单个文件不能超过 10 MB')
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('服务器返回了无法识别的响应，请检查 Flask 接口')
  }

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload !== null && 'error' in payload
        ? String(payload.error)
        : `请求失败（HTTP ${response.status}）`
    throw new Error(message)
  }

  return payload as T
}

const base = '/api/user/invoices'

function filenameFromDisposition(disposition: string, fallback: string) {
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8) {
    try {
      return decodeURIComponent((utf8[1] ?? '').trim())
    } catch {
      // 非标准编码时继续尝试普通 filename
    }
  }
  const plain = disposition.match(/filename="?([^";]+)"?/i)
  return plain ? (plain[1] ?? fallback).trim() : fallback
}

async function downloadFromPost(url: string, ids: string[], fallback: string, extra: Record<string, unknown> = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, ...extra }),
  })
  if (!response.ok) await readResponse<never>(response)
  const blob = await response.blob()
  const name = filenameFromDisposition(response.headers.get('Content-Disposition') || '', fallback)
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
  return name
}

async function send<T>(url: string, method: string, data?: unknown) {
  const form = data instanceof FormData
  const response = await fetch(url, {
    method,
    headers: form ? {} : { 'Content-Type': 'application/json' },
    body: form ? data : JSON.stringify(data),
  })
  return readResponse<T>(response)
}

export const invoiceApi = {
  async recognize(file: File, signal?: AbortSignal): Promise<RecognizedInvoice> {
    const body = new FormData()
    body.append('file', file, file.name)

    const response = await fetch('/api/invoices/recognize', {
      method: 'POST',
      body,
      signal,
      credentials: 'same-origin',
    })
    return readResponse<RecognizedInvoice>(response)
  },

  async save(file: File, fields: InvoiceFields): Promise<{ invoice: UserInvoice }> {
    const body = new FormData()
    body.append('file', file, file.name)
    for (const [key, value] of Object.entries(fields)) {
      if (value != null) body.append(key, Array.isArray(value) ? JSON.stringify(value) : String(value))
    }
    return send(base, 'POST', body)
  },

  async list(params: Record<string, string> = {}, signal?: AbortSignal) {
    const query = new URLSearchParams(params)
    const response = await fetch(query.size ? `${base}?${query}` : base, { signal })
    return readResponse<{ invoices: UserInvoice[]; folders?: Folder[]; trash?: UserInvoice[] }>(response)
  },

  async detail(id: string) {
    return readResponse<{ invoice: UserInvoice; attachments: Attachment[] }>(await fetch(`${base}/${id}`))
  },
  update: (id: string, data: Partial<InvoiceFields>) =>
    send<{ invoice: UserInvoice }>(`${base}/${id}`, 'PATCH', data),
  verify: (id: string) => send<{ issues: string[] }>(`${base}/${id}/verify`, 'POST'),
  verifyLookup: (data: VerificationForm) => send<VerificationResponse>(base + '/verifications', 'POST', data),
  verifyRecords: () => send<{ records: VerificationRecord[] }>(base + '/verifications', 'GET'),
  remove: (id: string) => send(`${base}/${id}`, 'DELETE'),
  restore: (id: string) => send(`${base}/${id}/restore`, 'POST'),
  restoreMany: (ids: string[]) => send<{ restored: number; ids: string[] }>(base + '/restore', 'POST', { ids }),
  purge: (ids: string[]) => send<{ purged: number; ids: string[] }>(base + '/purge', 'POST', { ids }),
  emptyTrash: () => send<{ purged: number }>(base + '/trash/empty', 'POST'),
  move: (ids: string[], folder_id: string) => send(base + '/move', 'POST', { ids, folder_id }),
  claim: (ids: string[], name: string) => send('/api/user/claims', 'POST', { ids, name }),
  claimDetail: (id: string) =>
    send<{ claim: ClaimDetail & { invoices: UserInvoice[] } }>(`/api/user/claims/${id}`, 'GET'),
  renameClaim: (id: string, name: string) =>
    send<{ claim: ClaimDetail }>(`/api/user/claims/${id}`, 'PATCH', { name }),
  deleteClaim: (id: string) =>
    send<{ deleted: boolean; id: string; name: string; unlinked: number }>(`/api/user/claims/${id}`, 'DELETE'),
  appendClaim: (id: string, ids: string[]) =>
    send<{ added: number }>(`/api/user/claims/${id}/invoices`, 'POST', { ids }),
  removeClaimInvoice: (id: string, invoiceId: string) =>
    send<{ removed: string }>(`/api/user/claims/${id}/invoices/${invoiceId}`, 'DELETE'),
  exportClaimStats: (id: string, order: 'asc' | 'desc', fallback: string) =>
    downloadFromPost(`/api/user/claims/${id}/export`, [], fallback, { order }),
  mergeClaimPrint: (id: string, order: 'asc' | 'desc', fallback: string) =>
    downloadFromPost(`/api/user/claims/${id}/merge`, [], fallback, { order }),
  batchCategory: (ids: string[], category: string) =>
    send<{ updated: number }>(base + '/category', 'POST', { ids, category }),
  batchDelete: (ids: string[]) => send<{ deleted: number }>(base + '/delete', 'POST', { ids }),
  batchRename: (ids: string[], template: RenameTemplate) =>
    send<{ updated: number; renamed: { id: string; name: string }[] }>(base + '/rename', 'POST', { ids, template }),
  exportExcel: (ids: string[]) => downloadFromPost(base + '/export', ids, '发票导出.xlsx'),
  mergePdf: (ids: string[]) => downloadFromPost(base + '/merge', ids, '合并发票.pdf'),
  saveFolder: (name: string, icon = 'folder', id?: string) =>
    send<{ folder: Folder }>(id ? `/api/user/folders/${id}` : '/api/user/folders', id ? 'PATCH' : 'POST', { name, icon }),
  deleteFolder: (id: string) => send(`/api/user/folders/${id}`, 'DELETE'),
  categories: () => send<{ categories: InvoiceCategory[] }>('/api/user/categories', 'GET'),
  saveCategory: (name: string, rule: string, id?: string) =>
    send<{ category: InvoiceCategory }>(id ? `/api/user/categories/${id}` : '/api/user/categories',
      id ? 'PATCH' : 'POST', { name, rule }),
  deleteCategory: (id: string) => send(`/api/user/categories/${id}`, 'DELETE'),
  deduplicate: () => send<{ removed: number }>(`${base}/deduplicate`, 'POST'),
  attach(id: string, file: File) {
    const body = new FormData()
    body.append('file', file, file.name)
    return send<{ attachments: Attachment[] }>(`${base}/${id}/attachments`, 'POST', body)
  },

  share: (ids: string[], scope: ShareScope, recipient_ids: number[]) =>
    send<{ ids: string[] }>(base + '/share', 'POST', { ids, scope, recipient_ids }),
  async recipients(q: string, signal: AbortSignal) {
    return readResponse<{ users: Recipient[] }>(
      await fetch('/api/invoices/recipients?' + new URLSearchParams({ q }), { signal }))
  },
  async shared(signal: AbortSignal) {
    return readResponse<{ invoices: SharedInvoice[] }>(await fetch('/api/invoices', { signal }))
  },
  saveShared: (id: string) => send<{ invoice_id: string }>(`/api/invoices/${id}/save`, 'POST'),
  resubmit: (id: string) => send<{ resubmitted: boolean }>(`/api/invoices/${id}/resubmit`, 'POST'),
  revoke: (id: string) => send(`/api/invoices/${id}`, 'DELETE'),
  async archive(ids: string[]) {
    const response = await fetch('/api/invoices/archive', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
    })
    if (!response.ok) return readResponse<never>(response)
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = '共享发票.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  },
}
