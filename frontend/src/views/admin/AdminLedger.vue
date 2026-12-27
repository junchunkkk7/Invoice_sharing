<!-- 管理后台积分流水组件：展示全部积分变动（充值、兑换、共享结算、管理员赠送与赠送撤销），并提供管理员赠送与撤销入口。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'

import { icon, pointsTypeMeta } from './data'
import type { PointsType } from './types'
import { useAdmin } from './useAdmin'

const { ledger, refreshing, refresh, grantPoints, revokeGrant } = useAdmin()

const ledgerTabs: { value: 'ALL' | PointsType; label: string }[] = [
  { value: 'ALL', label: '全部' },
  { value: 'RECHARGE', label: '充值' },
  { value: 'REDEEM', label: '兑换人民币' },
  { value: 'USE_SHARE', label: '使用共享发票' },
  { value: 'SHARE_EARN', label: '共享收益 70%' },
  { value: 'PLATFORM', label: '平台分成 30%' },
  { value: 'ADJUST', label: '手动调整' },
  { value: 'ADMIN_GRANT', label: '管理员赠送' },
  { value: 'ADMIN_GRANT_REVOKE', label: '赠送撤销' },
]
const ledgerTab = ref<'ALL' | PointsType>('ALL')
const ledgerSearch = ref('')

function ledgerCount(tab: 'ALL' | PointsType) {
  return tab === 'ALL' ? ledger.value.length : ledger.value.filter((item) => item.type === tab).length
}

const filteredLedger = computed(() => {
  const keyword = ledgerSearch.value.trim().toLowerCase()
  return ledger.value.filter(
    (item) =>
      (ledgerTab.value === 'ALL' || item.type === ledgerTab.value) &&
      (!keyword || `${item.user} ${item.username} ${item.note}`.toLowerCase().includes(keyword)),
  )
})
</script>

<template>
  <section class="ad-section" aria-label="积分流水列表">
    <div class="ad-toolbar ad-ledger-toolbar">
      <div class="ad-ledger-tabbar">
        <div class="ad-tabs" role="group" aria-label="积分流水类型">
          <button
            v-for="tab in ledgerTabs"
            :key="tab.value"
            type="button"
            :aria-pressed="ledgerTab === tab.value"
            @click="ledgerTab = tab.value"
          >
            {{ tab.label }}<span>{{ ledgerCount(tab.value) }}</span>
          </button>
        </div>
      </div>
      <div class="ad-toolbar-right">
        <label class="ad-search">
          <span v-html="icon('search')"></span>
          <input v-model="ledgerSearch" type="search" placeholder="搜索用户或备注" aria-label="搜索积分流水">
        </label>
        <button type="button" class="ad-btn is-sm is-primary ad-ledger-grant-btn" @click="grantPoints">
          <span v-html="icon('gift')"></span>管理员赠送
        </button>
        <button class="ad-btn is-square" :class="{ 'is-loading': refreshing }" type="button" aria-label="刷新列表" title="刷新列表" @click="refresh" v-html="icon('refresh')"></button>
      </div>
    </div>
    <div class="ad-table-wrap">
      <table class="ad-table">
        <thead>
          <tr>
            <th>用户</th>
            <th class="ad-num">积分变动</th>
            <th class="ad-num">变动后余额</th>
            <th>类型</th>
            <th>备注</th>
            <th>时间</th>
            <th class="ad-col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredLedger" :key="item.id">
            <td>
              <div class="ad-person">
                <span class="ad-avatar is-sm">{{ item.user.slice(0, 1) }}</span>
                <div><b>{{ item.user }}</b><small>{{ item.username }}</small></div>
              </div>
            </td>
            <td class="ad-num" :class="item.delta >= 0 ? 'ad-points is-plus' : 'ad-points is-minus'">{{ item.delta >= 0 ? '+' : '' }}{{ item.delta }}</td>
            <td class="ad-num">{{ item.balanceAfter }}</td>
            <td><span class="ad-badge" :class="'is-' + pointsTypeMeta[item.type].tone">{{ pointsTypeMeta[item.type].label }}</span></td>
            <td class="ad-reason">{{ item.note }}</td>
            <td class="ad-time">{{ item.createdAt }}</td>
            <td class="ad-col-actions">
              <template v-if="item.type === 'ADMIN_GRANT'">
                <button v-if="!item.revoked" type="button" class="ad-btn is-sm" @click="revokeGrant(item)">撤销</button>
                <span v-else class="ad-badge is-gray">已撤销</span>
              </template>
            </td>
          </tr>
          <tr v-if="!filteredLedger.length">
            <td colspan="7"><div class="ad-empty">暂无积分流水</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>