from odoo import models


class Website(models.Model):
    _inherit = 'website'

    def _tit_price_locked(self):
        """공급가는 로그인한 거래처에만 보여 줌. 이 테마를 쓰는 웹사이트에만 해당."""
        return bool(
            self
            and self.env.user._is_public()
            # sudo: 방문자는 ir.module.module 을 읽을 수 없음
            and self.sudo().theme_id.name == 'theme_tit'
        )

    def _prevent_product_sale(self, product_or_template, is_zero_price_product):
        return self._tit_price_locked() or super()._prevent_product_sale(
            product_or_template, is_zero_price_product
        )
