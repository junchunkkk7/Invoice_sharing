<script setup lang="ts">
import { computed, ref } from 'vue'
import '../styles/login.css'
import '../styles/register.css'

// 两次密码是否一致：失焦或提交后再提示，输入过程中不提前报错
const password = ref('')
const password2 = ref('')
const confirmTouched = ref(false)
const passwordsMismatch = computed(() => confirmTouched.value && password.value !== password2.value)

function handleSubmit(event: SubmitEvent) {
  confirmTouched.value = true
  if (password.value !== password2.value) event.preventDefault()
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
      <h2>创建账户</h2><p class="login-intro">填写以下信息，加入发票共享平台。</p>
      <form action="/register" method="post" @submit="handleSubmit">
        <div class="login-form-group"><label for="username">用户名</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" type="text" name="username" placeholder="请输入用户名" autocomplete="username" maxlength="45" required></div></div>
        <div class="login-form-group"><label for="password">密码</label><div class="login-input-wrap"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password" v-model="password" type="password" name="password" placeholder="请设置密码" autocomplete="new-password" minlength="8" maxlength="64" required></div><p class="register-hint">密码长度为 8–64 位字符</p></div>
        <div class="login-form-group"><label for="password2">确认密码</label><div class="login-input-wrap" :class="{ 'is-error': passwordsMismatch }"><svg class="login-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password2" v-model="password2" type="password" name="password2" placeholder="请再次输入密码" autocomplete="new-password" minlength="8" maxlength="64" required :aria-invalid="passwordsMismatch" :aria-describedby="passwordsMismatch ? 'password2-error' : undefined" @blur="confirmTouched = true"></div><p v-if="passwordsMismatch" id="password2-error" class="register-error" role="alert">两次输入的密码不一致</p></div>
        <input class="login-submit" type="submit" value="注册">
      </form>
      <div class="login-register-row">已经有账户？<RouterLink to="/">返回登录</RouterLink></div>
    </div></section>
  </main>
</template>