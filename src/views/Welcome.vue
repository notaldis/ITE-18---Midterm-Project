<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
let redirectTimer

function destination() {
  const redirect = route.query.redirect
  return typeof redirect === 'string'
    && redirect.startsWith('/')
    && !redirect.startsWith('//')
    && redirect !== '/welcome'
    ? redirect
    : '/dashboard'
}

function continueToWorkspace() {
  window.clearTimeout(redirectTimer)
  router.replace(destination())
}

onMounted(() => {
  redirectTimer = window.setTimeout(continueToWorkspace, 2600)
})

onUnmounted(() => {
  window.clearTimeout(redirectTimer)
})
</script>

<template>
  <main class="welcome-page">
    <div class="welcome-glow welcome-glow-one"></div>
    <div class="welcome-glow welcome-glow-two"></div>
    <section class="welcome-card" aria-labelledby="welcome-title">
      <div class="welcome-logo">
        <img src="/mineops-miner-logo.png" alt="MineOps logo" />
      </div>
      <p class="welcome-eyebrow">YOUR OPERATIONS WORKSPACE</p>
      <h1 id="welcome-title">Welcome to <span>MineOps</span></h1>
      <p class="welcome-copy">Your workspace is ready. Let’s keep your operations moving.</p>
      <div class="welcome-progress" role="status" aria-live="polite">
        <span class="welcome-progress-track"><span></span></span>
        <span>Preparing your dashboard</span>
      </div>
      <button class="welcome-continue" type="button" @click="continueToWorkspace">
        Continue now <ArrowRight :size="16" />
      </button>
    </section>
  </main>
</template>

<style scoped>
.welcome-page {
  position: relative;
  display: grid;
  min-height: 100vh;
  overflow: hidden;
  place-items: center;
  padding: 28px;
  color: #26394d;
  background:
    radial-gradient(ellipse at 18% 14%, rgb(183 214 243 / 56%), transparent 34%),
    radial-gradient(ellipse at 88% 84%, rgb(208 226 245 / 70%), transparent 34%),
    linear-gradient(140deg, #f8fbff, #eaf2fa);
}

.welcome-glow {
  position: absolute;
  width: min(45vw, 460px);
  aspect-ratio: 1;
  border: 1px solid rgb(255 255 255 / 62%);
  border-radius: 50%;
  background: rgb(255 255 255 / 16%);
  animation: welcome-float 8s ease-in-out infinite alternate;
}

.welcome-glow-one {
  top: -25%;
  left: -12%;
}

.welcome-glow-two {
  right: -14%;
  bottom: -34%;
  width: min(56vw, 560px);
  animation-delay: -3s;
}

.welcome-card {
  position: relative;
  width: min(100%, 520px);
  padding: clamp(36px, 7vw, 68px) 28px;
  border: 1px solid rgb(255 255 255 / 90%);
  border-radius: 30px;
  background: rgb(255 255 255 / 76%);
  box-shadow: 0 30px 90px rgb(52 81 112 / 14%), inset 0 1px 0 #fff;
  text-align: center;
  backdrop-filter: blur(20px);
  animation: welcome-card-in .75s cubic-bezier(.22, 1, .36, 1) both;
}

.welcome-logo {
  display: grid;
  width: 88px;
  height: 88px;
  margin: 0 auto 28px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 92%);
  border-radius: 26px;
  background: linear-gradient(145deg, #82b8e4, #397fbe);
  box-shadow: 0 12px 30px rgb(57 127 190 / 24%), inset 0 1px 0 rgb(255 255 255 / 45%);
  animation: welcome-logo-in .9s .12s cubic-bezier(.22, 1, .36, 1) both;
}

.welcome-logo img {
  width: 68px;
  height: 68px;
  object-fit: contain;
  filter: drop-shadow(0 3px 4px rgb(14 44 73 / 22%));
}

.welcome-eyebrow {
  margin: 0 0 12px;
  color: #6483a0;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .18em;
}

.welcome-card h1 {
  margin: 0;
  color: #283e54;
  font: 800 clamp(28px, 5vw, 40px) / 1.2 Manrope, sans-serif;
  letter-spacing: -.04em;
}

.welcome-card h1 span {
  color: #397fbe;
}

.welcome-copy {
  margin: 14px 0 28px;
  color: #71859a;
  font-size: 14px;
  line-height: 1.65;
}

.welcome-progress {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #7d91a4;
  font-size: 11px;
}

.welcome-progress-track {
  width: 42px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: #dce8f3;
}

.welcome-progress-track span {
  display: block;
  width: 45%;
  height: 100%;
  border-radius: inherit;
  background: #397fbe;
  animation: welcome-loading 1s ease-in-out infinite alternate;
}

.welcome-continue {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 25px;
  padding: 9px 13px;
  border: 1px solid transparent;
  border-radius: 999px;
  color: #3976ad;
  background: transparent;
  font-size: 12px;
  font-weight: 700;
  transition: border-color .2s ease, background-color .2s ease, transform .2s ease;
}

.welcome-continue:hover {
  transform: translateX(2px);
  border-color: #dceaf6;
  background: #f1f7fc;
}

.welcome-continue:focus-visible {
  outline: 3px solid #6ca9d8;
  outline-offset: 3px;
}

@keyframes welcome-card-in {
  from { opacity: 0; transform: translateY(18px) scale(.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes welcome-logo-in {
  from { opacity: 0; transform: translateY(10px) scale(.8) rotate(-8deg); }
  to { opacity: 1; transform: translateY(0) scale(1) rotate(0); }
}

@keyframes welcome-float {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(12px, -16px, 0); }
}

@keyframes welcome-loading {
  from { transform: translateX(-8px); }
  to { transform: translateX(22px); }
}

@media (max-width: 480px) {
  .welcome-page {
    padding: 18px;
  }

  .welcome-card {
    border-radius: 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .welcome-glow,
  .welcome-card,
  .welcome-logo,
  .welcome-progress-track span {
    animation: none;
  }
}
</style>
