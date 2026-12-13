const ACCESS_KEY = "mineops-local-access";
const ROLE_KEY = "mineops-demo-role";
const ACCOUNTS_KEY = "mineops-demo-accounts";
const SIGN_IN_ACTIVITY_KEY = "mineops-sign-in-activity";
const FIXED_ADMIN_EMAIL = "mineops@gmail.com";
const FIXED_ADMIN_PASSWORD = "mineops2026";

export const demoRoles = [
  {
    id: "administrator",
    label: "Mine Administrator",
    description: "Organization-wide workspace overview",
  },
  {
    id: "supervisor",
    label: "Site Supervisor",
    description: "Assigned-site equipment and work orders",
  },
  {
    id: "mechanic",
    label: "Heavy Equipment Mechanic",
    description: "Assigned repairs, equipment, and spare parts",
  },
];

export const signupRoles = demoRoles.filter(
  (role) => role.id !== "administrator",
);

const roleModules = {
  administrator: null,
  supervisor: ["equipment", "locations", "workorders"],
  mechanic: ["equipment", "inventory", "workorders", "workorderparts"],
};

const roleEdits = {
  administrator: null,
  supervisor: ["equipment", "workorders"],
  mechanic: ["workorders", "workorderparts"],
};

export function hasLocalAccess() {
  const email = normalizeEmail(sessionStorage.getItem(ACCESS_KEY));
  return Boolean(email) && readAccounts().some(
    (account) => normalizeEmail(account.email) === email,
  );
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function readAccounts() {
  const saved = localStorage.getItem(ACCOUNTS_KEY);
  if (!saved) return [];
  const accounts = JSON.parse(saved);
  if (!Array.isArray(accounts)) {
    throw new Error("Saved local accounts have an invalid format.");
  }
  return accounts;
}

async function passwordHash(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable in this browser.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function saltToBytes(salt) {
  return Uint8Array.from(salt.match(/.{2}/g) || [], (byte) =>
    Number.parseInt(byte, 16),
  );
}

function equalHash(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function persistAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Unable to save this account in this browser: ${error.message}`
        : "Unable to save this account in this browser.",
    );
  }
}

function readSignInActivity() {
  const saved = localStorage.getItem(SIGN_IN_ACTIVITY_KEY);
  if (!saved) return [];
  const activity = JSON.parse(saved);
  if (!Array.isArray(activity)) {
    throw new Error("Saved sign-in activity has an invalid format.");
  }
  return activity;
}

function recordSignIn(account) {
  const activity = readSignInActivity();
  const entry = {
    id: globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    email: normalizeEmail(account.email),
    displayName: String(account.displayName || "").trim(),
    role: demoRoles.some((item) => item.id === account.role)
        ? account.role
        : "administrator",
    signedInAt: new Date().toISOString(),
  };
  const updatedActivity = [entry, ...activity].slice(0, 100);
  try {
    localStorage.setItem(SIGN_IN_ACTIVITY_KEY, JSON.stringify(updatedActivity));
  } catch (error) {
    throw new Error(
        error instanceof Error
          ? `Unable to save sign-in activity in this browser: ${error.message}`
          : "Unable to save sign-in activity in this browser.",
    );
  }
}

export function getLocalAccountCount() {
  return readAccounts().filter(
    (account) => typeof account.salt === "string" &&
      typeof account.passwordHash === "string",
  ).length;
}

export async function createLocalAccount({
  email,
  password,
  displayName,
  role,
  recoveryAnswer,
}) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (password.length < 8) {
    throw new Error("Use a password with at least 8 characters.");
  }
  if (!String(displayName || "").trim()) {
    throw new Error("Enter your name.");
  }
  if (String(recoveryAnswer || "").trim().length < 4) {
    throw new Error("Enter a recovery answer with at least 4 characters.");
  }
  if (!signupRoles.some((item) => item.id === role)) {
    throw new Error("Choose a valid role.");
  }

  const accounts = readAccounts();
  const existingIndex = accounts.findIndex(
    (account) => normalizeEmail(account.email) === normalizedEmail,
  );
  if (
    existingIndex >= 0 &&
    typeof accounts[existingIndex].salt === "string" &&
    typeof accounts[existingIndex].passwordHash === "string"
  ) {
    throw new Error("An account with this email already exists on this browser. Sign in instead.");
  }

  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("Secure password hashing is unavailable in this browser.");
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const hash = await passwordHash(password, salt);
  const recoverySalt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const recoverySaltHex = Array.from(recoverySalt, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const recoveryAnswerHash = await passwordHash(
    String(recoveryAnswer).trim().toLowerCase(),
    recoverySalt,
  );
  const account = {
    ...(existingIndex >= 0 ? accounts[existingIndex] : {}),
    email: normalizedEmail,
    displayName: String(displayName).trim(),
    phone: existingIndex >= 0 ? accounts[existingIndex].phone || "" : "",
    role,
    salt: saltHex,
    passwordHash: hash,
    recoverySalt: recoverySaltHex,
    recoveryAnswerHash,
    createdAt: existingIndex >= 0 && accounts[existingIndex].createdAt
      ? accounts[existingIndex].createdAt
      : new Date().toISOString(),
  };
  const updatedAccounts = [...accounts];
  if (existingIndex >= 0) updatedAccounts[existingIndex] = account;
  else updatedAccounts.push(account);
  persistAccounts(updatedAccounts);
  return account;
}

export async function recoverLocalPassword({
  email,
  recoveryAnswer,
  newPassword,
}) {
  if (newPassword.length < 8) {
    throw new Error("Use a new password with at least 8 characters.");
  }
  const normalizedEmail = normalizeEmail(email);
  const accounts = readAccounts();
  const index = accounts.findIndex(
    (account) => normalizeEmail(account.email) === normalizedEmail,
  );
  if (
    index < 0 ||
    typeof accounts[index].recoverySalt !== "string" ||
    typeof accounts[index].recoveryAnswerHash !== "string"
  ) {
    throw new Error(
      "Password recovery is unavailable for this account. Create a new account or contact an administrator.",
    );
  }
  const answerHash = await passwordHash(
    String(recoveryAnswer || "").trim().toLowerCase(),
    saltToBytes(accounts[index].recoverySalt),
  );
  if (!equalHash(answerHash, accounts[index].recoveryAnswerHash)) {
    throw new Error("The recovery answer is incorrect.");
  }
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("Secure password hashing is unavailable in this browser.");
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const updatedAccounts = [...accounts];
  updatedAccounts[index] = {
    ...accounts[index],
    salt: saltHex,
    passwordHash: await passwordHash(newPassword, salt),
  };
  persistAccounts(updatedAccounts);
}

export async function signInLocalAccount(email, password) {
  const normalizedEmail = normalizeEmail(email);
  if (
    normalizedEmail === FIXED_ADMIN_EMAIL &&
    password === FIXED_ADMIN_PASSWORD
  ) {
    const accounts = readAccounts();
    const existingIndex = accounts.findIndex(
      (item) => normalizeEmail(item.email) === FIXED_ADMIN_EMAIL,
    );
    const existing = existingIndex >= 0 ? accounts[existingIndex] : null;
    let account = existing;

    if (
      !existing ||
      existing.role !== "administrator" ||
      typeof existing.salt !== "string" ||
      typeof existing.passwordHash !== "string" ||
      !equalHash(
        await passwordHash(password, saltToBytes(existing.salt)),
        existing.passwordHash,
      )
    ) {
      if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
        throw new Error("Secure password hashing is unavailable in this browser.");
      }
      const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
      const saltHex = Array.from(salt, (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      account = {
        ...(existing || {}),
        email: FIXED_ADMIN_EMAIL,
        displayName: String(existing?.displayName || "").trim()
          || "MineOps Administrator",
        role: "administrator",
        salt: saltHex,
        passwordHash: await passwordHash(password, salt),
        createdAt: existing?.createdAt || new Date().toISOString(),
      };
      const updatedAccounts = [...accounts];
      if (existingIndex >= 0) updatedAccounts[existingIndex] = account;
      else updatedAccounts.push(account);
      persistAccounts(updatedAccounts);
    }

    recordSignIn(account);
    return account;
  }

  const account = readAccounts().find(
    (item) => normalizeEmail(item.email) === normalizedEmail,
  );
  if (!account) {
    throw new Error(
      "No local account was found in this browser profile. Create an account here or use the browser profile where the account was created.",
    );
  }
  if (typeof account.salt !== "string" || typeof account.passwordHash !== "string") {
    throw new Error("This profile has no sign-in password yet. Create an account with this email to finish setup.");
  }
  const candidate = await passwordHash(password, saltToBytes(account.salt));
  if (!equalHash(candidate, account.passwordHash)) {
    throw new Error("The password is incorrect.");
  }
  recordSignIn(account);
  return account;
}

export function getLocalAccountDirectory() {
  return readAccounts()
    .map((account) => ({
      email: normalizeEmail(account.email),
      displayName: String(account.displayName || "").trim(),
      role: demoRoles.some((item) => item.id === account.role)
        ? account.role
        : "administrator",
      canSignIn:
        typeof account.salt === "string" &&
        typeof account.passwordHash === "string",
      createdAt: account.createdAt || "",
    }))
    .sort((left, right) =>
      left.displayName.localeCompare(right.displayName, undefined, {
        sensitivity: "base",
      }),
    );
}

async function verifyCurrentPassword(password) {
  const email = normalizeEmail(getLocalUser());
  const account = readAccounts().find(
    (item) => normalizeEmail(item.email) === email,
  );
  if (
    !account ||
    typeof account.salt !== "string" ||
    typeof account.passwordHash !== "string"
  ) {
    throw new Error("Your current account has no sign-in password.");
  }
  const candidate = await passwordHash(password, saltToBytes(account.salt));
  if (!equalHash(candidate, account.passwordHash)) {
    throw new Error("The password is incorrect.");
  }
}

export async function verifyLocalPassword(password) {
  await verifyCurrentPassword(password);
}

export async function removeLocalAccount(email, password) {
  await verifyCurrentPassword(password);
  const normalizedEmail = normalizeEmail(email);
  const accounts = readAccounts();
  const index = accounts.findIndex(
    (account) => normalizeEmail(account.email) === normalizedEmail,
  );
  if (index < 0) {
    throw new Error("This local account no longer exists.");
  }

  const wasActive = normalizeEmail(getLocalUser()) === normalizedEmail;
  persistAccounts(accounts.filter((_, accountIndex) => accountIndex !== index));
  if (wasActive) leaveWorkspace();
  return { wasActive };
}

export function getSignInActivity() {
  return readSignInActivity()
    .map((entry) => ({
      id: String(entry.id || ""),
      email: normalizeEmail(entry.email),
      displayName: String(entry.displayName || "").trim(),
      role: demoRoles.some((item) => item.id === entry.role)
        ? entry.role
        : "administrator",
      signedInAt: entry.signedInAt || "",
    }))
    .sort(
      (left, right) =>
        (Date.parse(right.signedInAt) || 0) -
        (Date.parse(left.signedInAt) || 0),
    );
}

export async function changeLocalPassword(currentPassword, newPassword) {
  if (newPassword.length < 8) {
    throw new Error("Use a new password with at least 8 characters.");
  }
  const email = normalizeEmail(getLocalUser());
  const accounts = readAccounts();
  const index = accounts.findIndex(
    (account) => normalizeEmail(account.email) === email,
  );
  if (index < 0 || !accounts[index].salt || !accounts[index].passwordHash) {
    throw new Error("Create a local account before changing its password.");
  }

  const currentHash = await passwordHash(
    currentPassword,
    saltToBytes(accounts[index].salt),
  );
  if (!equalHash(currentHash, accounts[index].passwordHash)) {
    throw new Error("The current password is incorrect.");
  }
  if (currentPassword === newPassword) {
    throw new Error("Choose a different password.");
  }
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("Secure password hashing is unavailable in this browser.");
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(salt, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const updatedAccounts = [...accounts];
  updatedAccounts[index] = {
    ...accounts[index],
    salt: saltHex,
    passwordHash: await passwordHash(newPassword, salt),
  };
  persistAccounts(updatedAccounts);
}

export function getLocalProfile() {
  const email = normalizeEmail(getLocalUser());
  const account = readAccounts().find(
    (item) => normalizeEmail(item.email) === email,
  );
  return account
    ? {
        email: account.email,
        displayName: account.displayName,
        phone: account.phone || "",
        role: demoRoles.some((item) => item.id === account.role)
          ? account.role
          : getLocalRole(),
      }
    : { email, displayName: "", phone: "", role: getLocalRole() };
}

export function updateLocalProfile({ email, displayName, phone }) {
  const currentEmail = normalizeEmail(getLocalUser());
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (!String(displayName || "").trim()) {
    throw new Error("Enter your name.");
  }
  const accounts = readAccounts();
  let index = accounts.findIndex(
    (item) => normalizeEmail(item.email) === currentEmail,
  );
  if (accounts.some(
    (item, itemIndex) =>
      itemIndex !== index && normalizeEmail(item.email) === normalizedEmail,
  )) {
    throw new Error("Another local account already uses this email.");
  }
  const savedRole = index >= 0 &&
      demoRoles.some((item) => item.id === accounts[index].role)
    ? accounts[index].role
    : getLocalRole();
  const updated = {
    ...(index >= 0 ? accounts[index] : {}),
    email: normalizedEmail,
    displayName: String(displayName).trim(),
    phone: String(phone || "").trim(),
    role: savedRole,
  };
  const nextAccounts = [...accounts];
  if (index >= 0) nextAccounts[index] = updated;
  else {
    index = nextAccounts.length;
    nextAccounts.push(updated);
  }
  persistAccounts(nextAccounts);
  enterWorkspace(updated.email, updated.role);
  window.dispatchEvent(new Event("mineops-profile-updated"));
  return updated;
}

export function getLocalUser() {
  return sessionStorage.getItem(ACCESS_KEY) || "";
}

export function getLocalRole() {
  const role = sessionStorage.getItem(ROLE_KEY);
  return demoRoles.some((item) => item.id === role) ? role : "administrator";
}

export function getLocalDisplayName() {
  const email = normalizeEmail(getLocalUser());
  if (!email) return "";
  return readAccounts().find(
    (item) => normalizeEmail(item.email) === email,
  )?.displayName || "";
}

export function getLocalPhone() {
  const email = normalizeEmail(getLocalUser());
  if (!email) return "";
  return readAccounts().find(
    (item) => normalizeEmail(item.email) === email,
  )?.phone || "";
}

export function getLocalShortRole(role = getLocalRole()) {
  return {
    administrator: "Administrator",
    supervisor: "Supervisor",
    mechanic: "Mechanic",
  }[role] || "Administrator";
}

export function getRoleLabel(role = getLocalRole()) {
  return demoRoles.find((item) => item.id === role)?.label || demoRoles[0].label;
}

export function canAccessModule(moduleKey, role = getLocalRole()) {
  const allowed = roleModules[role];
  return allowed === null || Boolean(allowed?.includes(moduleKey));
}

export function canManageModule(moduleKey, role = getLocalRole()) {
  const editable = roleEdits[role];
  return editable === null || Boolean(editable?.includes(moduleKey));
}

export function canDeleteRecords(role = getLocalRole()) {
  return role === "administrator";
}

function roleIdentity(records, role) {
  const matchesRole = (employee, words, fallbackId) => {
    const roleName = records.roles.find(
      (item) => Number(item.Role_ID) === Number(employee.Role_ID),
    )?.RoleType?.toLowerCase() || "";
    return words.some((word) => roleName.includes(word)) ||
      Number(employee.Role_ID) === fallbackId;
  };
  const words = role === "supervisor"
    ? ["supervisor"]
    : ["mechanic", "maintenance", "technician"];
  const fallbackId = role === "supervisor" ? 3 : 2;
  return records.employees.find((employee) =>
    matchesRole(employee, words, fallbackId),
  ) || null;
}

export function getRoleScope(records, role = getLocalRole()) {
  if (role === "administrator") {
    return {
      employee: null,
      locationIds: null,
      equipmentIds: null,
      workOrderIds: null,
      itemIds: null,
    };
  }

  const employee = roleIdentity(records, role);
  if (!employee) {
    return {
      employee: null,
      locationIds: [],
      equipmentIds: [],
      workOrderIds: [],
      itemIds: [],
    };
  }

  if (role === "supervisor") {
    const locationIds = records.locations
      .filter((location) =>
        location.Type === "Mining Site" &&
        Number(location.Supervisor_ID) === Number(employee.Employee_ID),
      )
      .map((location) => Number(location.Location_ID));
    const equipmentIds = records.equipment
      .filter((equipment) => locationIds.includes(Number(equipment.Location_ID)))
      .map((equipment) => Number(equipment.Equipment_ID));
    const workOrderIds = records.workorders
      .filter((workOrder) => equipmentIds.includes(Number(workOrder.Equipment_ID)))
      .map((workOrder) => Number(workOrder.WorkOrder_ID));
    const itemIds = records.workorderparts
      .filter((part) => workOrderIds.includes(Number(part.WorkOrder_ID)))
      .map((part) => Number(part.Item_ID));
    return { employee, locationIds, equipmentIds, workOrderIds, itemIds };
  }

  const workOrderIds = records.workorders
    .filter((workOrder) =>
      Number(workOrder.Assigned_Employee_ID) === Number(employee.Employee_ID),
    )
    .map((workOrder) => Number(workOrder.WorkOrder_ID));
  const equipmentIds = records.workorders
    .filter((workOrder) => workOrderIds.includes(Number(workOrder.WorkOrder_ID)))
    .map((workOrder) => Number(workOrder.Equipment_ID));
  const itemIds = records.workorderparts
    .filter((part) => workOrderIds.includes(Number(part.WorkOrder_ID)))
    .map((part) => Number(part.Item_ID));
  return { employee, locationIds: [], equipmentIds, workOrderIds, itemIds };
}

export function scopedRecords(records, moduleKey, role = getLocalRole()) {
  const rows = records[moduleKey] || [];
  if (role === "administrator") return rows;
  if (!canAccessModule(moduleKey, role)) return [];

  const scope = getRoleScope(records, role);
  if (moduleKey === "locations") {
    return rows.filter((row) =>
      scope.locationIds.includes(Number(row.Location_ID)),
    );
  }
  if (moduleKey === "equipment") {
    return rows.filter((row) =>
      scope.equipmentIds.includes(Number(row.Equipment_ID)),
    );
  }
  if (moduleKey === "workorders") {
    return rows.filter((row) =>
      scope.workOrderIds.includes(Number(row.WorkOrder_ID)),
    );
  }
  if (moduleKey === "workorderparts") {
    return rows.filter((row) =>
      scope.workOrderIds.includes(Number(row.WorkOrder_ID)),
    );
  }
  if (moduleKey === "inventory" && role === "mechanic") {
    return rows.filter((row) => scope.itemIds.includes(Number(row.Item_ID)));
  }
  return rows;
}

export function enterWorkspace(email, role = "administrator") {
  const validRole = demoRoles.some((item) => item.id === role)
    ? role
    : "administrator";
  sessionStorage.setItem(ACCESS_KEY, email.trim());
  sessionStorage.setItem(ROLE_KEY, validRole);
}

export function leaveWorkspace() {
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(ROLE_KEY);
}
