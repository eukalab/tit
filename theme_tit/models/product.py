from odoo import models


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    # 화면에서만 가리면 페이지 소스나 가격 조회 주소로 공급가가 드러나므로
    # 서버가 값을 내보내는 단계에서 지움.

    def _get_additional_combination_info(
        self, product_or_template, quantity, uom, website, *args, **kwargs
    ):
        info = super()._get_additional_combination_info(
            product_or_template, quantity, uom, website, *args, **kwargs
        )
        if website._tit_price_locked():
            for key in ('price', 'list_price', 'raw_pricelist_price', 'base_unit_price'):
                if key in info:
                    info[key] = 0.0
            info.pop('compare_list_price', None)
            info.update({
                'has_discounted_price': False,
                'prevent_sale': True,
                'hide_price': True,
            })
        return info

    def _get_sales_prices(self, pricelist_sudo, fiscal_position_sudo, website):
        prices = super()._get_sales_prices(pricelist_sudo, fiscal_position_sudo, website)
        if website._tit_price_locked():
            for vals in prices.values():
                vals.update({'raw_pricelist_price': 0.0, 'price_reduce': 0.0})
                vals.pop('base_price', None)
                vals.pop('base_unit_price', None)
        return prices


class ProductProduct(models.Model):
    _inherit = 'product.product'

    def _prepare_jsonld_vals(self, **kwargs):
        vals = super()._prepare_jsonld_vals(**kwargs)
        if self.env.website._tit_price_locked():
            vals.pop('offers', None)
        return vals
