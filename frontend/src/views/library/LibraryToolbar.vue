<!-- 发票库工具栏组件：提供排序、筛选面板、搜索框、清除筛选和移动端添加按钮。 -->
<script setup lang="ts">
import { useLibraryContext } from './useLibrary'

const {
  workspace,
  toolbar,
  menu,
  sort,
  hasFilters,
  sorts,
  choices,
  draft,
  selects,
  options,
  periods,
  period,
  invalid,
  search,
  emptyFilters,
  toggleMenu,
  chooseSort,
  recent,
  applyFilters,
  reset,
  refreshRows,
} = useLibraryContext()
</script>

<template>
  <div ref="toolbar" class="il-tools">
    <div class="il-trigger">
      <button id="sortBtn" class="il-square" aria-label="发票排序" :aria-expanded="menu === 'sort'" @click="toggleMenu('sort')">
        <svg viewBox="0 0 24 24"><path d="M3 6h9M3 11h6M3 16h3"/><path :d="sort.endsWith('asc') ? 'M18 18V6m-3 3 3-3 3 3' : 'M18 6v12m-3-3 3 3 3-3'"/></svg>
      </button>
      <div v-if="menu === 'sort'" class="il-pop il-sort">
        <button v-for="[key,label] in sorts" :key="key" :aria-pressed="key === sort" @click="chooseSort(key)">
          {{ label }}<svg v-if="key === sort" viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>
        </button>
      </div>
    </div>
    <div class="il-trigger">
      <button id="filterBtn" class="il-square" :class="{ applied: hasFilters }" aria-label="筛选发票" :aria-expanded="menu === 'filter'" @click="toggleMenu('filter')">
        <svg viewBox="0 0 24 24"><path d="M3 4h18v1l-7 8v8l-4-2v-6L3 5Z"/></svg>
      </button>
      <form v-if="menu === 'filter'" id="filterPanel" class="il-pop il-filter" @submit.prevent="applyFilters">
        <strong>添加筛选条件</strong>
        <div class="il-scroll">
          <fieldset v-for="group in choices" :key="group.key">
            <legend>{{ group.title }}</legend>
            <label v-for="[key,label] in group.values" :key="key">
              <input v-model="draft[group.key]" type="radio" :name="group.key" :value="key">{{ label }}
            </label>
          </fieldset>
          <label v-for="[key,label] in selects" :key="key">{{ label }}
            <select v-model="draft[key]" :name="key">
              <option value="">选择{{ label }}</option>
              <option v-for="value in options[key]" :key="value">{{ value }}</option>
            </select>
          </label>
          <div>金额
            <div class="il-range">
              <input id="minAmount" v-model="draft.min_amount" type="number" min="0" step="0.01" placeholder="￥" aria-label="最低金额">
              <span>–</span>
              <input id="maxAmount" v-model="draft.max_amount" type="number" min="0" step="0.01" placeholder="￥" aria-label="最高金额">
            </div>
          </div>
          <div>开票日期
            <div class="il-range">
              <input v-model="draft.start_date" type="date" aria-label="开始日期" @input="period = 0">
              <span>–</span>
              <input v-model="draft.end_date" type="date" aria-label="结束日期" @input="period = 0">
            </div>
            <div class="il-periods">
              <button v-for="[months,label] in periods" :key="months" type="button" :aria-pressed="period === months" @click="recent(months)">{{ label }}</button>
            </div>
          </div>
        </div>
        <p v-if="invalid" role="alert">{{ invalid }}</p>
        <div class="il-submit">
          <button type="button" @click="draft = emptyFilters(); period = 0; invalid = ''">清空选择</button>
          <button>查看结果</button>
        </div>
      </form>
    </div>
    <form class="il-search" role="search" @submit.prevent="refreshRows">
      <input id="searchInput" v-model="search" type="search" placeholder="搜索（购销方、货物/服务、分类）" aria-label="搜索发票" @focus="menu = ''">
      <button id="searchBtn" aria-label="搜索"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
    </form>
    <button v-if="hasFilters" class="il-clear" @click="reset(); refreshRows()">清除筛选</button>
    <button class="il-mobile-add" aria-label="添加发票" @click="workspace?.upload()">＋</button>
  </div>
</template>