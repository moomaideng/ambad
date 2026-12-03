import { createRouter, createWebHistory } from "vue-router";
import DebugView from "../views/DebugView.vue";
import MarioGameView from "../views/MarioGameView.vue";

const router = createRouter({
	history: createWebHistory(import.meta.env.BASE_URL),
	routes: [
		{
			path: "/",
			name: "game",
			component: MarioGameView,
		},
		{
			path: "/debug",
			name: "debug",
			component: DebugView,
		},
	],
});

export default router;
