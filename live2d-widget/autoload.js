// Live2D 看板娘按需加载：不阻塞首屏，桌面端等页面空闲后加载，移动端等首次交互后加载
// live2d_path 参数建议使用绝对路径
const live2d_path = "/live2d-widget/";
const live2d_tips_version = "20261228";
const live2d_models_path = "/live2d_models/v2/";

// 封装异步加载资源的方法
function loadExternalResource(url, type) {
	return new Promise((resolve, reject) => {
		let tag;

		if (type === "css") {
			tag = document.createElement("link");
			tag.rel = "stylesheet";
			tag.href = url;
		}
		else if (type === "js") {
			tag = document.createElement("script");
			tag.src = url;
			tag.async = true;
		}
		if (tag) {
			tag.onload = () => resolve(url);
			tag.onerror = () => reject(url);
			document.head.appendChild(tag);
		}
	});
}

let live2dStarted = false;

function startLive2d() {
	if (live2dStarted) return;
	live2dStarted = true;

	Promise.all([
		loadExternalResource(live2d_path + "waifu.css", "css"),
		loadExternalResource(live2d_path + "live2d.min.js", "js"),
		loadExternalResource(live2d_path + "waifu-tips.js?v=" + live2d_tips_version, "js")
	]).then(() => {
		// 配置选项的具体用法见 README.md
		initWidget({
			waifuPath: live2d_path + "waifu-tips.json",
			cdnPath: live2d_models_path,
			tools: ["switch-model", "photo", "info", "quit"]
		});
	}).catch(() => {});
}

(function scheduleLive2d() {
	const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
	const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const mobile = /Mobi|Android|iPhone|iPad|iPod|HarmonyOS/i.test(navigator.userAgent);
	const saveData = conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || "");

	// 省流模式 / 减少动效：不加载看板娘
	if (reduceMotion || saveData) return;

	const events = ["pointerdown", "touchstart", "keydown"];
	const onFirstInteraction = () => {
		events.forEach((ev) => window.removeEventListener(ev, onFirstInteraction, true));
		startLive2d();
	};

	if (mobile) {
		// 移动端：等用户首次交互后再加载，避免和首屏图片抢带宽
		events.forEach((ev) => window.addEventListener(ev, onFirstInteraction, { capture: true, passive: true }));
		return;
	}

	const idle = () => {
		if ("requestIdleCallback" in window) {
			window.requestIdleCallback(startLive2d, { timeout: 2500 });
		} else {
			setTimeout(startLive2d, 1200);
		}
	};

	if (document.readyState === "complete") {
		idle();
	} else {
		window.addEventListener("load", idle, { once: true });
	}
})();
