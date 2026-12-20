<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { invoiceApi, type SharedInvoice } from '@/api/invoices'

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

const active = ref('')
const checked = ref<string[]>([])
const current = computed(() => results.value.find(item => item.id === active.value) ?? results.value[0])
const previewError = ref(false)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const revokeDialog = ref<HTMLDialogElement>()
const pending = ref<SharedInvoice>()
let controller: AbortController | undefined

const rmb = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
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
    invoices.value = []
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
    await refresh()
    active.value = id ?? ''
  },
})
function selectAll() {
  checked.value = checked.value.length === results.value.length ? [] : results.value.map(row => row.id)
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
    emit('changed', '已保存到我的票夹')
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
    <header class="si-head si-line">
      <div>
        <h1>共享发票</h1>
        <p>查看分享给你的发票，管理你发出的共享。</p>
      </div>
      <div class="si-tools">
        <button id="sharedInvoiceRefresh" class="si-btn" aria-label="刷新列表" title="刷新列表" :disabled="loading || busy" @click="refresh">
          <svg viewBox="0 0 24 24"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg>
        </button>
        <button class="si-btn si-primary" @click="emit('share')">
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>共享发票
        </button>
      </div>
    </header>

    <div class="si-bar">
      <div class="si-tabs" role="group" aria-label="共享范围">
        <button v-for="[key,label] in tabs" :key="key" :aria-pressed="view === key" @click="view = key">
          {{ label }}<span>{{ groups[key].length }}</span>
        </button>
      </div>
      <div class="si-search">
        <label>
          <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input v-model="search" type="search" placeholder="搜索购销方、票号、共享人" aria-label="搜索共享发票">
        </label>
        <select v-model="category" aria-label="共享发票分类">
          <option value="">全部分类</option>
          <option v-for="value in categories" :key="value">{{ value }}</option>
        </select>
        <button class="si-btn" :aria-expanded="expanded" @click="expanded = !expanded">
          <svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-9 2v4"/></svg>筛选{{ extra || '' }}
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
      <button class="si-text" @click="clearFilters">重置筛选</button>
    </div>
    <p v-if="message" role="alert" class="si-error">{{ message }}</p>

    <div v-if="loading || error || invalid || !results.length" class="si-empty" role="status">
      <template v-if="loading">正在读取共享发票…</template>
      <template v-else-if="error">{{ error }}<button class="si-text" @click="refresh">重新加载</button></template>
      <template v-else-if="filtered">{{ invalid || '没有符合条件的发票' }}<button class="si-text" @click="clearFilters">清空条件</button></template>
      <template v-else-if="view === 'received'">还没有人指定与你共享发票</template>
      <template v-else>暂无共享发票<button class="si-text" @click="emit('share')">从我的票夹选择发票</button></template>
    </div>

    <div v-else-if="current" class="si-layout">
      <section class="si-list" aria-label="共享发票列表">
        <div class="si-line si-list-head">
          <label><input type="checkbox" :checked="checked.length === results.length"
            :indeterminate="checked.length > 0 && checked.length < results.length" @change="selectAll">
            {{ checked.length ? '已选 ' + checked.length : '全选' }} / {{ results.length }} 张</label>
          <button class="si-text" :disabled="busy || !checked.length || checked.length > 50"
            @click="run(() => invoiceApi.archive(checked))">批量下载</button>
        </div>
        <p v-if="checked.length > 50" class="si-error">一次最多下载 50 张，请分批选择。</p>
        <div id="sharedInvoiceList">
          <div v-for="item in results" :key="item.id" class="si-row" :class="{ chosen: item.id === current.id }">
            <input v-model="checked" type="checkbox" :value="item.id" :aria-label="'勾选 ' + item.seller">
            <button class="shared-invoice-card" :data-invoice-id="item.id" :aria-pressed="item.id === current.id"
              @click="active = item.id; message = ''">
              <strong>{{ item.seller }}</strong>
              <b>{{ rmb.format(item.amount) }}</b>
              <span>{{ item.date }} · {{ item.category }}</span>
              <small>{{ item.is_mine ? '我' : item.uploaded_by }} 共享</small>
            </button>
          </div>
        </div>
      </section>

      <section id="sharedInvoiceContent" class="si-detail" aria-label="共享发票详情">
        <div class="si-detail-head">
          <h2 id="sharedInvoiceTitle">{{ current.seller }}</h2>
          <strong>{{ rmb.format(current.amount) }}</strong>
        </div>
        <div class="si-meta">
          <span>{{ current.scope === 'all' ? '全员可见' : '指定共享' }}</span>
          {{ current.is_mine ? '我' : current.uploaded_by }} 于 {{ current.uploaded_at }} 共享
        </div>
        <p v-if="current.is_mine && current.scope === 'selected'" class="si-audience">
          接收人　{{ current.recipients.join('、') || '接收人已离开' }}
        </p>
        <div class="si-actions">
          <a class="si-btn" :href="current.file_url + '?download=1'" :download="current.name">
            <svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下载原件
          </a>
          <button v-if="current.is_mine" class="si-btn si-revoke" :disabled="busy" @click="confirmRevoke(current)">取消共享</button>
          <button v-else class="si-btn si-primary" :disabled="busy || current.saved" @click="save(current)">
            {{ current.saved ? '已保存到票夹' : '保存到我的票夹' }}
          </button>
        </div>
        <div id="sharedInvoicePreview" :key="current.id" class="si-preview">
          <p v-if="previewError">无法显示原件，请刷新列表或联系共享人。</p>
          <a v-else-if="current.mime_type.startsWith('image/')" :href="current.file_url" target="_blank" rel="noopener" title="新窗口查看原件">
            <img :src="current.file_url" :alt="current.name" @error="previewError = true">
          </a>
          <iframe v-else-if="current.mime_type === 'application/pdf'" :src="current.file_url" :title="current.name"></iframe>
          <p v-else>此文件无法在线预览，请下载原件查看。</p>
        </div>
        <dl class="si-fields">
          <div v-for="[key,value] in fields" :key="key"><dt>{{ key }}</dt><dd>{{ value || '—' }}</dd></div>
        </dl>
      </section>
    </div>
    <dialog ref="revokeDialog" class="si-dialog si-confirm" aria-labelledby="revokeTitle">
      <h2 id="revokeTitle">取消共享这张发票？</h2>
      <b>{{ pending?.seller }}　{{ rmb.format(pending?.amount ?? 0) }}</b>
      <p>其他人将无法再通过这条共享查看、下载或保存原件。已下载和已保存的副本仍会保留。</p>
      <footer>
        <button class="si-btn" autofocus @click="revokeDialog?.close()">返回</button>
        <button class="si-btn si-revoke" :disabled="busy" @click="revoke">确认取消共享</button>
      </footer>
    </dialog>
  </div>
</template>
