<!-- 管理后台工作台组件：展示待办指标条、待处理事项、最近操作和系统概览。 -->
<script setup lang="ts">
import { icon } from './data'
import { useAdmin } from './useAdmin'

const {
  pendingApplications,
  pendingInvoices,
  users,
  invoices,
  recharges,
  ledger,
  todos,
  recentLogs,
  go,
} = useAdmin()
</script>

<template>
  <section class="ad-section" aria-label="工作台概览">
    <div class="ad-stats" role="group" aria-label="待办指标">
      <button class="ad-stat" type="button" @click="go('applications')">
        <span class="ad-stat-icon is-orange" v-html="icon('applications')"></span>
        <span class="ad-stat-body">
          <small>待审批账号申请</small>
          <b>{{ pendingApplications.length }}</b>
          <em>点击前往审批<svg class="ad-stat-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0-5.5-5.5M19 12l-5.5 5.5"/></svg></em>
        </span>
      </button>
      <button class="ad-stat" type="button" @click="go('invoices')">
        <span class="ad-stat-icon is-blue" v-html="icon('invoices')"></span>
        <span class="ad-stat-body">
          <small>待审核发票</small>
          <b>{{ pendingInvoices.length }}</b>
          <em>点击前往审核<svg class="ad-stat-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0-5.5-5.5M19 12l-5.5 5.5"/></svg></em>
        </span>
      </button>
      <button class="ad-stat" type="button" @click="go('recharges')">
        <span class="ad-stat-icon is-green" v-html="icon('recharges')"></span>
        <span class="ad-stat-body">
          <small>积分充值记录</small>
          <b>{{ recharges.length }}</b>
          <em>点击查看记录<svg class="ad-stat-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0-5.5-5.5M19 12l-5.5 5.5"/></svg></em>
        </span>
      </button>
      <button class="ad-stat" type="button" @click="go('users')">
        <span class="ad-stat-icon is-violet" v-html="icon('users')"></span>
        <span class="ad-stat-body">
          <small>站内用户总数</small>
          <b>{{ users.length }}</b>
          <em>点击查看用户<svg class="ad-stat-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0-5.5-5.5M19 12l-5.5 5.5"/></svg></em>
        </span>
      </button>
    </div>

    <div class="ad-board">
      <section class="ad-panel" aria-labelledby="todoHeading">
        <div class="ad-panel-head">
          <h2 id="todoHeading">待处理事项</h2>
          <span>{{ todos.length }} 项</span>
        </div>
        <ul v-if="todos.length" class="ad-todo">
          <li v-for="todo in todos" :key="todo.key">
            <span class="ad-badge" :class="'is-' + todo.tone">{{ todo.kind }}</span>
            <div class="ad-todo-main">
              <b>{{ todo.title }}</b>
              <small>{{ todo.meta }}</small>
            </div>
            <button class="ad-btn is-sm" type="button" @click="go(todo.section)">去处理</button>
          </li>
        </ul>
        <div v-else class="ad-empty is-small">暂无待处理事项</div>
      </section>

      <section class="ad-panel" aria-labelledby="recentHeading">
        <div class="ad-panel-head">
          <h2 id="recentHeading">最近操作</h2>
          <button class="ad-link" type="button" @click="go('logs')">查看全部</button>
        </div>
        <ul class="ad-recent">
          <li v-for="log in recentLogs" :key="log.id">
            <span class="ad-recent-dot" aria-hidden="true"></span>
            <div>
              <b>{{ log.detail }}</b>
              <small>{{ log.operator }} · {{ log.time }}</small>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <section class="ad-overview-band" aria-labelledby="overviewHeading">
      <h2 id="overviewHeading">系统概览</h2>
      <dl class="ad-overview">
        <div><dt>普通用户</dt><dd>{{ users.length }} 人</dd></div>
        <div><dt>待审批申请</dt><dd>{{ pendingApplications.length }} 条</dd></div>
        <div><dt>发票总数</dt><dd>{{ invoices.length }} 张</dd></div>
        <div><dt>积分流水</dt><dd>{{ ledger.length }} 笔</dd></div>
      </dl>
    </section>
  </section>
</template>