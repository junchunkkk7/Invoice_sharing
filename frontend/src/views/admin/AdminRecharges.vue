<!-- 管理后台充值记录组件：展示用户积分充值流水，对应应付金额为积分数 ÷ 10（1 元 = 10 积分）。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { icon, rmb } from './data'
import { useAdmin } from './useAdmin'

const { recharges, refreshing, refresh } = useAdmin()

const rechargeSearch = ref('')

const filteredRecharges = computed(() => {
  const keyword = rechargeSearch.value.trim().toLowerCase()
  return recharges.value.filter(
    (item) =>
      !keyword || `${item.user} ${item.username} ${item.note}`.toLowerCase().includes(keyword),
  )
})
</script>

<template>
  <section class="ad-section" aria-label="充值记录列表">
    <div class="ad-toolbar">
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="rechargeSearch" type="search" placeholder="搜索用户或备注" aria-label="搜索充值记录">
        </label>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>用户</th>
            <th class="ad-num">充值积分</th>
            <th class="ad-num">应付金额</th>
            <th>备注</th>
            <th>充值时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredRecharges" :key="item.id">
            <td>
              <div class="ad-person">
                <span class="ad-avatar is-sm">{{ item.user.slice(0, 1) }}</span>
                <div><b>{{ item.user }}</b><small>{{ item.username }}</small></div>
              </div>
            </td>
            <td class="ad-num ad-points">+{{ item.points }}</td>
            <td class="ad-num">{{ rmb.format(item.money) }}</td>
            <td class="ad-reason">{{ item.note }}</td>
            <td class="ad-time">{{ item.createdAt }}</td>
          </tr>
          <tr v-if="!filteredRecharges.length">
            <td colspan="5"><div class="ad-empty">暂无充值记录</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
