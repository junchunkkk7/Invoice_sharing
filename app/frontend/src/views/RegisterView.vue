<script setup lang="ts">
import '../styles/register.css'
</script>

<template>
  <main class="register-page">
    <section class="brand-panel" aria-label="票夹发票共享平台介绍">
      <div class="brand"><span class="brand-logo" aria-hidden="true">票</span><div class="brand-name">票夹<small>INVOICE BOX</small></div></div>
      <div class="brand-content"><div class="eyebrow">START YOUR INVOICE SHARING SPACE</div><h1>让每一张发票，<br><span>共享得更简单。</span></h1><p>创建你的发票共享账户。<br>与项目成员共享发票，协作整理与归档。</p></div>
      <div class="receipt" aria-hidden="true"><div class="receipt-head"><b>票夹</b><span>电子发票</span></div><small>项目共享</small><strong>协作清晰</strong><span class="receipt-status">✓ 随时共享发票</span></div>
      <div class="brand-footer">清晰可靠的发票共享协作平台</div>
    </section>
    <section class="form-panel"><div class="register-card">
      <h2>创建账户</h2><p class="register-intro">填写以下信息，加入发票共享平台。</p>
      <form action="/register" method="post">
        <div class="form-group"><label for="username">用户名</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><input id="username" type="text" name="username" placeholder="请设置用户名" autocomplete="username" required></div></div>
        <div class="form-group"><label for="password">密码</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password" type="password" name="password" placeholder="请设置密码" autocomplete="new-password" required></div></div>
        <div class="form-group"><label for="password2">确认密码</label><div class="input-wrap"><svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg><input id="password2" type="password" name="password2" placeholder="请再次输入密码" autocomplete="new-password" required></div></div>
        <input type="submit" value="注册">
      </form>
      <div class="login-row">已经有账户？<RouterLink to="/">返回登录</RouterLink></div>
    </div></section>
  </main>
</template>
