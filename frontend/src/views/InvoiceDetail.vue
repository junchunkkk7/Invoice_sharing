<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { invoiceApi, type Attachment, type Folder, type InvoiceFields, type InvoiceItem, type UserInvoice } from '@/api/invoices'

const props = defineProps<{ row: UserInvoice; folders: Folder[]; categories: string[] }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const dialog = ref<HTMLDialogElement>()
const panel = ref<HTMLElement>()
const entry = ref({ ...props.row })
const files = ref<Attachment[]>([])
const note = ref(props.row.note)
const error = ref('')
const message = ref('')
const busy = ref(false)
const loadingDetail = ref(true)
const previewError = ref(false)
const tab = ref<'basic' | 'items'>('basic')
const action = ref<'move' | 'delete' | 'verify' | ''>('')
const issues = ref<string[]>([])
const folder = ref(props.row.folder)
const folderName = ref('')
const edit = ref<InvoiceFields>()
const basic = [
  ['amount', '价税合计', 'number', 16], ['date', '开票日期', 'date', 10],
  ['seller', '销售方名称', 'text', 120], ['buyer', '购买方名称', 'text', 120],
  ['goods', '货物/服务', 'text', 160], ['category', '分类', 'text', 80],
  ['invoice_number', '发票号码', 'text', 32], ['invoice_type', '发票类型', 'select', 8],
  ['title', '发票标题', 'text', 120], ['seller_tax_id', '销售方纳税人识别号', 'text', 32],
  ['pre_tax_amount', '税前金额', 'number', 16], ['tax_amount', '税额合计', 'number', 16],
  ['issuer', '开票人', 'text', 60],
] as const
const itemFields = [
  ['name', '项目名称'], ['spec', '规格型号'], ['unit', '单位'], ['quantity', '数量'],
  ['unit_price', '单价'], ['amount', '金额'], ['tax_rate', '税率/征收率'], ['tax_amount', '税额'],
] as const
function display(key: typeof basic[number][0]) {
  const value = entry.value[key]
  if (value === '' || value == null) return '—'
  if (key === 'date') return entry.value.date.replace('-', '年').replace('-', '月') + '日'
  if (['amount', 'pre_tax_amount', 'tax_amount'].includes(key)) return '¥' + Number(value).toFixed(2)
  return value
}
function startEdit() {
  const row = entry.value
  edit.value = {
    amount: row.amount.toFixed(2), invoice_date: row.date, buyer: row.buyer, seller: row.seller,
    goods: row.goods, category: row.category, invoice_number: row.invoice_number, title: row.title,
    invoice_type: row.invoice_type, issuer: row.issuer, seller_tax_id: row.seller_tax_id,
    pre_tax_amount: row.pre_tax_amount, tax_amount: row.tax_amount, note: note.value,
    items: row.items.map(item => ({ ...item })),
  }
  action.value = ''
  message.value = ''
  panel.value?.scrollTo(0, 0)
}
watch([tab, action, () => !!edit.value], async () => {
  await nextTick()
  panel.value?.scrollTo(0, 0)
  if (matchMedia('(max-width: 760px)').matches) {
    panel.value?.parentElement?.scrollIntoView({ block: 'start' })
  }
})

function completeFromImage() {
  run(async () => {
    const target = edit.value
    if (!target) return
    const image = await fetch(entry.value.file_url)
    if (!image.ok) throw new Error('无法读取发票原图')
    const file = new File([await image.blob()], entry.value.name, { type: entry.value.mime_type })
    const { fields } = await invoiceApi.recognize(file)
    for (const key of ['invoice_type','invoice_number','seller_tax_id','title','issuer',
      'pre_tax_amount','tax_amount','buyer','goods'] as const) {
      if (target[key] === '' && fields[key]) target[key] = fields[key]
    }
    if (!target.items.length) target.items = fields.items
    message.value = '已尝试补全空白字段，请核对基础信息和项目明细后保存。'
  })
}
async function run(task: () => Promise<void>) {
  if (busy.value) return
  error.value = message.value = ''
  busy.value = true
  try {
    await task()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
async function save(values: Partial<InvoiceFields>) {
  const result = await invoiceApi.update(entry.value.id, values)
  entry.value = result.invoice
  note.value = result.invoice.note
  emit('changed')
  message.value = '已保存'
}
function saveEdit() {
  run(async () => {
    if (!edit.value) return
    if (edit.value.items.some(item => !item.name.trim())) {
      tab.value = 'items'
      throw new Error('请填写项目名称或移除空行')
    }
    await save({ ...edit.value, note: note.value })
    edit.value = undefined
  })
}
async function saveNote() {
  if (note.value !== entry.value.note) await save({ note: note.value })
}
function dismiss() {
  dialog.value?.close()
  emit('close')
}
function close() {
  if (loadingDetail.value) return dismiss()
  if (edit.value && !window.confirm('放弃未保存的编辑？')) return
  run(async () => {
    await saveNote()
    dismiss()
  })
}
function verify() {
  run(async () => {
    issues.value = (await invoiceApi.verify(entry.value.id)).issues
    action.value = 'verify'
  })
}
function move() {
  run(async () => {
    await saveNote()
    if (folder.value === 'new') {
      const result = await invoiceApi.saveFolder(folderName.value.trim())
      folder.value = result.folder.id
      emit('changed')
    }
    await invoiceApi.move([entry.value.id], folder.value)
    entry.value.folder = folder.value
    action.value = ''
    message.value = '已移动'
    emit('changed')
  })
}
function remove() {
  run(async () => {
    await saveNote()
    await invoiceApi.remove(entry.value.id)
    emit('changed')
    dismiss()
  })
}
function attach(event: Event) {
  const input = event.target as HTMLInputElement
  const uploads = Array.from(input.files || [])
  input.value = ''
  if (!uploads.length) return
  run(async () => {
    for (const file of uploads) {
      if (file.size > 10 * 1024 * 1024) throw new Error('单个附件不能超过 10 MB')
      files.value = (await invoiceApi.attach(entry.value.id, file)).attachments
    }
    message.value = '附件已上传'
  })
}
onMounted(async () => {
  await nextTick()
  dialog.value?.showModal()
  await run(async () => {
    const result = await invoiceApi.detail(props.row.id)
    entry.value = result.invoice
    folder.value = result.invoice.folder
    files.value = result.attachments
    note.value = result.invoice.note
  })
  loadingDetail.value = false
})
</script>

<template>
  <dialog ref="dialog" class="il-dialog" aria-label="发票详情" @cancel.prevent="close">
    <div class="il-dialog-shell">
      <button class="il-close" aria-label="关闭详情" :disabled="busy && !loadingDetail" @click="close">×</button>
      <div class="il-split">
        <div class="il-left">
          <div class="il-paper">
            <div class="il-preview">
              <p v-if="previewError">原图暂时无法显示，请检查发票文件。</p>
              <a v-else-if="entry.mime_type.startsWith('image/')" :href="entry.file_url + '?preview=1'" target="_blank" rel="noopener" title="查看原图">
                <img :src="entry.file_url + '?preview=1'" :alt="entry.name" @error="previewError = true">
              </a>
              <iframe v-else-if="entry.mime_type === 'application/pdf'" :src="entry.file_url + '?preview=1'" :title="entry.name" style="width:100%;height:100%;border:0"></iframe>
              <a v-else :href="entry.file_url" download>下载原件查看</a>
            </div>
            <div class="il-attachments">
              <b>发票附件</b><p>可添加支付截图、行程单、购销单、配货单等</p>
              <div>
                <a v-for="file in files" :key="file.id" :href="file.url" download>{{ file.name }}</a>
                <label title="添加图片或 PDF，每个文件不超过 10 MB">＋
                  <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,.pdf" aria-label="添加发票附件" :disabled="busy" @change="attach">
                </label>
              </div>
            </div>
          </div>
          <label class="il-note">附加信息
            <input v-model="note" maxlength="100" placeholder="可填写费用原因/场景，100字内" :disabled="busy" @keyup.enter="run(saveNote)">
            <button v-if="note !== entry.note" :disabled="busy" @click.prevent="run(saveNote)">保存</button>
          </label>
        </div>
        <div class="il-right">
          <div class="il-tabs">
            <button :aria-pressed="tab === 'basic' && !action" @click="tab = 'basic'; action = ''">发票基础信息</button>
            <button :aria-pressed="tab === 'items' && !action" @click="tab = 'items'; action = ''">项目明细</button>
          </div>
          <div ref="panel" class="il-panel">
            <div v-if="action" class="il-confirm">
              <template v-if="action === 'verify'">
                <b>发票查验 · 本地校验</b>
                <p v-for="issue in issues" :key="issue">{{ issue }}</p>
                <p v-if="!issues.length">票号格式、日期和金额关系未发现异常，个人库中未发现重复票号。</p>
                <p>未连接税务平台，以上结果不能证明发票真伪。</p>
              </template>
              <template v-else-if="action === 'move'">
                <b>移动到</b>
                <select v-model="folder" aria-label="目标文件夹">
                  <option value="">未归档</option>
                  <option v-for="f in folders" :key="f.id" :value="f.id">{{ f.name }}</option>
                  <option value="new">＋ 新建文件夹</option>
                </select>
                <input v-if="folder === 'new'" v-model="folderName" placeholder="文件夹名称" maxlength="60">
                <button class="il-accept" :disabled="busy || (folder === 'new' && !folderName.trim())" @click="move">确认移动</button>
              </template>
              <template v-else>
                <b>确认删除这张发票？</b>
                <p>删除后可以在回收站中恢复。{{ entry.is_shared ? '已共享的发票仍可在共享列表中查看。' : '' }}</p>
                <button class="il-accept" :disabled="busy" @click="remove">移至回收站</button>
              </template>
              <button :disabled="busy" @click="action = ''">{{ action === 'verify' ? '返回详情' : '取消' }}</button>
            </div>
            <form v-else id="il-edit" @submit.prevent="saveEdit">
              <div v-show="tab === 'basic'">
                <button v-if="edit" type="button" class="il-read-again" :disabled="busy" @click="completeFromImage">
                  {{ busy ? '处理中…' : '从原图识别并补全空白字段' }}
                </button>
                <label v-for="[key,label,kind,limit] in basic" :key="key" class="il-field">
                  <span>{{ label }}<small v-if="entry.ocr_preview_fields?.includes(key)"> · OCR</small></span>
                  <template v-if="edit">
                    <select v-if="key === 'invoice_type'" v-model="edit.invoice_type" :name="key">
                      <option value="">未识别</option><option>专票</option><option>普票</option>
                    </select>
                    <select v-else-if="key === 'category'" v-model="edit.category" :name="key">
                      <option v-for="name in new Set([...categories, edit.category])" :key="name">{{ name }}</option>
                    </select>
                    <input v-else-if="key === 'date'" v-model="edit.invoice_date" type="date" required name="invoice_date">
                    <input v-else v-model="edit[key]" :name="key" :type="kind" :maxlength="limit"
                      :required="key === 'seller' || key === 'amount'" :min="key === 'amount' ? 0.01 : 0" step="0.01">
                  </template>
                  <span v-else :class="{ 'il-tag': key === 'category', 'il-money-field': ['amount', 'pre_tax_amount', 'tax_amount'].includes(key) }">{{ display(key) }}</span>
                </label>
                <template v-if="!edit">
                  <div class="il-field"><span>所在文件夹</span>{{ folders.find(f => f.id === entry.folder)?.name || '未归档' }}</div>
                  <div class="il-field"><span>关联报销单</span>{{ entry.claim_name || '未关联' }}</div>
                  <div class="il-field"><span>共享状态</span>{{ entry.is_shared ? '已共享' : '未共享' }}</div>
                  <div v-if="entry.source_shared_by" class="il-field"><span>发票来源</span>由 {{ entry.source_shared_by }} 共享</div>
                </template>
              </div>
              <div v-show="tab === 'items'">
                <p v-if="!(edit || entry).items.length" class="il-no-items">尚无项目明细，可通过编辑补充。</p>
                <section v-for="(item,i) in (edit || entry).items" :key="i" class="il-item">
                  <b>项目 {{ i + 1 }}</b>
                  <button v-if="edit" type="button" @click="edit.items.splice(i,1)">移除</button>
                  <label v-for="[key,label] in itemFields" :key="key" class="il-field">
                    <span>{{ label }}</span>
                    <input v-if="edit" v-model="item[key]" :maxlength="key === 'name' ? 160 : key === 'spec' ? 80 : ['unit','tax_rate'].includes(key) ? 20 : 32">
                    <span v-else :class="{ 'il-money-field': ['unit_price', 'amount', 'tax_amount'].includes(key) }">{{ item[key] || '—' }}</span>
                  </label>
                </section>
                <button v-if="edit" type="button" class="il-add-item" @click="edit.items.push({ name: '' } as InvoiceItem)">＋ 添加项目</button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <div v-if="message || error" class="il-message" :class="{ error }" role="status">{{ error || message }}</div>
      <div v-else-if="loadingDetail" class="il-message" role="status">正在读取发票，缺失字段将从原图识别…</div>
      <div v-else-if="entry.ocr_preview_fields?.length" class="il-message" role="status">
        {{ edit ? '请核对识别结果后保存。' : 'OCR 补充的信息尚未保存，可点击“编辑”核对并保存。' }}
      </div>
      <footer v-if="edit" class="il-actions">
        <button :disabled="busy" @click="edit = undefined; error = ''">取消</button>
        <button form="il-edit" type="submit" class="il-accept" :disabled="busy" @click="tab = 'basic'">保存修改</button>
      </footer>
      <footer v-else class="il-actions">
        <a :href="entry.file_url" :download="entry.name"><svg viewBox="0 0 24 24"><path d="M5 3h9l5 5v13H5zM14 3v6h5M12 11v7m-3-3 3 3 3-3"/></svg>下载</a>
        <button :disabled="busy" @click="verify"><svg viewBox="0 0 24 24"><path d="M12 2 21 6v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6"/></svg>查验</button>
        <button :disabled="busy" @click="startEdit"><svg viewBox="0 0 24 24"><path d="m3 21 1-5L17 3q2-2 4 2l-1 2L7 20zM14 6l4 4"/></svg>编辑</button>
        <button :disabled="busy || entry.status === 'linked'" :title="entry.status === 'linked' ? '已关联报销单，无法移动' : ''" @click="action = 'move'"><svg viewBox="0 0 24 24"><path d="M6 9V3h9l5 5v13H6v-4M15 3v6h5M2 13h11m-8-3-3 3 3 3"/></svg>移动到</button>
        <button :disabled="busy || entry.status === 'linked'" :title="entry.status === 'linked' ? '已关联报销单，无法删除' : ''" @click="action = 'delete'"><svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>删除</button>
      </footer>
    </div>
  </dialog>
</template>
