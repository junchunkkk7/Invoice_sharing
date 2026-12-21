// 发票库状态模块：负责发票列表加载、排序筛选、分组折叠、勾选、分类修改、批量操作和弹窗控制。
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch, type InjectionKey } from 'vue'
import { invoiceApi, type RenameTemplate, type UserInvoice } from '@/api/invoices'

import { choices, emptyFilters, periods, renameTemplates, selects, sorts } from './constants'
import type { LibraryEmitFn, LibraryProps, Workspace } from './types'
export function useLibrary(props: LibraryProps, emit: LibraryEmitFn) {
const workspace = shallowRef<Workspace>()
const toolbar = ref<HTMLElement>()
const menu = ref<'sort' | 'filter' | ''>('')
const sort = ref<string>('import_desc')
const search = ref('')
const draft = ref(emptyFilters())
const filters = ref(emptyFilters())
const hasFilters = computed(() => Object.values(filters.value).some(Boolean))
const period = ref(0)
const invalid = ref('')
const rows = shallowRef<UserInvoice[]>([])
const loading = ref(true)
const error = ref('')
const collapsed = ref(new Set<string>())
const selection = ref(new Set<string>())
const detail = ref<UserInvoice>()
const busy = ref(false)
const categoryPicker = ref<HTMLElement>()
const categorySearch = ref<HTMLInputElement>()
const categoryRow = ref<UserInvoice>()
const categoryQuery = ref('')
const categoryBusy = ref(false)
const categoryMode = ref<'single' | 'batch' | null>(null)
const moreWrap = ref<HTMLElement>()
const moreOpen = ref(false)
const moveOpen = ref(false)
const moreMenuStyle = ref<Record<string, string>>({})
const renameDialog = ref<HTMLDialogElement>()
const renameTemplate = ref<RenameTemplate>('date_seller_amount')
const renameError = ref('')
const deleteDialog = ref<HTMLDialogElement>()
const deleteError = ref('')
const verifyDialog = ref<HTMLDialogElement>()
const verifyResults = ref<{ row: UserInvoice; issues: string[] }[]>([])
const selectedRows = computed(() => rows.value.filter(row => selection.value.has(row.id)))
const verifyPassCount = computed(() => verifyResults.value.filter(item => item.issues.length === 0).length)
const verifyIssueCount = computed(() => verifyResults.value.length - verifyPassCount.value)
const categoryNames = computed(() => [...new Set([...props.categories.map(category => category.name), '其他'])])
const filteredCategories = computed(() => [...new Set([
  ...categoryNames.value, ...(categoryRow.value ? [categoryRow.value.category] : []),
])].filter(name => name.toLowerCase().includes(categoryQuery.value.trim().toLowerCase())))

function positionCategoryPicker(anchorEl: HTMLElement) {
  const picker = categoryPicker.value
  if (!picker) return
  const anchor = anchorEl.getBoundingClientRect()
  const width = Math.min(288, innerWidth - 16)
  const above = anchor.top > innerHeight - anchor.bottom
  const space = above ? anchor.top : innerHeight - anchor.bottom
  picker.style.left = `${Math.max(8, Math.min(anchor.right - width, innerWidth - width - 8))}px`
  picker.style.width = `${width}px`
  picker.style.maxHeight = `${Math.max(120, Math.min(350, space - 12))}px`
  picker.style.top = above ? 'auto' : `${anchor.bottom + 6}px`
  picker.style.bottom = above ? `${innerHeight - anchor.top + 6}px` : 'auto'
}

function chooseCategoryFor(row: UserInvoice, event: MouseEvent) {
  const picker = categoryPicker.value
  if (!picker || categoryBusy.value) return
  if (categoryMode.value === 'single' && categoryRow.value?.id === row.id && picker.matches(':popover-open')) {
    picker.hidePopover()
    return
  }
  positionCategoryPicker(event.currentTarget as HTMLElement)
  categoryMode.value = 'single'
  categoryRow.value = row
  categoryQuery.value = ''
  if (!picker.matches(':popover-open')) picker.showPopover()
  categorySearch.value?.focus()
}

function toggleBatchCategory(event: MouseEvent) {
  const picker = categoryPicker.value
  if (!picker || categoryBusy.value || !selection.value.size) return
  if (categoryMode.value === 'batch' && picker.matches(':popover-open')) {
    picker.hidePopover()
    return
  }
  positionCategoryPicker(event.currentTarget as HTMLElement)
  categoryMode.value = 'batch'
  categoryRow.value = undefined
  categoryQuery.value = ''
  if (!picker.matches(':popover-open')) picker.showPopover()
  categorySearch.value?.focus()
}

function categoryToggle(event: ToggleEvent) {
  if (event.newState === 'closed') {
    categoryRow.value = undefined
    categoryMode.value = null
  }
}

async function setCategory(category: string) {
  if (categoryBusy.value) return
  if (categoryMode.value === 'batch') {
    const ids = selectedRows.value.map(row => row.id)
    const count = ids.length
    if (!count) return
    categoryBusy.value = true
    try {
      await invoiceApi.batchCategory(ids, category)
      categoryPicker.value?.hidePopover()
      await workspace.value?.refresh()
      workspace.value?.toast(`已将 ${count} 张发票改为「${category}」`)
    } catch (error) {
      workspace.value?.toast((error as Error).message)
    } finally {
      categoryBusy.value = false
    }
    return
  }
  const row = categoryRow.value
  if (!row || categoryBusy.value) return
  if (row.category === category) {
    categoryPicker.value?.hidePopover()
    return
  }
  categoryBusy.value = true
  try {
    await invoiceApi.update(row.id, { category })
    categoryPicker.value?.hidePopover()
    await workspace.value?.refresh()
    workspace.value?.toast('已更新发票分类')
  } catch (error) {
    workspace.value?.toast((error as Error).message)
  } finally {
    categoryBusy.value = false
  }
}

function sync(state: Workspace) {
  if (state.activeScope !== workspace.value?.activeScope || state.activeFolder !== workspace.value?.activeFolder) {
    reset()
    menu.value = ''
    moreOpen.value = false
    moveOpen.value = false
    collapsed.value.clear()
  }
  workspace.value = state
  refreshRows()
}
let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout>
async function refreshRows() {
  clearTimeout(timer)
  controller?.abort()
  const state = workspace.value
  if (!state) return
  error.value = state.error
  select([])
  if (state.error) {
    loading.value = false
    rows.value = []
    return
  }
  const params: Record<string, string> = {}
  if (sort.value !== 'import_desc') params.sort = sort.value
  if (search.value.trim()) params.q = search.value.trim()
  for (const [key, value] of Object.entries(filters.value)) {
    if (value !== '') params[key] = String(value)
  }
  const request = new AbortController()
  controller = request
  loading.value = true
  try {
    const data = Object.keys(params).length
      ? (await invoiceApi.list(params, request.signal)).invoices : state.invoices
    if (request.signal.aborted) return
    rows.value = data.filter(row => state.activeScope === 'all'
      || (state.activeScope === 'folder' ? row.folder === state.activeFolder : row.status === state.activeScope))
  } catch (e) {
    if (request.signal.aborted) return
    rows.value = []
    error.value = (e as Error).message
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}
watch(search, () => {
  clearTimeout(timer)
  controller?.abort()
  timer = setTimeout(refreshRows, 200)
})

const byImport = computed(() => sort.value.startsWith('import'))
const groups = computed(() => {
  const result = new Map<string, { label: string; entries: UserInvoice[]; cents: number; ids: string[] }>()
  for (const row of rows.value) {
    const month = (byImport.value ? row.uploaded_at : row.date).slice(0, 7)
    const label = month.slice(2, 4) + '年' + Number(month.slice(5)) + '月' + (byImport.value ? '添加' : '开票')
    if (!result.has(month)) result.set(month, { label, entries: [], cents: 0, ids: [] })
    const group = result.get(month)!
    group.entries.push(row)
    group.cents += Math.round(row.amount * 100)
    if (row.status !== 'linked') group.ids.push(row.id)
  }
  return result
})
const options = computed(() => {
  const result: Record<string, string[]> = {}
  for (const [key] of selects) {
    const used = workspace.value?.invoices.map(row => row[key]).filter(Boolean) ?? []
    result[key] = key === 'category' ? [...new Set([...categoryNames.value, ...used])] : [...new Set(used)].sort()
  }
  return result
})

function toggleMenu(target: 'sort' | 'filter') {
  menu.value = menu.value === target ? '' : target
  if (menu.value === 'filter') {
    draft.value = { ...filters.value }
    invalid.value = ''
    period.value = 0
  }
}
function chooseSort(value: string) {
  sort.value = value
  menu.value = ''
  collapsed.value.clear()
  refreshRows()
}
function localDay(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-')
}
function recent(months: number) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() - months, 1)
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  start.setDate(Math.min(now.getDate(), lastDay))
  draft.value.start_date = localDay(start)
  draft.value.end_date = localDay(now)
  period.value = months
}
function applyFilters() {
  const { min_amount: min, max_amount: max, start_date: start, end_date: end } = draft.value
  if (min !== '' && max !== '' && Number(min) > Number(max)) {
    invalid.value = '最低金额不能超过最高金额'
    return
  }
  if (start && end && start > end) {
    invalid.value = '开始日期不能晚于结束日期'
    return
  }
  filters.value = { ...draft.value }
  menu.value = ''
  collapsed.value.clear()
  refreshRows()
}
function reset() {
  filters.value = emptyFilters()
  search.value = ''
}
function closeMore() {
  moreOpen.value = false
  moveOpen.value = false
}
function positionMoreMenu() {
  const trigger = document.getElementById('selectionMore')
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const width = 168
  const left = Math.max(8, Math.min(rect.right + 12 - width, innerWidth - width - 8))
  const bottom = Math.max(8, innerHeight - rect.top + 8)
  moreMenuStyle.value = { left: `${left}px`, bottom: `${bottom}px` }
}
function viewportChanged() {
  if (moreOpen.value) closeMore()
}
function outside(e: Event) {
  const target = e.target as Node
  if (!toolbar.value?.contains(target)) menu.value = ''
  if (moreWrap.value && !moreWrap.value.contains(target)) closeMore()
}
function escape(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (moreOpen.value) {
    closeMore()
    return
  }
  if (menu.value) {
    document.getElementById(menu.value + 'Btn')?.focus()
    menu.value = ''
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
  window.addEventListener('scroll', viewportChanged, true)
  window.addEventListener('resize', viewportChanged)
})
onUnmounted(() => {
  clearTimeout(timer)
  controller?.abort()
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
  window.removeEventListener('scroll', viewportChanged, true)
  window.removeEventListener('resize', viewportChanged)
})

function select(ids: string[]) {
  selection.value = new Set(ids)
  workspace.value?.select(ids)
  if (!ids.length) closeMore()
}
function toggleChecks(ids: string[]) {
  const all = ids.every(id => selection.value.has(id))
  for (const id of ids) {
    if (all) selection.value.delete(id)
    else selection.value.add(id)
  }
  workspace.value?.select([...selection.value])
}
const shareable = computed(() => rows.value.filter(row => selection.value.has(row.id) && !row.is_shared))

function selectedIds() {
  return selectedRows.value.map(row => row.id)
}
async function toggleMore() {
  moreOpen.value = !moreOpen.value
  if (!moreOpen.value) {
    moveOpen.value = false
    return
  }
  positionMoreMenu()
  await nextTick()
  positionMoreMenu()
}
async function exportSelected() {
  if (busy.value || !workspace.value) return
  const ids = selectedIds()
  if (!ids.length) return
  busy.value = true
  closeMore()
  try {
    await invoiceApi.exportExcel(ids)
    workspace.value.toast(`已导出 ${ids.length} 张发票`)
  } catch (error) {
    workspace.value.toast((error as Error).message)
  } finally {
    busy.value = false
  }
}
async function mergeSelected() {
  if (busy.value || !workspace.value) return
  const ids = selectedIds()
  if (!ids.length) return
  busy.value = true
  closeMore()
  try {
    await invoiceApi.mergePdf(ids)
    workspace.value.toast(`已合并 ${ids.length} 张发票为 PDF`)
  } catch (error) {
    workspace.value.toast((error as Error).message)
  } finally {
    busy.value = false
  }
}

function sanitizeNamePart(value: string) {
  return value.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^[ .]+|[ .]+$/g, '') || '未命名'
}
function renameBase(row: UserInvoice) {
  const amount = row.amount.toFixed(2)
  const seller = row.seller || '未知销售方'
  const number = (row.invoice_number || '').trim()
  let parts: string[]
  switch (renameTemplate.value) {
    case 'seller_date_amount':
      parts = [seller, row.date, amount]
      break
    case 'number_seller':
      parts = number ? [number, seller] : [row.date, seller, amount]
      break
    case 'category_date_amount':
      parts = [row.category || '其他', row.date, amount]
      break
    default:
      parts = [row.date, seller, amount]
  }
  return parts.map(sanitizeNamePart).join('_').slice(0, 120).replace(/^[ ._]+|[ ._]+$/g, '') || '发票'
}
function renamePreview(row: UserInvoice) {
  const extension = row.name.match(/\.[^.]+$/)?.[0] ?? ''
  return renameBase(row) + extension.replace(/[\\/:*?"<>|\x00-\x1f]/g, '').slice(0, 10)
}
function openRename() {
  if (busy.value || !selection.value.size) return
  closeMore()
  renameTemplate.value = 'date_seller_amount'
  renameError.value = ''
  renameDialog.value?.showModal()
}
function closeRename() {
  if (busy.value) return
  renameDialog.value?.close()
}
async function renameSelected() {
  if (busy.value || !workspace.value) return
  const ids = selectedIds()
  if (!ids.length) return
  busy.value = true
  renameError.value = ''
  try {
    const result = await invoiceApi.batchRename(ids, renameTemplate.value)
    renameDialog.value?.close()
    await workspace.value.refresh()
    workspace.value.toast(`已重命名 ${result.updated} 张发票`)
  } catch (error) {
    renameError.value = (error as Error).message
  } finally {
    busy.value = false
  }
}
function openDelete() {
  if (busy.value || !selection.value.size) return
  closeMore()
  deleteError.value = ''
  deleteDialog.value?.showModal()
}
function closeDelete() {
  if (busy.value) return
  deleteDialog.value?.close()
}
async function deleteSelected() {
  if (busy.value || !workspace.value) return
  const ids = selectedIds()
  if (!ids.length) return
  busy.value = true
  deleteError.value = ''
  try {
    await invoiceApi.batchDelete(ids)
    deleteDialog.value?.close()
    await workspace.value.refresh()
    workspace.value.toast(`已将 ${ids.length} 张发票移到回收站`)
  } catch (error) {
    deleteError.value = (error as Error).message
  } finally {
    busy.value = false
  }
}
async function verifySelected() {
  if (busy.value || !selection.value.size) return
  closeMore()
  const targets = selectedRows.value.slice()
  if (!targets.length) return
  busy.value = true
  try {
    verifyResults.value = await Promise.all(targets.map(async row => {
      try {
        const result = await invoiceApi.verify(row.id)
        return { row, issues: result.issues }
      } catch (error) {
        return { row, issues: [(error as Error).message] }
      }
    }))
    await nextTick()
    verifyDialog.value?.showModal()
  } finally {
    busy.value = false
  }
}
function closeVerify() {
  verifyDialog.value?.close()
}
async function batch(folder: string) {
  if (busy.value || !workspace.value) return
  closeMore()
  busy.value = true
  try {
    await invoiceApi.move([...selection.value], folder)
    workspace.value.toast('已移动到所选文件夹')
  } catch (e) {
    workspace.value.toast((e as Error).message)
  } finally {
    await workspace.value.refresh()
    busy.value = false
  }
}
  return {
    sorts,
    periods,
    choices,
    selects,
    renameTemplates,
    emptyFilters,
    workspace,
    toolbar,
    menu,
    sort,
    search,
    draft,
    filters,
    hasFilters,
    period,
    invalid,
    rows,
    loading,
    error,
    collapsed,
    selection,
    detail,
    busy,
    categoryPicker,
    categorySearch,
    categoryRow,
    categoryQuery,
    categoryBusy,
    categoryMode,
    moreWrap,
    moreOpen,
    moveOpen,
    moreMenuStyle,
    renameDialog,
    renameTemplate,
    renameError,
    deleteDialog,
    deleteError,
    verifyDialog,
    verifyResults,
    selectedRows,
    verifyPassCount,
    verifyIssueCount,
    categoryNames,
    filteredCategories,
    refreshRows,
    chooseCategoryFor,
    toggleBatchCategory,
    categoryToggle,
    setCategory,
    sync,
    groups,
    options,
    toggleMenu,
    chooseSort,
    recent,
    applyFilters,
    reset,
    closeMore,
    select,
    toggleChecks,
    shareable,
    toggleMore,
    exportSelected,
    mergeSelected,
    renamePreview,
    openRename,
    closeRename,
    renameSelected,
    openDelete,
    closeDelete,
    deleteSelected,
    verifySelected,
    closeVerify,
    batch,
  }
}

export type LibraryState = ReturnType<typeof useLibrary>

export const libraryKey: InjectionKey<LibraryState> = Symbol('library')

export function useLibraryContext(): LibraryState {
  const state = inject(libraryKey)
  if (!state) throw new Error('发票库状态未提供')
  return state
}