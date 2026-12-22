// 积分接口：余额查询、流水明细、模拟充值与积分兑换人民币。
export type PointsType =
  | 'RECHARGE'
  | 'REDEEM'
  | 'SHARE'
  | 'SHARE_REFUND'
  | 'ADJUST'
  | 'USE_SHARE'
  | 'SHARE_EARN'
  | 'PLATFORM'

export interface PointsRecord {
  id: number
  delta: number
  balance_after: number
  type: PointsType
  note: string
  created_at: string
}

export interface PointsBalance {
  balance: number
  rate: number
  money: number
}

export interface PointsRecords {
  records: PointsRecord[]
  total: number
  page: number
  per_page: number
}

export interface PointsMutation {
  balance: number
  points: number
  money: number
}

async function read<T>(response: Response): Promise<T> {
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('服务器返回了无法识别的响应，请检查积分接口')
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

async function send<T>(url: string, method: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
  return read<T>(response)
}

export const pointsApi = {
  balance: async () => read<PointsBalance>(await fetch('/api/user/points')),
  records: async (page = 1, perPage = 20) =>
    read<PointsRecords>(await fetch(`/api/user/points/records?page=${page}&per_page=${perPage}`)),
  recharge: (points: number) => send<PointsMutation>('/api/user/points/recharge', 'POST', { points }),
  redeem: (points: number) => send<PointsMutation>('/api/user/points/redeem', 'POST', { points }),
}
