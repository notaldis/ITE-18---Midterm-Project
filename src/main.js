import { createApp } from "vue";
import { createPinia } from "pinia";
import router from "./router";
import App from "./App.vue";
import { countUpDirective, revealDirective } from "./motion";
import "./style.css";

const app = createApp(App);
app.directive("count-up", countUpDirective);
app.directive("reveal", revealDirective);
app.use(createPinia()).use(router).mount("#app");
