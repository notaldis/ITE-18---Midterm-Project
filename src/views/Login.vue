<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail, UserRound } from 'lucide-vue-next'
import { createLocalAccount, demoAdminCredentials, enterWorkspace, recoverLocalPassword, registrationRoles, signInLocalAccount } from '../auth'

const route = useRoute()
const router = useRouter()
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const displayName = ref('')
const recoveryAnswer = ref('')
const passwordVisible = ref(false)
const selectedRole = ref('')
const mode = ref('signin')
const submitting = ref(false)
const formError = ref('')
const formSuccess = ref('')
watch(
  () => route.query.mode,
  (nextMode) => {
    mode.value = nextMode === 'signup' || nextMode === 'recover'
      ? nextMode
      : 'signin'
    formError.value = ''
    formSuccess.value = ''
    password.value = ''
    confirmPassword.value = ''
    recoveryAnswer.value = ''
  },
  { immediate: true },
)

async function submit() {
  formError.value = ''
  formSuccess.value = ''
  if (
    (mode.value === 'signup' || mode.value === 'recover')
    && password.value !== confirmPassword.value
  ) {
    formError.value = 'The passwords do not match.'
    return
  }
  submitting.value = true
  try {
    if (mode.value === 'recover') {
      await recoverLocalPassword({
        email: email.value,
        recoveryAnswer: recoveryAnswer.value,
        newPassword: password.value,
      })
      await router.replace({
        name: 'login',
        query: {
          ...route.query,
          mode: 'signin',
        },
      })
      formSuccess.value = 'Your password has been reset. Sign in with your new password.'
      return
    }
    const account = mode.value === 'signup'
      ? await createLocalAccount({
          email: email.value,
          password: password.value,
          displayName: displayName.value,
          role: selectedRole.value,
          recoveryAnswer: recoveryAnswer.value,
        })
      : await signInLocalAccount(email.value, password.value)
    enterWorkspace(account.email, account.role)
    const redirect = typeof route.query.redirect === 'string'
      && route.query.redirect.startsWith('/')
      && !route.query.redirect.startsWith('//')
      ? route.query.redirect
      : '/dashboard'
    await router.replace(redirect)
  } catch (error) {
    console.error('Unable to continue account access.', error)
    formError.value = error instanceof Error ? error.message : 'Unable to continue. Try again.'
  } finally {
    submitting.value = false
  }
}

async function switchMode(nextMode) {
  formSuccess.value = ''
  await router.replace({
    name: 'login',
    query: {
      ...route.query,
      mode: nextMode,
    },
  })
}

function fillDemoAdmin() {
  email.value = demoAdminCredentials.email
  password.value = demoAdminCredentials.password
  formError.value = ''
}
</script>

<template>
  <main class="access-page" :class="{ 'mode-signup': mode === 'signup' }">
    <section class="access-visual" aria-label="Mining equipment">
      <video class="quarry-art" autoplay muted loop playsinline aria-hidden="true">
        <source src="/mineops-quarry.mp4" type="video/mp4" />
      </video>
      <div class="visual-shade"></div>
    </section>

    <svg class="curve-definitions" width="0" height="0" aria-hidden="true">
      <defs>
        <clipPath id="organic-curve" clipPathUnits="objectBoundingBox">
          <path d="M 0 0 H 1 C 0.94 0.04, 0.98 0.13, 0.84 0.16 C 0.68 0.19, 0.72 0.31, 0.78 0.43 C 0.84 0.56, 0.76 0.68, 0.78 0.82 C 0.80 0.92, 0.88 0.97, 0.90 1 H 0 Z" />
        </clipPath>
        <clipPath id="organic-curve-flipped" clipPathUnits="objectBoundingBox">
          <path d="M 1 0 H 0 C 0.06 0.04, 0.02 0.13, 0.16 0.16 C 0.32 0.19, 0.28 0.31, 0.22 0.43 C 0.16 0.56, 0.24 0.68, 0.22 0.82 C 0.20 0.92, 0.12 0.97, 0.10 1 H 1 Z" />
        </clipPath>
      </defs>
    </svg>

    <section class="access-panel">
      <div :key="mode" class="access-panel-inner">
        <RouterLink class="panel-brand" to="/login" aria-label="MineOps home">
          <span class="access-brand-mark"><img class="brand-art" src="/mineops-miner-logo.png" alt="" /></span>
          <span class="access-brand-word">MINE<span>OPS</span></span>
        </RouterLink>

        <div class="form-heading">
          <span class="form-eyebrow">YOUR OPERATIONS WORKSPACE</span>
          <h2>{{ mode === 'signup' ? 'Create your account' : mode === 'recover' ? 'Recover your password' : 'Welcome back' }}</h2>
          <p>{{ mode === 'signup' ? 'Set up your account to continue.' : mode === 'recover' ? 'Verify your recovery answer to set a new password.' : 'Sign in to your MineOps account.' }}</p>
        </div>

        <aside v-if="mode === 'signin'" class="demo-account-note" aria-label="Demo administrator sign-in">
          <div>
            <strong>Demo administrator</strong>
            <span>Work email: {{ demoAdminCredentials.email }}</span>
            <span>Password: {{ demoAdminCredentials.password }}</span>
          </div>
          <button type="button" @click="fillDemoAdmin">Use demo account</button>
          <small>Demo credentials are public and for presentation only.</small>
        </aside>

        <form class="access-form" @submit.prevent="submit">
          <label v-if="mode === 'signup'" for="display-name">Full name</label>
          <div v-if="mode === 'signup'" class="access-input">
            <UserRound :size="17" />
            <input id="display-name" v-model="displayName" type="text" name="name" placeholder="Your name" autocomplete="name" maxlength="80" required />
          </div>

          <label for="email">Work email</label>
          <div class="access-input">
            <Mail :size="17" />
            <input id="email" v-model="email" type="email" name="email" placeholder="name@company.com" autocomplete="email" required />
          </div>

          <div class="password-label">
            <label for="password">{{ mode === 'recover' ? 'New password' : 'Password' }}</label>
            <button v-if="mode === 'signin'" class="forgot-password" type="button" @click="switchMode('recover')">Forgot password?</button>
          </div>
          <div class="access-input">
            <LockKeyhole :size="17" />
            <input id="password" v-model="password" :type="passwordVisible ? 'text' : 'password'" name="password" :placeholder="mode === 'signup' || mode === 'recover' ? 'At least 8 characters' : 'Enter your password'" :autocomplete="mode === 'signup' || mode === 'recover' ? 'new-password' : 'current-password'" :minlength="mode === 'signup' || mode === 'recover' ? 8 : undefined" required />
            <button class="password-visibility" type="button" :aria-label="passwordVisible ? 'Hide password' : 'Show password'" @click="passwordVisible = !passwordVisible">
              <EyeOff v-if="passwordVisible" :size="17" />
              <Eye v-else :size="17" />
            </button>
          </div>

          <template v-if="mode === 'signup' || mode === 'recover'">
            <div class="password-label">
              <label for="confirm-password">{{ mode === 'recover' ? 'Confirm new password' : 'Confirm password' }}</label>
            </div>
            <div class="access-input">
              <LockKeyhole :size="17" />
              <input id="confirm-password" v-model="confirmPassword" type="password" name="confirm-password" placeholder="Re-enter your password" autocomplete="new-password" minlength="8" required />
            </div>
          </template>

          <template v-if="mode === 'recover'">
            <div class="password-label">
              <label for="recovery-answer">Recovery answer</label>
            </div>
            <div class="access-input">
              <KeyRound :size="17" />
              <input id="recovery-answer" v-model="recoveryAnswer" type="password" name="recovery-answer" placeholder="What was the name of your first pet?" autocomplete="off" minlength="4" required />
            </div>
          </template>

          <template v-if="mode === 'signup'">
            <div class="password-label">
              <label for="recovery-answer">Recovery answer</label>
            </div>
            <div class="access-input">
              <KeyRound :size="17" />
              <input id="recovery-answer" v-model="recoveryAnswer" type="password" name="recovery-answer" placeholder="What was the name of your first pet?" autocomplete="off" minlength="4" required />
            </div>
            <p class="recovery-help">Use a memorable answer. It will be used only to recover this browser-local account.</p>
          </template>

          <fieldset v-if="mode === 'signup'" class="account-type-group">
            <legend>Who is this account for?</legend>
            <p class="account-type-help">Choose the role that best matches the user's responsibilities.</p>
            <div class="account-type-options">
              <label
                v-for="role in registrationRoles"
                :key="role.id"
                class="account-type-option"
                :class="{ selected: selectedRole === role.id }"
              >
                <input v-model="selectedRole" type="radio" name="account-type" :value="role.id" required />
                <span class="account-type-copy">
                  <strong>{{ role.label }}</strong>
                  <span>{{ role.description }}</span>
                </span>
              </label>
            </div>
          </fieldset>

          <div v-if="formError" class="access-error" role="alert">
            <AlertCircle :size="16" /><span>{{ formError }}</span>
          </div>

          <div v-if="formSuccess" class="access-success" role="status">
            {{ formSuccess }}
          </div>

          <button class="access-submit" type="submit" :disabled="submitting">
            {{ submitting ? 'Please wait...' : mode === 'signup' ? 'Create account' : mode === 'recover' ? 'Reset password' : 'Sign in' }} <ArrowRight :size="17" />
          </button>
        </form>

        <div class="account-mode-switch">
          <span>{{ mode === 'signup' ? 'Already have an account?' : mode === 'recover' ? 'Remember your password?' : 'New to MineOps?' }}</span>
          <button type="button" @click="switchMode(mode === 'signup' ? 'signin' : mode === 'recover' ? 'signin' : 'signup')">
            {{ mode === 'signup' ? 'Sign in' : mode === 'recover' ? 'Back to sign in' : 'Create account' }}
          </button>
        </div>

        <div class="access-footer">
          <span>© 2026 MineOps</span>
          <span><i></i> Equipment · Inventory · Maintenance</span>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.access-page {
  --login-page-color: #edf4fb;
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: var(--login-page-color);
}
.access-visual {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  display: flex;
  width: 50%;
  min-height: 100vh;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 34px clamp(34px, 5.3vw, 78px) 29px;
  color: #ffffff;
  background: #2e2b2b;
  clip-path: url(#organic-curve);
  -webkit-clip-path: url(#organic-curve);
  transition: left .8s cubic-bezier(.22, 1, .36, 1);
}
.quarry-art, .visual-shade {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.quarry-art { object-fit: cover; object-position: 55% center; }
.visual-shade {
  background:
    linear-gradient(90deg, rgb(18 38 62 / 62%), rgb(18 38 62 / 8%) 92%),
    linear-gradient(0deg, rgb(18 38 62 / 86%), transparent 63%, rgb(18 38 62 / 30%));
}
.panel-brand {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 11px;
  text-decoration: none;
}
.access-brand-mark {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 11px;
  color: #fff;
  background: linear-gradient(145deg, #568fc7, #235c95);
  box-shadow: 0 8px 22px rgb(0 0 0 / 18%), inset 0 1px 0 rgb(255 255 255 / 42%);
}
.brand-art {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 2px 3px rgb(5 24 43 / 28%));
}
.access-brand-word {
  color: #fff;
  font: 800 18px Manrope, sans-serif;
  letter-spacing: 1.15px;
}
.access-brand-word span { color: #d1a98e; }
.form-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #d1a98e;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.55px;
}
.access-panel {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  display: grid;
  width: 50%;
  min-height: 100vh;
  place-items: center;
  padding: 54px 48px;
  background: var(--login-page-color);
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
  transition: left .8s cubic-bezier(.22, 1, .36, 1);
}
.access-panel::-webkit-scrollbar {
  display: none;
}
.curve-definitions {
  position: absolute;
  width: 0;
  height: 0;
}
.access-page.mode-signup .access-visual { left: 50%; }
.access-page.mode-signup .access-panel { left: 0; }
.access-page.mode-signup .access-visual {
  clip-path: url(#organic-curve-flipped);
  -webkit-clip-path: url(#organic-curve-flipped);
}
.access-visual { z-index: 1; }
.access-panel { z-index: 2; }
.access-panel-inner {
  width: min(100%, 440px);
  padding: clamp(24px, 3.2vw, 36px);
  border: 1px solid rgb(255 255 255 / 92%);
  border-radius: 26px;
  background: rgb(255 255 255 / 96%);
  box-shadow:
    0 28px 70px rgb(50 83 119 / 14%),
    inset 1px 1px 0 rgb(255 255 255 / 92%);
  backdrop-filter: blur(18px);
}
.access-panel-inner > *,
.access-form > * {
  animation: access-item-in .65s cubic-bezier(.22, 1, .36, 1) both;
}
.access-panel-inner > :nth-child(1) { animation-delay: .12s; }
.access-panel-inner > :nth-child(2) { animation-delay: .19s; }
.access-panel-inner > :nth-child(3) { animation-delay: .26s; }
.access-panel-inner > :nth-child(4) { animation-delay: .33s; }
.access-panel-inner > :nth-child(5) { animation-delay: .40s; }
.access-form > :nth-child(1) { animation-delay: .28s; }
.access-form > :nth-child(2) { animation-delay: .34s; }
.access-form > :nth-child(3) { animation-delay: .40s; }
.access-form > :nth-child(4) { animation-delay: .46s; }
.access-form > :nth-child(5) { animation-delay: .52s; }
.access-form > :nth-child(6) { animation-delay: .58s; }
.access-form > :nth-child(7) { animation-delay: .64s; }
.access-form > :nth-child(8) { animation-delay: .70s; }
.access-form > :nth-child(9) { animation-delay: .76s; }
.access-form > :nth-child(10) { animation-delay: .82s; }
.panel-brand {
  display: flex;
  justify-content: center;
  margin-bottom: 29px;
  text-decoration: none;
}
.panel-brand .access-brand-word { color: #1e3026; }
.form-heading {
  margin-bottom: 32px;
  text-align: center;
}
.form-eyebrow { color: #82766f; font-size: 9px; }
.form-heading h2 {
  margin: 13px 0 8px;
  color: #192820;
  font: 700 31px Manrope, sans-serif;
  letter-spacing: -1.1px;
}
.form-heading p {
  margin: 0;
  color: #78847d;
  font-size: 13px;
  line-height: 1.65;
}
.demo-account-note {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 5px 12px;
  margin: -13px 0 20px;
  padding: 12px;
  border: 1px solid #d6e5f2;
  border-radius: 10px;
  background: #f5f9fd;
  color: #52665a;
  font-size: 10px;
}
.demo-account-note > div {
  display: grid;
  gap: 3px;
}
.demo-account-note strong {
  margin-bottom: 2px;
  color: #293a32;
  font-size: 11px;
}
.demo-account-note button {
  align-self: center;
  padding: 7px 9px;
  border: 1px solid #c7d9e9;
  border-radius: 7px;
  color: #286ba8;
  background: #fff;
  font-size: 10px;
  font-weight: 650;
}
.demo-account-note button:hover {
  background: #edf5fd;
}
.demo-account-note small {
  grid-column: 1 / -1;
  color: #78847d;
  font-size: 9px;
  line-height: 1.4;
}
.access-form { display: flex; flex-direction: column; }
.access-form > label, .password-label > label {
  margin-bottom: 9px;
  color: #293a32;
  font-size: 12px;
  font-weight: 600;
}
.access-input {
  display: flex;
  height: 49px;
  align-items: center;
  gap: 11px;
  padding: 0 13px;
  border: 1px solid #dfe8f1;
  border-radius: 11px;
  color: #89968f;
  background: linear-gradient(145deg, #fff, #f8fbff);
  box-shadow: inset 2px 2px 5px rgb(55 82 109 / 4%), 0 2px 4px rgb(55 82 109 / 3%);
  transition: border-color .15s, box-shadow .15s;
}
.access-input:focus-within {
  border-color: #80aee0;
  box-shadow: 0 0 0 3px rgb(87 151 218 / 13%), inset 1px 1px 3px rgb(55 82 109 / 3%);
}
.access-input input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  color: #1b2924;
  background: transparent;
  font-size: 12px;
}
.access-input input::placeholder { color: #9da8a2; }
.password-label { display: flex; justify-content: space-between; margin-top: 21px; }
.password-label > label { margin-bottom: 9px; }
.forgot-password {
  margin: 0 0 9px;
  padding: 0;
  border: 0;
  color: #397cbd;
  background: transparent;
  font-size: 10px;
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.recovery-help {
  margin: 7px 2px 0;
  color: #78847d;
  font-size: 10px;
  line-height: 1.45;
}
.account-type-group {
  min-width: 0;
  margin: 20px 0 0;
  padding: 0;
  border: 0;
}
.account-type-group legend {
  margin-bottom: 5px;
  padding: 0;
  color: #293a32;
  font-size: 12px;
  font-weight: 600;
}
.account-type-help {
  margin: 0 0 9px;
  color: #78847d;
  font-size: 10px;
  line-height: 1.5;
}
.account-type-options {
  display: grid;
  gap: 7px;
}
.account-type-option {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid #dfe8f1;
  border-radius: 11px;
  background: linear-gradient(145deg, #fff, #f8fbff);
  box-shadow: 2px 3px 8px rgb(54 82 111 / 4%);
  cursor: pointer;
  transition: border-color .15s, background-color .15s, box-shadow .15s;
}
.account-type-option:hover,
.account-type-option.selected {
  border-color: #86add6;
  background: linear-gradient(145deg, #fff, #eef6ff);
}
.account-type-option:focus-within {
  box-shadow: 0 0 0 3px #edf1f1;
}
.account-type-option input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: #397cbd;
}
.account-type-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}
.account-type-copy strong {
  color: #293a32;
  font-size: 11px;
  font-weight: 650;
}
.account-type-copy > span {
  color: #78847d;
  font-size: 10px;
  line-height: 1.45;
}
.password-visibility {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  padding: 4px;
  border: 0;
  color: #85938b;
  background: transparent;
}
.password-visibility:hover { color: #2e2b2b; }
.access-submit {
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 25px;
  border: 0;
  border: 1px solid rgb(255 255 255 / 35%);
  border-radius: 11px;
  color: #fff;
  background: linear-gradient(115deg, #3878bd 0%, #4b9ddd 55%, #64b8e3 100%);
  box-shadow: 0 9px 20px rgb(52 126 190 / 24%), inset 0 1px 0 rgb(255 255 255 / 25%);
  font-size: 12px;
  font-weight: 700;
  transition: background .15s, transform .15s;
}
.access-submit:disabled {
  opacity: .7;
  cursor: wait;
}
.access-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 15px;
  padding: 10px 11px;
  border: 1px solid #f2d6d1;
  border-radius: 7px;
  color: #a94439;
  background: #fff1ee;
  font-size: 11px;
  line-height: 1.5;
}
.access-error svg { flex: 0 0 auto; margin-top: 1px; }
.access-success {
  margin-top: 15px;
  padding: 10px 11px;
  border: 1px solid #c9e5d3;
  border-radius: 7px;
  color: #34764a;
  background: #effaf3;
  font-size: 11px;
  line-height: 1.5;
}
.account-mode-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 16px;
  color: #78847d;
  font-size: 11px;
}
.account-mode-switch button {
  padding: 5px;
  border: 0;
  color: #2e2b2b;
  background: transparent;
  font-size: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.access-submit:hover {
  transform: translateY(-1px);
  background: linear-gradient(115deg, #2d69ab 0%, #3b8bd0 55%, #50a8d7 100%);
}
.access-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  margin-top: 42px;
  color: #919c95;
  font-size: 9px;
}
.access-footer > span:last-child { display: inline-flex; align-items: center; gap: 7px; }
.access-footer i { width: 5px; height: 5px; border-radius: 50%; background: #88a4ad; }
@keyframes access-item-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@media (max-width: 900px) {
  .access-visual { width: 53%; padding-right: 32px; padding-left: 32px; }
  .access-panel { left: 53%; width: 47%; padding-right: 32px; padding-left: 32px; }
  .access-page.mode-signup .access-visual { left: 47%; }
  .access-page.mode-signup .access-panel { left: 0; }
}
@media (max-width: 680px) {
  .access-page {
    display: flex;
    flex-direction: column;
    overflow: visible;
    background: linear-gradient(145deg, #f8fbff, #edf4fb);
  }
  .access-visual {
    position: relative;
    left: auto !important;
    width: 100%;
    min-height: 270px;
    clip-path: none;
    -webkit-clip-path: none;
    padding: 22px 23px 24px;
    background-position: center 58%;
  }
  .access-page.mode-signup .access-visual {
    clip-path: none;
    -webkit-clip-path: none;
  }
  .quarry-art { object-position: 58% 57%; }
  .visual-shade { background: linear-gradient(90deg, rgb(13 29 24 / 60%), rgb(13 29 24 / 10%)), linear-gradient(0deg, rgb(13 29 24 / 84%), transparent 77%); }
  .access-panel {
    position: relative;
    left: auto !important;
    width: 100%;
    min-height: auto;
    flex: 1;
    place-items: start center;
    padding: 0 18px 24px;
    overflow: visible;
  }
  .access-panel-inner {
    width: min(100%, 450px);
    margin-top: -48px;
    padding: 25px 22px 20px;
    border: 1px solid #e8ede9;
    border-top: 0;
    border-radius: 0 0 13px 13px;
    background: #fff;
    box-shadow: 0 12px 30px rgb(30 54 40 / 5%);
  }
  .panel-brand { margin-bottom: 22px; }
  .form-heading { margin-bottom: 23px; }
  .form-heading h2 { margin-top: 9px; font-size: 25px; }
  .access-footer { margin-top: 26px; }
}
@media (max-width: 380px) {
  .access-visual { min-height: 250px; padding-right: 17px; padding-left: 17px; }
  .access-panel { padding-right: 12px; padding-left: 12px; }
  .access-panel-inner { padding-right: 17px; padding-left: 17px; }
}

html.theme-dark .access-page {
  --login-page-color: #09162a;
  background: #09162a;
}

html.theme-dark .access-panel {
  background: #09162a;
}

html.theme-dark .access-panel-inner {
  border-color: #3e5982;
  background: #152947;
  box-shadow: 0 28px 70px rgb(0 0 0 / 32%), inset 1px 1px 0 rgb(255 255 255 / 6%);
}

html.theme-dark .panel-brand .access-brand-word,
html.theme-dark .form-heading h2,
html.theme-dark .access-form > label,
html.theme-dark .password-label > label,
html.theme-dark .account-type-group legend,
html.theme-dark .account-type-copy strong,
html.theme-dark .demo-account-note strong,
html.theme-dark .account-mode-switch button {
  color: #ffffff;
}

html.theme-dark .form-eyebrow,
html.theme-dark .form-heading p,
html.theme-dark .recovery-help,
html.theme-dark .account-type-help,
html.theme-dark .account-type-copy > span,
html.theme-dark .demo-account-note,
html.theme-dark .demo-account-note small,
html.theme-dark .account-mode-switch,
html.theme-dark .access-footer {
  color: #b6b3a4;
}

html.theme-dark .access-input,
html.theme-dark .demo-account-note,
html.theme-dark .account-type-option {
  border-color: #3e5982;
  color: #b6b3a4;
  background: #2b4869;
  box-shadow: inset 1px 1px 3px rgb(0 0 0 / 16%);
}
html.theme-dark .demo-account-note button {
  border-color: #4a5a70;
  color: #b8dbfa;
  background: #28374d;
}

html.theme-dark .access-input:focus-within,
html.theme-dark .account-type-option:focus-within {
  border-color: #738197;
  box-shadow: 0 0 0 3px rgb(115 129 151 / 24%);
}

html.theme-dark .account-type-option:hover,
html.theme-dark .account-type-option.selected {
  border-color: #738197;
  background: #3e5982;
}

html.theme-dark .access-input input {
  color: #ffffff;
}

html.theme-dark .access-input input::placeholder {
  color: #b6b3a4;
}

html.theme-dark .password-visibility {
  color: #e8e6dd;
}

html.theme-dark .password-visibility:hover,
html.theme-dark .forgot-password,
html.theme-dark .account-mode-switch button {
  color: #93c9f5;
}

html.theme-dark .access-submit {
  border-color: #738197;
  color: #ffffff;
  background: #2b4869;
  box-shadow: 0 9px 20px rgb(0 0 0 / 24%), inset 0 1px 0 rgb(255 255 255 / 10%);
}

html.theme-dark .access-submit:hover {
  background: #3e5982;
}

html.theme-dark .access-error {
  border-color: #744a45;
  color: #ffaaa1;
  background: #4a3034;
}

html.theme-dark .access-success {
  border-color: #3f6d5b;
  color: #72d6ac;
  background: #23483b;
}

@media (max-width: 680px) {
  html.theme-dark .access-page {
    background: #09162a;
  }

  html.theme-dark .access-panel-inner {
    border-color: #3e5982;
    background: #152947;
  }
}
</style>
