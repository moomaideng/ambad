import { computed, ref } from "vue";
import { useIntervalFn, useWebSocket } from "@vueuse/core";

export type SocketRole = "web" | "device";

export interface DeviceSocketOptions {
	onMessage?: (data: string) => void;
}

export function useDeviceSocket(
	initialRole: SocketRole = "web",
	options: DeviceSocketOptions = {},
) {
	const role = ref<SocketRole>(initialRole);
	const lastMessage = ref("");
	const messageCount = ref(0);

	const proto = location.protocol === "https:" ? "wss:" : "ws:";
	const url = computed(
		() => `${proto}//${location.host}/websocket?role=${role.value}`,
	);

	const { status, send, open } = useWebSocket(url, {
		autoReconnect: true,
		heartbeat: {
			message: "ping",
			responseMessage: "pong",
			pongTimeout: 5000,
			scheduler: (cb) => useIntervalFn(cb, 25000),
		},
		onConnected() {
			lastMessage.value = "";
		},
		onMessage(_, event) {
			if (event.data !== "pong") {
				const text = String(event.data);
				lastMessage.value = text;
				messageCount.value += 1;
				options.onMessage?.(text);
			}
		},
	});

	return { role, status, lastMessage, messageCount, connect: open, send };
}
