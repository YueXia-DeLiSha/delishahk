// Live2D 看板娘延后加载：不阻塞首屏，页面 load 后空闲时自动加载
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
	const saveData = conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || "");

	// 只在省流模式 / 2G 网络下跳过看板娘；其余设备统一在页面 load 后空闲时加载
	if (saveData) return;

	const idle = () => {
		if ("requestIdleCallback" in window) {
			window.requestIdleCallback(startLive2d, { timeout: 2000 });
		} else {
			setTimeout(startLive2d, 800);
		}
	};

	if (document.readyState === "complete") {
		idle();
	} else {
		window.addEventListener("load", idle, { once: true });
	}
})();
