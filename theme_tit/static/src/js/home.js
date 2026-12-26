import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";
import { STORES } from "@theme_tit/js/stores";

/** 첫 화면: 안개등 켜기/끄기 */
export class TitHero extends Interaction {
    static selector = ".tit-hero";
    dynamicContent = {
        ".tit-switch": {
            "t-on-click": () => (this.lit = !this.lit),
            "t-att-aria-pressed": () => String(this.lit),
        },
        ".tit-switch-label": { "t-out": () => (this.lit ? "안개등 켜짐" : "안개등 꺼짐") },
        _root: { "t-att-class": () => ({ "is-lit": this.lit }) },
        // 머리글 글자색도 배경에 맞춰 바꿈 (layout.css)
        _body: { "t-att-class": () => ({ "tit-lights-off": !this.lit }) },
    };

    setup() {
        this.lit = true;
    }
}
registry.category("public.interactions").add("theme_tit.hero", TitHero);

const ALL = "전국";
// 지도 위 지역 버튼 자리 [x, y]. 목록 순서이기도 함
const REGIONS = {
    서울: [205, 196],
    인천: [38, 212],
    경기: [205, 126],
    충남: [92, 424],
    세종: [238, 388],
    대전: [246, 430],
    전북: [232, 540],
    광주: [196, 654],
    경남: [330, 600],
};
const SVG = "http://www.w3.org/2000/svg";

const stores = STORES.map(([region, name, city, addr, tel, on, x, y]) => ({
    region, name, city, addr, tel, on: !!on, x, y,
}));
const activeFirst = (a, b) => b.on - a.on;

function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
        node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
}

/** 전국 매장: 지도, 지역 버튼, 검색, 목록 */
export class TitStores extends Interaction {
    static selector = ".tit-stores";
    dynamicContent = {
        "input[type=search]": { "t-on-input": this.update },
        ".tit-only": {
            "t-on-click": () => {
                this.only = !this.only;
                this.update();
            },
            "t-att-aria-pressed": () => String(this.only),
        },
        _root: { "t-on-click": this.onClick },
    };

    setup() {
        this.region = ALL;
        this.only = false;
        this.selected = stores.find((s) => s.name === "바이크스토리") || stores[0];
        this.find = (selector) => this.el.querySelector(selector);
    }

    start() {
        this.build();
        this.update();
    }

    /** 편집기를 열 때 만든 내용을 지워 홈페이지에 함께 저장되지 않게 함 */
    destroy() {
        for (const selector of [".tit-chips", ".tit-dir", ".tit-pins", ".tit-only b", ".tit-legend strong"]) {
            this.find(selector).replaceChildren();
        }
        this.el.querySelectorAll(".tit-map button").forEach((node) => node.remove());
        this.el.querySelectorAll(".tit-prov .on").forEach((node) => node.removeAttribute("class"));
        this.find(".tit-detail").hidden = true;
        this.find("input[type=search]").value = "";
    }

    count(region) {
        return stores.filter((s) => region === ALL || s.region === region).length;
    }

    build() {
        this.find(".tit-only b").textContent = stores.filter((s) => s.on).length;
        for (const region of [ALL, ...Object.keys(REGIONS)]) {
            const small = el("small", {}, String(this.count(region)));
            this.find(".tit-chips").append(
                el("button", { type: "button", "data-pick": region }, region, " ", small)
            );
        }
        for (const [region, [x, y]] of Object.entries(REGIONS)) {
            this.find(".tit-map").append(
                el("button", {
                    type: "button",
                    "data-pick": region,
                    style: `left:${x / 5.6}%;top:${y / 10.4}%`,
                    "aria-label": `${region} 매장 ${this.count(region)}곳 보기`,
                }, region)
            );
        }
        // 지도 점: 취급점이 위에 오도록 나중에 그림
        for (const store of [...stores].sort(activeFirst).reverse()) {
            store.pin = document.createElementNS(SVG, "g");
            const dots = store.on ? [[9, "#FF5A0A", 0.28], [4, "#FF6A1F", 1]] : [[3, "#B4B8BE", 1]];
            for (const [r, fill, opacity] of dots) {
                const dot = document.createElementNS(SVG, "circle");
                Object.entries({ cx: store.x, cy: store.y, r, fill, opacity }).forEach(([k, v]) =>
                    dot.setAttribute(k, v)
                );
                store.pin.append(dot);
            }
            this.find(".tit-pins").append(store.pin);
        }
        this.ring = document.createElementNS(SVG, "circle");
        Object.entries({ r: 11, fill: "none", stroke: "#fff", "stroke-width": 2.5 }).forEach(([k, v]) =>
            this.ring.setAttribute(k, v)
        );
        this.find(".tit-pins").append(this.ring);

        this.headings = {};
        for (const region of Object.keys(REGIONS)) {
            const list = stores.filter((s) => s.region === region).sort(activeFirst);
            const shops = el("div", { class: "tit-shops" });
            for (const store of list) {
                const city = store.city.split(" ")[0].replace(/(.{2,})[시군구]$/, "$1");
                const hideCity = store.name.length > 9 || store.name.includes(city);
                store.row = el(
                    "button",
                    { type: "button", title: store.name, class: "tit-row" + (store.on ? " on" : "") },
                    el("i", { "aria-hidden": "true" }),
                    el("span", {}, store.name),
                    el("small", {}, hideCity ? "" : city)
                );
                shops.append(store.row);
            }
            this.headings[region] = el("h3", {}, region, " ", el("small", {}, String(list.length)));
            this.find(".tit-dir").append(el("div", {}, this.headings[region], shops));
        }
    }

    onClick(ev) {
        const pick = ev.target.closest("[data-pick]")?.dataset.pick;
        const row = ev.target.closest(".tit-row");
        if (pick) {
            // 고른 지역을 다시 누르면 전국으로
            this.region = this.region === pick ? ALL : pick;
            this.selected =
                stores.filter((s) => s.region === this.region).sort(activeFirst)[0] || this.selected;
        } else if (row) {
            this.selected = stores.find((s) => s.row === row);
        } else {
            return;
        }
        this.update();
    }

    update() {
        const query = this.find("input[type=search]").value.trim().toLowerCase();
        const visible = (s) =>
            (this.region === ALL || s.region === this.region) &&
            (!this.only || s.on) &&
            (!query || `${s.region}${s.name}${s.city}${s.addr}`.toLowerCase().includes(query));
        let shown = 0;
        const regionsShown = new Set();
        for (const store of stores) {
            const isVisible = visible(store);
            if (isVisible) {
                shown++;
                regionsShown.add(store.region);
            }
            store.row.classList.toggle("off", !isVisible);
            store.row.classList.toggle("sel", store === this.selected);
            store.pin.setAttribute("opacity", isVisible ? 1 : 0.12);
        }
        for (const [region, heading] of Object.entries(this.headings)) {
            heading.classList.toggle("off", !regionsShown.has(region));
        }
        this.el.querySelectorAll("[data-pick]").forEach((node) =>
            node.setAttribute("aria-pressed", String(node.dataset.pick === this.region))
        );
        this.el.querySelectorAll(".tit-prov path").forEach((node) =>
            node.classList.toggle("on", node.dataset.region === this.region)
        );
        this.find(".tit-legend strong").textContent = shown
            ? `매장 ${shown}곳`
            : "조건에 맞는 매장이 없습니다. 검색어를 지우거나 지역을 바꿔 보세요.";
        this.showDetail(this.selected);
    }

    showDetail(store) {
        const address = store.addr
            ? `${store.region} ${store.addr}`
            : `${store.region} ${store.city} · 상세 주소 확인 중`;
        const place = `${store.region} ${store.addr || store.name}`;
        this.ring.setAttribute("cx", store.x);
        this.ring.setAttribute("cy", store.y);
        this.find(".tit-st").classList.toggle("on", store.on);
        this.find(".tit-st span").textContent = store.on
            ? "엑셀라이트 취급점"
            : "입점 협의 중 · 방문 전 문의";
        this.find(".tit-detail > strong").textContent = store.name;
        this.find(".tit-detail > p").textContent = address;
        this.find(".tit-call").textContent = store.tel || "티아이티에 문의";
        this.find(".tit-call").href = store.tel ? `tel:${store.tel}` : "#contact";
        this.find(".tit-way").href =
            "https://map.naver.com/p/search/" + encodeURIComponent(place);
        this.find(".tit-detail").hidden = false;
    }
}
registry.category("public.interactions").add("theme_tit.stores", TitStores);

/** 적용 차종: 고른 차종에 맞는 브라켓 강조 */
export class TitBracket extends Interaction {
    static selector = "#bracket";
    dynamicContent = {
        ".tit-models button": {
            "t-on-click": (ev) => (this.model = ev.currentTarget),
            "t-att-aria-pressed": (node) => String(node === this.model),
        },
        ".tit-bk": {
            "t-att-class": (node) => ({ on: node.dataset.kind === this.model?.dataset.kind }),
        },
    };

    setup() {
        this.model = this.el.querySelector(".tit-models button");
    }
}
registry.category("public.interactions").add("theme_tit.bracket", TitBracket);
