<!-- 发票列表组件：展示列头、加载/错误/空状态、按月分组以及发票行和分类触发按钮。 -->
<script setup lang="ts">
import { useLibraryContext } from './useLibrary'

const {
  loading,
  error,
  workspace,
  hasFilters,
  search,
  rows,
  reset,
  refreshRows,
  groups,
  selection,
  collapsed,
  toggleChecks,
  detail,
  categoryRow,
  chooseCategoryFor,
} = useLibraryContext()
</script>

<template>
  <div class="il-head il-columns"><span>金额(元)/<wbr>开票时间</span><span>购销方</span><span>货物/服务</span><span>分类</span></div>
  <div id="invoiceList" :aria-busy="loading">
    <div v-if="error" class="il-empty" role="alert">{{ error }}<button @click="workspace?.refresh()">重新加载</button></div>
    <div v-else-if="loading" class="il-empty">正在加载发票…</div>
    <div v-else-if="!rows.length" class="il-empty">
      <template v-if="hasFilters || search">
        <svg class="il-empty-art" viewBox="0 0 240 160" aria-hidden="true">
          <ellipse cx="120" cy="134" rx="86" ry="13" fill="#eef0ec"/>
          <rect x="82" y="30" width="78" height="88" rx="9" fill="#fff" stroke="#d9ded8" stroke-width="2"/>
          <path d="M98 54h46M98 68h46M98 82h30" stroke="#c9d0c8" stroke-width="3" stroke-linecap="round"/>
          <circle cx="143" cy="99" r="17" fill="#fff7ef" stroke="#f0a36f" stroke-width="2"/>
          <path d="m136 99 5 5 9-10" fill="none" stroke="#f36d35" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M60 46c6-8 14-10 20-8M176 74c8 4 12 12 11 20" fill="none" stroke="#d7ddd6" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M58 96h12M64 90v12M172 34h10M177 29v10" stroke="#f3a781" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
        <p>没有符合条件的发票</p>
        <button @click="reset(); refreshRows()">清空条件</button>
      </template>
      <template v-else>
        <svg class="il-empty-art" viewBox="0 0 260 170" aria-hidden="true">
          <ellipse cx="130" cy="148" rx="98" ry="13" fill="#eff1ed"/>
          <path d="M38 118c-8-30 4-62 32-64 22-2 32 8 46 2 22-10 46-18 70-4 26 15 34 52 18 74-10 14-30 16-42 10-14-7-28-4-42 3-22 11-70 8-82-21Z" fill="#f5f7f3"/>
          <g transform="rotate(-7 122 84)">
            <rect x="76" y="26" width="92" height="110" rx="10" fill="#fff" stroke="#dfe4dd" stroke-width="2"/>
            <path d="M90 48h44M90 62h64M90 76h52M90 90h36" stroke="#cfd6cd" stroke-width="3.4" stroke-linecap="round"/>
            <path d="M90 104h26" stroke="#f3b48d" stroke-width="3.4" stroke-linecap="round"/>
          </g>
          <g transform="rotate(8 176 96)">
            <rect x="150" y="60" width="58" height="72" rx="8" fill="#fffdf9" stroke="#ecd9c8" stroke-width="2"/>
            <path d="M161 76h36M161 88h28" stroke="#e8cbb4" stroke-width="3" stroke-linecap="round"/>
            <circle cx="180" cy="107" r="13" fill="#fff1e4" stroke="#f08d4e" stroke-width="2"/>
            <path d="M174 107l4.5 4.5 8-8.5" fill="none" stroke="#ed6d33" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <path d="M55 62h12M61 56v12M198 40h10M203 35v10" stroke="#f3a781" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="66" cy="86" r="4" fill="#f6c8ab"/>
          <circle cx="208" cy="72" r="3" fill="#c9ded4"/>
        </svg>
        <strong>暂未添加发票</strong>
        <p>点击「添加发票」把发票收进你的票夹</p>
        <button id="emptyAdd" @click="workspace?.upload()">＋ 添加发票</button>
      </template>
    </div>
    <section v-for="[month,group] in groups" v-else :key="month">
      <div class="il-group">
        <input type="checkbox" :aria-label="'全选' + group.label + '的待报销发票'" :disabled="!group.ids.length"
          :checked="!!group.ids.length && group.ids.every(id => selection.has(id))"
          :indeterminate="group.ids.some(id => selection.has(id)) && !group.ids.every(id => selection.has(id))"
          @change="toggleChecks(group.ids)">
        <button :aria-expanded="!collapsed.has(month)" @click="collapsed.has(month) ? collapsed.delete(month) : collapsed.add(month)">
          <b>{{ group.label }}</b> ({{ group.entries.length }}张/<span class="il-group-total">{{ group.cents % 100 ? (group.cents / 100).toFixed(2) : group.cents / 100 }}</span>元)
          <svg viewBox="0 0 24 24"><path d="m5 15 7-7 7 7"/></svg>
        </button>
      </div>
      <div v-show="!collapsed.has(month)">
        <article v-for="row in group.entries" :key="row.id" class="il-row" :data-id="row.id">
          <input type="checkbox" :aria-label="'选择发票 ' + row.seller" :checked="selection.has(row.id)" :disabled="row.status === 'linked'" @change="toggleChecks([row.id])">
          <button class="il-columns il-invoice-open" @click="detail = row">
            <span><b class="il-amount">¥{{ row.amount.toFixed(2) }}</b><small>{{ row.date.replace('-', '年').replace('-', '月') }}日</small></span>
            <span>{{ row.buyer || '—' }}<small>{{ row.seller }}</small></span>
            <span>{{ row.goods || '—' }}</span>
          </button>
          <div class="il-row-category">
            <button type="button" class="il-tag il-category-trigger" :aria-label="`更改分类：${row.category}`"
              aria-controls="il-category-picker" :aria-expanded="categoryRow?.id === row.id"
              @click="chooseCategoryFor(row, $event)">{{ row.category }}</button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>