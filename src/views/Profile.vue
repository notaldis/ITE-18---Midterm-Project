<script setup>
import { computed, reactive, ref } from 'vue'
import { AlertCircle, Camera, Check, ImagePlus, KeyRound, Save, ShieldCheck, Trash2, X } from 'lucide-vue-next'
import { changeLocalPassword, getLocalProfile, getRoleLabel, updateLocalProfile, verifyLocalPassword } from '../auth'
import { useDataStore } from '../stores/data'

const store = useDataStore()
const profileLoadError = ref('')
let initialProfile
try {
  initialProfile = getLocalProfile()
} catch (error) {
  profileLoadError.value = error instanceof Error ? error.message : 'Unable to load local profile details.'
  initialProfile = { email: '', displayName: '', phone: '', role: 'administrator' }
}
const profile = reactive(initialProfile)
const roleLabel = computed(() => getRoleLabel(profile.role))
const initials = computed(() => (profile.displayName || profile.email.split('@')[0] || 'MW').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase())
const preview = ref('')
const photoError = ref('')
const profileError = ref('')
const isProcessing = ref(false)
const isSavingProfile = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const confirmNewPassword = ref('')
const passwordError = ref('')
const isSavingPassword = ref(false)
const confirmRemove = ref(false)
const removePassword = ref('')
const removeError = ref('')
const isRemovingPhoto = ref(false)
const maxFileSize = 5 * 1024 * 1024

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('The image could not be read. Please try another file.'))
    reader.readAsDataURL(blob)
  })
}

async function preparePhoto(file) {
  const allowedTypes = ['image/jpeg', 'image/png']
  const allowedExtensions = /\.(jpe?g|png)$/i
  if (!allowedTypes.includes(file.type) || !allowedExtensions.test(file.name)) {
    throw new Error('Choose a JPG, JPEG, or PNG image.')
  }
  if (file.size > maxFileSize) {
    throw new Error('Choose an image smaller than 5 MB.')
  }
  if (!file.size) throw new Error('The selected image is empty.')

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('This image could not be opened.'))
    })
    if (image.naturalWidth > 12000 || image.naturalHeight > 12000) {
      throw new Error('This image is too large to process. Choose a smaller image.')
    }

    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image preview is unavailable in this browser.')
    context.fillStyle = '#edf1f1'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    if (!blob) throw new Error('The image could not be prepared. Please try another file.')
    return await readAsDataUrl(blob)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function selectPhoto(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  photoError.value = ''
  if (!file) return

  isProcessing.value = true
  try {
    preview.value = await preparePhoto(file)
  } catch (error) {
    console.error('Unable to prepare profile photo.', error)
    photoError.value = error instanceof Error ? error.message : 'Unable to prepare this image.'
  } finally {
    isProcessing.value = false
  }
}

function cancelPreview() {
  preview.value = ''
  photoError.value = ''
}

function savePhoto() {
  if (!preview.value) return
  try {
    store.setProfilePhoto(preview.value)
    preview.value = ''
    photoError.value = ''
    store.toast = 'Profile photo updated'
  } catch (error) {
    console.error('Unable to save profile photo.', error)
    photoError.value = error instanceof Error ? error.message : 'Unable to save this photo.'
  }
}

function askToRemovePhoto() {
  removePassword.value = ''
  removeError.value = ''
  confirmRemove.value = true
}

function cancelRemovePhoto() {
  if (isRemovingPhoto.value) return
  confirmRemove.value = false
  removePassword.value = ''
  removeError.value = ''
}

async function removePhoto() {
  if (isRemovingPhoto.value) return
  isRemovingPhoto.value = true
  removeError.value = ''
  try {
    await verifyLocalPassword(removePassword.value)
    store.setProfilePhoto('')
    confirmRemove.value = false
    removePassword.value = ''
    preview.value = ''
    photoError.value = ''
    store.toast = 'Profile photo removed'
  } catch (error) {
    console.error('Unable to remove profile photo.', error)
    removeError.value = error instanceof Error ? error.message : 'Unable to remove this photo.'
  } finally {
    isRemovingPhoto.value = false
  }
}

function saveProfile() {
  profileError.value = ''
  isSavingProfile.value = true
  try {
    const updated = updateLocalProfile({
      email: profile.email,
      displayName: profile.displayName,
      phone: profile.phone,
    })
    Object.assign(profile, updated)
    store.toast = 'Profile information saved'
  } catch (error) {
    console.error('Unable to update local profile information.', error)
    profileError.value = error instanceof Error ? error.message : 'Unable to save profile information.'
  } finally {
    isSavingProfile.value = false
  }
}

async function savePassword() {
  passwordError.value = ''
  if (newPassword.value !== confirmNewPassword.value) {
    passwordError.value = 'The new passwords do not match.'
    return
  }
  isSavingPassword.value = true
  try {
    await changeLocalPassword(currentPassword.value, newPassword.value)
    currentPassword.value = ''
    newPassword.value = ''
    confirmNewPassword.value = ''
    store.toast = 'Password updated for this browser-local account'
  } catch (error) {
    console.error('Unable to change local password.', error)
    passwordError.value = error instanceof Error ? error.message : 'Unable to update password.'
  } finally {
    isSavingPassword.value = false
  }
}
</script>

<template>
  <div class="profile-page">
  <div class="page-heading">
    <div>
      <h1>Your profile<span class="heading-period">.</span></h1>
      <p class="page-subtitle">Manage your profile photo, contact information, and sign-in password.</p>
    </div>
  </div>

  <div v-if="store.profileStorageError" class="data-note" role="alert">{{ store.profileStorageError }}</div>
  <div v-if="profileLoadError" class="data-note" role="alert">
    <AlertCircle :size="16" /><span><strong>Profile data could not be loaded:</strong> {{ profileLoadError }}</span>
  </div>

  <section class="panel profile-settings">
    <div class="profile-settings-heading">
      <div class="settings-avatar">
        <img v-if="preview || store.profilePhoto" :src="preview || store.profilePhoto" alt="Profile photo preview" />
        <span v-else>{{ initials }}</span>
      </div>
      <div class="profile-settings-copy">
        <h2>Profile photo</h2>
        <p>{{ preview ? 'Preview your new photo before saving.' : 'Personalize how you appear around your workspace.' }}</p>
      </div>
      <span v-if="preview" class="preview-badge"><Check :size="14" /> Preview</span>
      <div class="photo-controls">
        <label class="btn-primary photo-upload" :class="{ 'is-disabled': isProcessing }">
          <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" :disabled="isProcessing" @change="selectPhoto" />
          <ImagePlus :size="16" /> {{ isProcessing ? 'Preparing image...' : store.profilePhoto ? 'Edit photo' : 'Upload photo' }}
        </label>
        <button v-if="preview" class="btn-secondary" @click="cancelPreview"><X :size="15" /> Cancel preview</button>
        <button v-if="preview" class="btn-secondary" @click="savePhoto"><Check :size="15" /> Save photo</button>
        <button v-else-if="store.profilePhoto" class="btn-secondary remove-photo-btn" @click="askToRemovePhoto"><Trash2 :size="15" /> Remove photo</button>
      </div>
    </div>

    <p class="photo-help"><Camera :size="14" /> JPG or PNG · up to 5 MB · centered square crop · saved in this browser</p>
    <div v-if="photoError" class="form-error" role="alert">{{ photoError }}</div>
  </section>

  <section class="panel account-details">
    <div class="panel-header">
      <div>
        <h2>Personal information</h2>
        <p>Update the information saved with your account in this browser.</p>
      </div>
    </div>
    <form class="profile-info-form" @submit.prevent="saveProfile">
      <div class="form-grid">
        <div class="form-field">
          <label for="profile-name">Full name <span class="required-mark">*</span></label>
          <input id="profile-name" v-model="profile.displayName" type="text" maxlength="80" autocomplete="name" required />
        </div>
        <div class="form-field">
          <label for="profile-email">Email <span class="required-mark">*</span></label>
          <input id="profile-email" v-model="profile.email" type="email" maxlength="254" autocomplete="email" required />
        </div>
        <div class="form-field">
          <label for="profile-phone">Phone number</label>
          <input id="profile-phone" v-model="profile.phone" type="tel" maxlength="30" autocomplete="tel" placeholder="Optional" />
        </div>
        <div class="form-field">
          <label for="profile-role">Account type</label>
          <output id="profile-role" class="profile-role-value">
            <ShieldCheck :size="16" />
            <strong>{{ roleLabel }}</strong>
          </output>
        </div>
      </div>
      <p class="profile-role-note">Account type is chosen when the account is created and cannot be changed here.</p>
      <div v-if="profileError" class="form-error" role="alert"><AlertCircle :size="16" />{{ profileError }}</div>
      <div class="profile-info-actions">
        <button class="btn-primary" type="submit" :disabled="isSavingProfile">
          <Save :size="16" /> {{ isSavingProfile ? 'Saving...' : 'Save information' }}
        </button>
      </div>
    </form>
  </section>

  <section class="panel account-details password-settings">
    <div class="panel-header">
      <div>
        <h2>Change password</h2>
        <p>Update the password used to sign in on this browser.</p>
      </div>
    </div>
    <form class="profile-info-form" @submit.prevent="savePassword">
      <div class="form-grid">
        <div class="form-field field-full">
          <label for="current-password">Current password <span class="required-mark">*</span></label>
          <input id="current-password" v-model="currentPassword" type="password" autocomplete="current-password" required />
        </div>
        <div class="form-field">
          <label for="new-password">New password <span class="required-mark">*</span></label>
          <input id="new-password" v-model="newPassword" type="password" autocomplete="new-password" minlength="8" required />
        </div>
        <div class="form-field">
          <label for="confirm-new-password">Confirm new password <span class="required-mark">*</span></label>
          <input id="confirm-new-password" v-model="confirmNewPassword" type="password" autocomplete="new-password" minlength="8" required />
        </div>
      </div>
      <p class="profile-role-note"><KeyRound :size="14" /> The password is salted and hashed before being saved locally. This is not server-side authentication or password recovery.</p>
      <div v-if="passwordError" class="form-error" role="alert"><AlertCircle :size="16" />{{ passwordError }}</div>
      <div class="profile-info-actions">
        <button class="btn-primary" type="submit" :disabled="isSavingPassword">
          <Save :size="16" /> {{ isSavingPassword ? 'Updating...' : 'Update password' }}
        </button>
      </div>
    </form>
  </section>

  <div v-if="confirmRemove" class="modal-backdrop" @click.self="cancelRemovePhoto">
    <section class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="remove-photo-title">
      <div class="confirm-icon"><Trash2 :size="21" /></div>
      <h2 id="remove-photo-title">Remove your profile photo?</h2>
      <p>Your avatar will revert to your initials. Your other account details will not change.</p>
      <form @submit.prevent="removePhoto">
        <div class="form-field removal-password-field">
          <label for="remove-photo-password">Confirm your password</label>
          <input id="remove-photo-password" v-model="removePassword" type="password"
            name="password" autocomplete="current-password" required :disabled="isRemovingPhoto" />
        </div>
        <div v-if="removeError" class="form-error" role="alert"><AlertCircle :size="16" />{{ removeError }}</div>
        <div class="modal-actions">
          <button class="btn-secondary" type="button" :disabled="isRemovingPhoto" @click="cancelRemovePhoto">Cancel</button>
          <button class="btn-danger" type="submit" :disabled="isRemovingPhoto">
            <Trash2 :size="15" /> {{ isRemovingPhoto ? 'Verifying...' : 'Remove photo' }}
          </button>
        </div>
      </form>
    </section>
  </div>
  </div>
</template>

<style scoped>
.removal-password-field {
  margin-top: 18px;
  text-align: left;
}
</style>
