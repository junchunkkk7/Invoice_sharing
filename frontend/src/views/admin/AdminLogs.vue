<!-- 管理后台审计日志组件：展示管理员操作记录并支持按操作人、类型或说明关键词搜索。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { icon } from './data'
import { useAdmin } from './useAdmin'

const { logs, refreshing, refresh } = useAdmin()

const logSearch = ref('')
const filteredLogs = computed(() => {
  const keyword = logSearch.value.trim().toLowerCase()
  if (!keyword) return logs.value
  return logs.value.filter((item) => `${item.operator} ${item.action} ${item.target} ${item.detail}`.toLowerCase().includes(keyword))
})
</script>

<template>
  <section class="ad-section" aria-label="审计日志列表">
    <div class="ad-toolbar">
      <div class="ad-tabs" role="group" aria-label="日志概览">
        <button type="button" aria-pressed="true">全部记录<span>{{ logs.length }}</span></button>
      </div>
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="logSearch" type="search" placeholder="搜索操作人、类型或说明" aria-label="搜索审计日志">
        </label>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>操作人</th>
            <th>操作类型</th>
            <th>操作对象</th>
            <th>说明</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredLogs" :key="item.id">
            <td class="ad-time">{{ item.time }}</td>
            <td>{{ item.operator }}</td>
            <td><span class="ad-badge is-gray">{{ item.action }}</span></td>
            <td>{{ item.target }}</td>
            <td class="ad-reason">{{ item.detail }}</td>
          </tr>
          <tr v-if="!filteredLogs.length">
            <td colspan="5"><div class="ad-empty">没有符合条件的日志</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>