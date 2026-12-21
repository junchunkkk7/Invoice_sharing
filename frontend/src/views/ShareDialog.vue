<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { invoiceApi, type Recipient, type ShareScope, type UserInvoice } from '@/api/invoices'
import { pointsApi } from '@/api/points'

const props = defineProps<{ initial: UserInvoice[] }>()
const emit = defineEmits<{ close: []; published: [ids: string[]] }>()
const dialog = ref<HTMLDialogElement>()
const invoices = ref(props.initial)
const ids = ref(props.initial.map(item => item.id))
const keyword = ref('')
const choices = computed(() => invoices.value.filter(item =>
  [item.name, item.seller, item.invoice_number, item.goods, item.amount.toFixed(2)]
    .some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase()))))
const scope = ref<ShareScope>('selected')
const query = ref('')
const selected = ref<Recipient[]>([])
const users = ref<Recipient[]>([])
const searching = ref(false)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const searchError = ref('')
const controller = new AbortController()
const balance = ref(0)
const shareCost = ref(10)
const needed = computed(() => shareCost.value * ids.value.length)
const ready = computed(() => ids.value.length > 0 && ids.value.length <= 50 &&
  (scope.value === 'all' || selected.value.length > 0))

onMounted(async () => {
  dialog.value?.showModal()
  pointsApi.balance().then(data => {
    balance.value = data.balance
    shareCost.value = data.share_cost
  }).catch(() => {})
  if (props.initial.length) return
  loading.value = true
  try {
    invoices.value = (await invoiceApi.list({}, controller.signal)).invoices.filter(item => !item.is_shared)
  } catch (e) {
    if (!controller.signal.aborted) error.value = (e as Error).message
  } finally {
    loading.value = false
  }
})
onUnmounted(() => controller.abort())

watch(query, (value, _, cleanup) => {
  const q = value.trim()
  searchError.value = ''
  users.value = []
  searching.value = !!q
  if (!q) return
  const request = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const result = await invoiceApi.recipients(q, request.signal)
      if (!request.signal.aborted) users.value = result.users
    } catch (e) {
      if (!request.signal.aborted) searchError.value = (e as Error).message
    } finally {
      if (!request.signal.aborted) searching.value = false
    }
  }, 200)
  cleanup(() => { clearTimeout(timer); request.abort() })
})

function add(user: Recipient) {
  selected.value.push(user)
  query.value = ''
}
function close() {
  if (busy.value) return
  dialog.value?.close()
  emit('close')
}
async function submit() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (balance.value < needed.value) {
      error.value = `积分不足，共享 ${ids.value.length} 张发票需要 ${needed.value} 积分，请先充值`
      return
    }
    const recipients = scope.value === 'selected' ? selected.value.map(user => user.id) : []
    const result = await invoiceApi.share(ids.value, scope.value, recipients)
    dialog.value?.close()
    emit('published', result.ids)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" class="si-dialog" aria-labelledby="shareTitle" @cancel.prevent="close">
    <header class="si-line">
      <h2 id="shareTitle">共享发票</h2>
      <button type="button" class="si-icon" aria-label="关闭共享窗口" :disabled="busy" @click="close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </header>
    <fieldset :disabled="busy">
      <div class="si-line"><b>选择发票</b><span>已选 {{ ids.length }} 张</span></div>
      <input v-if="invoices.length > 4" v-model="keyword" type="search" aria-label="查找个人发票" placeholder="搜索销售方、文件名或票号">
      <div class="si-picker">
        <p v-if="loading">正在读取票夹…</p>
        <p v-else-if="!invoices.length && !error">没有可共享的发票，请先添加发票或取消已有共享。</p>
        <p v-else-if="!choices.length">没有匹配的发票</p>
        <label v-for="item in choices" :key="item.id">
          <input v-model="ids" type="checkbox" :value="item.id">
          <span>{{ item.seller }}<small>{{ item.date }} · {{ item.name }}</small></span>
          <b>¥{{ item.amount.toFixed(2) }}</b>
        </label>
      </div>
      <p v-if="ids.length > 50" class="si-error">每次最多共享 50 张，请分批选择。</p>
      <b>谁可以查看和下载原件</b>
      <div class="si-options">
        <label><input v-model="scope" type="radio" value="selected" name="audience">指定用户</label>
        <label><input v-model="scope" type="radio" value="all" name="audience">所有登录用户</label>
      </div>
      <template v-if="scope === 'selected'">
        <div v-if="selected.length" class="si-people">
          <button v-for="user in selected" :key="user.id" type="button" :aria-label="'移除 ' + user.username"
            @click="selected = selected.filter(person => person.id !== user.id)">
            <span>{{ user.username }}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>
          </button>
        </div>
        <input v-model="query" type="search" maxlength="50" aria-label="搜索接收人" placeholder="输入接收人的用户名，可添加多人">
        <div v-if="query.trim()" class="si-results" aria-live="polite">
          <p v-if="searchError" class="si-error">{{ searchError }}</p>
          <p v-else-if="searching">正在搜索…</p>
          <p v-else-if="!users.length">未找到其他用户，请检查用户名。</p>
          <button v-for="user in users" :key="user.id" :disabled="selected.length >= 50 || selected.some(p => p.id === user.id)"
            @click="add(user)">{{ user.username }}<span>{{ selected.some(p => p.id === user.id) ? '已添加' : '添加' }}</span></button>
        </div>
      </template>
      <p v-else class="si-warning">所有登录用户都能查看、下载并保存这些发票，包括票面上的个人信息。</p>
      <p>仅共享原件和票面信息，个人备注与附件保留在你的票夹。撤回后，已保存或下载的副本会保留。</p>
      <p class="si-cost" v-if="ids.length">本次共享需消耗 <b>{{ needed }}</b> 积分（每张 {{ shareCost }} 积分，当前余额 {{ balance }}）。</p>
    </fieldset>
    <p v-if="error" class="si-error" role="alert">{{ error }}</p>
    <footer>
      <button class="si-btn" :disabled="busy" @click="close">取消</button>
      <button class="si-btn si-primary" :disabled="!ready || busy" @click="submit">
        {{ busy ? '正在共享…' : scope === 'all' ? '确认全员共享' : '确认共享' }}
      </button>
    </footer>
  </dialog>
</template>
