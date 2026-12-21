<!-- 报销单详情组件：展示单张报销单的标题、排序、分组、发票明细、移除操作和导出按钮。 -->
<script setup lang="ts">
import { useReimburseContext } from './useReimburse'
import { formatCentsCompact, formatCentsTotal, formatClaimDate, formatYuan } from './utils'

const {
  detailClaim,
  detailRows,
  detailGroups,
  detailTotalCents,
  detailDateRange,
  renaming,
  renameValue,
  renameBusy,
  renameInput,
  sortMenuOpen,
  detailSortOrder,
  groupByCategory,
  collapsedGroups,
  removingId,
  generating,
  closeDetail,
  startRename,
  saveRename,
  cancelRename,
  setDetailSort,
  toggleDetailGroup,
  removeFromClaim,
  openAppend,
  openDeleteConfirm,
  generateStats,
  generatePrint,
} = useReimburseContext()

function toggleSortMenu() {
  sortMenuOpen.value = !sortMenuOpen.value
}
</script>

<template>
  <div id="claimDetail" class="rb-detail">
    <header class="rb-detail-head">
      <div class="rb-detail-head-left">
        <button id="claimBackBtn" type="button" class="rb-btn rb-back-btn" @click="closeDetail">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>
          <span>返回</span>
        </button>
        <div class="rb-detail-title-wrap">
          <template v-if="!renaming">
            <h1 id="claimDetailTitle" class="rb-detail-title">{{ detailClaim?.name || '未命名报销单' }}</h1>
            <button
              id="claimRenameBtn"
              type="button"
              class="rb-icon-btn"
              aria-label="重命名报销单"
              title="重命名报销单"
              @click="startRename"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>
              </svg>
            </button>
          </template>
          <template v-else>
            <input
              id="claimRenameInput"
              ref="renameInput"
              v-model="renameValue"
              class="rb-rename-input"
              maxlength="100"
              aria-label="报销单名称"
              autocomplete="off"
              :disabled="renameBusy"
              @keydown.enter.prevent="saveRename"
              @keydown.esc.prevent.stop="cancelRename"
              @blur="saveRename"
            >
            <button
              type="button"
              class="rb-icon-btn rb-rename-save"
              aria-label="保存报销单名称"
              title="保存"
              :disabled="renameBusy"
              @mousedown.prevent="saveRename"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
            </button>
          </template>
        </div>
        <div class="rb-sort-wrap">
          <button
            id="claimSortBtn"
            type="button"
            class="rb-btn rb-sort-btn"
            aria-haspopup="menu"
            :aria-expanded="sortMenuOpen"
            @click="toggleSortMenu"
          >
            {{ detailSortOrder === 'desc' ? '倒序排序' : '正序排序' }}
          </button>
          <ul v-if="sortMenuOpen" class="rb-sort-menu" role="menu" aria-label="排序方式">
            <li>
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="detailSortOrder === 'desc'"
                :class="{ active: detailSortOrder === 'desc' }"
                @click="setDetailSort('desc')"
              >倒序排序</button>
            </li>
            <li>
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="detailSortOrder === 'asc'"
                :class="{ active: detailSortOrder === 'asc' }"
                @click="setDetailSort('asc')"
              >正序排序</button>
            </li>
          </ul>
        </div>
        <span class="rb-v-divider" aria-hidden="true"></span>
        <label class="rb-group-toggle">
          <span>分组</span>
          <button
            id="claimGroupSwitch"
            type="button"
            role="switch"
            class="rb-switch"
            :class="{ on: groupByCategory }"
            :aria-checked="groupByCategory"
            aria-label="按报销项目分组"
            @click="groupByCategory = !groupByCategory"
          ><span class="rb-switch-handle"></span></button>
        </label>
      </div>
      <div class="rb-detail-head-right">
        <button id="claimAppendBtn" type="button" class="rb-btn rb-append-btn" @click="openAppend">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>
          <span>追加发票</span>
        </button>
        <button id="deleteClaimBtn" type="button" class="rb-btn rb-delete-claim-btn" @click="openDeleteConfirm">删除报销单</button>
      </div>
    </header>

    <div class="rb-detail-table">
      <div class="rb-d-thead" aria-hidden="true">
        <span>金额(元)/<wbr>开票时间</span>
        <span>购销方</span>
        <span>货物/服务</span>
        <span>分类</span>
        <span></span>
      </div>
      <div class="rb-d-tbody" role="list" aria-label="报销单发票">
        <p v-if="!detailRows.length" class="rb-d-empty">这张报销单还没有发票，点击「追加发票」添加。</p>
        <template v-if="groupByCategory">
          <template v-for="group in detailGroups" :key="group.name">
            <div class="rb-d-group" :data-category="group.name">
              <button
                type="button"
                class="rb-d-group-toggle"
                :aria-expanded="!collapsedGroups.has(group.name)"
                @click="toggleDetailGroup(group.name)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" :class="{ collapsed: collapsedGroups.has(group.name) }">
                  <path d="m6 9 6 6 6-6"/>
                </svg>
                <span><b>{{ group.name }}</b>（{{ group.rows.length }}张/{{ formatCentsCompact(group.cents) }}元）</span>
              </button>
            </div>
            <div v-show="!collapsedGroups.has(group.name)">
              <article
                v-for="row in group.rows"
                :key="row.id"
                class="rb-d-row"
                :data-invoice-id="row.id"
              >
                <div class="rb-d-cell rb-d-amount">
                  <b>¥{{ formatYuan(row.amount) }}</b>
                  <small>{{ formatClaimDate(row.date) }}</small>
                </div>
                <div class="rb-d-cell rb-d-party">
                  <b>{{ row.buyer || '—' }}</b>
                  <small>{{ row.seller || '—' }}</small>
                </div>
                <div class="rb-d-cell rb-d-goods">{{ row.goods || '—' }}</div>
                <div class="rb-d-cell rb-d-category"><span class="rb-tag">{{ row.category || '未分类' }}</span></div>
                <div class="rb-d-cell rb-d-remove">
                  <button
                    type="button"
                    class="rb-remove-invoice"
                    :aria-label="`将 ${row.seller || row.name || '发票'} 移出报销单`"
                    title="移出报销单"
                    :disabled="removingId === row.id"
                    @click="removeFromClaim(row)"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8"/></svg>
                  </button>
                </div>
              </article>
            </div>
          </template>
        </template>
        <template v-else>
          <article
            v-for="row in detailRows"
            :key="row.id"
            class="rb-d-row"
            :data-invoice-id="row.id"
          >
            <div class="rb-d-cell rb-d-amount">
              <b>¥{{ formatYuan(row.amount) }}</b>
              <small>{{ formatClaimDate(row.date) }}</small>
            </div>
            <div class="rb-d-cell rb-d-party">
              <b>{{ row.buyer || '—' }}</b>
              <small>{{ row.seller || '—' }}</small>
            </div>
            <div class="rb-d-cell rb-d-goods">{{ row.goods || '—' }}</div>
            <div class="rb-d-cell rb-d-category"><span class="rb-tag">{{ row.category || '未分类' }}</span></div>
            <div class="rb-d-cell rb-d-remove">
              <button
                type="button"
                class="rb-remove-invoice"
                :aria-label="`将 ${row.seller || row.name || '发票'} 移出报销单`"
                title="移出报销单"
                :disabled="removingId === row.id"
                @click="removeFromClaim(row)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8"/></svg>
              </button>
            </div>
          </article>
        </template>
      </div>
    </div>

    <footer class="rb-detail-foot">
      <div class="rb-detail-summary">
        <span class="rb-detail-range">{{ detailDateRange }}</span>
        <strong>{{ detailRows.length }}张发票 总计<span class="rb-detail-total">¥{{ formatCentsTotal(detailTotalCents) }}</span></strong>
      </div>
      <div class="rb-detail-generate">
        <div class="rb-gen-card">
          <span class="rb-gen-icon rb-gen-excel" aria-hidden="true"></span>
          <div class="rb-gen-text">
            <p>报销项目统计表</p>
            <small>报销项目统计表</small>
          </div>
          <button
            id="claimGenerateStats"
            type="button"
            class="rb-gen-btn"
            :disabled="generating !== '' || !detailRows.length"
            @click="generateStats"
          >{{ generating === 'stats' ? '生成中…' : '生成' }}</button>
        </div>
        <div class="rb-gen-card">
          <span class="rb-gen-icon rb-gen-pdf" aria-hidden="true"></span>
          <div class="rb-gen-text">
            <p>发票文件打印单</p>
            <small>发票文件合并生成打印单</small>
          </div>
          <button
            id="claimGeneratePrint"
            type="button"
            class="rb-gen-btn"
            :disabled="generating !== '' || !detailRows.length"
            @click="generatePrint"
          >{{ generating === 'print' ? '生成中…' : '生成' }}</button>
        </div>
      </div>
    </footer>
  </div>
</template>