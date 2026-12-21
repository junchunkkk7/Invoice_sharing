<!-- 积分商城独立页面：积分余额、充值套餐、积分兑换人民币、积分明细与兑换说明。余额与明细来自后端接口。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import '../styles/points-mall.css'
import { pointsApi, type PointsRecord } from '@/api/points'
import brandLogo from '@/assets/brand-logo.png'
import wechatQr from '@/assets/payments/wechat-qr.png'
import alipayQr from '@/assets/payments/alipay-qr.png'

interface RechargePlan {
  id: string
  price: number
  points: number
  badge?: string
}

type Tab = 'recharge' | 'redeem' | 'records'

// 充值与兑换采用同一换算比例：1 元 = 10 积分。
const EXCHANGE_RATE = 10
const MIN_REDEEM_POINTS = 100

const rechargePlans: RechargePlan[] = [
  { id: 'p10', price: 1, points: 10 },
  { id: 'p20', price: 2, points: 20 },
  { id: 'p100', price: 10, points: 100 },
  { id: 'p200', price: 20, points: 200, badge: '常选' },
  { id: 'p500', price: 50, points: 500 },
  { id: 'p1000', price: 100, points: 1000 },
]

const balance = ref(0)
const records = ref<PointsRecord[]>([])
const totalRecords = ref(0)
const loading = ref(false)

const activeTab = ref<Tab>('recharge')
const openFaq = ref<number | null>(null)
const redeemPoints = ref(100)
const customPoints = ref<number | null>(null)
const selectedPlan = ref<RechargePlan | null>(null)
const toast = ref('')
const toastError = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | undefined

const balanceMoney = computed(() => balance.value / EXCHANGE_RATE)
const redeemMoney = computed(() => {
  const points = Number(redeemPoints.value) || 0
  return Math.max(0, points) / EXCHANGE_RATE
})
const redeemInvalid = computed(() => {
  const points = Number(redeemPoints.value)
  return !Number.isInteger(points)
    || points < MIN_REDEEM_POINTS
    || points % MIN_REDEEM_POINTS !== 0
    || points > balance.value
})
const customPrice = computed(() => {
  const points = Number(customPoints.value) || 0
  return Math.max(0, points) / EXCHANGE_RATE
})
const customInvalid = computed(() => {
  const points = Number(customPoints.value)
  return !Number.isInteger(points) || points < 10 || points % 10 !== 0 || points > 100000
})

const faqs = [
  {
    q: '积分和人民币的兑换比例是多少？',
    a: '充值和兑换统一按 1 元 = 10 积分计算，也就是 10 元 = 100 积分，100 积分可兑换 10 元人民币。',
  },
  {
    q: '充值后积分什么时候到账？',
    a: '支付成功后积分立即到账，可在「积分明细」中查看到账记录。当前为本地演示环境，充值不会发起真实扣款。',
  },
  {
    q: '积分兑换人民币有什么要求？',
    a: '每次至少兑换 100 积分，兑换数量须为 100 的整数倍，且不能超过当前可用积分余额。',
  },
  {
    q: '兑换后多久可以收到钱？',
    a: '演示环境仅用于验证兑换流程，不会产生真实转账；正式环境接入提现渠道后，到账时间以支付渠道为准。',
  },
  {
    q: '积分会过期吗？',
    a: '演示版中的积分长期有效，兑换、充值获得的积分均可在积分商城中继续使用。',
  },
]

function money(value: number) {
  return value.toFixed(2)
}

function showToast(message: string, error = false) {
  toast.value = message
  toastError.value = error
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2600)
}

async function loadBalance() {
  const data = await pointsApi.balance()
  balance.value = data.balance
}

async function loadRecords() {
  const data = await pointsApi.records(1, 50)
  records.value = data.records
  totalRecords.value = data.total
}

async function refreshAll() {
  loading.value = true
  try {
    await Promise.all([loadBalance(), loadRecords()])
  } catch (error) {
    showToast(error instanceof Error ? error.message : '加载积分信息失败', true)
  } finally {
    loading.value = false
  }
}

function selectPlan(plan: RechargePlan) {
  activeTab.value = 'recharge'
  selectedPlan.value = plan
}

function selectCustomPlan() {
  const points = Number(customPoints.value)
  if (!Number.isInteger(points) || points < 10 || points % 10 !== 0 || points > 100000) {
    showToast('请输入 10–100000 的整数积分，且为 10 的整数倍', true)
    return
  }
  selectPlan({ id: 'custom', price: points / EXCHANGE_RATE, points })
}

function closePayment() {
  selectedPlan.value = null
}

async function confirmPaid() {
  if (!selectedPlan.value) return
  const plan = selectedPlan.value
  try {
    await pointsApi.recharge(plan.points)
    selectedPlan.value = null
    showToast(`充值成功：到账 ${plan.points} 积分`)
    await refreshAll()
  } catch (error) {
    showToast(error instanceof Error ? error.message : '充值失败，请重试', true)
  }
}

function setRedeem(points: number) {
  redeemPoints.value = points
}

async function confirmRedeem() {
  const points = Number(redeemPoints.value)
  if (!Number.isInteger(points) || points < MIN_REDEEM_POINTS || points % MIN_REDEEM_POINTS !== 0) {
    showToast('请输入 100 的整数倍，且不少于 100 积分', true)
    return
  }
  if (points > balance.value) {
    showToast('可用积分不足，请先充值', true)
    return
  }
  try {
    await pointsApi.redeem(points)
    redeemPoints.value = balance.value >= MIN_REDEEM_POINTS ? MIN_REDEEM_POINTS : 0
    showToast(`兑换成功：人民币 ¥${money(points / EXCHANGE_RATE)}`)
    await refreshAll()
  } catch (error) {
    showToast(error instanceof Error ? error.message : '兑换失败，请重试', true)
  }
}

function toggleFaq(index: number) {
  openFaq.value = openFaq.value === index ? null : index
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    toast.value = ''
    closePayment()
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  refreshAll()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
  clearTimeout(toastTimer)
})
</script>

<template>
  <div class="points-mall">
    <header class="pm-header">
      <RouterLink class="pm-brand" to="/index/all" aria-label="返回票夹工作台">
        <img :src="brandLogo" alt="票夹 · 发票共享助手">
      </RouterLink>
      <span class="pm-header-divider" aria-hidden="true"></span>
      <h1>积分商城</h1>
    </header>

    <main class="pm-main pm-shop-main">
      <!-- 积分账户概览 -->
      <section class="pm-balance-card">
        <div class="pm-balance-info">
          <span class="pm-balance-label">我的积分</span>
          <div class="pm-balance-value">
            <strong>{{ balance.toLocaleString() }}</strong>
            <span>积分</span>
          </div>
          <p>当前积分约等值 <b>¥{{ money(balanceMoney) }}</b> 人民币</p>
        </div>
        <div class="pm-balance-actions">
          <button class="pm-balance-link" type="button" @click="activeTab = 'records'">
            积分明细
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      </section>

      <!-- 充值 / 兑换 / 明细切换 -->
      <section class="pm-section pm-work-section">
        <div class="pm-tabs" role="tablist" aria-label="积分商城功能">
          <button :class="{ active: activeTab === 'recharge' }" type="button" role="tab" :aria-selected="activeTab === 'recharge'" @click="activeTab = 'recharge'">积分充值</button>
          <button :class="{ active: activeTab === 'redeem' }" type="button" role="tab" :aria-selected="activeTab === 'redeem'" @click="activeTab = 'redeem'">兑换人民币</button>
          <button :class="{ active: activeTab === 'records' }" type="button" role="tab" :aria-selected="activeTab === 'records'" @click="activeTab = 'records'">积分明细</button>
        </div>

        <!-- 充值积分 -->
        <div v-if="activeTab === 'recharge'" class="pm-tab-panel">
          <div class="pm-panel-title">
            <h2>选择充值金额</h2>
            <span>每充值 1 元到账 10 积分</span>
          </div>
          <div class="pm-recharge-grid">
            <article v-for="plan in rechargePlans" :key="plan.id" class="pm-recharge-card">
              <span v-if="plan.badge" class="pm-plan-badge">{{ plan.badge }}</span>
              <div class="pm-recharge-points">
                <strong>{{ plan.points }}</strong>
                <span>积分</span>
              </div>
              <div class="pm-recharge-price">¥{{ plan.price }}</div>
              <div class="pm-recharge-rate">1 元 = 10 积分</div>
              <button class="pm-buy" type="button" @click="selectPlan(plan)">立即充值</button>
            </article>
          </div>
          <div class="pm-custom-recharge">
            <div class="pm-custom-heading">
              <h3>自定义积分</h3>
              <span>10 积分起充，每 1 元 = 10 积分</span>
            </div>
            <div class="pm-custom-form">
              <div class="pm-custom-input">
                <input
                  id="pmCustomPoints"
                  v-model.number="customPoints"
                  type="number"
                  min="10"
                  step="10"
                  max="100000"
                  inputmode="numeric"
                  placeholder="请输入充值积分"
                  @keyup.enter="selectCustomPlan"
                >
                <span>积分</span>
              </div>
              <div class="pm-custom-price"><small>应付</small><b>¥{{ money(customPrice) }}</b></div>
              <button class="pm-buy" type="button" :disabled="customInvalid" @click="selectCustomPlan">立即充值</button>
            </div>
          </div>
        </div>

        <!-- 积分兑换人民币 -->
        <div v-else-if="activeTab === 'redeem'" class="pm-tab-panel">
          <div class="pm-panel-title">
            <h2>积分兑换人民币</h2>
            <span>10 积分 = 1 元人民币</span>
          </div>
          <div class="pm-redeem-layout">
            <div class="pm-redeem-form">
              <label for="pmRedeemPoints">兑换积分</label>
              <div class="pm-redeem-input">
                <input
                  id="pmRedeemPoints"
                  v-model.number="redeemPoints"
                  type="number"
                  min="100"
                  step="100"
                  inputmode="numeric"
                  placeholder="请输入兑换积分"
                  @keyup.enter="confirmRedeem"
                >
                <span>积分</span>
              </div>
              <div class="pm-redeem-presets">
                <button
                  v-for="points in [100, 200, 300]"
                  :key="points"
                  type="button"
                  :disabled="points > balance"
                  @click="setRedeem(points)"
                >
                  {{ points }} 积分
                </button>
                <button type="button" :disabled="balance < MIN_REDEEM_POINTS" @click="setRedeem(Math.floor(balance / 100) * 100)">全部兑换</button>
              </div>
              <p class="pm-redeem-hint">每次至少兑换 100 积分，须为 100 的整数倍，最多可兑换 {{ balance }} 积分。</p>
            </div>
            <div class="pm-redeem-result">
              <span>预计到账</span>
              <strong><small>¥</small>{{ money(redeemMoney) }}</strong>
              <span class="pm-redeem-result-rate">{{ redeemPoints || 0 }} 积分 ÷ 10</span>
              <button class="pm-buy pm-redeem-submit" type="button" :disabled="redeemInvalid || loading" @click="confirmRedeem">确认兑换</button>
              <p class="pm-demo-note">演示环境，不产生真实转账</p>
            </div>
          </div>
        </div>

        <!-- 积分明细 -->
        <div v-else class="pm-tab-panel">
          <div class="pm-panel-title">
            <h2>积分明细</h2>
            <span>共 {{ totalRecords }} 条记录</span>
          </div>
          <div class="pm-records">
            <div v-for="record in records" :key="record.id" class="pm-record-row">
              <div class="pm-record-icon" :class="`is-${record.type.toLowerCase()}`">
                <svg v-if="record.delta > 0" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
              </div>
              <div class="pm-record-info">
                <b>{{ record.note }}</b>
                <span>{{ record.created_at }}</span>
              </div>
              <strong :class="record.delta > 0 ? 'is-plus' : 'is-minus'">{{ record.delta > 0 ? '+' : '' }}{{ record.delta }} 积分</strong>
            </div>
            <div v-if="!loading && !records.length" class="pm-records-empty">暂无积分记录</div>
          </div>
          <div class="pm-records-footer">
            <span>可用积分</span>
            <b>{{ balance }} 积分</b>
          </div>
        </div>
      </section>

      <!-- 常见问题 -->
      <section class="pm-section pm-faq-section">
        <h2 class="pm-section-title">常见问题</h2>
        <div class="pm-faq">
          <div v-for="(item, index) in faqs" :key="item.q" class="pm-faq-item" :class="{ open: openFaq === index }">
            <button class="pm-faq-question" type="button" :aria-expanded="openFaq === index" @click="toggleFaq(index)">
              <span>{{ item.q }}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div class="pm-faq-answer">
              <div><p>{{ item.a }}</p></div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <Teleport to="body">
      <!-- 扫码充值弹窗：微信支付与支付宝二维码 -->
      <Transition name="pm-fade">
        <div v-if="selectedPlan" class="pm-payment-mask" role="presentation" @click.self="closePayment">
          <div class="pm-payment-modal" role="dialog" aria-modal="true" aria-labelledby="pmPaymentTitle">
            <h2 id="pmPaymentTitle">积分充值</h2>
            <button class="pm-payment-close" type="button" aria-label="关闭" @click="closePayment">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>

            <div class="pm-payment-inner">
              <div class="pm-qr-grid">
                <div class="pm-qr-method is-wechat">
                  <div class="pm-qr-box">
                    <img :src="wechatQr" alt="微信支付二维码">
                  </div>
                  <div class="pm-qr-label">
                    <span class="pm-qr-logo is-wechat" aria-hidden="true">
                      <svg viewBox="0 0 24 24"><path d="M9.5 3C5.36 3 2 5.91 2 9.5c0 1.99 1.12 3.78 2.88 4.93l-.75 2.36 2.7-1.43c.84.24 1.74.38 2.67.38.2 0 .4-.01.6-.02a6.7 6.7 0 0 1-.25-1.79c0-3.47 3.38-6.28 7.55-6.28.25 0 .49.01.73.03C17.44 4.91 13.82 3 9.5 3zm-2.5 3a1.13 1.13 0 1 1 0 2.25A1.13 1.13 0 0 1 7 6zm5 0a1.13 1.13 0 1 1 0 2.25A1.13 1.13 0 0 1 12 6zm10.25 6.09c0-2.92-2.97-5.28-6.62-5.28-3.66 0-6.63 2.36-6.63 5.28s2.97 5.28 6.63 5.28c.76 0 1.5-.11 2.2-.32l2.33 1.23-.64-2.03a5.16 5.16 0 0 0 2.73-4.16zm-8.84-1.9a.92.92 0 1 1 0 1.83.92.92 0 0 1 0-1.83zm4.5 0a.92.92 0 1 1 0 1.83.92.92 0 0 1 0-1.83z" /></svg>
                    </span>
                    <b>微信支付</b>
                  </div>
                </div>

                <div class="pm-qr-method is-alipay">
                  <div class="pm-qr-box">
                    <img :src="alipayQr" alt="支付宝二维码">
                  </div>
                  <div class="pm-qr-label">
                    <span class="pm-qr-logo is-alipay" aria-hidden="true">支</span>
                    <span class="pm-alipay-wordmark"><b>支付宝</b><small>ALIPAY</small></span>
                  </div>
                </div>
              </div>

              <div class="pm-payment-amount">充值 {{ selectedPlan.points }} 积分 · 扫码支付¥{{ money(selectedPlan.price) }}</div>
              <p class="pm-payment-terms">支付即表示同意<a href="#points-terms" @click.prevent="openFaq = 0">服务条款</a></p>
              <button class="pm-paid-button" type="button" :disabled="loading" @click="confirmPaid">已完成支付</button>
            </div>
          </div>
        </div>
      </Transition>
      <Transition name="pm-fade">
        <div v-if="toast" class="pm-toast" :class="{ 'is-error': toastError }" role="status">{{ toast }}</div>
      </Transition>
    </Teleport>
  </div>
</template>
