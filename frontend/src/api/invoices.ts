export interface InvoiceFields {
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
  average_confidence: number
}

export interface UserInvoice {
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
  status: 'unlinked' | 'linked'
  is_shared: boolean
}

async function readResponse<T>(response: Response): Promise<T> {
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

export const invoiceApi = {
  async recognize(file: File): Promise<RecognizedInvoice> {
    const body = new FormData()
    body.append('file', file, file.name)

    const response = await fetch('/api/invoices/recognize', {
      method: 'POST',
      body,
      credentials: 'same-origin',
    })
    return readResponse<RecognizedInvoice>(response)
  },

  async save(file: File, fields: InvoiceFields): Promise<{ invoice: UserInvoice }> {
    const body = new FormData()
    body.append('file', file, file.name)
    body.append('invoice_date', fields.invoice_date)
    body.append('amount', fields.amount)
    body.append('seller', fields.seller)
    body.append('buyer', fields.buyer)
    body.append('goods', fields.goods)
    body.append('category', fields.category)

    const response = await fetch('/api/user/invoices', {
      method: 'POST',
      body,
      credentials: 'same-origin',
    })
    return readResponse<{ invoice: UserInvoice }>(response)
  },

  async list(): Promise<{ invoices: UserInvoice[] }> {
    const response = await fetch('/api/user/invoices', {
      method: 'GET',
      credentials: 'same-origin',
    })
    return readResponse<{ invoices: UserInvoice[] }>(response)
  },

  async share(invoiceId: string): Promise<{ invoice_id: string; is_shared: boolean; already_shared: boolean }> {
    const response = await fetch(`/api/user/invoices/${encodeURIComponent(invoiceId)}/share`, {
      method: 'POST',
      credentials: 'same-origin',
    })
    return readResponse<{ invoice_id: string; is_shared: boolean; already_shared: boolean }>(response)
  },
}
