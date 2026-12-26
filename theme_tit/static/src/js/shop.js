import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";
import { rpc } from "@web/core/network/rpc";
import { patch } from "@web/core/utils/patch";
import { AddToCart } from "@website_sale/interactions/add_to_cart";
import wSaleUtils from "@website_sale/js/website_sale_utils";

const linkedProduct = (productId, templateId, parentTemplateId, quantity) => ({
    product_id: productId,
    product_template_id: templateId,
    parent_product_template_id: parentTemplateId,
    quantity,
    product_custom_attribute_values: [],
    no_variant_attribute_value_ids: [],
});

patch(AddToCart.prototype, {
    addToCart(ev) {
        this.titButton = ev.currentTarget;
        return super.addToCart(...arguments);
    },
    _getOptionalParams() {
        const params = super._getOptionalParams(...arguments);
        // 상품 카드에서 고른 수량
        const quantityEl = this.titButton.closest(".oe_product_cart")?.querySelector(".tit-card-qty output");
        if (quantityEl) {
            params.quantity = parseInt(quantityEl.textContent);
        }
        // 상품 상세에서 고른 브라켓
        const productEl = this.titButton.closest(".js_product");
        const extra = productEl?.querySelector("[name=tit_extra]:checked");
        if (extra?.value) {
            const quantity = parseInt(productEl.querySelector("input[name=add_qty]")?.value) || 1;
            params.linked_products = [
                linkedProduct(
                    parseInt(extra.value),
                    parseInt(extra.dataset.template),
                    parseInt(this.titButton.dataset.productTemplateId),
                    quantity
                ),
            ];
        }
        return params;
    },
});

/** 구매하기: 차종 선택, 카드 수량, 세트 담기, 오른쪽 장바구니 */
export class TitShop extends Interaction {
    static selector = ".tit-shop";
    dynamicContent = {
        ".tit-model": { "t-on-change": this.onModel },
        ".tit-card-qty button": { "t-on-click.prevent": this.onCardQuantity },
        ".tit-add-set": { "t-on-click": this.locked(this.addSet, true) },
        _root: { "t-on-product_added_to_cart": this.onAdded },
        // 안쪽 내용이 바뀌므로 바깥에서 한 번만 받음
        ".tit-aside": { "t-on-click": this.locked(this.onAside) },
    };

    onModel(ev) {
        const tag = ev.currentTarget.value;
        for (const card of this.el.querySelectorAll(".oe_product_cart")) {
            card.classList.toggle("tit-fit", !!tag && card.dataset.titTags.split(",").includes(tag));
        }
    }

    onCardQuantity(ev) {
        const output = ev.currentTarget.parentElement.querySelector("output");
        const step = parseInt(ev.currentTarget.dataset.step);
        output.textContent = Math.max(1, parseInt(output.textContent) + step);
    }

    async addSet(ev) {
        const { template, product, extraTemplate, extraProduct } = ev.currentTarget.dataset;
        const quantity = await this.waitFor(
            this.services.cart.add(
                {
                    productTemplateId: parseInt(template),
                    productId: parseInt(product),
                    linked_products: [
                        linkedProduct(parseInt(extraProduct), parseInt(extraTemplate), parseInt(template), 1),
                    ],
                },
                { isConfigured: true }
            )
        );
        if (quantity > 0) {
            await this.refreshAside();
        }
    }

    onAdded(ev) {
        const output = ev.target.closest(".oe_product_cart")?.querySelector(".tit-card-qty output");
        if (output) {
            output.textContent = "1";
        }
        return this.refreshAside();
    }

    async onAside(ev) {
        const del = ev.target.closest(".tit-del");
        const step = ev.target.closest(".tit-step button");
        if (!del && !step) {
            return;
        }
        const lineId = parseInt((del || step.parentElement).dataset.line);
        const quantity = del
            ? 0
            : parseInt(step.parentElement.querySelector("output").textContent) + parseInt(step.dataset.step);
        const data = await this.waitFor(rpc("/shop/cart/update", { line_id: lineId, quantity }));
        if (data.warning) {
            this.services.cart.showWarning(data.warning);
        }
        wSaleUtils.updateCartNavBar({ cart_quantity: data.cart_quantity || 0 });
        await this.refreshAside();
    }

    async refreshAside() {
        const response = await this.waitFor(fetch(window.location.href));
        const html = await this.waitFor(response.text());
        const fresh = new DOMParser().parseFromString(html, "text/html").querySelector(".tit-aside");
        if (fresh) {
            this.el.querySelector(".tit-aside").replaceChildren(...fresh.childNodes);
        }
    }
}
registry.category("public.interactions").add("theme_tit.shop", TitShop);

/** 상품 상세: 브라켓을 포함한 합계 */
export class TitProductTotal extends Interaction {
    static selector = ".tit-product .js_product:has(.tit-sum)";
    dynamicContent = {
        _root: { "t-on-change": this.update },
    };

    start() {
        this.update();
        // 옵션에 따라 Odoo 가 단가를 다시 쓰면 합계도 따라감
        const priceEl = this.el.querySelector(".oe_price");
        if (priceEl) {
            const observer = new MutationObserver(() => this.update());
            observer.observe(priceEl, { childList: true, characterData: true, subtree: true });
            this.registerCleanup(() => observer.disconnect());
        }
    }

    update() {
        const toNumber = (text) => parseFloat((text || "").replace(/[^0-9.]/g, "")) || 0;
        const price = toNumber(this.el.querySelector(".oe_price .oe_currency_value")?.textContent);
        const extra = parseFloat(this.el.querySelector("[name=tit_extra]:checked")?.dataset.price) || 0;
        const quantity = parseInt(this.el.querySelector("input[name=add_qty]")?.value) || 1;
        const sumEl = this.el.querySelector(".tit-sum strong");
        const amount = ((price + extra) * quantity).toLocaleString("ko-KR");
        const { symbol, position } = sumEl.dataset;
        sumEl.textContent = position === "before" ? `${symbol} ${amount}` : `${amount}${symbol}`;
    }
}
registry.category("public.interactions").add("theme_tit.product_total", TitProductTotal);
