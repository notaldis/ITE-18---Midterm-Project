import { createRouter, createWebHistory } from "vue-router";
import Dashboard from "../views/Dashboard.vue";
import ModuleView from "../views/ModuleView.vue";
import Login from "../views/Login.vue";
import Welcome from "../views/Welcome.vue";
import RecentlyDeleted from "../views/RecentlyDeleted.vue";
import Profile from "../views/Profile.vue";
import AccessDenied from "../views/AccessDenied.vue";
import Administration from "../views/Administration.vue";
import {
  canAccessModule,
  canDeleteRecords,
  getLocalRole,
  hasLocalAccess,
} from "../auth";
import { modules } from "../data/schema";

const routes = [
 { path: "/", redirect: "/login" },
 { path: "/login", name: "login", component: Login },
 { path: "/welcome", name: "welcome", component: Welcome, meta: { requiresAccess: true } },
 { path: "/dashboard", component: Dashboard, meta: { title: "Overview", requiresAccess: true } },
 { path: "/recently-deleted", component: RecentlyDeleted, meta: { title: "Recently Deleted", requiresAccess: true } },
 { path: "/profile", component: Profile, meta: { title: "Profile", requiresAccess: true } },
 { path: "/administration", component: Administration, meta: { title: "Administration", requiresAccess: true, requiresAdmin: true } },
 { path: "/permission-denied", name: "permission-denied", component: AccessDenied, meta: { title: "Access unavailable", requiresAccess: true } },
 { path: "/:module", component: ModuleView, meta: { title: "Workspace", requiresAccess: true } },
];

const router = createRouter({
 history: createWebHistory(),
 routes,
 scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
 const hasAccess = hasLocalAccess();
 if (to.name === "login" && hasAccess) return "/dashboard";
 if (to.meta.requiresAccess && !hasAccess) {
   return { name: "login", query: { redirect: to.fullPath } };
 }
 if (to.meta.requiresAdmin && getLocalRole() !== "administrator") {
   return { name: "permission-denied" };
 }
 if (to.params.module) {
   const moduleExists = modules.some(({ key }) => key === to.params.module);
   if (!moduleExists) return "/dashboard";
   if (!canAccessModule(to.params.module)) return { name: "permission-denied" };
 }
 if (to.path === "/recently-deleted" && !canDeleteRecords()) {
   return { name: "permission-denied" };
 }
 return true;
});

export default router;
