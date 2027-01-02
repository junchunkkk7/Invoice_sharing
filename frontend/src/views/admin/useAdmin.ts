// 管理后台状态模块：通过 /api/admin/* 接口读取真实数据库快照，并提交审批/启停/审核等操作。
import { computed, nextTick, ref } from 'vue'

import router from '@/router'
import { rmb, sectionPaths } from './data'
import type {
  AccountApplication,
  AdminInvoice,
  AdminUser,
  AuditLog,
  CurrentAdminPayload,
  DialogState,
  LedgerEntry,
  RechargeRecord,
  SectionId,
} from './types'

// 后端 /api/admin/overview 返回的完整快照结构
interface AdminSnapshot {
  applications: AccountApplication[]
  users: AdminUser[]
  invoices: AdminInvoice[]
  recharges: RechargeRecord[]
  ledger: LedgerEntry[]
  logs: AuditLog[]
}

interface ActionResponse {
  message?: string
  error?: string
  code?: string
  data?: AdminSnapshot
}

const me = ref<CurrentAdminPayload | null>(null)
const section = ref<SectionId>('dashboard')
const sidebarOpen = ref(false)
const refreshing = ref(false)
const loading = ref(false)
const loadError = ref('')

// 列表初始为空，所有数据都必须从后端接口加载，不再使用任何本地演示数组
const applications = ref<AccountApplication[]>([])
const users = ref<AdminUser[]>([])
const invoices = ref<AdminInvoice[]>([])
const recharges = ref<RechargeRecord[]>([])
const ledger = ref<LedgerEntry[]>([])
const logs = ref<AuditLog[]>([])

const applicationStatusMeta = {
  PENDING: { label: '待审批', tone: 'amber' },
  APPROVED: { label: '已通过', tone: 'green' },
  REJECTED: { label: '已拒绝', tone: 'red' },
}

const accountName = computed(() => me.value?.admin?.display_name || me.value?.admin?.username || me.value?.username || '管理员')

// 管理员会话失效（退出、过期或被停用）时统一回到独立的管理员登录页
function redirectToAdminLogin() {
  if (window.location.pathname !== '/admin/login') window.location.replace('/admin/login')
}
const pendingApplications = computed(() => applications.value.filter((item) => item.status === 'PENDING'))
const pendingInvoices = computed(() => invoices.value.filter((item) => item.status === 'PENDING'))

const todos = computed(() => [
  ...pendingApplications.value.map((item) => ({
    key: `app-${item.id}`,
    kind: '账号申请',
    tone: 'amber',
    title: `${item.name}（${item.username}）申请开通账号`,
    meta: item.submittedAt,
    section: 'applications' as SectionId,
  })),
  ...pendingInvoices.value.map((item) => ({
    key: `inv-${item.id}`,
    kind: '发票审核',
    tone: 'blue',
    title: `${item.title} · ${rmb.format(item.amount)}`,
    meta: `${item.uploader} 提交于 ${item.submittedAt}`,
    section: 'invoices' as SectionId,
  })),
])

const recentLogs = computed(() => logs.value.slice(0, 5))

const toastMessage = ref('')
const toastVisible = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | undefined

function toast(message: string) {
  toastMessage.value = message
  toastVisible.value = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastVisible.value = false
  }, 2400)
}

function clearAdminToast() {
  clearTimeout(toastTimer)
}

// 切换分区只负责改地址，页面内容由当前路由的 adminSection 决定，保证地址与内容始终一致。
function go(target: SectionId) {
  sidebarOpen.value = false
  if (section.value === target) return
  void router.push(sectionPaths[target])
}

/** 用后端返回的快照整体替换本地列表，保证各计数与数据库一致。 */
function applySnapshot(snapshot: AdminSnapshot) {
  applications.value = snapshot.applications ?? []
  users.value = snapshot.users ?? []
  invoices.value = snapshot.invoices ?? []
  recharges.value = snapshot.recharges ?? []
  ledger.value = snapshot.ledger ?? []
  logs.value = snapshot.logs ?? []
}

/** 读取管理后台快照；refresh 时复用 refreshing 旋转状态，首次进入用 loading。 */
async function load(showRefreshToast = false) {
  if (refreshing.value || loading.value) return
  if (showRefreshToast) refreshing.value = true
  else loading.value = true
  loadError.value = ''
  try {
    const response = await fetch('/api/admin/overview', { credentials: 'same-origin' })
    if (response.status === 401 || response.status === 403) {
      redirectToAdminLogin()
      return
    }
    const payload = (await response.json().catch(() => ({}))) as ActionResponse
    if (!response.ok) {
      throw new Error(payload.error || `加载失败（HTTP ${response.status}）`)
    }
    if (payload.data) applySnapshot(payload.data)
    if (showRefreshToast) toast('列表已刷新')
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载管理数据失败'
    if (showRefreshToast) toast(loadError.value)
  } finally {
    refreshing.value = false
    loading.value = false
  }
}

function refresh() {
  void load(true)
}

/** 提交管理操作：成功时用返回的最新快照刷新页面并提示，失败时提示后端返回的原因。 */
async function submitAction(url: string, body: Record<string, unknown> | undefined, fallbackMessage: string) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    })
    if (response.status === 401 || response.status === 403) {
      redirectToAdminLogin()
      return
    }
    const payload = (await response.json().catch(() => ({}))) as ActionResponse
    if (!response.ok) {
      toast(payload.error || `操作失败（HTTP ${response.status}）`)
      return
    }
    if (payload.data) applySnapshot(payload.data)
    toast(payload.message || fallbackMessage)
  } catch {
    toast('网络异常，操作未完成')
  }
}

const actionDialog = ref<HTMLDialogElement | null>(null)
const dialogState = ref<DialogState | null>(null)
const dialogReason = ref('')
const dialogReasonError = ref('')
// type="number" 的输入框经 v-model 后会得到 number（而不是 string），这里按 string | number 保存再统一转文本处理
const dialogAmount = ref<string | number>('')
const dialogAmountError = ref('')
const dialogUserId = ref<number | null>(null)
const dialogUserIdError = ref('')

// 管理员赠送积分只能选择正常状态（ACTIVE）的普通用户
const activeUsers = computed(() => users.value.filter((item) => item.status === 'ACTIVE'))

function openDialog(config: DialogState) {
  dialogState.value = config
  dialogReason.value = ''
  dialogReasonError.value = ''
  dialogAmount.value = ''
  dialogAmountError.value = ''
  dialogUserId.value = null
  dialogUserIdError.value = ''
  nextTick(() => actionDialog.value?.showModal())
}

function closeDialog() {
  actionDialog.value?.close()
  dialogState.value = null
}

function dialogAmountText() {
  return String(dialogAmount.value ?? '').trim()
}

function confirmDialog() {
  const current = dialogState.value
  if (!current) return
  if (current.showUserSelect && dialogUserId.value === null) {
    dialogUserIdError.value = '请选择用户。'
    return
  }
  if (current.showAmount) {
    const raw = dialogAmountText()
    if (!raw) {
      dialogAmountError.value = ''
    } else {
      const value = Number(raw)
      if (!Number.isFinite(value) || value <= 0 || Math.round(value * 100) !== value * 100) {
        dialogAmountError.value = '请填写有效金额，保留最多两位小数。'
        return
      }
    }
  }
  if (current.grantAmount) {
    const raw = dialogAmountText()
    if (!/^-?\d+$/.test(raw)) {
      dialogAmountError.value = '请填写整数积分。'
      return
    }
    const value = Number(raw)
    if (value === 0) {
      dialogAmountError.value = '积分不能为 0。'
      return
    }
    if (Math.abs(value) > 100000) {
      dialogAmountError.value = '单次积分数量不能超过 100000。'
      return
    }
  }
  if (current.needReason) {
    const trimmed = dialogReason.value.trim()
    if (!trimmed) {
      dialogReasonError.value = '请填写原因后再确认。'
      return
    }
    if (current.reasonMaxLength && trimmed.length > current.reasonMaxLength) {
      dialogReasonError.value = `内容不能超过 ${current.reasonMaxLength} 个字符。`
      return
    }
  }
  const reason = dialogReason.value.trim()
  const amount = current.showAmount || current.grantAmount ? dialogAmountText() : undefined
  const userId = current.showUserSelect ? dialogUserId.value ?? undefined : undefined
  closeDialog()
  current.onConfirm(reason, amount, userId)
}

// ===== 账号审批 =====

function approveApplication(app: AccountApplication) {
  openDialog({
    title: '通过这条账号申请？',
    lead: `${app.name}（${app.username}）`,
    message: '通过后申请人账号将变为正常状态，可以立即登录票夹。',
    confirmText: '确认通过',
    tone: 'primary',
    onConfirm: () => {
      void submitAction(`/api/admin/applications/${app.id}/approve`, {}, '已通过账号申请')
    },
  })
}

function rejectApplication(app: AccountApplication) {
  openDialog({
    title: '拒绝这条账号申请？',
    lead: `${app.name}（${app.username}）`,
    message: '拒绝后申请人将无法登录票夹，拒绝原因会通知给申请人。',
    confirmText: '确认拒绝',
    tone: 'danger',
    needReason: true,
    reasonLabel: '拒绝原因',
    reasonPlaceholder: '请填写拒绝原因（必填）',
    onConfirm: (reason) => {
      void submitAction(`/api/admin/applications/${app.id}/reject`, { reason }, '已拒绝账号申请')
    },
  })
}

// ===== 用户管理 =====

function toggleUser(user: AdminUser) {
  if (user.status === 'ACTIVE') {
    openDialog({
      title: '停用这个账号？',
      lead: `${user.name}（${user.username}）`,
      message: '停用后该用户将无法登录票夹，已保存的发票数据会保留。',
      confirmText: '确认停用',
      tone: 'danger',
      onConfirm: () => {
        void submitAction(`/api/admin/users/${user.id}/status`, { status: 'DISABLED' }, '已停用账号')
      },
    })
  } else if (user.status === 'DISABLED') {
    openDialog({
      title: '重新启用这个账号？',
      lead: `${user.name}（${user.username}）`,
      message: '启用后该用户可以重新登录票夹。',
      confirmText: '确认启用',
      tone: 'primary',
      onConfirm: () => {
        void submitAction(`/api/admin/users/${user.id}/status`, { status: 'ACTIVE' }, '已启用账号')
      },
    })
  }
}

// ===== 发票管理 =====

function approveInvoice(invoice: AdminInvoice) {
  openDialog({
    title: '通过这张发票的审核？',
    lead: `${invoice.title}　${rmb.format(invoice.amount)}`,
    message: `上传人 ${invoice.uploader}。通过后发票将进入可用共享池，可在此修改审核金额。`,
    confirmText: '确认通过',
    tone: 'primary',
    showAmount: true,
    amountLabel: '审核金额（元）',
    amountPlaceholder: '留空则保留 OCR 识别金额',
    onConfirm: (reason, amount) => {
      void submitAction(
        `/api/admin/invoices/${invoice.id}/approve`,
        { amount: amount || undefined },
        '已通过发票审核',
      )
    },
  })
}

function viewInvoiceFile(invoice: AdminInvoice) {
  window.open(`/api/admin/invoices/${invoice.id}/file`, '_blank', 'noopener')
}

function removeInvoice(invoice: AdminInvoice, label: '驳回' | '下架') {
  const action = label === '驳回' ? 'reject' : 'remove'
  openDialog({
    title: `${label}这张发票？`,
    lead: `${invoice.title}　${rmb.format(invoice.amount)}`,
    message: `上传人 ${invoice.uploader}。${label}后发票将移出可用池，操作会写入审计日志。`,
    confirmText: `确认${label}`,
    tone: 'danger',
    needReason: true,
    reasonLabel: `${label}原因`,
    reasonPlaceholder: `请填写${label}原因（必填）`,
    onConfirm: (reason) => {
      void submitAction(`/api/admin/invoices/${invoice.id}/${action}`, { reason }, `已${label}发票`)
    },
  })
}

function restoreInvoice(invoice: AdminInvoice) {
  openDialog({
    title: '恢复这张发票？',
    lead: `${invoice.title}　${rmb.format(invoice.amount)}`,
    message: '恢复后发票将重新进入可用共享池。',
    confirmText: '确认恢复',
    tone: 'primary',
    onConfirm: () => {
      void submitAction(`/api/admin/invoices/${invoice.id}/restore`, {}, '已恢复发票')
    },
  })
}

// ===== 积分管理：管理员赠送与撤销 =====

function grantPoints() {
  openDialog({
    title: '管理员赠送积分',
    confirmText: '确认提交',
    tone: 'primary',
    showUserSelect: true,
    userLabel: '选择用户',
    grantAmount: true,
    amountLabel: '积分',
    amountPlaceholder: '正整数增加，负整数减少',
    needReason: true,
    reasonLabel: '备注',
    reasonPlaceholder: '请填写备注（必填，最多 200 字）',
    reasonMaxLength: 200,
    onConfirm: (reason, amount, userId) => {
      void submitAction(
        `/api/admin/users/${userId}/points/grant`,
        { amount: Number(amount), note: reason },
        '已提交管理员赠送',
      )
    },
  })
}

function revokeGrant(entry: LedgerEntry) {
  openDialog({
    title: '撤销这次赠送？',
    lead: `${entry.user}（${entry.username}）　${entry.delta >= 0 ? '+' : ''}${entry.delta} 积分`,
    message: '撤销后会按本次变动反向冲回并通知用户：增加过的扣回，减少过的返还；若用户当前余额不足则无法撤销。每条赠送记录只能撤销一次。',
    confirmText: '确认撤销',
    tone: 'danger',
    onConfirm: () => {
      void submitAction(`/api/admin/points/grants/${entry.id}/revoke`, {}, '已撤销本次赠送')
    },
  })
}

function applyCurrentAdmin(payload: CurrentAdminPayload) {
  me.value = payload
}

function useAdmin() {
  return {
    me,
    accountName,
    section,
    sidebarOpen,
    refreshing,
    loading,
    loadError,
    applications,
    users,
    invoices,
    recharges,
    ledger,
    logs,
    pendingApplications,
    pendingInvoices,
    todos,
    recentLogs,
    toastMessage,
    toastVisible,
    actionDialog,
    dialogState,
    dialogReason,
    dialogReasonError,
    dialogAmount,
    dialogAmountError,
    dialogUserId,
    dialogUserIdError,
    activeUsers,
    toast,
    clearAdminToast,
    go,
    load,
    refresh,
    openDialog,
    closeDialog,
    confirmDialog,
    approveApplication,
    rejectApplication,
    toggleUser,
    approveInvoice,
    viewInvoiceFile,
    removeInvoice,
    restoreInvoice,
    grantPoints,
    revokeGrant,
    applyCurrentAdmin,
    applicationStatusMeta,
  }
}

export { useAdmin }