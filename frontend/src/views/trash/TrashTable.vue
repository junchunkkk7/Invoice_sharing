<!-- 回收站表格组件：展示加载状态、发票表格、空状态以及带省略号的分页控件。 -->
<script setup lang="ts">
import { useTrashContext } from './useTrash'

const {
  RETENTION_DAYS,
  trash,
  loading,
  busy,
  selected,
  page,
  totalPages,
  pageRows,
  allSelected,
  someSelected,
  visiblePages,
  formatAmount,
  formatInvoiceDate,
  formatDeletedAt,
  expiryLabel,
  isExpiring,
  onRowCheck,
  onPageCheck,
  goPage,
  restoreOne,
  openConfirm,
} = useTrashContext()
</script>

<template>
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
</template>