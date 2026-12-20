<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { invoiceApi, type Folder, type RenameTemplate, type UserInvoice } from '@/api/invoices'
import InvoiceDetail from './InvoiceDetail.vue'
import './invoice-library.css'

interface Workspace {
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

const props = defineProps<{ categories: { name: string }[] }>()
const emit = defineEmits<{ share: [rows: UserInvoice[]]; manageCategories: [] }>()

const sorts = [
  ['import_desc', '导入时间-从新到旧'], ['date_desc', '开票时间-从新到旧'],
  ['import_asc', '导入时间-从旧到新'], ['date_asc', '开票时间-从旧到新'],
] as const
const periods = [[1, '最近一个月'], [3, '最近三个月'], [6, '最近半年'], [12, '最近一年']] as const
const choices = [
  { key: 'invoice_type', title: '发票类型', values: [['', '全部'], ['专票', '专票'], ['普票', '普票']] },
  { key: 'status', title: '是否关联报销单', values: [['', '全部'], ['linked', '是'], ['unlinked', '否']] },
] as const
const selects = [['seller', '销售方'], ['buyer', '购买方'], ['category', '分类']] as const
const renameTemplates = [
  ['date_seller_amount', '日期_销售方_金额'],
  ['seller_date_amount', '销售方_日期_金额'],
  ['number_seller', '发票号码_销售方'],
  ['category_date_amount', '分类_日期_金额'],
] as const
function emptyFilters() {
  return { invoice_type: '', status: '', buyer: '', seller: '', category: '',
    min_amount: '', max_amount: '', start_date: '', end_date: '' }
}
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
defineExpose({ sync, changed(message: string) {
  workspace.value?.toast(message)
  return workspace.value?.refresh()
} })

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
</script>

<template>
  <section class="il" aria-label="全部发票">
    <div ref="toolbar" class="il-tools">
      <div class="il-trigger">
        <button id="sortBtn" class="il-square" aria-label="发票排序" :aria-expanded="menu === 'sort'" @click="toggleMenu('sort')">
          <svg viewBox="0 0 24 24"><path d="M3 6h9M3 11h6M3 16h3"/><path :d="sort.endsWith('asc') ? 'M18 18V6m-3 3 3-3 3 3' : 'M18 6v12m-3-3 3 3 3-3'"/></svg>
        </button>
        <div v-if="menu === 'sort'" class="il-pop il-sort">
          <button v-for="[key,label] in sorts" :key="key" :aria-pressed="key === sort" @click="chooseSort(key)">
            {{ label }}<svg v-if="key === sort" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>
          </button>
        </div>
      </div>
      <div class="il-trigger">
        <button id="filterBtn" class="il-square" :class="{ applied: hasFilters }" aria-label="筛选发票" :aria-expanded="menu === 'filter'" @click="toggleMenu('filter')">
          <svg viewBox="0 0 24 24"><path d="M3 4h18v1l-7 8v8l-4-2v-6L3 5Z"/></svg>
        </button>
        <form v-if="menu === 'filter'" id="filterPanel" class="il-pop il-filter" @submit.prevent="applyFilters">
          <strong>添加筛选条件</strong>
          <div class="il-scroll">
            <fieldset v-for="group in choices" :key="group.key">
              <legend>{{ group.title }}</legend>
              <label v-for="[key,label] in group.values" :key="key">
                <input v-model="draft[group.key]" type="radio" :name="group.key" :value="key">{{ label }}
              </label>
            </fieldset>
            <label v-for="[key,label] in selects" :key="key">{{ label }}
              <select v-model="draft[key]" :name="key">
                <option value="">选择{{ label }}</option>
                <option v-for="value in options[key]" :key="value">{{ value }}</option>
              </select>
            </label>
            <div>金额
              <div class="il-range">
                <input id="minAmount" v-model="draft.min_amount" type="number" min="0" step="0.01" placeholder="￥" aria-label="最低金额">
                <span>–</span>
                <input id="maxAmount" v-model="draft.max_amount" type="number" min="0" step="0.01" placeholder="￥" aria-label="最高金额">
              </div>
            </div>
            <div>开票日期
              <div class="il-range">
                <input v-model="draft.start_date" type="date" aria-label="开始日期" @input="period = 0">
                <span>–</span>
                <input v-model="draft.end_date" type="date" aria-label="结束日期" @input="period = 0">
              </div>
              <div class="il-periods">
                <button v-for="[months,label] in periods" :key="months" type="button" :aria-pressed="period === months" @click="recent(months)">{{ label }}</button>
              </div>
            </div>
          </div>
          <p v-if="invalid" role="alert">{{ invalid }}</p>
          <div class="il-submit">
            <button type="button" @click="draft = emptyFilters(); period = 0; invalid = ''">清空选择</button>
            <button>查看结果</button>
          </div>
        </form>
      </div>
      <form class="il-search" role="search" @submit.prevent="refreshRows">
        <input id="searchInput" v-model="search" type="search" placeholder="搜索（购销方、货物/服务、分类）" aria-label="搜索发票" @focus="menu = ''">
        <button id="searchBtn" aria-label="搜索"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
      </form>
      <button v-if="hasFilters" class="il-clear" @click="reset(); refreshRows()">清除筛选</button>
      <button class="il-mobile-add" aria-label="添加发票" @click="workspace?.upload()">＋</button>
    </div>
    <div class="il-head il-columns"><span>金额(元)/<wbr>开票时间</span><span>购销方</span><span>货物/服务</span><span>分类</span></div>
    <div id="invoiceList" :aria-busy="loading">
      <div v-if="error" class="il-empty" role="alert">{{ error }}<button @click="workspace?.refresh()">重新加载</button></div>
      <div v-else-if="loading" class="il-empty">正在加载发票…</div>
      <div v-else-if="!rows.length" class="il-empty">
        <template v-if="hasFilters || search">
          <svg class="il-empty-art" viewBox="0 0 240 160" aria-hidden="true">
            <ellipse cx="120" cy="134" rx="86" ry="13" fill="#eef0ec"/>
            <rect x="82" y="30" width="78" height="88" rx="9" fill="#fff" stroke="#d9ded8" stroke-width="2"/>
            <path d="M98 54h46M98 68h46M98 82h30" stroke="#c9d0c8" stroke-width="3" stroke-linecap="round"/>
            <circle cx="143" cy="99" r="17" fill="#fff7ef" stroke="#f0a36f" stroke-width="2"/>
            <path d="m136 99 5 5 9-10" fill="none" stroke="#f36d35" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M60 46c6-8 14-10 20-8M176 74c8 4 12 12 11 20" fill="none" stroke="#d7ddd6" stroke-width="2.5" stroke-linecap="round"/>
            <path d="M58 96h12M64 90v12M172 34h10M177 29v10" stroke="#f3a781" stroke-width="2.5" stroke-linecap="round"/>
          </svg>
          <p>没有符合条件的发票</p>
          <button @click="reset(); refreshRows()">清空条件</button>
        </template>
        <template v-else>
          <svg class="il-empty-art" viewBox="0 0 260 170" aria-hidden="true">
            <ellipse cx="130" cy="148" rx="98" ry="13" fill="#eff1ed"/>
            <path d="M38 118c-8-30 4-62 32-64 22-2 32 8 46 2 22-10 46-18 70-4 26 15 34 52 18 74-10 14-30 16-42 10-14-7-28-4-42 3-22 11-70 8-82-21Z" fill="#f5f7f3"/>
            <g transform="rotate(-7 122 84)">
              <rect x="76" y="26" width="92" height="110" rx="10" fill="#fff" stroke="#dfe4dd" stroke-width="2"/>
              <path d="M90 48h44M90 62h64M90 76h52M90 90h36" stroke="#cfd6cd" stroke-width="3.4" stroke-linecap="round"/>
              <path d="M90 104h26" stroke="#f3b48d" stroke-width="3.4" stroke-linecap="round"/>
            </g>
            <g transform="rotate(8 176 96)">
              <rect x="150" y="60" width="58" height="72" rx="8" fill="#fffdf9" stroke="#ecd9c8" stroke-width="2"/>
              <path d="M161 76h36M161 88h28" stroke="#e8cbb4" stroke-width="3" stroke-linecap="round"/>
              <circle cx="180" cy="107" r="13" fill="#fff1e4" stroke="#f08d4e" stroke-width="2"/>
              <path d="M174 107l4.5 4.5 8-8.5" fill="none" stroke="#ed6d33" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
            <path d="M55 62h12M61 56v12M198 40h10M203 35v10" stroke="#f3a781" stroke-width="2.6" stroke-linecap="round"/>
            <circle cx="66" cy="86" r="4" fill="#f6c8ab"/>
            <circle cx="208" cy="72" r="3" fill="#c9ded4"/>
          </svg>
          <strong>暂未添加发票</strong>
          <p>点击「添加发票」把发票收进你的票夹</p>
          <button id="emptyAdd" @click="workspace?.upload()">＋ 添加发票</button>
        </template>
      </div>
      <section v-for="[month,group] in groups" v-else :key="month">
        <div class="il-group">
          <input type="checkbox" :aria-label="'全选' + group.label + '的待报销发票'" :disabled="!group.ids.length"
            :checked="!!group.ids.length && group.ids.every(id => selection.has(id))"
            :indeterminate="group.ids.some(id => selection.has(id)) && !group.ids.every(id => selection.has(id))"
            @change="toggleChecks(group.ids)">
          <button :aria-expanded="!collapsed.has(month)" @click="collapsed.has(month) ? collapsed.delete(month) : collapsed.add(month)">
            <b>{{ group.label }}</b> ({{ group.entries.length }}张/{{ group.cents % 100 ? (group.cents / 100).toFixed(2) : group.cents / 100 }}元)
            <svg viewBox="0 0 24 24"><path d="m5 15 7-7 7 7"/></svg>
          </button>
        </div>
        <div v-show="!collapsed.has(month)">
          <article v-for="row in group.entries" :key="row.id" class="il-row" :data-id="row.id">
            <input type="checkbox" :aria-label="'选择发票 ' + row.seller" :checked="selection.has(row.id)" :disabled="row.status === 'linked'" @change="toggleChecks([row.id])">
            <button class="il-columns il-invoice-open" @click="detail = row">
              <span><b>¥{{ row.amount.toFixed(2) }}</b><small>{{ row.date.replace('-', '年').replace('-', '月') }}日</small></span>
              <span>{{ row.buyer || '—' }}<small>{{ row.seller }}</small></span>
              <span>{{ row.goods || '—' }}</span>
            </button>
            <div class="il-row-category">
              <button type="button" class="il-tag il-category-trigger" :aria-label="`更改分类：${row.category}`"
                aria-controls="il-category-picker" :aria-expanded="categoryRow?.id === row.id"
                @click="chooseCategoryFor(row, $event)">{{ row.category }}</button>
            </div>
          </article>
        </div>
      </section>
    </div>
    <div v-if="selection.size" id="selectionActions" class="il-batch">
      <span class="il-batch-status">已选 <b>{{ selection.size }}</b> 张</span>
      <div class="il-batch-actions" role="group" aria-label="已选发票批量操作">
        <button id="selectionClaim" class="il-batch-item" type="button" :disabled="busy" @click="workspace?.claim()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 7.8 12 11.6l3.5-3.8M12 11.6V17M8.8 12.6h6.4M8.8 15h6.4"/></svg><span>创建报销单</span>
        </button>
        <button v-if="shareable.length" id="selectionShare" class="il-batch-item accent" type="button" :disabled="busy" @click="$emit('share', shareable)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.8" r="2.6"/><circle cx="17.5" cy="18.2" r="2.6"/><path d="m8.3 10.8 6.7-3.7M8.3 13.2l6.7 3.7"/></svg><span>共享发票（{{ shareable.length }}）</span>
        </button>
        <button id="selectionExport" class="il-batch-item" type="button" :disabled="busy" @click="exportSelected">
          <svg class="batch-icon-excel" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h9.2L19 8.3V20a.5.5 0 0 1-.5.5h-13A.5.5 0 0 1 5 20z" fill="currentColor" stroke="none"/><path d="M14.2 3.5v4.8H19" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M8 11h8M8 14h8M8 17h8M12 10v7.5" stroke="#fff" stroke-width="1.3"/></svg><span>导出excel</span>
        </button>
        <button id="selectionMerge" class="il-batch-item" type="button" :disabled="busy" @click="mergeSelected">
          <svg class="batch-icon-pdf" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5A2 2 0 0 1 7 3.5h7.3L19 8.2V20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="currentColor" stroke="none"/><path d="M14.3 3.5v4.7H19" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M8.4 16.6c2-.8 3.7-4.1 4.7-5.8.8 1.5 1.2 4.4.4 5.9M8.8 14.7c2.4-.2 5.6-.8 6.9-1.4" fill="none" stroke="#fff" stroke-width="1.35"/></svg><span>合并发票</span>
        </button>
        <button id="selectionRename" class="il-batch-item" type="button" :disabled="busy" @click="openRename">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 3.5h9l5 5V20a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14.5 3.5V9h5"/><path d="m9.4 16.7 5.3-5.3 1.8 1.8-5.3 5.3-2.4.5z"/></svg><span>批量重命名</span>
        </button>
        <button id="selectionCategory" class="il-batch-item" type="button" :disabled="busy" :aria-expanded="categoryMode === 'batch'" aria-controls="il-category-picker" @click="toggleBatchCategory">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 4.2 7.2H7.8z"/><circle cx="8" cy="16.5" r="3.2"/><rect x="13.5" y="13.3" width="6.2" height="6.2" rx="1"/></svg><span>修改分类</span>
        </button>
        <div ref="moreWrap" class="il-more-wrap">
          <button id="selectionMore" class="il-batch-item" type="button" :disabled="busy" aria-haspopup="menu" :aria-expanded="moreOpen" @click="toggleMore">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/></svg><span>更多功能</span>
          </button>
          <div v-if="moreOpen" id="selectionMoreMenu" class="il-more-menu" role="menu" :style="moreMenuStyle">
            <button type="button" role="menuitem" aria-haspopup="true" :aria-expanded="moveOpen" @click="moveOpen = !moveOpen">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M9 14h7m-2.5-2.5L16 14l-2.5 2.5"/></svg><span>移动到</span><svg class="il-more-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg>
            </button>
            <div v-if="moveOpen" class="il-more-folders" role="group" aria-label="选择目标文件夹">
              <button v-for="folder in workspace?.folders || []" :key="folder.id" type="button" @click="batch(folder.id)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>{{ folder.name }}
              </button>
              <span v-if="!workspace?.folders?.length">暂无自定义文件夹</span>
            </div>
            <button type="button" role="menuitem" @click="openDelete">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v5.5M14 11v5.5"/></svg><span>删除发票</span>
            </button>
            <button type="button" role="menuitem" @click="verifySelected">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 19 6v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z"/><path d="m8.7 12 2.2 2.2 4.4-4.6"/></svg><span>发票查验</span>
            </button>
          </div>
        </div>
        <button id="selectionCancel" class="il-batch-item cancel" type="button" :disabled="busy" @click="select([])">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6"/></svg><span>取消选择</span>
        </button>
      </div>
    </div>
    <div id="il-category-picker" ref="categoryPicker" class="il-category-picker" popover="auto" @toggle="categoryToggle">
      <input ref="categorySearch" v-model="categoryQuery" type="search" placeholder="搜索分类" aria-label="搜索分类">
      <div class="il-category-options" role="group" aria-label="选择发票分类">
        <button v-for="category in filteredCategories" :key="category" type="button" :disabled="categoryBusy"
          :aria-pressed="category === categoryRow?.category" @click="setCategory(category)">
          {{ category }}<span v-if="category === categoryRow?.category" aria-hidden="true">✓</span>
        </button>
        <p v-if="!filteredCategories.length">没有匹配的分类</p>
      </div>
      <button type="button" class="il-category-manage" @click="categoryPicker?.hidePopover(); emit('manageCategories')">管理分类</button>
    </div>
    <dialog ref="renameDialog" class="il-batch-dialog" aria-labelledby="renameTitle" @cancel.prevent="closeRename">
      <header class="il-bd-head">
        <h2 id="renameTitle">批量重命名</h2>
        <button type="button" class="il-bd-close" aria-label="关闭重命名窗口" :disabled="busy" @click="closeRename">×</button>
      </header>
      <div class="il-bd-body">
        <p>为已选 <b>{{ selection.size }}</b> 张发票统一生成新的文件名，原文件扩展名保持不变。</p>
        <label class="il-bd-field">命名格式
          <select v-model="renameTemplate" :disabled="busy">
            <option v-for="[key, label] in renameTemplates" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <div class="il-rename-preview">
          <span>重命名预览</span>
          <ul>
            <li v-for="row in selectedRows.slice(0, 3)" :key="row.id">
              <b>{{ renamePreview(row) }}</b>
              <small>原文件：{{ row.name }}</small>
            </li>
          </ul>
          <small v-if="selectedRows.length > 3">其余 {{ selectedRows.length - 3 }} 张按同样格式生成，重名时自动追加序号。</small>
          <small v-else>重名时自动追加序号。</small>
        </div>
        <p v-if="renameError" class="il-bd-error" role="alert">{{ renameError }}</p>
      </div>
      <footer class="il-bd-foot">
        <button type="button" class="il-bd-btn" :disabled="busy" @click="closeRename">取消</button>
        <button type="button" class="il-bd-btn primary" :disabled="busy" @click="renameSelected">{{ busy ? '正在重命名…' : '确认重命名' }}</button>
      </footer>
    </dialog>
    <dialog ref="deleteDialog" class="il-batch-dialog il-confirm-dialog" aria-labelledby="deleteTitle" @cancel.prevent="closeDelete">
      <header class="il-bd-head">
        <h2 id="deleteTitle">删除发票</h2>
        <button type="button" class="il-bd-close" aria-label="关闭删除窗口" :disabled="busy" @click="closeDelete">×</button>
      </header>
      <div class="il-bd-body">
        <p>确定将已选的 <b>{{ selection.size }}</b> 张发票移到回收站吗？删除后可在回收站中恢复。</p>
        <p v-if="deleteError" class="il-bd-error" role="alert">{{ deleteError }}</p>
      </div>
      <footer class="il-bd-foot">
        <button type="button" class="il-bd-btn" :disabled="busy" @click="closeDelete">取消</button>
        <button type="button" class="il-bd-btn danger" :disabled="busy" @click="deleteSelected">{{ busy ? '正在删除…' : '移至回收站' }}</button>
      </footer>
    </dialog>
    <dialog ref="verifyDialog" class="il-batch-dialog il-verify-dialog" aria-labelledby="verifyTitle" @cancel.prevent="closeVerify" @close="verifyResults = []">
      <header class="il-bd-head">
        <h2 id="verifyTitle">发票查验</h2>
        <button type="button" class="il-bd-close" aria-label="关闭查验窗口" @click="closeVerify">×</button>
      </header>
      <div class="il-bd-body">
        <p>已对 <b>{{ verifyResults.length }}</b> 张发票完成本地字段查验：<b class="il-ok">{{ verifyPassCount }}</b> 张未发现异常<template v-if="verifyIssueCount">，<b class="il-warn">{{ verifyIssueCount }}</b> 张需要核对</template>。</p>
        <ul class="il-verify-list">
          <li v-for="item in verifyResults" :key="item.row.id">
            <div><b>{{ item.row.seller }}</b><span>¥{{ item.row.amount.toFixed(2) }} · {{ item.row.date }}</span></div>
            <p v-if="!item.issues.length" class="il-ok">✓ 未发现异常</p>
            <ul v-else class="il-verify-issues">
              <li v-for="issue in item.issues" :key="issue">{{ issue }}</li>
            </ul>
          </li>
        </ul>
      </div>
      <footer class="il-bd-foot">
        <button type="button" class="il-bd-btn primary" @click="closeVerify">知道了</button>
      </footer>
    </dialog>
    <InvoiceDetail v-if="detail && workspace" :row="detail" :folders="workspace.folders" :categories="categoryNames"
      @close="detail = undefined" @changed="workspace.refresh()" />
  </section>
</template>
