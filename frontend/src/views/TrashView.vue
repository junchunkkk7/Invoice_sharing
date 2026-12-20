<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { invoiceApi, type UserInvoice } from '@/api/invoices'

const props = defineProps<{ active: boolean }>()

const PAGE_SIZE = 10
const RETENTION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

const trash = ref<UserInvoice[]>([])
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const selected = ref<string[]>([])
const page = ref(1)
const confirmDialog = ref<HTMLDialogElement | null>(null)
type ConfirmState = { kind: 'purge' | 'empty'; ids: string[]; count: number }
const confirmState = ref<ConfirmState | null>(null)

const totalPages = computed(() => Math.max(1, Math.ceil(trash.value.length / PAGE_SIZE)))
const pageRows = computed(() =>
  trash.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)
const pageIds = computed(() => pageRows.value.map((row) => row.id))
const allSelected = computed(
  () => pageIds.value.length > 0 && pageIds.value.every((id) => selected.value.includes(id)),
)
const someSelected = computed(
  () => pageIds.value.some((id) => selected.value.includes(id)) && !allSelected.value,
)
const visiblePages = computed<(number | string)[]>(() => {
  const total = totalPages.value
  const current = page.value
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, 'end', total]
  if (current >= total - 3) return [1, 'start', total - 4, total - 3, total - 2, total - 1, total]
  return [1, 'start', current - 1, current, current + 1, 'end', total]
})

function notify(message: string) {
  window.dispatchEvent(new CustomEvent('workspace:toast', { detail: message }))
}

function notifyChanged() {
  window.dispatchEvent(new CustomEvent('invoices:changed'))
}

function ensurePage() {
  if (page.value > totalPages.value) page.value = totalPages.value
  if (page.value < 1) page.value = 1
}

function removeLocal(ids: string[]) {
  const removed = new Set(ids)
  trash.value = trash.value.filter((row) => !removed.has(row.id))
  selected.value = selected.value.filter((id) => !removed.has(id))
  ensurePage()
}

async function loadTrash(showLoading = true) {
  if (showLoading) loading.value = true
  error.value = ''
  try {
    const result = await invoiceApi.list({ context: '1' })
    const rows = [...(result.trash || [])]
    rows.sort((a, b) => String(b.deleted_at || '').localeCompare(String(a.deleted_at || '')))
    trash.value = rows
    selected.value = selected.value.filter((id) => rows.some((row) => row.id === id))
    ensurePage()
  } catch (err) {
    error.value = (err as Error).message || '回收站加载失败，请稍后重试'
  } finally {
    if (showLoading) loading.value = false
  }
}

watch(
  () => props.active,
  (active) => {
    if (active) void loadTrash()
  },
  { immediate: true },
)

function parseServerDate(value?: string | null) {
  if (!value) return null
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function formatAmount(value: number) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}

function formatInvoiceDate(value?: string) {
  if (!value) return '—'
  const matched = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return matched ? `${matched[1]}年${matched[2]}月${matched[3]}日` : String(value)
}

function formatDeletedAt(value?: string | null) {
  const date = parseServerDate(value)
  if (!date) return '—'
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function expiryDays(row: UserInvoice) {
  const deletedAt = parseServerDate(row.deleted_at)
  if (!deletedAt) return null
  const expireAt = deletedAt.getTime() + RETENTION_DAYS * DAY_MS
  return Math.floor((expireAt - Date.now()) / DAY_MS)
}

function expiryLabel(row: UserInvoice) {
  const days = expiryDays(row)
  if (days === null) return '—'
  return days > 0 ? `${days} 天` : '即将删除'
}

function isExpiring(row: UserInvoice) {
  const days = expiryDays(row)
  return days !== null && days <= 3
}

function toggleRow(id: string, checked: boolean) {
  if (checked) {
    if (!selected.value.includes(id)) selected.value = [...selected.value, id]
  } else {
    selected.value = selected.value.filter((item) => item !== id)
  }
}

function onRowCheck(id: string, event: Event) {
  toggleRow(id, (event.target as HTMLInputElement).checked)
}

function togglePage(checked: boolean) {
  const ids = pageIds.value
  if (checked) {
    const merged = new Set([...selected.value, ...ids])
    selected.value = [...merged]
  } else {
    selected.value = selected.value.filter((id) => !ids.includes(id))
  }
}

function onPageCheck(event: Event) {
  togglePage((event.target as HTMLInputElement).checked)
}

function goPage(next: number) {
  if (next < 1 || next > totalPages.value) return
  page.value = next
}

async function restoreOne(row: UserInvoice) {
  if (busy.value) return
  busy.value = true
  try {
    await invoiceApi.restore(row.id)
    removeLocal([row.id])
    notify('已恢复到发票列表')
    notifyChanged()
  } catch (err) {
    notify((err as Error).message || '恢复失败，请稍后重试')
  } finally {
    busy.value = false
  }
}

async function restoreSelected() {
  const ids = [...selected.value]
  if (!ids.length || busy.value) return
  busy.value = true
  try {
    await invoiceApi.restoreMany(ids)
    removeLocal(ids)
    notify(`已恢复 ${ids.length} 张发票`)
    notifyChanged()
  } catch (err) {
    notify((err as Error).message || '恢复失败，请稍后重试')
  } finally {
    busy.value = false
  }
}

async function restoreAll() {
  const ids = trash.value.map((row) => row.id)
  if (!ids.length || busy.value) return
  busy.value = true
  try {
    await invoiceApi.restoreMany(ids)
    removeLocal(ids)
    notify(`已恢复全部 ${ids.length} 张发票`)
    notifyChanged()
  } catch (err) {
    notify((err as Error).message || '恢复失败，请稍后重试')
  } finally {
    busy.value = false
  }
}

function openConfirm(kind: ConfirmState['kind'], ids: string[]) {
  if (busy.value) return
  const count = kind === 'empty' ? trash.value.length : ids.length
  if (!count) return
  confirmState.value = { kind, ids, count }
  confirmDialog.value?.showModal()
}

function closeConfirm() {
  if (confirmDialog.value?.open) confirmDialog.value.close()
  confirmState.value = null
}

async function confirmDanger() {
  const state = confirmState.value
  if (!state || busy.value) return
  busy.value = true
  try {
    if (state.kind === 'empty') {
      const result = await invoiceApi.emptyTrash()
      removeLocal(trash.value.map((row) => row.id))
      notify(result.purged > 0 ? `已清空回收站（${result.purged} 张发票）` : '回收站已清空')
    } else {
      const result = await invoiceApi.purge(state.ids)
      removeLocal(state.ids)
      notify(`已彻底删除 ${result.purged} 张发票`)
    }
    closeConfirm()
    notifyChanged()
  } catch (err) {
    closeConfirm()
    notify((err as Error).message || '删除失败，请稍后重试')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="trash-shell">
    <div class="trash-topbar">
      <div class="trash-tabs" role="tablist" aria-label="回收站类型">
        <button type="button" class="trash-tab is-active" role="tab" aria-selected="true">发票</button>
        <button type="button" class="trash-tab" role="tab" aria-selected="false" disabled title="暂不支持">报销单</button>
        <button type="button" class="trash-tab" role="tab" aria-selected="false" disabled title="暂不支持">邮件</button>
      </div>
      <div class="trash-actions" aria-label="回收站操作">
        <button
          type="button"
          class="trash-btn trash-btn-outline-restore"
          :disabled="!selected.length || busy"
          @click="restoreSelected"
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7"/><path d="M3.5 3.8v3.6h3.6"/>
          </svg>
          恢复已选
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-outline-danger"
          :disabled="!selected.length || busy"
          @click="openConfirm('purge', [...selected])"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l.8 12.1A2 2 0 0 0 9.3 21h5.4a2 2 0 0 0 2-1.9L17.5 7"/><path d="M10 11v6M14 11v6"/>
          </svg>
          彻底删除已选
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-solid-restore"
          :disabled="!trash.length || busy"
          @click="restoreAll"
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7"/><path d="M3.5 3.8v3.6h3.6"/><path d="M7.5 10.2l1.8 1.8 3.4-3.6"/>
          </svg>
          全部恢复
        </button>
        <button
          type="button"
          class="trash-btn trash-btn-solid-danger"
          :disabled="!trash.length || busy"
          @click="openConfirm('empty', [])"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l.8 12.1A2 2 0 0 0 9.3 21h5.4a2 2 0 0 0 2-1.9L17.5 7"/><path d="M10 11v6M14 11v6"/>
          </svg>
          清空回收站
        </button>
      </div>
    </div>

    <p v-if="error" class="trash-error" role="alert">{{ error }}</p>

    <div id="trashList" class="trash-list">
      <div v-if="loading" class="trash-loading">正在加载回收站…</div>
      <template v-else-if="trash.length">
        <table class="trash-table">
          <colgroup>
            <col class="trash-col-select" />
            <col class="trash-col-amount" />
            <col class="trash-col-party" />
            <col class="trash-col-deleted" />
            <col class="trash-col-expire" />
            <col class="trash-col-action" />
          </colgroup>
          <thead>
            <tr>
              <th class="trash-th trash-th-check" scope="col">
                <input
                  class="trash-check"
                  type="checkbox"
                  aria-label="全选当前页发票"
                  :checked="allSelected"
                  :indeterminate="someSelected"
                  :disabled="!pageRows.length || busy"
                  @change="onPageCheck"
                />
              </th>
              <th class="trash-th" scope="col">金额(元)/开票时间</th>
              <th class="trash-th" scope="col">购销方</th>
              <th class="trash-th" scope="col">删除时间</th>
              <th class="trash-th" scope="col">有效期</th>
              <th class="trash-th" scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in pageRows"
              :key="row.id"
              class="trash-row-item"
              :class="{ 'is-selected': selected.includes(row.id) }"
            >
              <td class="trash-td trash-td-check">
                <input
                  class="trash-check"
                  type="checkbox"
                  :aria-label="`选择 ${row.name}`"
                  :checked="selected.includes(row.id)"
                  :disabled="busy"
                  @change="onRowCheck(row.id, $event)"
                />
              </td>
              <td class="trash-td">
                <div class="trash-amount-cell">
                  <span class="trash-amount">¥{{ formatAmount(row.amount) }}</span>
                  <span class="trash-invoice-date">{{ formatInvoiceDate(row.date) }}</span>
                </div>
              </td>
              <td class="trash-td">
                <div class="trash-party-cell">
                  <span class="trash-seller" :title="row.seller || ''">{{ row.seller || '—' }}</span>
                  <span class="trash-buyer" :title="row.buyer || ''">{{ row.buyer || '—' }}</span>
                </div>
              </td>
              <td class="trash-td">
                <span class="trash-deleted-at">{{ formatDeletedAt(row.deleted_at) }}</span>
              </td>
              <td class="trash-td">
                <span
                  class="trash-expiry"
                  :class="{ 'is-urgent': isExpiring(row) }"
                  :title="`删除后保留 ${RETENTION_DAYS} 天`"
                >{{ expiryLabel(row) }}</span>
              </td>
              <td class="trash-td">
                <div class="trash-row-actions">
                  <button
                    type="button"
                    class="trash-link-restore"
                    :data-restore="row.id"
                    :disabled="busy"
                    @click.stop="restoreOne(row)"
                  >恢复</button>
                  <span class="trash-row-divider" aria-hidden="true"></span>
                  <button
                    type="button"
                    class="trash-link-purge"
                    :disabled="busy"
                    @click.stop="openConfirm('purge', [row.id])"
                  >彻底删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
      <div v-else class="placeholder-card trash-empty">
        <span class="trash-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="48" height="48" fill="none">
            <rect x="9" y="13" width="30" height="27" rx="6" fill="#f2f4f7"/>
            <path d="M18 13V10.5A2.5 2.5 0 0 1 20.5 8h7a2.5 2.5 0 0 1 2.5 2.5V13" stroke="#98a2b3" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M7 13h34" stroke="#98a2b3" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M20 21v11M28 21v11" stroke="#98a2b3" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </span>
        <p>回收站为空</p>
        <span>删除的发票会显示在这里，可随时恢复。</span>
      </div>
    </div>

    <div v-if="trash.length" class="trash-pagination" aria-label="回收站分页">
      <span class="trash-total">共 {{ trash.length }} 条</span>
      <button
        type="button"
        class="trash-page-arrow"
        aria-label="上一页"
        :disabled="page <= 1"
        @click="goPage(page - 1)"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 3.5 5 8l4.5 4.5"/></svg>
      </button>
      <template v-for="item in visiblePages" :key="String(item)">
        <span v-if="typeof item === 'string'" class="trash-page-ellipsis">…</span>
        <button
          v-else
          type="button"
          class="trash-page-number"
          :class="{ 'is-active': item === page }"
          :aria-current="item === page ? 'page' : undefined"
          @click="goPage(item)"
        >{{ item }}</button>
      </template>
      <button
        type="button"
        class="trash-page-arrow"
        aria-label="下一页"
        :disabled="page >= totalPages"
        @click="goPage(page + 1)"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5 11 8l-4.5 4.5"/></svg>
      </button>
    </div>

    <dialog
      ref="confirmDialog"
      class="trash-dialog"
      aria-labelledby="trashConfirmTitle"
      @close="confirmState = null"
      @cancel.prevent="closeConfirm"
    >
      <template v-if="confirmState">
        <div class="trash-dialog-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 8v5"/><circle cx="12" cy="16.5" r=".8" fill="currentColor" stroke="none"/><path d="M10.3 4.2 2.7 17.4A2 2 0 0 0 4.4 20.4h15.2a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"/>
          </svg>
        </div>
        <h2 id="trashConfirmTitle">{{ confirmState.kind === 'empty' ? '清空回收站' : '彻底删除发票' }}</h2>
        <p v-if="confirmState.kind === 'empty'">
          确定清空回收站中的全部 {{ confirmState.count }} 张发票吗？清空后无法恢复。
        </p>
        <p v-else>
          确定彻底删除选中的 {{ confirmState.count }} 张发票吗？删除后无法恢复。
        </p>
        <div class="trash-dialog-actions">
          <button type="button" class="trash-dialog-cancel" :disabled="busy" @click="closeConfirm">取消</button>
          <button type="button" class="trash-dialog-danger" :disabled="busy" @click="confirmDanger">
            {{ busy ? '处理中…' : (confirmState.kind === 'empty' ? '确认清空' : '确认彻底删除') }}
          </button>
        </div>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.trash-shell {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
  color: #1d1f23;
  font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif;
}

.trash-topbar {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 18px 0;
}

.trash-tabs {
  display: flex;
  align-items: center;
  gap: 34px;
  height: 46px;
  flex: none;
}

.trash-tab {
  position: relative;
  height: 46px;
  padding: 12px 0;
  border: 0;
  background: transparent;
  color: rgba(0, 0, 0, 0.25);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
  cursor: not-allowed;
  white-space: nowrap;
}

.trash-tab.is-active {
  color: #1d1f23;
  cursor: default;
}

.trash-tab.is-active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: #1d1f23;
}

.trash-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}

.trash-btn {
  height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid #d0d5dd;
  border-radius: 8px;
  background: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}

.trash-btn svg {
  flex: none;
}

.trash-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.trash-btn-outline-restore {
  color: #35ad77;
}

.trash-btn-outline-restore:hover:not(:disabled) {
  background: #f9fafb;
}

.trash-btn-outline-danger {
  color: #ed7d75;
}

.trash-btn-outline-danger:hover:not(:disabled) {
  background: #fff1f0;
}

.trash-btn-solid-restore {
  color: #35ad77;
  background: #effffa;
  border-color: #d6f3e9;
}

.trash-btn-solid-restore:hover:not(:disabled) {
  background: #e0fff5;
}

.trash-btn-solid-danger {
  color: #ed7d75;
  background: #fef3f2;
  border-color: #fde1e1;
}

.trash-btn-solid-danger:hover:not(:disabled) {
  background: #fee9e8;
}

.trash-error {
  margin: 10px 18px 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fef3f2;
  color: #d92d20;
  font-size: 13px;
  line-height: 20px;
}

.trash-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  margin-top: 1px;
}

.trash-table {
  width: 100%;
  min-width: 860px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.trash-col-select {
  width: 58px;
}

.trash-col-amount {
  width: 174px;
}

.trash-col-party {
  width: auto;
}

.trash-col-deleted {
  width: 184px;
}

.trash-col-expire {
  width: 128px;
}

.trash-col-action {
  width: 196px;
}

.trash-th {
  height: 50px;
  padding: 16px 12px 16px 0;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
  color: #1d1f23;
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
  text-align: left;
  white-space: nowrap;
}

.trash-th-check {
  padding: 0;
  text-align: center;
}

.trash-check {
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  margin: 0;
  display: inline-grid;
  place-content: center;
  border: 1px solid #d0d5dd;
  border-radius: 4px;
  background: #fff;
  vertical-align: middle;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.trash-check:checked,
.trash-check:indeterminate {
  background: #1d1f23;
  border-color: #1d1f23;
}

.trash-check:checked::after {
  content: "";
  width: 9px;
  height: 5px;
  border-left: 2px solid #fff;
  border-bottom: 2px solid #fff;
  transform: translateY(-1px) rotate(-45deg);
}

.trash-check:indeterminate::after {
  content: "";
  width: 8px;
  height: 2px;
  border-radius: 1px;
  background: #fff;
}

.trash-check:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.trash-check:focus-visible {
  outline: 2px solid #98a2b3;
  outline-offset: 2px;
}

.trash-row-item {
  cursor: default;
}

.trash-row-item:hover {
  background: #fafafa;
}

.trash-row-item.is-selected {
  background: #f9fafb;
}

.trash-td {
  height: 64px;
  padding: 8px 12px 8px 0;
  border-bottom: 1px solid #f2f4f7;
  vertical-align: middle;
  color: #1d1f23;
  font-size: 14px;
  line-height: 22px;
}

.trash-td-check {
  padding: 8px 0;
  text-align: center;
}

.trash-amount-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.trash-amount {
  color: #1d1f23;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  white-space: nowrap;
}

.trash-invoice-date {
  color: #7a7f89;
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
}

.trash-party-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 14px;
  line-height: 20px;
}

.trash-seller,
.trash-buyer {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trash-seller {
  color: #40444d;
}

.trash-buyer {
  color: #7a7f89;
}

.trash-deleted-at {
  color: #7a7f89;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
}

.trash-expiry {
  color: #7a7f89;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
}

.trash-expiry.is-urgent {
  color: #f5222d;
}

.trash-row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.trash-row-divider {
  width: 1px;
  height: 14px;
  background: #e4e7ec;
}

.trash-link-restore,
.trash-link-purge {
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  cursor: pointer;
}

.trash-link-restore {
  color: #35ad77;
}

.trash-link-restore:hover:not(:disabled) {
  color: #2d9668;
}

.trash-link-purge {
  color: #ed7d75;
}

.trash-link-purge:hover:not(:disabled) {
  color: #e56b62;
}

.trash-link-restore:disabled,
.trash-link-purge:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.trash-loading {
  padding: 56px 20px;
  color: #7a7f89;
  font-size: 14px;
  text-align: center;
}

.trash-empty {
  min-height: 280px;
  margin: 0;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #7a7f89;
  text-align: center;
}

.trash-empty p {
  margin: 4px 0 0;
  color: #40444d;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.trash-empty > span:last-child {
  font-size: 13px;
  line-height: 20px;
}

.trash-empty-icon {
  display: inline-flex;
}

.trash-pagination {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 16px 14px;
  background: #fff;
}

.trash-total {
  margin-right: 4px;
  color: #1d1f23;
  font-size: 14px;
  line-height: 32px;
}

.trash-page-arrow,
.trash-page-number {
  box-sizing: border-box;
  height: 32px;
  min-width: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-family: inherit;
  font-size: 14px;
  line-height: 30px;
  cursor: pointer;
}

.trash-page-arrow {
  padding: 0;
  border: 0;
  background: transparent;
  color: #7a7f89;
}

.trash-page-arrow:hover:not(:disabled) {
  background: #f2f4f7;
  color: #1d1f23;
}

.trash-page-arrow:disabled {
  color: #d0d5dd;
  cursor: not-allowed;
}

.trash-page-number {
  padding: 0 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #40444d;
}

.trash-page-number:hover {
  background: #f2f4f7;
}

.trash-page-number.is-active {
  border-color: #1d1f23;
  background: #fff;
  color: #1d1f23;
  font-weight: 600;
}

.trash-page-ellipsis {
  width: 24px;
  color: #98a2b3;
  font-size: 14px;
  text-align: center;
}

.trash-dialog {
  width: min(420px, calc(100vw - 32px));
  padding: 24px;
  border: 0;
  border-radius: 14px;
  background: #fff;
  color: #1d1f23;
  box-shadow: 0 20px 48px rgba(16, 24, 40, 0.18);
  font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif;
}

.trash-dialog::backdrop {
  background: rgba(16, 24, 40, 0.42);
}

.trash-dialog[open] {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.trash-dialog-icon {
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #fef3f2;
  color: #ed7d75;
}

.trash-dialog h2 {
  margin: 14px 0 8px;
  color: #1d1f23;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
}

.trash-dialog p {
  margin: 0;
  color: #667085;
  font-size: 14px;
  line-height: 22px;
}

.trash-dialog-actions {
  width: 100%;
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 22px;
}

.trash-dialog-cancel,
.trash-dialog-danger {
  min-width: 112px;
  height: 38px;
  padding: 0 16px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  cursor: pointer;
}

.trash-dialog-cancel {
  border: 1px solid #d0d5dd;
  background: #fff;
  color: #40444d;
}

.trash-dialog-cancel:hover:not(:disabled) {
  background: #f9fafb;
}

.trash-dialog-danger {
  border: 1px solid #ed7d75;
  background: #ed7d75;
  color: #fff;
}

.trash-dialog-danger:hover:not(:disabled) {
  background: #e56b62;
  border-color: #e56b62;
}

.trash-dialog-cancel:disabled,
.trash-dialog-danger:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.trash-dialog-cancel:focus-visible,
.trash-dialog-danger:focus-visible,
.trash-btn:focus-visible,
.trash-link-restore:focus-visible,
.trash-link-purge:focus-visible,
.trash-page-arrow:focus-visible,
.trash-page-number:focus-visible {
  outline: 2px solid #98a2b3;
  outline-offset: 2px;
}

@media (max-width: 1100px) {
  .trash-topbar {
    flex-wrap: wrap;
    row-gap: 8px;
    padding-bottom: 8px;
  }

  .trash-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 920px) {
  .trash-table {
    min-width: 820px;
  }

  .trash-topbar {
    padding: 10px 12px 4px;
  }

  .trash-tabs {
    gap: 24px;
  }

  .trash-actions {
    gap: 8px;
  }

  .trash-btn {
    height: 36px;
    padding: 5px 10px;
    font-size: 13px;
  }

  .trash-pagination {
    padding: 10px 12px 12px;
  }
}

@media (max-width: 520px) {
  .trash-btn {
    flex: 1 1 calc(50% - 4px);
    justify-content: center;
  }

  .trash-total {
    font-size: 13px;
  }
}
</style>