<!-- 报销单列表组件：展示归档报销单标题栏、分页、分组表格、下载按钮和空状态插画。 -->
<script setup lang="ts">
import emptyClaimsSvg from '../../assets/empty-claims.svg?raw'

import { useReimburseContext } from './useReimburse'
import { CLAIM_ARROW_LEFT, CLAIM_ARROW_RIGHT } from './utils'

const {
  claimPage,
  pageNumbers,
  prevDisabled,
  nextDisabled,
  totalClaims,
  groups,
  output,
  goToPage,
  onCardClick,
  onCardKeydown,
  formatClaimDate,
  claimTotal,
  claimItemRange,
  claimCategories,
  isDownloading,
  downloadClaimFile,
} = useReimburseContext()
</script>

<template>
  <header class="rb-head">
    <h1 class="rb-title">报销单</h1>
    <ul id="claimPagination" class="rb-pagination" aria-label="报销单分页">
      <li class="rb-page-item rb-page-prev" :class="{ 'is-disabled': prevDisabled }" title="上一页">
        <button
          type="button"
          class="rb-page-link"
          :data-claim-page="claimPage - 1"
          aria-label="上一页"
          :disabled="prevDisabled"
          @click="goToPage(claimPage - 1)"
          v-html="CLAIM_ARROW_LEFT"
        ></button>
      </li>
      <template v-if="totalClaims === 0">
        <li class="rb-page-item is-disabled" title="1">
          <button type="button" disabled aria-label="第 1 页">1</button>
        </li>
      </template>
      <template v-else>
        <li
          v-for="page in pageNumbers"
          :key="page"
          class="rb-page-item"
          :class="{ 'is-active': page === claimPage }"
          :title="String(page)"
        >
          <button
            type="button"
            :data-claim-page="page"
            :aria-label="`第 ${page} 页`"
            :aria-current="page === claimPage ? 'page' : undefined"
            @click="goToPage(page)"
          >
            {{ page }}
          </button>
        </li>
      </template>
      <li class="rb-page-item rb-page-next" :class="{ 'is-disabled': nextDisabled }" title="下一页">
        <button
          type="button"
          class="rb-page-link"
          :data-claim-page="claimPage + 1"
          aria-label="下一页"
          :disabled="nextDisabled"
          @click="goToPage(claimPage + 1)"
          v-html="CLAIM_ARROW_RIGHT"
        ></button>
      </li>
    </ul>
  </header>

  <div class="rb-table" role="table" aria-label="报销单列表">
    <div class="rb-table-head" role="row">
      <div class="rb-th" role="columnheader">合集金额</div>
      <div class="rb-th" role="columnheader">报销单名称</div>
      <div class="rb-th" role="columnheader">报销项目</div>
      <div class="rb-th" role="columnheader">下载</div>
    </div>
    <div id="reimburseOutput" ref="output" class="rb-table-body" role="rowgroup" :hidden="totalClaims === 0">
      <template v-for="group in groups" :key="group.label">
        <div class="claim-group" role="row">
          <div class="claim-group-label" role="cell"><span>{{ group.label }}</span></div>
        </div>
        <div
          v-for="claim in group.claims"
          :key="claim.id"
          class="claim-entry"
          :data-claim-id="claim.id"
        >
          <article
            class="claim-card reimbursement-claim-card"
            :data-claim-id="claim.id"
            :data-claim-amount="claimTotal(claim).toFixed(2)"
            :data-claim-count="claim.items.length"
            :data-claim-created="claim.created"
            role="row"
            tabindex="0"
            :aria-label="`查看报销单 ${claim.name || '未命名报销单'}`"
            @click="onCardClick(claim.id, $event)"
            @keydown="onCardKeydown(claim.id, $event)"
          >
            <div class="rb-cell rb-cell-amount claim-cell-amount" role="cell">
              <span class="claim-amount">¥{{ claimTotal(claim).toFixed(2) }}</span>
              <span class="claim-date">{{ formatClaimDate(claim.created) }}</span>
            </div>
            <div class="rb-cell rb-cell-name claim-cell-name" role="cell">
              <span class="claim-name">{{ claim.name || '未命名报销单' }}</span>
              <span class="claim-meta">{{ claim.items.length }}个报销项目 {{ claimItemRange(claim) }}</span>
            </div>
            <div class="rb-cell rb-cell-project claim-cell-project" role="cell">
              <span class="claim-projects">{{ claimCategories(claim) }}</span>
            </div>
            <div class="rb-cell claim-cell-download" role="cell">
              <div class="claim-downloads">
                <button
                  type="button"
                  class="claim-download claim-download-excel"
                  data-claim-download="excel"
                  :data-claim-id="claim.id"
                  :aria-label="`导出 ${claim.name || '报销单'} Excel`"
                  title="导出 Excel"
                  :disabled="isDownloading(claim.id, 'excel')"
                  @click.stop="downloadClaimFile(claim, 'excel')"
                >
                  <span class="claim-dl-icon claim-dl-excel" aria-hidden="true"></span>
                </button>
                <button
                  type="button"
                  class="claim-download claim-download-pdf"
                  data-claim-download="pdf"
                  :data-claim-id="claim.id"
                  :aria-label="`下载 ${claim.name || '报销单'} PDF`"
                  title="下载 PDF"
                  :disabled="isDownloading(claim.id, 'pdf')"
                  @click.stop="downloadClaimFile(claim, 'pdf')"
                >
                  <span class="claim-dl-icon claim-dl-pdf" aria-hidden="true"></span>
                </button>
              </div>
            </div>
          </article>
        </div>
      </template>
    </div>
    <div id="reimburseEmpty" class="rb-empty" :hidden="totalClaims > 0">
      <div class="rb-empty-art" role="img" aria-label="暂未归档报销单" v-html="emptyClaimsSvg"></div>
    </div>
  </div>
</template>