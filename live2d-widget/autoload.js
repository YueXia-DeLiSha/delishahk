// Live2D 看板娘延后加载：不阻塞首屏，页面 load 后空闲时自动加载
// live2d_path 参数建议使用绝对路径
const live2d_path = "/live2d-widget/";
const live2d_tips_version = "20261228";
const live2d_models_path = "/live2d_models/";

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

// 让 Live2D 的 model.moc 自动走 gzip 版本（服务端未对 .moc 压缩，619KB → 348KB；失败则回退原文件）
function installMocGzipLoader() {
	if (window.__mocGzipLoaderInstalled) return;
	window.__mocGzipLoaderInstalled = true;
	const XHR = window.XMLHttpRequest;
	if (!XHR || !window.fetch || !window.Response || !window.DecompressionStream) return;
	const origOpen = XHR.prototype.open;
	const origSend = XHR.prototype.send;
	const isMoc = (url) => typeof url === "string" && /(?:^|\/)model\.moc(?:[?#]|$)/.test(url);

	XHR.prototype.open = function (method, url) {
		if (isMoc(url)) {
			this.__mocGzArgs = Array.prototype.slice.call(arguments);
			return;
		}
		return origOpen.apply(this, arguments);
	};

	XHR.prototype.send = function () {
		const args = this.__mocGzArgs;
		if (!args) return origSend.apply(this, arguments);
		const xhr = this;
		delete xhr.__mocGzArgs;
		const fallback = () => {
			origOpen.apply(xhr, args);
			origSend.call(xhr, null);
		};
		const gzUrl = new URL(String(args[1]) + ".gz", document.baseURI).href;
		fetch(gzUrl)
			.then((res) => {
				if (!res.ok) throw new Error("moc.gz " + res.status);
				return res.arrayBuffer();
			})
			.then((buf) => {
				const head = new Uint8Array(buf, 0, 2);
				if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
				const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
				return new Response(stream).arrayBuffer();
			})
			.then((data) => {
				Object.defineProperty(xhr, "readyState", { value: 4, configurable: true });
				Object.defineProperty(xhr, "status", { value: 200, configurable: true });
				Object.defineProperty(xhr, "response", { value: data, configurable: true });
				Object.defineProperty(xhr, "responseText", { value: "", configurable: true });
				if (typeof xhr.onload === "function") xhr.onload(new Event("load"));
				else xhr.dispatchEvent(new Event("load"));
			})
			.catch(fallback);
	};
}

let live2dStarted = false;

function startLive2d() {
	if (live2dStarted) return;
	live2dStarted = true;
	installMocGzipLoader();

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
