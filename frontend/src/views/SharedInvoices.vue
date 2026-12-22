<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { invoiceApi, type SharedInvoice } from '@/api/invoices'
import emptySharedIllustration from '../assets/empty-shared.svg'
import emptyReceivedIllustration from '../assets/empty-shared-received.svg'

const emit = defineEmits<{ share: []; changed: [message: string] }>()
const tabs = [['all', '全部共享'], ['mine', '我共享的'], ['received', '分享给我']] as const
const view = ref<typeof tabs[number][0]>('all')
const invoices = shallowRef<SharedInvoice[]>([])
const groups = computed(() => ({
  all: invoices.value,
  mine: invoices.value.filter(row => row.is_mine),
  received: invoices.value.filter(row => !row.is_mine && row.scope === 'selected'),
}))
const categories = computed(() => [...new Set(invoices.value.map(row => row.category))].sort())
const people = computed(() => [...new Set(invoices.value.map(row => row.uploaded_by))].sort())
const search = ref('')
const category = ref('')
const expanded = ref(false)
function defaults() {
  return { person: '', start: '', end: '', min: '' as number | '', max: '' as number | '' }
}
const filters = ref(defaults())
const extra = computed(() => Object.values(filters.value).filter(v => v !== '').length)
const filtered = computed(() => !!(search.value.trim() || category.value || extra.value))
const invalid = computed(() => {
  const { start, end, min, max } = filters.value
  if (start && end && start > end) return '开始日期不能晚于结束日期'
  if (Number(min) < 0 || Number(max) < 0) return '金额不能为负数'
  if (min !== '' && max !== '' && min > max) return '最低金额不能超过最高金额'
  return ''
})
function clearFilters() {
  filters.value = defaults()
  search.value = category.value = ''
}
const results = computed(() => {
  if (invalid.value) return []
  const q = search.value.trim().toLowerCase()
  const { start, end, min, max, person } = filters.value
  return groups.value[view.value].filter(item =>
    (!category.value || category.value === item.category) &&
    (!person || person === item.uploaded_by) &&
    (!start || item.date >= start) && (!end || item.date <= end) &&
    (min === '' || item.amount >= min) && (max === '' || item.amount <= max) &&
    (!q || [item.name, item.seller, item.buyer, item.goods, item.invoice_number, item.uploaded_by,
      item.category, item.amount.toFixed(2)].some(value => value.toLowerCase().includes(q))))
})

const groupedResults = computed(() => {
  const map = new Map<string, {
    key: string
    label: string
    rows: SharedInvoice[]
    total: number
  }>()
  for (const row of results.value) {
    const match = String(row.uploaded_at || '').match(/^(\d{4})-(\d{2})/)
    const year = match?.[1] ?? ''
    const month = match?.[2] ?? ''
    const key = year && month ? `${year}-${month}` : 'unknown'
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: year && month ? `${year.slice(2)}年${Number(month)}月共享` : '更早共享',
        rows: [],
        total: 0,
      })
    }
    const group = map.get(key)!
    group.rows.push(row)
    group.total += row.amount
  }
  return [...map.values()]
})

const active = ref('')
const checked = ref<string[]>([])
const current = computed(() => results.value.find(item => item.id === active.value) ?? results.value[0])
const previewError = ref(false)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const drawerOpen = ref(true)
const layoutEl = ref<HTMLElement>()
const detailEl = ref<HTMLElement>()
const collapsedGroups = ref<Set<string>>(new Set())
const revokeDialog = ref<HTMLDialogElement>()
const pending = ref<SharedInvoice>()
let controller: AbortController | undefined

const rmb = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const statusMeta: Record<string, { label: string; tone: string }> = {
  PENDING: { label: '待审核', tone: 'amber' },
  APPROVED: { label: '已通过', tone: 'green' },
  REJECTED: { label: '已驳回', tone: 'red' },
  USED: { label: '已被使用', tone: 'gray' },
  REMOVED: { label: '已下架', tone: 'gray' },
}
const fields = computed(() => {
  const row = current.value
  if (!row) return []
  return [['开票日期', row.date], ['发票号码', row.invoice_number], ['购买方', row.buyer],
    ['货物 / 服务', row.goods], ['分类', row.category], ['文件名', row.name]]
})
watch(results, () => {
  checked.value = []
  message.value = ''
  active.value = current.value?.id ?? ''
})
watch(current, () => { previewError.value = false })

async function refresh() {
  controller?.abort()
  const request = new AbortController()
  controller = request
  loading.value = true
  error.value = message.value = ''
  try {
    const data = await invoiceApi.shared(request.signal)
    if (!request.signal.aborted) invoices.value = data.invoices
  } catch (e) {
    if (request.signal.aborted) return
    // 刷新失败时保留已有列表，由页面顶部的错误提示提供重试入口
    error.value = (e as Error).message
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}
onMounted(() => document.addEventListener('shared-invoices:open', refresh))
onUnmounted(() => {
  controller?.abort()
  document.removeEventListener('shared-invoices:open', refresh)
})
defineExpose({
  async showPublished(id?: string) {
    clearFilters()
    view.value = 'mine'
    drawerOpen.value = true
    await refresh()
    active.value = id ?? ''
  },
})
function selectAll() {
  checked.value = checked.value.length === results.value.length ? [] : results.value.map(row => row.id)
}
function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
async function selectRow(id: string) {
  message.value = ''
  if (drawerOpen.value && current.value?.id === id) {
    await closeDrawer()
    return
  }
  active.value = id
  drawerOpen.value = true
  await nextTick()
  const layout = layoutEl.value
  const detail = detailEl.value
  const list = layout?.querySelector<HTMLElement>('.si-list')
  if (!layout || !detail || !list) return
  // 窄屏时详情堆叠在列表下方，选中行时把详情滚入视口；宽屏抽屉覆盖在列表右侧，左侧不重排
  const stacked = detail.getBoundingClientRect().top > list.getBoundingClientRect().top + 1
  if (stacked) detail.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
}
async function closeDrawer() {
  drawerOpen.value = false
  await nextTick()
  const escape = window.CSS?.escape ? window.CSS.escape.bind(window.CSS) : (value: string) => value
  document.querySelector<HTMLElement>(`#sharedInvoiceList .shared-invoice-card[data-invoice-id="${escape(current.value?.id ?? '')}"]`)
    ?.focus({ preventScroll: true })
}
function groupChecked(group: { rows: SharedInvoice[] }) {
  return group.rows.length > 0 && group.rows.every(row => checked.value.includes(row.id))
}
function groupPartial(group: { rows: SharedInvoice[] }) {
  const selected = group.rows.filter(row => checked.value.includes(row.id)).length
  return selected > 0 && selected < group.rows.length
}
function toggleGroup(group: { rows: SharedInvoice[] }) {
  const ids = group.rows.map(row => row.id)
  if (groupChecked(group)) {
    checked.value = checked.value.filter(id => !ids.includes(id))
  } else {
    checked.value = [...new Set([...checked.value, ...ids])]
  }
}
function toggleGroupCollapsed(key: string) {
  const next = new Set(collapsedGroups.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  collapsedGroups.value = next
}
async function run(task: () => Promise<void>) {
  if (busy.value) return
  message.value = ''
  busy.value = true
  try {
    await task()
  } catch (e) {
    message.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
function save(row: SharedInvoice) {
  run(async () => {
    await invoiceApi.saveShared(row.id)
    emit('changed', '已兑换到我的票夹')
    await refresh()
  })
}
function resubmit(row: SharedInvoice) {
  run(async () => {
    await invoiceApi.resubmit(row.id)
    emit('changed', '已重新提交，等待管理员审核')
    await refresh()
  })
}
function confirmRevoke(row: SharedInvoice) {
  pending.value = row
  revokeDialog.value?.showModal()
}
function revoke() {
  const row = pending.value
  if (!row) return
  revokeDialog.value?.close()
  run(async () => {
    await invoiceApi.revoke(row.id)
    emit('changed', '已取消共享')
    await refresh()
  })
}
</script>

<template>
  <div class="si">
    <div class="si-tools">
      <div class="si-tabs" role="group" aria-label="共享范围">
        <button v-for="[key,label] in tabs" :key="key" type="button" :aria-pressed="view === key" @click="view = key">
          {{ label }}<span>{{ groups[key].length }}</span>
        </button>
      </div>
      <div class="si-toolbar-right">
        <div class="si-search">
          <label class="si-search-box">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input v-model="search" type="search" placeholder="搜索购销方、票号、共享人" aria-label="搜索共享发票">
          </label>
          <select v-model="category" aria-label="共享发票分类">
            <option value="">全部分类</option>
            <option v-for="value in categories" :key="value">{{ value }}</option>
          </select>
          <button type="button" class="si-btn si-filter-btn" :class="{ applied: extra }" :aria-expanded="expanded" @click="expanded = !expanded">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-9 2v4"/></svg>
            <span>筛选</span><span v-if="extra" class="si-filter-count">{{ extra }}</span>
          </button>
        </div>
        <button id="sharedInvoiceRefresh" type="button" class="si-btn si-square" :class="{ 'is-loading': loading }" aria-label="刷新列表" title="刷新列表" :disabled="loading || busy" @click="refresh">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg>
        </button>
        <button type="button" class="si-btn si-primary si-share-btn" @click="emit('share')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          <span>共享发票</span>
        </button>
      </div>
    </div>

    <div v-if="expanded" class="si-filters">
      <label>共享人
        <select v-model="filters.person"><option value="">全部共享人</option>
          <option v-for="name in people" :key="name">{{ name }}</option>
        </select>
      </label>
      <label>开票日期
        <span>
          <input v-model="filters.start" type="date" aria-label="开票起始日期">至
          <input v-model="filters.end" type="date" aria-label="开票截止日期">
        </span>
      </label>
      <label>金额（元）
        <span>
          <input v-model.number="filters.min" type="number" min="0" step="0.01" placeholder="最低" aria-label="最低共享金额">至
          <input v-model.number="filters.max" type="number" min="0" step="0.01" placeholder="最高" aria-label="最高共享金额">
        </span>
      </label>
      <button type="button" class="si-text" @click="clearFilters">重置筛选</button>
    </div>

    <p v-if="message" role="alert" class="si-error si-page-error">{{ message }}</p>
    <p v-if="error && invoices.length" role="alert" class="si-error si-page-error">
      {{ error }}<button type="button" class="si-text" @click="refresh">重新加载</button>
    </p>

    <div v-if="(loading && !invoices.length) || (error && !invoices.length) || invalid || !results.length" class="si-empty" role="status" aria-live="polite">
      <template v-if="loading && !invoices.length">
        <span class="si-spinner" aria-hidden="true"></span>
        <p class="si-empty-title">正在读取共享发票…</p>
      </template>
      <template v-else-if="error && !invoices.length">
        <svg class="si-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17"/><path d="M24 15v11M24 32.5v.5"/></svg>
        <p class="si-empty-title">共享列表没有加载出来</p>
        <p class="si-empty-desc">{{ error }}</p>
        <button type="button" class="si-btn" @click="refresh">重新加载</button>
      </template>
      <template v-else-if="invalid">
        <p class="si-empty-title">{{ invalid }}</p>
        <button type="button" class="si-text" @click="clearFilters">清空筛选条件</button>
      </template>
      <template v-else-if="filtered">
        <p class="si-empty-title">没有符合条件的发票</p>
        <p class="si-empty-desc">换个关键词，或者放宽分类、日期和金额范围。</p>
        <button type="button" class="si-text" @click="clearFilters">清空筛选条件</button>
      </template>
      <template v-else-if="view === 'received'">
        <img class="si-empty-art" :src="emptyReceivedIllustration" alt="" aria-hidden="true" draggable="false">
      </template>
      <template v-else>
        <img class="si-empty-art" :src="emptySharedIllustration" alt="" aria-hidden="true" draggable="false">
        <button type="button" class="si-btn si-primary" @click="emit('share')">共享发票</button>
      </template>
    </div>

    <template v-else-if="current">
      <div ref="layoutEl" class="si-layout" :class="{ 'si-drawer-closed': !drawerOpen }">
        <section class="si-list" aria-label="共享发票列表" :aria-busy="loading">
          <div class="si-list-head">
            <input type="checkbox" :checked="checked.length === results.length" :indeterminate.prop="checked.length > 0 && checked.length < results.length"
              aria-label="全选共享发票" @change="selectAll">
            <span>金额 / 开票日期</span><span>购销方</span><span>货物/服务</span><span>共享信息</span><span>分类</span><span class="si-col-action" aria-hidden="true"></span>
          </div>
          <div id="sharedInvoiceList">
            <div v-for="group in groupedResults" :key="group.key" class="si-group-wrap">
              <div class="si-group">
                <input type="checkbox" :checked="groupChecked(group)" :indeterminate.prop="groupPartial(group)"
                  :aria-label="'选择 ' + group.label" @change="toggleGroup(group)">
                <button type="button" class="si-group-toggle" :aria-expanded="!collapsedGroups.has(group.key)" @click="toggleGroupCollapsed(group.key)">
                  <span>{{ group.label }}（{{ group.rows.length }}张 / <span class="si-group-total">{{ rmb.format(group.total) }}</span>）</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>
                </button>
              </div>
              <template v-if="!collapsedGroups.has(group.key)">
                <div v-for="item in group.rows" :key="item.id" class="si-row" :class="{ chosen: drawerOpen && item.id === current.id }">
                  <input v-model="checked" type="checkbox" :value="item.id" :aria-label="'勾选 ' + item.seller">
                  <button type="button" class="shared-invoice-card" :data-invoice-id="item.id" :aria-pressed="drawerOpen && item.id === current.id"
                    @click="selectRow(item.id)">
                    <span class="si-cell si-amount"><b>{{ rmb.format(item.amount) }}</b><small>{{ item.date }}</small></span>
                    <span class="si-cell si-party"><strong>{{ item.seller }}</strong><small>购买方 {{ item.buyer || '—' }}</small></span>
                    <span class="si-cell si-goods">{{ item.goods || '—' }}</span>
                    <span class="si-cell si-share-meta">
                      <b :class="item.scope === 'all' ? 'si-scope-all' : 'si-scope-picked'">{{ item.scope === 'all' ? '全员可见' : '指定共享' }}</b>
                      <small>{{ item.is_mine ? '我' : item.uploaded_by }} · {{ item.uploaded_at }}</small>
                      <em v-if="item.is_mine && item.review_status" class="si-status" :class="'si-status--' + (statusMeta[item.review_status]?.tone || 'gray')">
                        {{ statusMeta[item.review_status]?.label || item.review_status }}
                      </em>
                    </span>
                    <span class="si-cell si-category-cell"><span class="si-tag">{{ item.category }}</span></span>
                  </button>
                  <!-- 只有自己共享的发票才显示撤销按钮，其他共享人的发票没有该操作 -->
                  <button v-if="item.is_mine" type="button" class="si-row-revoke" :disabled="busy"
                    :aria-label="'撤销共享 ' + item.seller" @click="confirmRevoke(item)">撤销</button>
                </div>
              </template>
            </div>
          </div>
        </section>

        <section v-if="drawerOpen" id="sharedInvoiceContent" ref="detailEl" class="si-detail" aria-label="共享发票详情">
          <div class="si-detail-head">
            <h2 id="sharedInvoiceTitle">{{ current.seller }}</h2>
            <button type="button" class="si-drawer-close" aria-label="关闭详情" title="关闭详情" @click="closeDrawer">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </div>
          <strong class="si-detail-amount">{{ rmb.format(current.amount) }}</strong>
          <div class="si-meta">
            <span>{{ current.scope === 'all' ? '全员可见' : '指定共享' }}</span>
            {{ current.is_mine ? '我' : current.uploaded_by }} 于 {{ current.uploaded_at }} 共享
          </div>
          <p v-if="current.is_mine && current.scope === 'selected'" class="si-audience">
            接收人　{{ current.recipients.join('、') || '接收人已离开' }}
          </p>
          <div class="si-actions">
            <template v-if="current.is_mine">
              <a class="si-btn" :href="current.file_url + '?download=1'" :download="current.name">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下载原件
              </a>
              <button v-if="current.review_status === 'REJECTED'" type="button" class="si-btn si-primary" :disabled="busy" @click="resubmit(current)">重新提交</button>
              <button v-if="current.review_status !== 'USED'" type="button" class="si-btn si-revoke" :disabled="busy" @click="confirmRevoke(current)">取消共享</button>
            </template>
            <button v-else type="button" class="si-btn si-primary" :disabled="busy" @click="save(current)">
              使用 · {{ current.amount.toFixed(2) }} 积分
            </button>
          </div>
          <div id="sharedInvoicePreview" :key="current.id" class="si-preview">
            <p v-if="!current.is_mine" class="si-preview-locked">兑换后才能查看发票原件</p>
            <p v-else-if="previewError">无法显示原件，请刷新列表或联系共享人。</p>
            <a v-else-if="current.mime_type.startsWith('image/')" :href="current.file_url" target="_blank" rel="noopener" title="新窗口查看原件">
              <img :src="current.file_url" :alt="current.name" decoding="async" @error="previewError = true">
            </a>
            <iframe v-else-if="current.mime_type === 'application/pdf'" :src="current.file_url" :title="current.name"></iframe>
            <p v-else>此文件无法在线预览，请下载原件查看。</p>
          </div>
          <dl class="si-fields">
            <div v-for="[key,value] in fields" :key="key"><dt>{{ key }}</dt><dd>{{ value || '—' }}</dd></div>
          </dl>
        </section>
      </div>

      <p v-if="checked.length > 50" class="si-error si-batch-warning" role="alert">一次最多下载 50 张，请分批选择。</p>
      <div v-if="checked.length" class="si-batch" role="region" aria-label="已选共享发票操作">
        <span class="si-batch-status">已选 <b>{{ checked.length }}</b> 张</span>
        <span class="si-batch-sep">·</span>
        <button type="button" class="si-batch-action" :disabled="busy || !checked.length || checked.length > 50"
          @click="run(() => invoiceApi.archive(checked))">批量下载</button>
        <span class="si-batch-sep">·</span>
        <button type="button" class="si-batch-action" :disabled="busy" @click="checked = []">取消选择</button>
      </div>
    </template>

    <dialog ref="revokeDialog" class="si-dialog si-confirm" aria-labelledby="revokeTitle">
      <h2 id="revokeTitle">取消共享这张发票？</h2>
      <b>{{ pending?.seller }}　<span class="si-confirm-amount">{{ rmb.format(pending?.amount ?? 0) }}</span></b>
      <p>其他人将无法再通过这条共享查看、下载或保存原件。已下载和已保存的副本仍会保留。</p>
      <footer>
        <button class="si-btn" autofocus @click="revokeDialog?.close()">返回</button>
        <button class="si-btn si-revoke" :disabled="busy" @click="revoke">确认取消共享</button>
      </footer>
    </dialog>
  </div>
</template>