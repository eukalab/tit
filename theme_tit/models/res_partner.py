from odoo import models


class ResPartner(models.Model):
    _inherit = 'res.partner'

    def website_form_input_filter(self, request, values):
        """홈페이지 거래처 신청으로 만들어진 연락처에 태그를 달아 승인할 신청을 찾기 쉽게 함."""
        if self.env.website.sudo().theme_id.name == 'theme_tit':
            Category = self.env['res.partner.category'].sudo()
            tag = Category.search([('name', '=', '거래처 가입 신청')], limit=1)
            if not tag:
                tag = Category.create({'name': '거래처 가입 신청'})
            values.update({'is_company': True, 'category_id': [(4, tag.id)]})
        return values
