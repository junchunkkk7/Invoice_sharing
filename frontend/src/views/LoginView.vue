<script setup lang="ts">
import { ref } from 'vue'
import '../styles/login.css'

// 表单字段
const username = ref('')
const password = ref('')

// 交互状态：是否显示明文、是否正在提交、登录失败提示
const showPassword = ref(false)
const submitting = ref(false)
const loginError = ref('')

// 调用 JSON 登录接口 /api/auth/login：失败时把后端返回的中文提示直接展示在页面内
async function handleSubmit() {
  if (submitting.value) return
  loginError.value = ''
  submitting.value = true
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value.trim(), password: password.value }),
    })
    const payload = (await response.json().catch(() => ({}))) as { error?: string; redirect?: string }
    if (!response.ok) {
      loginError.value = payload.error || `登录失败（HTTP ${response.status}）`
      return
    }
    // 登录成功后由后端写入 session，这里跳转到工作台
    window.location.href = payload.redirect || '/index'
  } catch {
    loginError.value = '网络异常，请稍后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-brand-panel" aria-label="票夹产品介绍">
      <div class="login-brand"><span class="login-brand-logo" aria-hidden="true">票</span><div class="login-brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="login-brand-content"><div class="login-eyebrow">YOUR INVOICE WORKSPACE</div><h1>每一张发票，<br><span>都有使用的价值。</span></h1><p>发票共享平台，把报销一步步理清。<br>登录后继续管理你的电子发票。</p></div>
      <div class="login-receipt" aria-hidden="true"><div class="login-receipt-head"><b>票夹</b><span>电子发票</span></div><small>价税合计</small><strong>¥ 295.00</strong><span class="login-receipt-status">✓ 已兑换发票</span></div>
      <div class="login-brand-footer">简洁美观的发票共享平台</div>
    </section>
    <section class="login-form-panel"><div class="login-card">
      <h2>欢迎回来</h2><p class="login-intro">登录你的账户，继续整理发票与共享记录。</p>

      <!-- 登录失败提示：用户名或密码错误 / 账号待审批 / 账号已停用 / 尝试次数过多 -->
      <p v-if="loginError" class="login-error" role="alert">{{ loginError }}</p>

      <form @submit.prevent="handleSubmit">
        <div class="login-form-group"><label for="username">用户名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" v-model="username" type="text" name="username" placeholder="请输入用户名" autocomplete="username" required @input="loginError = ''"></div></div>
        <div class="login-form-group">
          <label for="password">密码</label>
          <div class="login-input-wrap has-toggle">
            <svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
            <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'" name="password" placeholder="请输入密码" autocomplete="current-password" required @input="loginError = ''">
            <button class="login-pw-toggle" type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword">
              <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 3.9M6.3 7.8A16.9 16.9 0 0 0 2.5 12S6 18.5 12 18.5c1.1 0 2.1-.2 3-.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke-linecap="round"/></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        </div>
        <input class="login-submit" type="submit" :value="submitting ? '登录中…' : '登录'" :disabled="submitting">
      </form>
      <div class="login-register-row">
        <div>还没有账户？<RouterLink to="/register">立即注册</RouterLink></div>
        <div class="login-register-secondary">已提交注册申请？<RouterLink to="/registration-status">查询审核状态</RouterLink></div>
      </div>
    </div></section>
  </main>
</template>
