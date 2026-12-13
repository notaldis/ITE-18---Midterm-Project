<script setup>
import { ArrowLeft, ShieldAlert } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { getRoleLabel } from '../auth'

const router = useRouter()
</script>

<template>
  <section class="panel permission-denied">
    <span class="permission-icon"><ShieldAlert :size="22" /></span>
    <div class="eyebrow"><span class="eyebrow-line"></span> ACCESS SCOPE</div>
    <h1>This view is not included.</h1>
    <p>The {{ getRoleLabel() }} view only displays its assigned responsibilities. Access is not verified or enforced by a server.</p>
    <button class="btn-primary" @click="router.replace('/dashboard')">
      <ArrowLeft :size="16" /> Back to overview
    </button>
  </section>
</template>
