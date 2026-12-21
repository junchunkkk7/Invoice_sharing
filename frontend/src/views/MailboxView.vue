<!-- 收票邮箱页：连接已有邮箱、手动同步收件箱并把附件交给发票上传流程。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import emptyMailIllustration from '../assets/empty-mail.svg'

interface Credentials { email: string; code: string }
interface MailMessage { uid: string; subject: string; sender: string; date: string }
interface MailAttachment { id: number; name: string; size: number; canImport: boolean }
interface Inbox { uidValidity: string; messages: MailMessage[] }
type Action = 'connect' | 'sync' | 'message' | 'attachment'

const emit = defineEmits<{ importAttachment: [file: File] }>()
const credentials = shallowRef<Credentials>()
const inbox = shallowRef<Inbox>()
const selected = shallowRef<MailMessage>()
const attachments = shallowRef<MailAttachment[]>()
const dialog = ref<HTMLDialogElement>()
const email = ref('')
const code = ref('')
const operation = ref<Action>()
const error = ref('')
const connectError = ref('')
const busy = computed(() => Boolean(operation.value))
const isNetEase = computed(() => /@163\.com$/i.test(email.value.trim()))
const cleanCode = computed(() => code.value.replace(/[ \t\u00a0\u200b\u202f\u3000\ufeff]/g, ''))
let controller: AbortController | undefined

function run(action: Action, account: Credentials, handle: (response: Response) => Promise<void>,
  details: Record<string, string | number> = {}) {
  if (busy.value) return
  operation.value = action
  const targetError = action === 'connect' ? connectError : error
  targetError.value = ''
  controller = new AbortController()
  const { signal } = controller

  void (async () => {
    try {
      const response = await fetch(`/api/user/mailbox/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ ...account, ...details }),
        signal,
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        if (payload?.error) throw new Error(payload.error)
        if (response.status === 404) throw new Error('当前票夹后端没有邮箱接口，请重启 Flask 后重试')
        throw new Error(`票夹邮箱接口请求失败（HTTP ${response.status}），请检查 Flask 是否正常运行`)
      }
      await handle(response)
    } catch (cause) {
      if (!signal.aborted) {
        targetError.value = cause instanceof Error && !(cause instanceof TypeError)
          ? cause.message : '连接票夹服务失败，请检查网络后重试'
      }
    } finally {
      operation.value = undefined
      controller = undefined
    }
  })()
}

function openConnection() {
  email.value = credentials.value?.email ?? ''
  connectError.value = ''
  dialog.value?.showModal()
}

function connect() {
  const account = { email: email.value.trim(), code: cleanCode.value }
  if (!account.code) {
    connectError.value = '请粘贴邮箱生成的客户端授权码'
    return
  }
  run('connect', account, async () => {
    credentials.value = account
    inbox.value = undefined
    selected.value = undefined
    attachments.value = undefined
    error.value = ''
    dialog.value?.close()
  })
}

function disconnect() {
  credentials.value = undefined
  inbox.value = undefined
  selected.value = undefined
  attachments.value = undefined
  error.value = ''
}

function sync() {
  if (!credentials.value) return
  run('sync', credentials.value, async (response) => {
    inbox.value = await response.json() as Inbox
    selected.value = undefined
    attachments.value = undefined
  })
}

function openMessage(message: MailMessage) {
  if (!credentials.value || !inbox.value || busy.value) return
  selected.value = message
  attachments.value = undefined
  run('message', credentials.value, async (response) => {
    attachments.value = (await response.json()).attachments
  }, { uid: message.uid, uidValidity: inbox.value.uidValidity })
}

function importAttachment(attachment: MailAttachment) {
  if (!credentials.value || !inbox.value || !selected.value || !attachment.canImport) return
  run('attachment', credentials.value, async (response) => {
    const blob = await response.blob()
    if (blob.size !== attachment.size) throw new Error('附件大小发生变化，请重新打开邮件')
    emit('importAttachment', new File([blob], attachment.name))
  }, {
    uid: selected.value.uid,
    uidValidity: inbox.value.uidValidity,
    attachmentId: attachment.id,
  })
}

function formatDate(date: string) {
  const timestamp = Date.parse(date)
  return Number.isNaN(timestamp) ? date : new Date(timestamp).toLocaleString('zh-CN')
}

onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div class="mail-layout">
    <section class="mail-panel mail-sidebar" aria-label="收票邮箱">
      <header class="mail-head">
        <div class="mail-title-row">
          <span class="mail-title-icon" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="14" fill="#DC6803" fill-opacity="0.1"/>
              <path d="M7 9.5h14A1.5 1.5 0 0 1 22.5 11v7a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 18v-7A1.5 1.5 0 0 1 7 9.5Z" fill="#DC6803"/>
              <path d="m6.6 11 7.4 5 7.4-5" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <h1>收票邮箱</h1>
        </div>
        <div v-if="credentials" class="mail-address-row">
          <span class="mail-address" :title="credentials.email">{{ credentials.email }}</span>
          <button type="button" class="mail-link mail-edit" :disabled="busy" @click="openConnection">更换</button>
        </div>
        <div class="mail-toolbar">
          <button v-if="!credentials" type="button" class="mail-dialog-btn mail-dialog-primary" @click="openConnection">
            连接邮箱
          </button>
          <template v-else>
            <button type="button" class="mail-dialog-btn mail-dialog-primary" :disabled="busy" @click="sync">
              {{ operation === 'sync' ? '同步中…' : '同步邮件' }}
            </button>
            <button type="button" class="mail-link" :disabled="busy" @click="disconnect">断开连接</button>
          </template>
        </div>
      </header>
      <p v-if="error" class="mail-alert" role="alert">{{ error }}</p>
      <ul v-if="inbox?.messages.length" class="mail-list mail-messages" aria-label="最近邮件">
        <li v-for="message in inbox.messages" :key="message.uid">
          <button
            type="button" class="mail-message" :disabled="busy"
            :aria-pressed="selected?.uid === message.uid" @click="openMessage(message)"
          >
            <strong>{{ message.subject }}</strong>
            <span>{{ message.sender }}</span>
            <time>{{ formatDate(message.date) }}</time>
          </button>
        </li>
      </ul>
      <div v-else class="mail-list" role="status">
        <p>{{ !credentials ? '尚未连接邮箱' : inbox ? '收件箱暂无邮件' : '点击「同步邮件」读取收件箱' }}</p>
      </div>
    </section>

    <section class="mail-panel mail-main" :class="{ 'mail-detail': selected }" aria-label="邮件附件">
      <template v-if="selected">
        <header class="mail-detail-head">
          <h2>{{ selected.subject }}</h2>
          <p>{{ selected.sender }} <span>{{ formatDate(selected.date) }}</span></p>
        </header>
        <h3>发票附件</h3>
        <p v-if="operation === 'message'" role="status">正在读取附件…</p>
        <p v-else-if="attachments?.length === 0">邮件中没有支持导入的附件</p>
        <ul v-else-if="attachments" class="mail-attachments">
          <li v-for="attachment in attachments" :key="attachment.id">
            <div>
              <strong>{{ attachment.name }}</strong>
              <small>{{ (attachment.size / 1024).toFixed(1) }} KB</small>
            </div>
            <button
              v-if="attachment.canImport" type="button" class="mail-dialog-btn"
              :disabled="busy" @click="importAttachment(attachment)"
            >导入发票</button>
            <span v-else>超过 10 MB</span>
          </li>
        </ul>
        <p v-if="operation === 'attachment'" role="status">正在读取待导入附件…</p>
      </template>
      <template v-else>
        <img class="mail-illustration" :src="emptyMailIllustration" alt="" width="240" height="210">
        <p class="mail-caption">{{ credentials ? '选择邮件查看发票附件' : '连接已有邮箱，将邮件附件导入票夹' }}</p>
      </template>
    </section>

    <dialog
      ref="dialog" class="mail-dialog" aria-labelledby="mailConnectTitle"
      @close="code = ''" @cancel="busy && $event.preventDefault()"
    >
      <form class="mail-dialog-body" autocomplete="off" @submit.prevent="connect" @input="connectError = ''">
        <h2 id="mailConnectTitle">连接邮箱</h2>
        <p class="mail-dialog-tip">支持 QQ 邮箱和网易 163 邮箱。请先在网页版开启 IMAP。刷新页面后需重新连接。</p>
        <label for="mailAccount">邮箱地址</label>
        <input id="mailAccount" v-model="email" type="email" maxlength="257" required :disabled="busy" autofocus autocapitalize="none">
        <label for="mailCode">
          客户端授权码
          <span v-if="isNetEase && cleanCode" class="mail-code-length">已输入 {{ cleanCode.length }} 位</span>
        </label>
        <input
          id="mailCode" v-model="code" type="password" maxlength="128" autocomplete="off"
          placeholder="粘贴该邮箱生成的授权码" autocapitalize="none" aria-describedby="mailCodeHint"
          spellcheck="false" required :disabled="busy"
        >
        <p v-if="isNetEase" id="mailCodeHint" class="mail-dialog-tip">
          在网易网页版「设置 → POP3/SMTP/IMAP → 新增授权密码」复制完整的 16 位授权码。
        </p>
        <p v-else id="mailCodeHint" class="mail-dialog-tip">请使用邮箱网页版生成的客户端授权码。</p>
        <p v-if="connectError" class="mail-dialog-error" role="alert">{{ connectError }}</p>
        <footer>
          <button type="button" class="mail-dialog-btn" :disabled="busy" @click="dialog?.close()">取消</button>
          <button type="submit" class="mail-dialog-btn mail-dialog-primary" :disabled="busy">
            {{ operation === 'connect' ? '连接中…' : '测试并连接' }}
          </button>
        </footer>
      </form>
    </dialog>
  </div>
</template>
