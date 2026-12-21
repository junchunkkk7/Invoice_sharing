<!-- 管理后台账号审批组件：展示账号申请列表，支持按状态筛选、搜索、通过和带原因拒绝。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { applicationStatusMeta, icon } from './data'
import type { StatusTab } from './types'
import { useAdmin } from './useAdmin'

const { applications, refreshing, refresh, approveApplication, rejectApplication } = useAdmin()

const appTabs: { value: StatusTab; label: string }[] = [
  { value: 'PENDING', label: '待审批' },
  { value: 'APPROVED', label: '已通过' },
  { value: 'REJECTED', label: '已拒绝' },
  { value: 'ALL', label: '全部' },
]
const appTab = ref<StatusTab>('PENDING')
const appSearch = ref('')

function appCount(tab: StatusTab) {
  return tab === 'ALL' ? applications.value.length : applications.value.filter((item) => item.status === tab).length
}

const filteredApplications = computed(() => {
  const keyword = appSearch.value.trim().toLowerCase()
  return applications.value.filter(
    (item) =>
      (appTab.value === 'ALL' || item.status === appTab.value) &&
      (!keyword || `${item.name} ${item.username} ${item.reason}`.toLowerCase().includes(keyword)),
  )
})
</script>

<template>
  <section class="ad-section" aria-label="账号审批列表">
    <div class="ad-toolbar">
      <div class="ad-tabs" role="group" aria-label="申请状态">
        <button
          v-for="tab in appTabs"
          :key="tab.value"
          type="button"
          :aria-pressed="appTab === tab.value"
          @click="appTab = tab.value"
        >
          {{ tab.label }}<span>{{ appCount(tab.value) }}</span>
        </button>
      </div>
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="appSearch" type="search" placeholder="搜索姓名、用户名或理由" aria-label="搜索账号申请">
        </label>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>申请人</th>
            <th>申请理由</th>
            <th>提交时间</th>
            <th>状态</th>
            <th class="ad-col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredApplications" :key="item.id">
            <td>
              <div class="ad-person">
                <span class="ad-avatar is-sm">{{ item.name.slice(0, 1) }}</span>
                <div><b>{{ item.name }}</b><small>{{ item.username }}</small></div>
              </div>
            </td>
            <td class="ad-reason">{{ item.reason }}</td>
            <td class="ad-time">{{ item.submittedAt }}</td>
            <td>
              <span class="ad-badge" :class="'is-' + applicationStatusMeta[item.status].tone">{{ applicationStatusMeta[item.status].label }}</span>
              <small v-if="item.rejectReason" class="ad-subline">{{ item.rejectReason }}</small>
            </td>
            <td class="ad-col-actions">
              <template v-if="item.status === 'PENDING'">
                <button class="ad-btn is-sm is-primary" type="button" @click="approveApplication(item)">通过</button>
                <button class="ad-btn is-sm is-danger" type="button" @click="rejectApplication(item)">拒绝</button>
              </template>
              <span v-else class="ad-done-note">{{ item.reviewedBy }} · {{ item.reviewedAt }}</span>
            </td>
          </tr>
          <tr v-if="!filteredApplications.length">
            <td colspan="5"><div class="ad-empty">没有符合条件的账号申请</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>