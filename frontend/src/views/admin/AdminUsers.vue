<!-- 管理后台用户管理组件：展示站内用户并通过筛选、搜索和确认弹窗控制账号启用或停用。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { icon, userStatusMeta } from './data'
import type { UserStatus } from './types'
import { useAdmin } from './useAdmin'

const { users, refreshing, refresh, toggleUser } = useAdmin()

const userStatus = ref<'ALL' | UserStatus>('ALL')
const userSearch = ref('')

const filteredUsers = computed(() => {
  const keyword = userSearch.value.trim().toLowerCase()
  return users.value.filter(
    (item) =>
      (userStatus.value === 'ALL' || item.status === userStatus.value) &&
      (!keyword || `${item.name} ${item.username}`.toLowerCase().includes(keyword)),
  )
})
</script>

<template>
  <section class="ad-section" aria-label="用户列表">
    <div class="ad-toolbar">
      <div class="ad-tabs" role="group" aria-label="账号状态筛选">
        <button type="button" :aria-pressed="userStatus === 'ALL'" @click="userStatus = 'ALL'">全部<span>{{ users.length }}</span></button>
        <button type="button" :aria-pressed="userStatus === 'ACTIVE'" @click="userStatus = 'ACTIVE'">正常<span>{{ users.filter((u) => u.status === 'ACTIVE').length }}</span></button>
        <button type="button" :aria-pressed="userStatus === 'PENDING'" @click="userStatus = 'PENDING'">待审批<span>{{ users.filter((u) => u.status === 'PENDING').length }}</span></button>
        <button type="button" :aria-pressed="userStatus === 'DISABLED'" @click="userStatus = 'DISABLED'">已停用<span>{{ users.filter((u) => u.status === 'DISABLED').length }}</span></button>
      </div>
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="userSearch" type="search" placeholder="搜索姓名或用户名" aria-label="搜索用户">
        </label>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>用户</th>
            <th>账号类型</th>
            <th>状态</th>
            <th>发票数</th>
            <th>注册时间</th>
            <th class="ad-col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredUsers" :key="item.id">
            <td>
              <div class="ad-person">
                <span class="ad-avatar is-sm">{{ item.name.slice(0, 1) }}</span>
                <div><b>{{ item.name }}</b><small>{{ item.username }}</small></div>
              </div>
            </td>
            <td><span class="ad-badge is-gray">普通用户</span></td>
            <td><span class="ad-badge" :class="'is-' + userStatusMeta[item.status].tone">{{ userStatusMeta[item.status].label }}</span></td>
            <td>{{ item.invoices }} 张</td>
            <td class="ad-time">{{ item.createdAt }}</td>
            <td class="ad-col-actions">
              <button v-if="item.status === 'ACTIVE'" class="ad-btn is-sm is-danger" type="button" @click="toggleUser(item)">停用</button>
              <button v-else-if="item.status === 'DISABLED'" class="ad-btn is-sm is-primary" type="button" @click="toggleUser(item)">启用</button>
              <span v-else class="ad-done-note">等待审批</span>
            </td>
          </tr>
          <tr v-if="!filteredUsers.length">
            <td colspan="6"><div class="ad-empty">没有符合条件的用户</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>