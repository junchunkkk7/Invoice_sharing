<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

type NormalizedFile = {
  key: string
  name: string
  seller: string
  amount: number | null
  invoiceDate: string
  buyer: string
  goods: string
  status: string
}

type NormalizedBatch = {
  key: string
  title: string
  timeText: string
  fileCount: number
  invoiceCount: number
  successCount: number
  failedCount: number
  files: NormalizedFile[]
}

const HISTORY_KEY = 'wangye-history'
const history = ref<Record<string, unknown>[]>([])
const selectedBatchKey = ref('')
const selectedFileIndex = ref(0)

function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    history.value = Array.isArray(value)
      ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
      : []
  } catch {
    history.value = []
  }
}

function parseDate(entry: Record<string, unknown>) {
  const raw = entry.createdAt || entry.date
  if (typeof raw !== 'string' || !raw.trim()) return null
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatWhen(entry: Record<string, unknown>) {
  const date = parseDate(entry)
  if (!date) return typeof entry.date === 'string' ? entry.date : '时间未知'
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) {
    return `今天 ${time}`
  }
  return `${date.getMonth() + 1}/${date.getDate()} ${time}`
}

function toAmount(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function normalizeFile(raw: unknown, index: number, batchKey: string): NormalizedFile {
  if (typeof raw === 'string') {
    return { key: `${batchKey}-${index}`, name: raw, seller: '', amount: null, invoiceDate: '', buyer: '', goods: '', status: 'success' }
  }
  const item = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  return {
    key: `${batchKey}-${index}`,
    name: String(item.name || item.file || `文件 ${index + 1}`),
    seller: String(item.seller || ''),
    amount: toAmount(item.amount),
    invoiceDate: String(item.invoice_date || item.invoiceDate || ''),
    buyer: String(item.buyer || ''),
    goods: String(item.goods || ''),
    status: String(item.status || 'success'),
  }
}

const batches = computed<NormalizedBatch[]>(() =>
  history.value
    .slice()
    .reverse()
    .map((entry, index) => {
      const key = String(entry.id || entry.createdAt || entry.date || `batch-${index}`)
      const rawItems = Array.isArray(entry.items) && entry.items.length
        ? entry.items
        : Array.isArray(entry.files) && entry.files.length
          ? entry.files
          : []
      const declaredCount = Number(entry.count) || 0
      const source = rawItems.length ? rawItems : Array.from({ length: declaredCount }, (_, fileIndex) => `文件 ${fileIndex + 1}`)
      const files = source.map((item, fileIndex) => normalizeFile(item, fileIndex, `${key}-${index}`))
      const failedCount = files.filter((file) => file.status === 'failed').length
      const fileCount = files.length || declaredCount
      const invoiceCount = Math.max(0, fileCount - failedCount)
      return {
        key: `${key}-${index}`,
        title: '发票文件添加',
        timeText: formatWhen(entry),
        fileCount,
        invoiceCount,
        successCount: invoiceCount,
        failedCount,
        files,
      }
    }),
)

const selectedBatch = computed(() => batches.value.find((batch) => batch.key === selectedBatchKey.value) || batches.value[0] || null)
const selectedFile = computed(() => selectedBatch.value?.files[selectedFileIndex.value] || selectedBatch.value?.files[0] || null)

watch(
  batches,
  (list) => {
    if (!list.length) {
      selectedBatchKey.value = ''
      return
    }
    if (!list.some((batch) => batch.key === selectedBatchKey.value) && list[0]) {
      selectedBatchKey.value = list[0].key
    }
  },
  { immediate: true },
)

watch(selectedBatch, () => {
  selectedFileIndex.value = 0
})

function formatDate(value: string) {
  const matched = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (!matched) return value
  return `${matched[1]}年${Number(matched[2])}月${Number(matched[3])}日`
}

function formatAmount(value: number) {
  return value.toFixed(2)
}

function clearHistory() {
  if (!history.value.length) return
  if (!window.confirm('确定清空全部导入记录吗？')) return
  window.dispatchEvent(new Event('import-history:clear'))
}

function handleStorage(event: StorageEvent) {
  if (event.key === HISTORY_KEY) readHistory()
}

onMounted(() => {
  readHistory()
  window.addEventListener('import-history:changed', readHistory)
  window.addEventListener('storage', handleStorage)
})

onBeforeUnmount(() => {
  window.removeEventListener('import-history:changed', readHistory)
  window.removeEventListener('storage', handleStorage)
})
</script>

<template>
  <div class="ih-history ih-col">
    <header class="ih-head">
      <div class="ih-history-top">
        <div class="ih-history-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="#e38635" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
          </svg>
          <h1>导入记录</h1>
        </div>
        <button type="button" class="ih-clear" :disabled="!history.length" @click="clearHistory">清空</button>
      </div>
      <p class="ih-subtitle">仅保存60天以内的记录</p>
    </header>
    <div class="ih-list ih-batch-list" role="listbox" aria-label="导入记录列表">
      <button
        v-for="batch in batches"
        :key="batch.key"
        type="button"
        class="ih-batch-row"
        :class="{ 'is-active': batch.key === selectedBatch?.key }"
        role="option"
        :aria-selected="batch.key === selectedBatch?.key"
        @click="selectedBatchKey = batch.key"
      >
        <span class="ih-batch-line">
          <strong>{{ batch.title }}</strong>
          <time>{{ batch.timeText }}</time>
        </span>
        <span class="ih-batch-counts">
          <span>文件 {{ batch.fileCount }}</span>
          <span>发票 {{ batch.invoiceCount }}</span>
        </span>
      </button>
      <p v-if="!batches.length" class="ih-empty">暂无导入记录</p>
    </div>
  </div>

  <div class="ih-files ih-col">
    <header class="ih-head ih-files-head">
      <div class="ih-files-top">
        <strong>文件 {{ selectedBatch?.fileCount || 0 }}</strong>
        <RouterLink class="ih-all-link" to="/index/all">查看全部发票</RouterLink>
      </div>
      <div class="ih-summary">
        <span class="ih-success">成功 {{ selectedBatch?.successCount || 0 }}</span>
        <span class="ih-failed">失败 {{ selectedBatch?.failedCount || 0 }}</span>
      </div>
    </header>
    <div class="ih-list ih-file-list" role="listbox" aria-label="本次导入文件">
      <button
        v-for="(file, index) in selectedBatch?.files || []"
        :key="file.key"
        type="button"
        class="ih-file-row"
        :class="{ 'is-active': index === selectedFileIndex }"
        role="option"
        :aria-selected="index === selectedFileIndex"
        @click="selectedFileIndex = index"
      >
        <span class="ih-file-name" :title="file.name">{{ file.name }}</span>
        <span class="ih-file-tags">
          <span v-if="file.status === 'failed'" class="ih-tag ih-tag-warn">导入失败</span>
          <span v-else class="ih-tag ih-tag-warn">已保存</span>
          <span class="ih-tag">发票 {{ file.status === 'failed' ? 0 : 1 }}</span>
          <span v-if="file.amount !== null" class="ih-tag">金额 <span class="ih-amount">{{ formatAmount(file.amount) }}</span></span>
        </span>
      </button>
      <p v-if="!selectedBatch?.files?.length" class="ih-empty">暂无文件记录</p>
    </div>
  </div>

  <div class="ih-detail ih-col">
    <template v-if="selectedBatch">
      <header class="ih-head ih-detail-head">
        <span class="ih-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="#039855" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/><path d="m8.5 12.2 2.3 2.3 4.7-5"/>
          </svg>
        </span>
        <p>本次导入，已自动识别发票 <strong>{{ selectedBatch.invoiceCount }}</strong>张</p>
      </header>
      <div class="ih-detail-body">
        <article v-if="selectedFile" class="ih-card">
          <div class="ih-card-head">
            <strong :title="selectedFile.seller || selectedFile.name">{{ selectedFile.seller || selectedFile.name }}</strong>
            <span v-if="selectedFile.amount !== null" class="ih-card-amount">¥{{ formatAmount(selectedFile.amount) }}</span>
          </div>
          <dl v-if="selectedFile.invoiceDate || selectedFile.buyer || selectedFile.goods" class="ih-card-meta">
            <div v-if="selectedFile.invoiceDate"><dt>时间：</dt><dd>{{ formatDate(selectedFile.invoiceDate) }}</dd></div>
            <div v-if="selectedFile.buyer"><dt>购买方：</dt><dd>{{ selectedFile.buyer }}</dd></div>
            <div v-if="selectedFile.goods"><dt>货物/服务：</dt><dd>{{ selectedFile.goods }}</dd></div>
          </dl>
          <p v-else class="ih-card-note">文件已保存，可在「全部发票」中查看对应发票。</p>
        </article>
        <p v-else class="ih-empty">选择左侧文件查看详情</p>
      </div>
    </template>
    <div v-else class="ih-empty ih-detail-empty">暂无导入记录</div>
  </div>
</template>