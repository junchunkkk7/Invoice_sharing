// 回收站状态模块：负责回收站加载、分页、勾选、恢复、彻底删除、清空以及确认弹窗状态。
import { computed, inject, ref, watch, type InjectionKey } from 'vue'
import { invoiceApi, type UserInvoice } from '@/api/invoices'

const PAGE_SIZE = 10
const RETENTION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

type ConfirmState = { kind: 'purge' | 'empty'; ids: string[]; count: number }

export function useTrash(props: { active: boolean }) {
  const trash = ref<UserInvoice[]>([])
  const loading = ref(false)
  const busy = ref(false)
  const error = ref('')
  const selected = ref<string[]>([])
  const page = ref(1)
  const confirmDialog = ref<HTMLDialogElement | null>(null)
  const confirmState = ref<ConfirmState | null>(null)

  const totalPages = computed(() => Math.max(1, Math.ceil(trash.value.length / PAGE_SIZE)))
  const pageRows = computed(() =>
    trash.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
  )
  const pageIds = computed(() => pageRows.value.map((row) => row.id))
  const allSelected = computed(
    () => pageIds.value.length > 0 && pageIds.value.every((id) => selected.value.includes(id)),
  )
  const someSelected = computed(
    () => pageIds.value.some((id) => selected.value.includes(id)) && !allSelected.value,
  )
  const visiblePages = computed<(number | string)[]>(() => {
    const total = totalPages.value
    const current = page.value
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
    if (current <= 4) return [1, 2, 3, 4, 5, 'end', total]
    if (current >= total - 3) return [1, 'start', total - 4, total - 3, total - 2, total - 1, total]
    return [1, 'start', current - 1, current, current + 1, 'end', total]
  })

  function notify(message: string) {
    window.dispatchEvent(new CustomEvent('workspace:toast', { detail: message }))
  }

  function notifyChanged() {
    window.dispatchEvent(new CustomEvent('invoices:changed'))
  }

  function ensurePage() {
    if (page.value > totalPages.value) page.value = totalPages.value
    if (page.value < 1) page.value = 1
  }

  function removeLocal(ids: string[]) {
    const removed = new Set(ids)
    trash.value = trash.value.filter((row) => !removed.has(row.id))
    selected.value = selected.value.filter((id) => !removed.has(id))
    ensurePage()
  }

  async function loadTrash(showLoading = true) {
    if (showLoading) loading.value = true
    error.value = ''
    try {
      const result = await invoiceApi.list({ context: '1' })
      const rows = [...(result.trash || [])]
      rows.sort((a, b) => String(b.deleted_at || '').localeCompare(String(a.deleted_at || '')))
      trash.value = rows
      selected.value = selected.value.filter((id) => rows.some((row) => row.id === id))
      ensurePage()
    } catch (err) {
      error.value = (err as Error).message || '回收站加载失败，请稍后重试'
    } finally {
      if (showLoading) loading.value = false
    }
  }

  watch(
    () => props.active,
    (active) => {
      if (active) void loadTrash()
    },
    { immediate: true },
  )

  function parseServerDate(value?: string | null) {
    if (!value) return null
    const normalized = value.includes('T') ? value : value.replace(' ', 'T')
    const date = new Date(normalized)
    return Number.isNaN(date.getTime()) ? null : date
  }

  function pad(value: number) {
    return String(value).padStart(2, '0')
  }

  function formatAmount(value: number) {
    const amount = Number(value)
    return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
  }

  function formatInvoiceDate(value?: string) {
    if (!value) return '—'
    const matched = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
    return matched ? `${matched[1]}年${matched[2]}月${matched[3]}日` : String(value)
  }

  function formatDeletedAt(value?: string | null) {
    const date = parseServerDate(value)
    if (!date) return '—'
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
      + `${pad(date.getHours())}:${pad(date.getMinutes())}`
  }

  function expiryDays(row: UserInvoice) {
    const deletedAt = parseServerDate(row.deleted_at)
    if (!deletedAt) return null
    const expireAt = deletedAt.getTime() + RETENTION_DAYS * DAY_MS
    return Math.floor((expireAt - Date.now()) / DAY_MS)
  }

  function expiryLabel(row: UserInvoice) {
    const days = expiryDays(row)
    if (days === null) return '—'
    return days > 0 ? `${days} 天` : '即将删除'
  }

  function isExpiring(row: UserInvoice) {
    const days = expiryDays(row)
    return days !== null && days <= 3
  }

  function toggleRow(id: string, checked: boolean) {
    if (checked) {
      if (!selected.value.includes(id)) selected.value = [...selected.value, id]
    } else {
      selected.value = selected.value.filter((item) => item !== id)
    }
  }

  function onRowCheck(id: string, event: Event) {
    toggleRow(id, (event.target as HTMLInputElement).checked)
  }

  function togglePage(checked: boolean) {
    const ids = pageIds.value
    if (checked) {
      const merged = new Set([...selected.value, ...ids])
      selected.value = [...merged]
    } else {
      selected.value = selected.value.filter((id) => !ids.includes(id))
    }
  }

  function onPageCheck(event: Event) {
    togglePage((event.target as HTMLInputElement).checked)
  }

  function goPage(next: number) {
    if (next < 1 || next > totalPages.value) return
    page.value = next
  }

  async function restoreOne(row: UserInvoice) {
    if (busy.value) return
    busy.value = true
    try {
      await invoiceApi.restore(row.id)
      removeLocal([row.id])
      notify('已恢复到发票列表')
      notifyChanged()
    } catch (err) {
      notify((err as Error).message || '恢复失败，请稍后重试')
    } finally {
      busy.value = false
    }
  }

  async function restoreSelected() {
    const ids = [...selected.value]
    if (!ids.length || busy.value) return
    busy.value = true
    try {
      await invoiceApi.restoreMany(ids)
      removeLocal(ids)
      notify(`已恢复 ${ids.length} 张发票`)
      notifyChanged()
    } catch (err) {
      notify((err as Error).message || '恢复失败，请稍后重试')
    } finally {
      busy.value = false
    }
  }

  async function restoreAll() {
    const ids = trash.value.map((row) => row.id)
    if (!ids.length || busy.value) return
    busy.value = true
    try {
      await invoiceApi.restoreMany(ids)
      removeLocal(ids)
      notify(`已恢复全部 ${ids.length} 张发票`)
      notifyChanged()
    } catch (err) {
      notify((err as Error).message || '恢复失败，请稍后重试')
    } finally {
      busy.value = false
    }
  }

  function openConfirm(kind: ConfirmState['kind'], ids: string[]) {
    if (busy.value) return
    const count = kind === 'empty' ? trash.value.length : ids.length
    if (!count) return
    confirmState.value = { kind, ids, count }
    confirmDialog.value?.showModal()
  }

  function closeConfirm() {
    if (confirmDialog.value?.open) confirmDialog.value.close()
    confirmState.value = null
  }

  async function confirmDanger() {
    const state = confirmState.value
    if (!state || busy.value) return
    busy.value = true
    try {
      if (state.kind === 'empty') {
        const result = await invoiceApi.emptyTrash()
        removeLocal(trash.value.map((row) => row.id))
        notify(result.purged > 0 ? `已清空回收站（${result.purged} 张发票）` : '回收站已清空')
      } else {
        const result = await invoiceApi.purge(state.ids)
        removeLocal(state.ids)
        notify(`已彻底删除 ${result.purged} 张发票`)
      }
      closeConfirm()
      notifyChanged()
    } catch (err) {
      closeConfirm()
      notify((err as Error).message || '删除失败，请稍后重试')
    } finally {
      busy.value = false
    }
  }

  return {
    RETENTION_DAYS,
    trash,
    loading,
    busy,
    error,
    selected,
    page,
    confirmDialog,
    confirmState,
    totalPages,
    pageRows,
    pageIds,
    allSelected,
    someSelected,
    visiblePages,
    loadTrash,
    formatAmount,
    formatInvoiceDate,
    formatDeletedAt,
    expiryLabel,
    isExpiring,
    onRowCheck,
    onPageCheck,
    goPage,
    restoreOne,
    restoreSelected,
    restoreAll,
    openConfirm,
    closeConfirm,
    confirmDanger,
  }
}

export type TrashState = ReturnType<typeof useTrash>

export const trashKey: InjectionKey<TrashState> = Symbol('trash')

export function useTrashContext(): TrashState {
  const state = inject(trashKey)
  if (!state) throw new Error('回收站状态未提供')
  return state
}