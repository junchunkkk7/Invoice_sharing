<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { invoiceApi, type Folder, type UserInvoice } from '@/api/invoices'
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
const categoryNames = computed(() => [...new Set([...props.categories.map(category => category.name), '其他'])])
const filteredCategories = computed(() => [...new Set([
  ...categoryNames.value, ...(categoryRow.value ? [categoryRow.value.category] : []),
])].filter(name => name.toLowerCase().includes(categoryQuery.value.trim().toLowerCase())))

function chooseCategoryFor(row: UserInvoice, event: MouseEvent) {
  const picker = categoryPicker.value
  if (!picker || categoryBusy.value) return
  if (categoryRow.value?.id === row.id && picker.matches(':popover-open')) {
    picker.hidePopover()
    return
  }
  const anchor = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const width = Math.min(288, innerWidth - 16)
  const above = anchor.top > innerHeight - anchor.bottom
  const space = above ? anchor.top : innerHeight - anchor.bottom
  picker.style.left = `${Math.max(8, Math.min(anchor.right - width, innerWidth - width - 8))}px`
  picker.style.width = `${width}px`
  picker.style.maxHeight = `${Math.max(120, Math.min(350, space - 12))}px`
  picker.style.top = above ? 'auto' : `${anchor.bottom + 6}px`
  picker.style.bottom = above ? `${innerHeight - anchor.top + 6}px` : 'auto'
  categoryRow.value = row
  categoryQuery.value = ''
  if (!picker.matches(':popover-open')) picker.showPopover()
  categorySearch.value?.focus()
}

async function setCategory(category: string) {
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
function outside(e: Event) {
  if (!toolbar.value?.contains(e.target as Node)) menu.value = ''
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape' && menu.value) {
    document.getElementById(menu.value + 'Btn')?.focus()
    menu.value = ''
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
})
onUnmounted(() => {
  clearTimeout(timer)
  controller?.abort()
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
})

function select(ids: string[]) {
  selection.value = new Set(ids)
  workspace.value?.select(ids)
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
async function batch(folder: string) {
  if (busy.value || !workspace.value) return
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
      <span>已选 {{ selection.size }} 张</span>
      <button id="selectionClaim" :disabled="busy" @click="workspace?.claim()">创建报销单</button>
      <button v-if="shareable.length" id="selectionShare" :disabled="busy" @click="$emit('share', shareable)">共享发票（{{ shareable.length }}）</button>
      <select v-if="workspace?.folders.length" aria-label="批量移动到" :disabled="busy" @change="batch(($event.target as HTMLSelectElement).value)">
        <option disabled selected value="">移动到</option><option v-for="folder in workspace.folders" :key="folder.id" :value="folder.id">{{ folder.name }}</option>
      </select>
      <button @click="select([])">取消选择</button>
    </div>
    <div id="il-category-picker" ref="categoryPicker" class="il-category-picker" popover="auto"
      @toggle="($event as ToggleEvent).newState === 'closed' && (categoryRow = undefined)">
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
    <InvoiceDetail v-if="detail && workspace" :row="detail" :folders="workspace.folders" :categories="categoryNames"
      @close="detail = undefined" @changed="workspace.refresh()" />
  </section>
</template>
