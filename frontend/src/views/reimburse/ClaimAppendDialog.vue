<!-- 追加发票弹窗组件：搜索待报销发票、支持逐条或全选勾选并将所选发票加入当前报销单。 -->
<script setup lang="ts">
import { useReimburseContext } from './useReimburse'
import { formatClaimDate, formatYuan } from './utils'

const {
  detailClaim,
  appendOpen,
  appendSearch,
  appendCandidates,
  appendSelected,
  appending,
  closeAppend,
  toggleAppend,
  toggleAppendAll,
  confirmAppend,
} = useReimburseContext()
</script>

<template>
  <div
    id="claimAppendModal"
    class="rb-modal"
    :hidden="!appendOpen"
    @click.self="closeAppend"
  >
    <div class="rb-modal-card rb-modal-wide" role="dialog" aria-modal="true" aria-labelledby="claimAppendTitle">
      <h2 id="claimAppendTitle">追加发票</h2>
      <p class="rb-modal-tip">从待报销发票中选择要加入「{{ detailClaim?.name || '报销单' }}」的发票。</p>
      <div class="rb-append-tools">
        <input
          v-model="appendSearch"
          type="search"
          placeholder="搜索购销方、货物/服务、分类"
          aria-label="搜索待报销发票"
        >
        <label class="rb-append-all">
          <input
            type="checkbox"
            :checked="!!appendCandidates.length && appendCandidates.every((item) => appendSelected.has(item.id))"
            :disabled="!appendCandidates.length"
            @change="toggleAppendAll"
          >
          <span>全选</span>
        </label>
      </div>
      <div class="rb-append-list" role="list" aria-label="待报销发票">
        <p v-if="!appendCandidates.length" class="rb-append-empty">
          {{ appendSearch.trim() ? '没有符合条件的待报销发票' : '没有可追加的待报销发票' }}
        </p>
        <label
          v-for="item in appendCandidates"
          :key="item.id"
          class="rb-append-row"
          :class="{ checked: appendSelected.has(item.id) }"
        >
          <input
            type="checkbox"
            :checked="appendSelected.has(item.id)"
            :aria-label="`选择 ${item.seller || item.name || '发票'}`"
            @change="toggleAppend(item.id)"
          >
          <span class="rb-append-amount">¥{{ formatYuan(item.amount) }}<small>{{ formatClaimDate(item.date) }}</small></span>
          <span class="rb-append-party">{{ item.buyer || '—' }}<small>{{ item.seller || '—' }}</small></span>
          <span class="rb-append-goods">{{ item.goods || '—' }}</span>
          <span class="rb-tag">{{ item.category || '未分类' }}</span>
        </label>
      </div>
      <div class="rb-modal-actions">
        <span class="rb-append-count">已选 <b>{{ appendSelected.size }}</b> 张</span>
        <button class="rb-modal-cancel" id="cancelAppendClaim" type="button" :disabled="appending" @click="closeAppend">取消</button>
        <button
          class="primary"
          id="confirmAppendClaim"
          type="button"
          :disabled="appending || !appendSelected.size"
          @click="confirmAppend"
        >{{ appending ? '正在追加…' : '确认追加' }}</button>
      </div>
    </div>
  </div>
</template>