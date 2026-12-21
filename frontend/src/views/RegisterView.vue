<!-- 注册页：提交账号开通申请到 /api/auth/register，账号进入待审批状态，由管理员在 /admin 审批。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import '../styles/login.css'
import '../styles/register.css'

// 表单字段：与后端 service.register_account 的校验规则保持一致
const username = ref('')
const displayName = ref('')
const reason = ref('')
const password = ref('')
const password2 = ref('')

// 交互状态：确认密码是否已失焦、是否正在提交、后端返回的错误、是否提交成功
const confirmTouched = ref(false)
const submitting = ref(false)
const submitError = ref('')
const submitted = ref(false)

// 两次密码是否一致：失焦或提交后再提示，输入过程中不提前报错
const passwordsMismatch = computed(() => confirmTouched.value && password.value !== password2.value)

async function handleSubmit() {
  confirmTouched.value = true
  submitError.value = ''
  if (passwordsMismatch.value) return
  if (submitting.value) return
  submitting.value = true
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.value.trim(),
        display_name: displayName.value.trim(),
        reason: reason.value.trim(),
        password: password.value,
        password2: password2.value,
      }),
    })
    const payload = (await response.json().catch(() => ({}))) as { message?: string; error?: string; application?: unknown }
    if (!response.ok) {
      submitError.value = payload.error || `提交失败（HTTP ${response.status}）`
      return
    }
    submitted.value = true
  } catch {
    submitError.value = '网络异常，注册申请未提交，请稍后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="login-page register-page">
    <section class="login-brand-panel" aria-label="票夹发票共享平台介绍">
      <div class="login-brand"><span class="login-brand-logo" aria-hidden="true">票</span><div class="login-brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="login-brand-content"><div class="login-eyebrow">START YOUR INVOICE SHARING SPACE</div><h1>让每一张发票，<br><span>共享得更简单。</span></h1><p>创建你的发票共享账户。<br>与项目成员共享发票，协作整理与归档。</p></div>
      <div class="login-receipt" aria-hidden="true"><div class="login-receipt-head"><b>票夹</b><span>电子发票</span></div><small>项目共享</small><strong>协作清晰</strong><span class="login-receipt-status">✓ 随时共享发票</span></div>
      <div class="login-brand-footer">清晰可靠的发票共享协作平台</div>
    </section>
    <section class="login-form-panel"><div class="login-card register-card">
      <h2>创建账户</h2><p class="login-intro">填写以下信息，提交账号开通申请。</p>

      <!-- 提交成功：账号已进入待审批状态，提示等待管理员审批 -->
      <template v-if="submitted">
        <div class="register-success" role="status">
          <b>申请已提交</b>
          <p>注册申请已提交，请等待管理员审批后再登录票夹。</p>
        </div>
        <div class="login-register-row">审批通过后？<RouterLink to="/">返回登录</RouterLink></div>
      </template>

      <template v-else>
        <form @submit.prevent="handleSubmit">
          <div class="login-form-group"><label for="username">用户名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" v-model="username" type="text" name="username" placeholder="请输入用户名" autocomplete="username" maxlength="45" required></div></div>
          <div class="login-form-group"><label for="display_name">姓名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="display_name" v-model="displayName" type="text" name="display_name" placeholder="请输入姓名" autocomplete="name" maxlength="100" required></div></div>
          <div class="login-form-group"><label for="reason">申请理由</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/></svg><input id="reason" v-model="reason" type="text" name="reason" placeholder="例如：会计专业学生，需要整理实习期间的报销发票" maxlength="1000" required></div></div>
          <div class="login-form-group"><label for="password">密码</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password" v-model="password" type="password" name="password" placeholder="请设置密码" autocomplete="new-password" minlength="8" maxlength="64" required></div><p class="register-hint">密码长度为 8–64 位字符</p></div>
          <div class="login-form-group"><label for="password2">确认密码</label><div class="login-input-wrap" :class="{ 'is-error': passwordsMismatch }"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password2" v-model="password2" type="password" name="password2" placeholder="请再次输入密码" autocomplete="new-password" minlength="8" maxlength="64" required :aria-invalid="passwordsMismatch" :aria-describedby="passwordsMismatch ? 'password2-error' : undefined" @blur="confirmTouched = true"></div><p v-if="passwordsMismatch" id="password2-error" class="register-error" role="alert">两次输入的密码不一致</p></div>
          <p v-if="submitError" class="register-error" role="alert">{{ submitError }}</p>
          <input class="login-submit" type="submit" :value="submitting ? '提交中…' : '注册'" :disabled="submitting">
        </form>
        <div class="login-register-row">已经有账户？<RouterLink to="/">返回登录</RouterLink></div>
      </template>
    </div></section>
  </main>
</template>