<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import emptyMailIllustration from '../assets/empty-mail.svg'

const props = defineProps<{ username?: string | null }>()

const DEFAULT_DOMAIN = '@piaojia.local'
const storedAddress = ref('')
const copyLabel = ref('复制')
const editDialog = ref<HTMLDialogElement>()
const addressInput = ref<HTMLInputElement>()
const draft = ref('')
const editError = ref('')
let copyTimer: ReturnType<typeof setTimeout> | undefined

const storageKey = computed(() => `piaojia.mailbox.${props.username || 'demo'}`)

function defaultAddress() {
  const name = (props.username || 'demo').trim().replace(/[^a-zA-Z0-9._-]/g, '')
  return `${name || 'demo'}${DEFAULT_DOMAIN}`
}

const address = computed(() => storedAddress.value || defaultAddress())

watch(
  storageKey,
  (key) => {
    try {
      storedAddress.value = localStorage.getItem(key) || ''
    } catch {
      storedAddress.value = ''
    }
  },
  { immediate: true },
)

function fallbackCopy(text: string) {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  area.remove()
  return copied
}

async function copyAddress() {
  if (copyTimer) clearTimeout(copyTimer)
  let copied = false
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(address.value)
      copied = true
    } catch {
      copied = false
    }
  }
  if (!copied) copied = fallbackCopy(address.value)
  copyLabel.value = copied ? '已复制' : '复制失败'
  copyTimer = setTimeout(() => {
    copyLabel.value = '复制'
  }, 1600)
}

function openEdit() {
  draft.value = address.value
  editError.value = ''
  editDialog.value?.showModal()
  void nextTick(() => {
    addressInput.value?.focus()
    addressInput.value?.select()
  })
}

function closeEdit() {
  editDialog.value?.close()
}

function resetAddress() {
  draft.value = defaultAddress()
  editError.value = ''
}

function saveAddress() {
  const value = draft.value.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    editError.value = '请输入有效的邮箱地址'
    return
  }
  storedAddress.value = value === defaultAddress() ? '' : value
  try {
    if (storedAddress.value) localStorage.setItem(storageKey.value, storedAddress.value)
    else localStorage.removeItem(storageKey.value)
  } catch {
    // 本机浏览器禁用存储时仍保留当前会话内的展示地址
  }
  editDialog.value?.close()
}

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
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
        <div class="mail-address-row">
          <span class="mail-address" :title="address">{{ address }}</span>
          <div class="mail-address-actions">
            <button type="button" class="mail-link mail-copy" :aria-label="`复制收票邮箱地址 ${address}`" @click="copyAddress">{{ copyLabel }}</button>
            <button type="button" class="mail-link mail-edit" aria-label="修改收票邮箱地址" @click="openEdit">修改</button>
          </div>
        </div>
      </header>
      <div class="mail-list" role="status">
        <p>暂无邮件</p>
      </div>
    </section>

    <section class="mail-panel mail-main" aria-label="收票邮箱说明">
      <img class="mail-illustration" :src="emptyMailIllustration" alt="" width="240" height="210">
      <p class="mail-caption"><span>用票夹收票邮箱，</span><strong>智能解析邮件发票</strong></p>
    </section>

    <dialog ref="editDialog" class="mail-dialog" aria-labelledby="mailEditTitle">
      <form class="mail-dialog-body" novalidate @submit.prevent="saveAddress">
        <h2 id="mailEditTitle">修改收票邮箱</h2>
        <p class="mail-dialog-tip">演示环境仅修改本机展示地址，不会连接真实邮箱。</p>
        <label for="mailAddressInput">收票邮箱地址</label>
        <input
          id="mailAddressInput"
          ref="addressInput"
          v-model="draft"
          type="email"
          name="mailAddress"
          maxlength="80"
          autocomplete="off"
          spellcheck="false"
          placeholder="name@piaojia.local"
        >
        <p v-if="editError" class="mail-dialog-error" role="alert">{{ editError }}</p>
        <button v-if="storedAddress" type="button" class="mail-reset" @click="resetAddress">恢复默认地址</button>
        <footer>
          <button type="button" class="mail-dialog-btn" @click="closeEdit">取消</button>
          <button type="submit" class="mail-dialog-btn mail-dialog-primary">保存</button>
        </footer>
      </form>
    </dialog>
  </div>
</template>