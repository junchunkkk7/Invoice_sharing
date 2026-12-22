<!-- 管理后台发票管理组件：展示发票审核列表，支持状态筛选、搜索及通过、驳回、下架、恢复操作。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { icon, invoiceStatusMeta, rmb } from './data'
import type { InvoiceStatus } from './types'
import { useAdmin } from './useAdmin'

const { invoices, refreshing, refresh, approveInvoice, removeInvoice, restoreInvoice, viewInvoiceFile } = useAdmin()

const invoiceTabs: { value: 'ALL' | InvoiceStatus; label: string }[] = [
  { value: 'PENDING', label: '待审核' },
  { value: 'APPROVED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'USED', label: '已被使用' },
  { value: 'REMOVED', label: '已下架' },
  { value: 'ALL', label: '全部' },
]
const invoiceTab = ref<'ALL' | InvoiceStatus>('PENDING')
const invoiceSearch = ref('')

function invoiceCount(tab: 'ALL' | InvoiceStatus) {
  return tab === 'ALL' ? invoices.value.length : invoices.value.filter((item) => item.status === tab).length
}

const filteredInvoices = computed(() => {
  const keyword = invoiceSearch.value.trim().toLowerCase()
  return invoices.value.filter(
    (item) =>
      (invoiceTab.value === 'ALL' || item.status === invoiceTab.value) &&
      (!keyword || `${item.title} ${item.seller} ${item.code} ${item.uploader}`.toLowerCase().includes(keyword)),
  )
})
</script>

<template>
  <section class="ad-section" aria-label="发票审核列表">
    <div class="ad-toolbar">
      <div class="ad-tabs" role="group" aria-label="发票状态">
        <button
          v-for="tab in invoiceTabs"
          :key="tab.value"
          type="button"
          :aria-pressed="invoiceTab === tab.value"
          @click="invoiceTab = tab.value"
        >
          {{ tab.label }}<span>{{ invoiceCount(tab.value) }}</span>
        </button>
      </div>
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="invoiceSearch" type="search" placeholder="搜索发票内容、销售方或上传人" aria-label="搜索发票">
        </label>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>发票</th>
            <th>销售方</th>
            <th class="ad-num">金额</th>
            <th>上传人</th>
            <th>提交时间</th>
            <th>状态</th>
            <th class="ad-col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredInvoices" :key="item.id">
            <td>
              <div class="ad-invoice-title"><b>{{ item.title }}</b><small>{{ item.code }}</small></div>
            </td>
            <td>{{ item.seller }}</td>
            <td class="ad-num ad-amount">{{ rmb.format(item.amount) }}</td>
            <td>{{ item.uploader }}</td>
            <td class="ad-time">{{ item.submittedAt }}</td>
            <td><span class="ad-badge" :class="'is-' + invoiceStatusMeta[item.status].tone">{{ invoiceStatusMeta[item.status].label }}</span></td>
            <td class="ad-col-actions">
              <button class="ad-btn is-sm" type="button" @click="viewInvoiceFile(item)">查看原件</button>
              <template v-if="item.status === 'PENDING'">
                <button class="ad-btn is-sm is-primary" type="button" @click="approveInvoice(item)">通过</button>
                <button class="ad-btn is-sm is-danger" type="button" @click="removeInvoice(item, '驳回')">驳回</button>
              </template>
              <button v-else-if="item.status === 'APPROVED'" class="ad-btn is-sm is-danger" type="button" @click="removeInvoice(item, '下架')">下架</button>
              <button v-else-if="item.status === 'REJECTED' || item.status === 'REMOVED'" class="ad-btn is-sm is-primary" type="button" @click="restoreInvoice(item)">恢复</button>
            </td>
          </tr>
          <tr v-if="!filteredInvoices.length">
            <td colspan="7"><div class="ad-empty">没有符合条件的发票</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>