// 上传弹窗状态模块：负责文件选择校验、自动去重、OCR 识别队列、核对表单、保存和历史记录写入。
import { computed, inject, nextTick, onBeforeUnmount, onMounted, reactive, ref, type InjectionKey } from 'vue'
import {
  invoiceApi,
  type InvoiceFields,
  type RecognizedInvoice,
  type UserInvoice,
} from '@/api/invoices'

import type {
  ReviewItem,
  ReviewState,
  SavedHistoryItem,
  UploadEmitFn,
  UploadItem,
  UploadPhase,
  UploadProps,
  UploadStatus,
  UploadTab,
  PreviewKind,
} from './types'
export const MAX_BYTES = 10 * 1024 * 1024
export const ALLOWED_EXTENSION = /\.(pdf|ofd|xml|png|jpe?g|tiff?|webp|bmp)$/i
export const HISTORY_KEY = 'wangye-history'
export const METADATA_FIELDS = [
  ['invoice_number', '发票号码', 32],
  ['title', '发票标题', 120],
  ['seller_tax_id', '销售方纳税人识别号', 32],
  ['issuer', '开票人', 60],
  ['pre_tax_amount', '税前金额', 16],
  ['tax_amount', '税额合计', 16],
] as const
export const INVOICE_KINDS = ['', '专票', '普票'] as const

export function useUpload(props: UploadProps, emit: UploadEmitFn) {

const uploadTrigger = ref<HTMLElement | null>(null)
const uploadOpen = ref(false)
const uploadPhase = ref<UploadPhase>('empty')
const uploadTab = ref<UploadTab>('files')
const uploadDedupe = ref(false)
const uploadQueue = ref<UploadItem[]>([])
const uploadErrors = ref<string[]>([])
const dragActive = ref(false)

const fileInput = ref<HTMLInputElement | null>(null)
const dropzone = ref<HTMLElement | null>(null)
const startReviewButton = ref<HTMLButtonElement | null>(null)
const modalSection = ref<HTMLElement | null>(null)
const modalClose = ref<HTMLButtonElement | null>(null)

const review = ref<ReviewState | null>(null)
const reviewForm = reactive<Record<string, string>>({})
const reviewCategoryOptions = ref<string[]>([])
const reviewSavedItems = ref<SavedHistoryItem[]>([])
const saving = ref(false)
const retrying = ref(false)

const MAX_CONCURRENT_RECOGNITIONS = 4
let uploadRecognition: AbortController | undefined
let reviewRun = 0

const uploadTotal = computed(() => uploadQueue.value.length)
const successCount = computed(() => uploadQueue.value.filter((item) => item.status === 'success').length)
const failedCount = computed(() => uploadQueue.value.filter((item) => item.status === 'error').length)
const finishedCount = computed(() => successCount.value + failedCount.value)
const visibleQueue = computed(() =>
  uploadTab.value === 'failed'
    ? uploadQueue.value.filter((item) => item.status === 'error')
    : uploadQueue.value,
)
const startDisabled = computed(() => {
  if (uploadPhase.value === 'empty') return true
  if (uploadPhase.value === 'files') return false
  if (uploadPhase.value === 'recognizing') return true
  return successCount.value === 0 && failedCount.value === 0
})
const startLabel = computed(() => {
  if (uploadPhase.value === 'recognizing') return '正在识别…'
  if (uploadPhase.value === 'done') {
    const allFailed = successCount.value === 0 && failedCount.value > 0
    return allFailed ? '重试识别' : '完成'
  }
  return '智能识别'
})
const cancelHidden = computed(() => uploadPhase.value === 'done' && successCount.value > 0)
const reviewNotice = computed(() => {
  const current = review.value
  if (!current) return ''
  if (current.recognition) {
    const confidence = current.recognition.average_confidence
    const summary = confidence == null
      ? '已从文件提取发票信息'
      : `OCR 已识别 ${current.recognition.line_count} 行文字，平均置信度 ${(confidence * 100).toFixed(0)}%`
    return `${summary}。请核对后保存。`
  }
  return `${current.recognitionError}。${current.outdatedServer ? '' : '你仍可手动填写字段。'}`
})
const rawText = computed(() => {
  const current = review.value
  if (!current) return ''
  if (current.recognition?.raw_text) return current.recognition.raw_text
  return current.recognitionError || '没有识别到文字；可以手动填写发票信息。'
})

function emitToast(message: string) {
  if (message) emit('toast', message)
}

function statusText(status: UploadStatus) {
  if (status === 'waiting') return '等待识别'
  if (status === 'recognizing') return '正在识别…'
  if (status === 'success') return '识别成功'
  return '识别失败'
}

function statusClass(status: UploadStatus) {
  if (status === 'recognizing') return 'is-recognizing'
  if (status === 'success') return 'is-success'
  if (status === 'error') return 'is-error'
  return 'is-waiting'
}

function itemOrder(item: UploadItem) {
  return uploadQueue.value.indexOf(item) + 1
}

function normalizeUploadError(error: unknown) {
  const message = error instanceof Error ? error.message : 'OCR 识别失败'
  return message.startsWith('OCR 暂支持 JPG')
    ? '当前连接的 Flask 服务仍在运行旧版，请重启服务后重试'
    : message
}

function resetUploadSelection() {
  uploadRecognition?.abort()
  uploadRecognition = undefined
  uploadQueue.value = []
  uploadPhase.value = 'empty'
  uploadTab.value = 'files'
  uploadErrors.value = []
  dragActive.value = false
  if (fileInput.value) fileInput.value.value = ''
}

function resetReviewState() {
  reviewRun += 1
  if (review.value?.url) URL.revokeObjectURL(review.value.url)
  review.value = null
}

function open(files: File[] = []) {
  uploadTrigger.value = document.activeElement instanceof HTMLElement ? document.activeElement : null
  resetUploadSelection()
  uploadOpen.value = true
  if (files.length) setFiles(files)
  void nextTick(() => (uploadPhase.value === 'empty' ? dropzone.value : startReviewButton.value)?.focus())
}

function closeUploadModal(restoreFocus = true, preserveReview = false) {
  if (!uploadOpen.value) {
    resetUploadSelection()
    return
  }
  uploadOpen.value = false
  if (!preserveReview) resetReviewState()
  resetUploadSelection()
  if (restoreFocus) uploadTrigger.value?.focus?.()
}

function closeReviewModal() {
  resetReviewState()
  resetUploadSelection()
  uploadTrigger.value?.focus?.()
}

function openFilePicker() {
  if (uploadPhase.value === 'recognizing' || uploadPhase.value === 'done') return
  fileInput.value?.click()
}

function onFilePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = [...(input.files ?? [])]
  if (picked.length) setFiles(picked, uploadPhase.value !== 'empty')
  input.value = ''
}

function setFiles(files: File[], append = false) {
  const accepted: UploadItem[] = []
  const errors: string[] = []
  const duplicates: string[] = []
  if (!append) {
    uploadQueue.value = []
    uploadTab.value = 'files'
  }
  const seen = new Set(uploadQueue.value.map((item) => item.file.name))
  files.forEach((file) => {
    if (file.size > MAX_BYTES) errors.push(`${file.name} 超过 10 MB`)
    else if (!file.size) errors.push(`${file.name} 内容为空`)
    else if (!ALLOWED_EXTENSION.test(file.name)) errors.push(`${file.name} 格式不支持`)
    else if (
      uploadDedupe.value &&
      (seen.has(file.name) || props.invoices.some((invoice) => invoice.name === file.name))
    ) {
      duplicates.push(file.name)
    } else {
      if (uploadDedupe.value) seen.add(file.name)
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        status: 'waiting',
        recognition: null,
        error: '',
      })
    }
  })
  uploadQueue.value = append ? [...uploadQueue.value, ...accepted] : accepted
  uploadErrors.value = errors
  uploadPhase.value = uploadQueue.value.length ? 'files' : 'empty'
  uploadTab.value = 'files'
  if (duplicates.length) emitToast(`已自动去重 ${duplicates.length} 个重复文件`)
  else if (errors.length) emitToast(errors[0] ?? '')
}

function removeFile(id: string) {
  if (uploadPhase.value !== 'files') return
  uploadQueue.value = uploadQueue.value.filter((item) => item.id !== id)
  uploadErrors.value = []
  uploadPhase.value = uploadQueue.value.length ? 'files' : 'empty'
}

async function startRecognition() {
  if (uploadPhase.value === 'recognizing') return
  if (!uploadQueue.value.length) {
    emitToast('请先选择发票文件')
    return
  }
  uploadPhase.value = 'recognizing'
  uploadErrors.value = []
  const controller = new AbortController()
  uploadRecognition = controller
  const { signal } = controller
  const pending = uploadQueue.value.filter((item) => item.status !== 'success' || !item.recognition)
  const files = pending.values()

  async function recognizeNextFiles() {
    while (!signal.aborted) {
      const next = files.next()
      if (next.done) return
      const item = next.value
      item.status = 'recognizing'
      item.error = ''
      try {
        const recognition = await invoiceApi.recognize(item.file, signal)
        if (signal.aborted) return
        item.recognition = recognition
        item.status = 'success'
      } catch (error) {
        if (signal.aborted) return
        item.error = normalizeUploadError(error)
        item.status = 'error'
      }
    }
  }

  await Promise.all(Array.from(
    { length: Math.min(MAX_CONCURRENT_RECOGNITIONS, pending.length) },
    recognizeNextFiles,
  ))
  if (signal.aborted) return
  uploadRecognition = undefined
  uploadPhase.value = 'done'
  uploadTab.value = 'files'
  if (successCount.value > 0) {
    void nextTick(() => startReviewButton.value?.focus())
  }
}

function finishUploadAndReview() {
  const ready = uploadQueue.value
    .filter((item) => item.status === 'success' && item.recognition)
    .map((item) => ({ file: item.file, recognition: item.recognition as RecognizedInvoice }))
  if (!ready.length) {
    emitToast('没有识别成功的文件，请重试')
    return
  }
  closeUploadModal(true, true)
  reviewSavedItems.value = []
  void openReviewItem(0, ready)
}

function onStartReviewClick() {
  if (uploadPhase.value === 'done') {
    if (successCount.value > 0) finishUploadAndReview()
    else void startRecognition()
  } else if (uploadPhase.value === 'files') {
    void startRecognition()
  } else if (uploadPhase.value === 'empty') {
    emitToast('请先选择发票文件')
  }
}

function onDragOver(event: DragEvent) {
  if (uploadPhase.value !== 'empty' && uploadPhase.value !== 'files') return
  event.preventDefault()
  dragActive.value = true
}

function onDragLeave(event: DragEvent) {
  const panel = event.currentTarget as HTMLElement | null
  if (!panel || !panel.contains(event.relatedTarget as Node | null)) dragActive.value = false
}

function onDrop(event: DragEvent) {
  if (uploadPhase.value !== 'empty' && uploadPhase.value !== 'files') return
  event.preventDefault()
  dragActive.value = false
  const dropped = [...(event.dataTransfer?.files ?? [])]
  if (dropped.length) setFiles(dropped, uploadPhase.value !== 'empty')
}

function setReviewForm(values: Record<string, string>) {
  for (const key of Object.keys(reviewForm)) delete reviewForm[key]
  for (const [key, value] of Object.entries(values)) reviewForm[key] = value
}

async function openReviewItem(index: number, items: ReviewItem[]) {
  const run = ++reviewRun
  const item = items[index]
  if (!item) return
  if (review.value?.url) URL.revokeObjectURL(review.value.url)
  const file = item.file
  const isPdf = /\.pdf$/i.test(file.name)
  const isImage = /\.(jpe?g|png|webp|bmp)$/i.test(file.name)
  const url = URL.createObjectURL(isPdf ? new Blob([file], { type: 'application/pdf' }) : file)
  let recognition = item.recognition
  let recognitionError = ''
  let outdatedServer = false
  if (!recognition) {
    try {
      recognition = await invoiceApi.recognize(file)
    } catch (error) {
      recognitionError = error instanceof Error ? error.message : 'OCR 识别失败'
      outdatedServer = recognitionError.startsWith('OCR 暂支持 JPG')
      if (outdatedServer) recognitionError = '当前连接的 Flask 服务仍在运行旧版，请重启服务后重试'
    }
    if (run !== reviewRun) {
      URL.revokeObjectURL(url)
      return
    }
  }

  let available = props.categories
  try {
    available = (await invoiceApi.categories()).categories
  } catch {
    // 分类加载失败时沿用父组件传入的分类。
  }
  if (run !== reviewRun) {
    URL.revokeObjectURL(url)
    return
  }

  let previewKind: PreviewKind = isPdf ? 'pdf' : isImage ? 'image' : 'other'
  if (isPdf) {
    const pdfHeader = await file.slice(0, 5).text().catch(() => '')
    if (run !== reviewRun) {
      URL.revokeObjectURL(url)
      return
    }
    if (pdfHeader !== '%PDF-') previewKind = 'other'
  }

  const recognizedFields: Partial<InvoiceFields> = recognition?.fields ?? {}
  const searchable = [recognizedFields.seller, recognizedFields.goods, recognizedFields.title]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  const matched = available.find(({ rule }) =>
    rule
      .toLowerCase()
      .split(/[,，、\n]/)
      .some((keyword) => keyword.trim() && searchable.includes(keyword.trim())),
  )
  const selectedCategory = matched?.name || recognizedFields.category || '其他'
  const categories = [
    ...new Set([...available.map(({ name }) => name), '其他', selectedCategory]),
  ]
  reviewCategoryOptions.value = categories

  const formValues: Record<string, string> = {
    date: recognizedFields.invoice_date || '',
    amount: recognizedFields.amount || '',
    seller: recognizedFields.seller || '',
    buyer: recognizedFields.buyer || '',
    goods: recognizedFields.goods || '',
    category: selectedCategory,
    invoice_type: recognizedFields.invoice_type || '',
  }
  for (const [key] of METADATA_FIELDS) formValues[key] = recognizedFields[key] || ''
  setReviewForm(formValues)

  review.value = {
    file,
    url,
    items,
    index,
    recognition,
    recognitionError,
    outdatedServer,
    previewKind,
  }
  saving.value = false
  retrying.value = false
  await nextTick()
  modalClose.value?.focus()
}

async function retryRecognition() {
  const current = review.value
  if (!current || retrying.value) return
  const item = current.items[current.index]
  if (item) item.recognition = null
  retrying.value = true
  try {
    await openReviewItem(current.index, current.items)
  } finally {
    retrying.value = false
  }
}

function readHistory(): unknown[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? 'null')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function persistHistory(entry: Record<string, unknown>) {
  try {
    const history = readHistory()
    history.push(entry)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    window.dispatchEvent(new Event('import-history:changed'))
  } catch {
    emitToast('本次导入历史未能保存在浏览器中')
  }
}

function handleImportHistoryClear() {
  try {
    localStorage.setItem(HISTORY_KEY, '[]')
    window.dispatchEvent(new Event('import-history:changed'))
  } catch {
    emitToast('本次导入历史未能保存在浏览器中')
  }
}

async function saveReview() {
  const current = review.value
  if (!current || saving.value) return
  const amount = Number(reviewForm.amount)
  const seller = String(reviewForm.seller || '').trim()
  const date = String(reviewForm.date || '')
  if (!date || !Number.isFinite(amount) || amount <= 0 || amount > 999999999.99 || !seller) {
    emitToast('请检查开票日期、金额和销售方信息')
    return
  }
  const fields: InvoiceFields = {
    invoice_date: date,
    amount: String(reviewForm.amount || ''),
    seller,
    buyer: String(reviewForm.buyer || '').trim(),
    goods: String(reviewForm.goods || '').trim(),
    category: String(reviewForm.category || '其他'),
    invoice_number: String(reviewForm.invoice_number || ''),
    invoice_type: String(reviewForm.invoice_type || ''),
    title: String(reviewForm.title || ''),
    seller_tax_id: String(reviewForm.seller_tax_id || ''),
    issuer: String(reviewForm.issuer || ''),
    pre_tax_amount: String(reviewForm.pre_tax_amount || ''),
    tax_amount: String(reviewForm.tax_amount || ''),
    note: '',
    items: current.recognition?.fields.items || [],
  }
  saving.value = true
  let savedInvoice: UserInvoice
  try {
    const response = await invoiceApi.save(current.file, fields)
    savedInvoice = response.invoice
  } catch (error) {
    saving.value = false
    emitToast(error instanceof Error ? error.message : '发票保存失败，请稍后重试')
    return
  }
  if (review.value !== current) {
    saving.value = false
    return
  }
  emit('saved', savedInvoice)
  reviewSavedItems.value.push({
    id: savedInvoice?.id || '',
    name: current.file.name,
    seller: savedInvoice?.seller || seller,
    amount: Number(savedInvoice?.amount ?? amount),
    invoice_date: savedInvoice?.date || date,
    buyer: savedInvoice?.buyer || String(reviewForm.buyer || '').trim(),
    goods: savedInvoice?.goods || String(reviewForm.goods || '').trim(),
    status: 'success',
  })
  if (current.index + 1 < current.items.length) {
    saving.value = false
    await openReviewItem(current.index + 1, current.items)
    return
  }

  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: new Date().toLocaleString('zh-CN'),
    createdAt: new Date().toISOString(),
    count: current.items.length,
    files: current.items.map((item) => item.file.name),
    items: reviewSavedItems.value.slice(),
  }
  persistHistory(entry)
  reviewSavedItems.value = []
  saving.value = false
  closeReviewModal()
  emit('completed')
}

function closeReviewItem() {
  if (saving.value) return
  closeReviewModal()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (uploadOpen.value) {
      event.preventDefault()
      closeUploadModal()
      return
    }
    if (review.value && !saving.value) {
      event.preventDefault()
      closeReviewModal()
      return
    }
  }
  if (review.value && event.key === 'Tab' && modalSection.value) {
    const items = [
      ...modalSection.value.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[href],[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => element.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

onMounted(() => {
  window.addEventListener('import-history:clear', handleImportHistoryClear)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('import-history:clear', handleImportHistoryClear)
  document.removeEventListener('keydown', onKeydown)
  uploadRecognition?.abort()
  resetReviewState()
})

  return {
    INVOICE_KINDS,
    METADATA_FIELDS,
    uploadTrigger,
    uploadOpen,
    uploadPhase,
    uploadTab,
    uploadDedupe,
    uploadQueue,
    uploadErrors,
    dragActive,
    fileInput,
    dropzone,
    startReviewButton,
    modalSection,
    modalClose,
    review,
    reviewForm,
    reviewCategoryOptions,
    reviewSavedItems,
    saving,
    retrying,
    uploadTotal,
    successCount,
    failedCount,
    finishedCount,
    visibleQueue,
    startDisabled,
    startLabel,
    cancelHidden,
    reviewNotice,
    rawText,
    statusText,
    statusClass,
    itemOrder,
    open,
    closeUploadModal,
    closeReviewModal,
    openFilePicker,
    onFilePicked,
    setFiles,
    removeFile,
    startRecognition,
    finishUploadAndReview,
    onStartReviewClick,
    onDragOver,
    onDragLeave,
    onDrop,
    retryRecognition,
    saveReview,
    closeReviewItem,
  }
}

export type UploadState = ReturnType<typeof useUpload>

export const uploadKey: InjectionKey<UploadState> = Symbol('upload')

export function useUploadContext(): UploadState {
  const state = inject(uploadKey)
  if (!state) throw new Error('上传弹窗状态未提供')
  return state
}
